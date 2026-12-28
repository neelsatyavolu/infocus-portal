# InFocus Portal

The production hub for **InFocus News**, the student broadcast journalism program at Palo Alto High School. Students, producers, and the adviser use it to run the class every day: pitching and producing video packages, reviewing cuts, grading, planning the daily show, and running the teleprompter.

**Live:** [infocusportal.com](https://infocusportal.com) · [iPhone app](https://apps.apple.com/us/app/infocus-portal/id6818610871)

Built by [Neel Satyavolu](https://neelsatyavolu.com). It runs in production for the class every school day.

## What it does

- **Package cycles**: Each group moves through pitch → proof of contact → A-roll/B-roll → initial cut → final cut. There's a three-stage approval chain (assigned producer → adviser → executive producers), deadlines, extension requests, and late penalties.
- **Video review**: Frame-accurate comments on uploaded cuts, version history, and needs-changes / approve flows. Uploads are resumable and served from a self-hosted NAS ("InFocus Drive"), with an H.264 proxy for camera originals.
- **Grades**: Check-in, livestream, participation, and final-cut scores that release per stage. There's a Grade Editor for producers and a gradebook for students.
- **The Show**: Master calendar, anchor and cast rotation, show-manager rotation, and a publishing queue that auto-assigns finished packages to upcoming shows, schedules YouTube uploads, and posts them to infocusnews.tv.
- **Automatic editing**: A studio Mac running [InFocus Editor](https://github.com/neelsatyavolu/infocus-editor) cuts each recorded show. Producers watch the edit on the Editing tab, then approve and schedule it or send it back with notes.
- **Teleprompter**: Script builder with AI reformatting, Auto follow (tracks the anchor's voice with speech recognition in Chrome), voice commands, and a kiosk mode for the studio Mac.
- **Meetings**: Private video meetings for producers on their own `meet.` host, with notes taken on InFocus Drive.
- **Portal assistant**: A chat assistant (NVIDIA NIM, with free OpenRouter models as fallback) that answers from `docs/knowledge/` and looks up groups and grades with role-gated tools.
- **Also included**: Announcements, class board (posted to Slack three times a week), group messages, equipment checkout with passkeys, a shared password vault, web push and email notifications, InFocus Wrapped (a semester recap), the API behind the InFocus Portal iPhone app, and hourly database backups.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Prisma + Postgres · Tailwind + shadcn/ui · Inngest (background jobs) · Resend (email) · Web Push · Vitest. Deployed on Cloudflare Workers with OpenNext.

## Getting started

Requires Node 22+ and a Postgres database.

```bash
npm install
# create .env with the variables in docs/ENVIRONMENT.md
npm run db:push            # create the schema
npm run dev
```

Only `DATABASE_URL`, `APP_AUTH_SECRET`, and Google OAuth are needed to sign in. Every integration (Drive/NAS, the AI assistant, Slack, YouTube, R2 backups, web push, meetings) is optional and switches off when its variables are unset. See [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md).

Staff identities live in env vars, not in the code:

| Variable | Purpose |
|---|---|
| `PLATFORM_SUPER_ADMIN_EMAIL` | Technical super admin (role assignment, View as) |
| `PACKAGE_ADVISER_EMAIL` | The class adviser: Stage 2 approval, with the same admin powers as super admin |
| `VIEW_AS_LIMITED_ACTORS` | Optional `actor=target\|target;actor2=target` grants for limited View as |
| `HUB_MAINTENANCE_BYPASS_EMAILS` | Optional comma-separated emails that skip maintenance mode |

## Development

| Task | Command |
|---|---|
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests | `npm run test` |
| Build | `npm run build` |
| Cloudflare build | `npm run cf:build` |

Pushes to `master` deploy to Cloudflare Workers through [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml). The build runs from a clean checkout because the OpenNext build embeds any local `.env` values into the Worker bundle.

Class rules (roles, approval chain, grading, extensions) are in [`docs/class-rules-2026-27.md`](docs/class-rules-2026-27.md). The product documentation used by the assistant is in [`docs/knowledge/`](docs/knowledge/README.md).

## Privacy & analytics

The site uses cookieless page-view counters:

- **n3el analytics**: a small script from `analytics.n3el.dev`, run by the developer. It sends only the hostname, the page path (query strings removed, IDs replaced, only the first two path segments kept), and the referring site. It sets no cookies, stores no IP addresses, and sends no names, emails, grades, or content.
- **Vercel Analytics and Speed Insights**: page views and performance metrics, collected by Vercel. These load only when the site is built on Vercel, so the Cloudflare deployment does not use them.

None of them load on guest review links (`/g/…`), meeting pages (`/meet/…`, `/meet-scribe`), or the Meetings host.

None of them set cookies or identify visitors, so there is nothing to opt out of per account.

## Security

Please report vulnerabilities privately. See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
