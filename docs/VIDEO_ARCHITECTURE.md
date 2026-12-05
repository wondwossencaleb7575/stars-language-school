# Video and Learning Content Architecture

**Stars Language School's Digital Learning Platform**, developed by Eagle Labs.

> **Phase 1 status.** This is a design. The `videos`, `lessons`, `lesson_contents`, `video_watch_history` and
> `learning_progress` tables and the lesson access function **are implemented and tested**. The Cloudflare Stream
> integration (upload, webhook, token signing, player) is built in **Phase 5**, with the upload UI in Phase 3.
> No Cloudflare credentials exist in this repository.

---

## 1. Principles

1. **Media never touches our servers or database.** Browsers upload straight to Cloudflare Stream. We store only the
   Stream video UID and metadata.
2. **Every protected video requires signed URLs** (`requireSignedURLs: true`). An unsigned link to the video doesn't
   play.
3. **Tokens are issued per lesson, after an access check, and expire quickly.** The signing key never leaves the
   server, and no permanent or unrestricted playback credential ever reaches the browser.
4. **Access is decided by the lesson, never by the video ID**, so knowing a video UID gives nothing (no IDOR).
5. **One rule for content and video**: the same `private.can_view_lesson_content()` that guards lesson text guards
   video tokens.

## 2. The access chain

```mermaid
flowchart LR
  ST[Student] --> M{Active membership?}
  M -->|entitles| EN[Course enrollment<br/>valid source]
  ST -->|free course or purchase| EN
  EN --> CO[Course<br/>published]
  CO --> LE[Lesson<br/>published]
  LE --> VI[Video<br/>ready, signed URLs]
  LE -.->|is_preview| PUB[Anyone may watch]
  VI --> TK[Short-lived signed token]
  TK --> PL[Stream player]
```

`can_view_lesson_content(lesson)` is true when the viewer is an admin, **or** the course's assigned instructor,
**or** the lesson and course are published **and** (the lesson is a free preview **or** `has_course_access(course)`).
The full rules are in [DATABASE_DESIGN.md §5](DATABASE_DESIGN.md). They are tested for: visitor, registered without
membership, subscriber not enrolled, enrolled subscriber, expired, suspended, course removed from the plan, free
course, instructor of this or another course, and admin.

## 3. Upload and processing

```mermaid
sequenceDiagram
  autonumber
  actor A as Administrator
  participant APP as Next.js server
  participant DB as PostgreSQL
  participant CF as Cloudflare Stream

  A->>APP: "Upload video" (title, file size, duration estimate)
  APP->>APP: assertCan(admin.manage_videos), validate size and type
  APP->>CF: POST /accounts/{id}/stream/direct_upload<br/>(maxDurationSeconds, requireSignedURLs true,<br/>allowedOrigins, meta, creator) with API token
  CF-->>APP: one-time uploadURL + video uid
  APP->>DB: INSERT videos(provider_uid, status pending_upload, uploaded_by)
  APP-->>A: uploadURL (single use, expires)
  A->>CF: Upload file directly (resumable tus for large files)
  CF->>CF: Encode to adaptive bitrate
  CF->>APP: Webhook: video ready or error (Webhook-Signature header)
  APP->>APP: Verify HMAC over "time.body", check timestamp freshness
  APP->>DB: webhook_events dedupe, then UPDATE videos ready, duration, ready_at
  A->>APP: Attach video to lesson (lessons.video_id), publish lesson
```

- The **API token** is scoped to Stream:Edit on the Stars account only and lives on the server.
- Upload limits: `maxDurationSeconds` on every direct upload, an allowed-types list in the UI, and administrator-only
  (instructor uploads are a Phase 5 decision).
- **Status sync fallback**: if a webhook is missed, the admin video list can re-fetch status from the Stream API.
- **Deletion**: marking a video `deleted` removes it from lessons and schedules deletion at Stream, which also stops
  storage cost.

## 4. Protected playback

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant APP as Next.js server
  participant DB as PostgreSQL
  participant CF as Cloudflare Stream

  S->>APP: Open lesson page /courses/{course}/lessons/{lesson}
  APP->>DB: (user session, RLS) read lesson + can_view_lesson_content(lesson)
  alt not allowed
    APP-->>S: Lesson outline + reason (decideLessonAccess): sign in,<br/>subscribe, enroll, renew
  else allowed and video ready
    APP->>APP: Sign JWT locally with Stream signing key<br/>(kid, sub = video uid, exp = now + TTL, nbf)
    APP-->>S: Page with player iframe<br/>https://customer-CODE.cloudflarestream.com/TOKEN/iframe
    S->>CF: Request playback with token
    CF->>CF: Verify signature and expiry
    CF-->>S: Adaptive stream (HLS/DASH)
  end
```

Token details:

- **Self-signed locally** with a Stream signing key (created once with `POST /accounts/{id}/stream/keys`, stored as a
  server secret). This needs no API call per view and has no rate-limit exposure.
- **TTL**: the lesson's duration plus a buffer (for example 2× duration, minimum 30 minutes, maximum 4 hours, to be
  tuned in Phase 5). A long pause reloads the page or calls the token route for a fresh token after re-checking
  access.
- **Thumbnails** of signed videos are requested with the same token.
- **Allowed origins** on each video restrict embedding to the platform's domains.
- **Downloads**: no download URLs are generated for protected videos.
- Optional hardening: token `accessRules` (for example country rules) if the school wants geographic limits.

**Limits, stated honestly.** Signed tokens stop link sharing and hot-linking after expiry and keep unauthorised users
out. No web player can stop someone with legitimate access from screen-recording; that would need DRM, which is out
of scope and would be a separate cost decision.

## 5. Learning progress and watch history

```mermaid
sequenceDiagram
  autonumber
  participant P as Player (Stream Player SDK, client)
  participant RH as Route Handler /api/progress
  participant DB as PostgreSQL

  loop every ~15 s while playing, plus on pause and end
    P->>RH: { lesson_id, position_s, duration_s } (session cookie)
    RH->>RH: validate (zod), per-user rate limit
    RH->>DB: record_lesson_progress() checks can_view_lesson_content,<br/>clamps position to video duration, caps watched increments
    DB-->>RH: upsert video_watch_history + learning_progress
  end
```

- `video_watch_history` keeps one row per student, lesson and video: resume position, furthest position, watched
  seconds and view count.
- `learning_progress`: a lesson is `completed` when watched to ≥ 90% (tunable) or when it has no video and the
  student marks it done. Course progress = completed published lessons ÷ published lessons.
- Progress is a learning aid, not proof of attendance. Increments are capped server-side so clients can't inflate
  watch time.
- Instructors see progress for their courses only. Admins see all (RLS, tested).

## 6. Course-based organization

Courses → modules (optional) → lessons (ordered) → one main video each, plus a Markdown body and resources.
The lesson outline (title, order, duration, preview flag) is public so the syllabus can be shown on the course page.
The body, resources and video are protected. A video may be reused by several lessons; access is still decided per
lesson.

## 7. Configuration (Phase 5)

| Variable | Secret? |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Server |
| `CLOUDFLARE_STREAM_API_TOKEN` (Stream:Edit only) | **Secret** |
| `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, `CLOUDFLARE_STREAM_SIGNING_KEY_JWK` | **Secret** |
| `CLOUDFLARE_STREAM_WEBHOOK_SECRET` | **Secret** |
| `NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE` | Public (player domain) |

The CSP already allows the configured Stream customer domain for `frame-src`, `media-src` and `img-src`, and nothing
else (implemented and tested).

## 8. Costs and operations (for the client)

Cloudflare Stream bills by minutes of video stored and minutes delivered. Delivery grows with students × minutes
watched. Phase 5 adds a usage view, and the client should set a budget alert in Cloudflare. Encoding, adaptive
bitrate for slow mobile networks, and global delivery are included in Stream.
