# Design System and Branding Foundation

**Stars Language School's Digital Learning Platform**, designed and developed by Eagle Labs.

> **Brand status.** Stars Language School has not yet supplied its logo, colours, typography or imagery. Nothing
> here invents them. The foundation uses **neutral placeholder tokens** that can be swapped in one place when the
> real identity arrives. The tokens and base styles are **[Implemented]** in `src/app/globals.css` and
> `src/config/brand.ts`. Components and dashboards are **[Planned P2/P3]**.

---

## 1. Direction

A calm, credible **educational** product: content first, generous whitespace, clear hierarchy, no visual noise.
It shouldn't look like a generic template, and that is achieved through restraint and consistent detail rather
than decoration. Student-facing screens show **Stars Language School** only. An Eagle Labs credit is off by default
(`brand.developerCredit.showInFooter`) pending the client's decision.

## 2. Branding configuration

| Source | Holds | When to use |
|---|---|---|
| `src/config/brand.ts` | Organization name, product name, default locale, logo (null), contact (null), developer credit flag | Build-time defaults |
| `platform_settings` (`branding.*`, public) | Runtime overrides edited by admins in Phase 3: logo path, colour tokens, contact details | Changing branding without a deploy |
| `src/app/globals.css` `:root` | CSS variables for colour, type and focus | The single place where design values live |

**Swapping in the real brand**: put the logo in `public/brand/`, set `brand.logo`, replace the placeholder values in the
`:root` brand block (or set `branding.colors`), and if a brand font is supplied, load it with `next/font/local`
(self-hosted, no third-party request) and point `--font-heading` / `--font-body` at it. Then re-check contrast (§4).

## 3. Tokens

### 3.1 Colour (semantic, never raw colours in components)

| Token (CSS var → Tailwind) | Purpose | Placeholder |
|---|---|---|
| `--brand-primary` → `bg-brand`, `text-brand` | Primary actions, links, active states | Deep neutral blue-grey |
| `--brand-primary-hover` → `brand-hover` | Hover and pressed | Darker step |
| `--brand-on-primary` → `on-brand` | Text on primary | Near-white |
| `--brand-accent` / `--brand-on-accent` → `accent` | Highlights, badges (sparingly) | Muted amber |
| `--surface`, `--surface-raised`, `--surface-sunken` | Page, cards, wells | Off-white scale |
| `--ink`, `--ink-muted` | Body and secondary text | Near-black, mid-grey |
| `--line` | Borders, dividers | Light grey |
| `--success`, `--warning`, `--danger`, `--info` | Feedback. **Fixed meaning**, not tied to brand. | Green, amber, red, blue |
| `--focus-ring` | Keyboard focus outline | = primary |

Values use OKLCH so steps stay perceptually even when the brand hue changes. Dark mode is designed as a second
`:root` token set (Phase 2 decision). Components need no changes because they only use tokens.

### 3.2 Typography

- Phase 1 uses a **system font stack** (fast, no external requests), with **Ethiopic fallbacks** (Noto Sans Ethiopic,
  Nyala) so Amharic renders correctly if the school wants it.
- Scale (rem, 16 px base): 0.75 · 0.875 · 1 · 1.125 · 1.25 · 1.5 · 1.875 · 2.25 · 3. Body 1 rem / line-height 1.6.
  Headings 1.2–1.3 line-height, weight 600.
- Line length for reading (lesson bodies): 60–75 characters (`max-w-prose`).
- Never below 14 px for body or UI text. Lesson text is 16–18 px.

### 3.3 Spacing and layout

- 4 px base unit (Tailwind default scale). Use the steps 1, 2, 3, 4, 6, 8, 12, 16, 24; avoid arbitrary values.
- Content widths: reading 65ch · forms 28–32 rem · dashboard content 72 rem · full-bleed marketing sections.
- Radii: 6 px (inputs, buttons), 12 px (cards, dialogs). Elevation: one subtle shadow level plus borders; avoid
  stacked shadows.
- Breakpoints (Tailwind): `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280.

## 4. Accessibility requirements (WCAG 2.2 AA)

- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI boundaries). Re-check whenever brand colours change.
- Every interactive element is keyboard reachable, with a visible `:focus-visible` ring (3 px, implemented).
- Touch targets ≥ 44 × 44 px on mobile.
- Semantic HTML first (`button`, `nav`, `main`, headings in order). ARIA only to fill gaps.
- Forms: visible labels, errors tied with `aria-describedby`, error summary on submit, no placeholder-only labels.
- Media: captions or subtitles supported by the Stream player (upload of caption files in Phase 5). Never autoplay
  with sound.
- Respects `prefers-reduced-motion` (implemented). No information conveyed by colour alone (status badges have
  text).
- `lang` set on `<html>` (implemented) and on content in another language, which matters for a language school,
  where lessons mix languages.
- Automated checks (axe via Playwright) in Phase 6, plus manual keyboard and screen-reader passes.

## 5. Component standards (Phase 2+)

| Component | Standard |
|---|---|
| Button | Variants: primary, secondary, ghost, danger. Sizes sm/md/lg. Loading state disables and announces. `type` always explicit. |
| Input, Select, Textarea | Label, hint and error slots. Error state uses colour **and** icon/text. |
| Card | Surface-raised, 12 px radius, border, optional header and actions |
| Badge / Status | Text plus colour: Active, Expired, Pending, Suspended, Draft, Published |
| Table | Responsive (becomes a stacked list on mobile), sortable headers announce state, empty and loading states |
| Dialog | Focus trap, Escape closes, returns focus, confirms destructive actions with the item's name |
| Alert / Toast | `role="status"` for info, `role="alert"` for errors. Toasts never carry the only copy of important info. |
| Empty state | Explains what will appear and the next action |
| Skeletons | For dashboards. Avoid layout shift. |

Rules: components are server-renderable by default; client interactivity only where needed. No component library
dependency, which keeps bundles small and the look specific to Stars. Each primitive lives in `src/components/ui`.

## 6. Responsive principles

Mobile-first: design at 360 px, then enhance. The student experience must be fully usable on a phone over a slow
connection: static public pages, small JS, lazy images (`next/image`), adaptive-bitrate video, no heavy carousels.
Dashboards: bottom or slide-over navigation on mobile, sidebar from `lg`.

## 7. Student dashboard (plan, Phase 2)

| Area | Content |
|---|---|
| Membership card | Plan, status badge, **renews/expires on date**, Renew button (from the bot's "Check Access") |
| Continue learning | Last lesson with resume position (from `video_watch_history`) |
| My courses | Enrolled courses with progress bars. "Available with your plan" section with Enroll buttons. |
| Lesson player page | Video, lesson body, resources, previous/next, mark complete, syllabus sidebar |
| Payments | History with status and receipts |
| Notifications | List with unread state |
| Profile | Name, phone, language, password change |

Locked states always explain why and what to do, using `decideLessonAccess()` reasons: sign in, subscribe, enroll,
renew.

## 8. Instructor dashboard (plan, Phase 3)

Assigned courses → modules and lessons editor (drafts) → content preview → students and progress for their courses.
No payments, no settings, no other courses.

## 9. Administrative dashboard (plan, Phase 3)

| Area | Content |
|---|---|
| Overview | Active subscribers, new registrations, revenue (period), expiring soon, pending payment reviews |
| Students | Search and filters, profile, memberships, enrollments, payments, grant/extend, suspend |
| Catalog | Categories, courses, modules, lessons, publish workflow, plan inclusion |
| Instructors | Profiles, role grant, course assignment |
| Plans | Price, duration, included courses, visibility |
| Payments | List and timeline, reconciliation queue, manual review, refunds |
| Videos | Upload, processing status, usage |
| Notifications | Announcements |
| Settings | Branding, payment channel flags, contact details |
| Security | Roles, audit log (read-only) |

Design: dense but readable tables, consistent filters, destructive actions behind confirmation dialogs, every
action leaves an audit trail.
