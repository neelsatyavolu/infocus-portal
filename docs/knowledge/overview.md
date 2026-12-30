# Overview

InFocus Portal is the student broadcast production site for **InFocus News** (Palo Alto High School). It is not InFocus Drive (NAS file storage), and it is not a general video-review service.

**Product name:** InFocus Portal (browser tab, PWA, sign-in, emails). Do not rename the show or Drive.

## Who it is for

- **Students / reporters**: package work, grades, livestreams, announcements, calendar.
- **Associate producers**: assigned packages in Groups, Package Cycle (view), Members notes, publishing queue, The Show, shared Passwords.
- **Executive producers**: all Groups, Grade Editor (with its Participation tab), Admin people, calendar cast.
- **Adviser**: same platform-admin powers as super admin; stage 2 of package approval only.
- **Super admin**: technical owner; can View as any user.
- **Appointed managers** (equipment, livestream, website, social media): students producers pick to run one tool. See `roles.md` and `managers.md`.

## Main hosts

| Host | App |
|---|---|
| `infocusportal.com` | Portal (packages, calendar, admin, …) |
| `grades.infocusportal.com` | Student grades |
| `teleprompter.infocusportal.com` | Teleprompter |
| `drive.infocusportal.com` | InFocus Drive (separate app) |
| `equipment.infocusportal.com` | Equipment checkout, requests, and manage |

One sign-in covers Portal, grades, teleprompter, and equipment manage (shared session cookie). Sign in with Google or an emailed code. Checkout and requests stay public.

## Privacy and analytics

Page views are counted without cookies by Vercel Analytics and by n3el analytics (`analytics.n3el.dev`, run by the developer). Vercel Speed Insights also measures how fast pages load. n3el analytics gets only the site, page path (no query, IDs removed) and referring site. No names, emails, grades, IP addresses or content. n3el analytics skips guest review links (`/g/...`).

## What Portal is not

- Adding a person in Admin (**Add person** at the top of Admin → Overview or People) does not put them on a package roster. Use Package Cycle for that.
- Uploading a Final Cut does not put the package on air. A producer must **Send to queue**, or click **Don't queue** to keep it off the queue on purpose.
- Members (`/members`, **People** in the sidebar) is producer notes, not the account list. Accounts live in Admin → People.
- The Portal assistant (✱, a round button in the bottom-right corner, or in the top bar on phones and tablets) is for everyone signed in. It reads `docs/knowledge/`. Reporters do not get producer lookups; associates do not get grades.
