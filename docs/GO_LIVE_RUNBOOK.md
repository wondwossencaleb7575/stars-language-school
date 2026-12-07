# Go-live runbook: hosted Supabase (staging, then production)

**Stars Language School: Digital Learning Platform** · developed by Eagle Labs

Everything that can be automated already is. Creating the project and applying the schema and auth settings takes
about **30 minutes**, plus the dashboard-only settings in §4. Nothing here runs by itself: every change to a hosted
project is made by a person running a command, and is shown and confirmed before it happens.

| Done by the repository | Done by a person |
|---|---|
| Database schema, RLS, functions, storage buckets (4 migrations) | Create the Supabase project (§1) |
| Auth settings: email confirmation, password length 10, redirect URLs, email templates and subjects, sessions (`supabase/config.jsonc`) | Fill in `supabase/environments/<env>.conf` (§2) |
| 42 security checks against the live project (`verify`) | Dashboard-only settings: SMTP, CAPTCHA, backups (§4) |
| Detection of changes made outside migrations (`drift`) | Set the website's environment variables in Vercel (§5) |
| The website's environment variable list (`env`) | Create the first administrator (§7) |

Requirements on the computer: Node.js 20.9+, and Docker (only for `drift` and `rehearse`). The Supabase CLI is
fetched on demand by the scripts, pinned to version 3.5.0, so it is not a project dependency.

## 0. Rehearse locally (optional, any time)

```bash
npm run hosted -- rehearse
```

This builds a fresh **local** stack, applies the migrations with the Supabase CLI exactly as `apply` does on a
hosted project, loads demo data, runs the 42 security checks and the drift check. It never contacts Supabase's
servers. Then run `npm run test:e2e` for the browser suite.

## 1. Create the project (Supabase dashboard)

1. Sign in at supabase.com with the account that will own the project, the school's organisation if possible.
   Turn on MFA for that account.
2. **New project**:
   - **Name:** for example `stars-staging`, and later `stars-production`.
   - **Database password:** generate a strong one and store it in a password manager. The scripts don't need it.
   - **Region:** the one closest to most students.
   - **Data API:** keep it enabled. The scripts set which schemas are exposed.
3. Note the **project ref**, the 20 letters in `https://<ref>.supabase.co`.

## 2. Describe the environment (once, committed)

Edit `supabase/environments/staging.conf` (or `production.conf`). It holds no secrets and is safe to commit:

```
PROJECT_REF=abcdefghijklmnopqrst
SITE_URL=https://staging.example.org
```

`SITE_URL` is the website's address for this environment. Email links point there.

## 3. Apply the schema and auth settings

Log in to the Supabase CLI once per computer. It opens the browser and stores the login in the system keychain:

```bash
npx supabase@3.5.0 login
```

Check the local setup (no network changes):

```bash
npm run hosted -- doctor staging
```

See what would change (read-only):

```bash
npm run hosted -- plan staging
```

`plan` lists the migrations to apply (all four on a new project) and the auth/API settings that will change.

Apply (interactive):

```bash
npm run hosted -- apply staging
```

`apply` refuses uncommitted changes to migrations, config or templates. It asks you to type the project ref. Then
the Supabase CLI shows the migrations and the settings diff and asks again; the default answer is no.

> **"IPv6 is not supported on your current network"**: in the dashboard, open **Connect** → **Session pooler** and
> copy the connection string. Export it for this terminal only (`export SUPABASE_DB_URL='…'`) and run the command
> again. It contains the database password: never save it in a file. The script checks that it belongs to the right
> project and only ever prints its host.

## 4. Dashboard settings the repository does not manage

These hold secrets or depend on the plan, so they are set by hand once per project:

| Setting | Where | Value |
|---|---|---|
| **Custom SMTP** | Authentication → Emails → SMTP Settings | The school's sending domain (for example Resend, Postmark or Amazon SES). Sender name "Stars Language School". Supabase's built-in sender only reaches the project's team members, so real students need this. |
| Email rate limit | Authentication → Rate Limits | Raise "emails per hour" after SMTP is set (for example 100) |
| Auth rate limits | Authentication → Rate Limits | Review. All auth calls come from the web server, so per-IP limits count all students together ([AUTHENTICATION.md §3](AUTHENTICATION.md)) |
| Leaked password protection | Authentication → Attack Protection | On, if the plan includes it |
| CAPTCHA (Turnstile) | Authentication → Attack Protection | Before public launch (needs a site key in the app, Phase 6) |
| Backups / PITR | Database → Backups | **Production:** daily backups, and PITR if the plan allows |
| Team access | Organization → Team | Least privilege; MFA for everyone |

## 5. Connect the website

```bash
npm run hosted -- env staging
```

This prints the four environment variables for Vercel (Project → Settings → Environment Variables):

- `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and the publishable key are printed in full. They are public by
  design.
- `SUPABASE_SECRET_KEY` is **not** printed. Copy it from Dashboard → Project Settings → API Keys and mark it
  *Sensitive* in Vercel.

Deployment itself happens only when authorised (Phase 6).

## 6. Verify

Security checks (read-only, as an anonymous visitor):

```bash
npm run hosted -- verify staging
```

These 42 checks cover:

- **Auth:** email confirmation is on, anonymous and phone sign-in are off.
- **Exposure:** the private schema is not exposed, drafts and locked lesson text are hidden, and 15 private tables
  are unreadable.
- **Abuse:** visitors cannot call privileged functions or write anywhere.
- **Storage:** profile pictures are not public.

Write probes always send data that breaks the table's rules, so nothing can be stored even if a permission were
wrong. **Do not open the website to students until every check passes.**

Then check that nothing was changed outside migrations (read-only, needs Docker):

```bash
npm run hosted -- drift staging
```

Finally, a manual smoke test with a real inbox: register, confirm the email, sign in, reset the password, and send
a message through the contact form.

## 7. First administrator (once per project)

Follow [SECURITY_ARCHITECTURE.md §A.7](SECURITY_ARCHITECTURE.md):

1. The administrator registers on the website and confirms their email.
2. In the SQL editor, run the one-line role grant with their verified email. It is audited.

Nothing in the app can create an administrator.

## 8. Before students arrive (production)

- [ ] The school's content is entered and `site.show_content_placeholders` is set to `false`. Until the Phase 3 admin
      screen exists, run this in the SQL editor:
      `update public.platform_settings set value = 'false' where key = 'site.show_content_placeholders';`
- [ ] Legal texts approved, and `LEGAL_STATUS` / `LEGAL_VERSION` updated in `src/config/legal.ts`.
- [ ] SMTP working, verified with a real (non-team) address.
- [ ] `verify` 42/42 and `drift` clean on production.
- [ ] Search indexing allowed (the `robots` setting in `src/app/layout.tsx`, Phase 6).

## Every future database change

1. Create a new migration file (never edit an applied one). Test it locally with `npm run test:db`,
   `npm run hosted -- rehearse` and `npm run test:e2e`, then commit.
2. Staging: `plan` → `apply` → `verify` → `drift`.
3. Production, after staging has been tested: the same four commands, with a fresh backup first.

## Troubleshooting

| Message | Meaning and fix |
|---|---|
| `Not logged in to Supabase` | Run `npx supabase@3.5.0 login`, or export `SUPABASE_ACCESS_TOKEN` for this shell |
| `Confirmation required` | The CLI detected an automated tool (for example an AI assistant) and won't change a hosted project without a person. Run `apply` yourself in a terminal |
| `Remote migration versions not found in local migrations directory` | The project has history this repository doesn't know. Stop and investigate; do not run `migration repair` without understanding it |
| `drift` shows changes | Someone changed the schema outside migrations. Turn wanted changes into a new migration; undo unwanted ones |
| A `verify` check fails | Don't launch. The failing line names the table, function or setting. Compare with `supabase/migrations` and run `drift` |
