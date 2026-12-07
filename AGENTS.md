<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Stars Language School platform: rules for anyone (person or AI) changing this repository

- **Two brands.** Stars Language School is the client and owns the platform and brand; Eagle Labs is the developer.
  Student-facing screens show Stars Language School only.
- **Never invent school facts**: no prices, courses, statistics, testimonials, contact details or legal text. Missing
  content is a `platform_settings` key or a clearly marked placeholder.
- **No fake features**: no simulated payments, video playback or statistics. Payments are Phase 4, video Phase 5.
- **Database**: forward-only migrations in `supabase/migrations/` (never edit an applied one); RLS on every table;
  `private` is never exposed. Run `npm run test:db` after any SQL change and `npm run stack:types` after a migration.
- **Hosted projects** change only through `npm run hosted -- apply <env>`, run by a person (docs/GO_LIVE_RUNBOOK.md).
  Never push, deploy or touch a hosted project without the owner's explicit permission.
- **Secrets** never enter git or logs. The secret key is used only in `server-only` modules.
- **Before calling work done**: `npm run check`, `npm run test:db`, `npm run test:e2e` (local stack:
  `npm run stack:up && npm run stack:demo`).
- Read `docs/` first: architecture, database design, security, design system, phase reports.
