# iPhone apps

InFocus has two iPhone apps, both on the App Store: **InFocus Portal** (class members) and **InFocus News** (everyone).

The infocusportal.com homepage has a **Get the apps** section (both iPhone apps and InFocus for Mac) with App Store buttons for both iPhone apps (`IPHONE_APPS_RELEASED` in `src/lib/app-links.ts`).

The privacy policy for both apps and the Portal is the public page `/privacy` (https://infocusportal.com/privacy), linked from the App Store listings.

## InFocus Portal (for class members)

A native iPhone app for the Portal (bundle `com.infocuspaly.portal`), with the same access rules as the website. The tabs depend on your role: **Home** · **Packages** (students) or **Groups** (producers) · **Calendar** · **Messages** · **More**.

- **Home:** what's due next with a countdown, your package this cycle, your grade snapshot and recent activity (`GET /api/app/home`).
- **Packages:** your cycle's stages. Upload A-roll/B-roll, Initial Cut and Final Cut from Photos or Files straight to InFocus Drive, watch cuts, and read and post feedback. Brainstorming takes the doc link and proof-of-contact images.
- **Groups:** the same tiles, pills and visibility as the website. Review a stage, then Approve (with optional feedback) or Send back with a note.
- **Calendar:** agenda and month views of the Master Calendar with your own jobs marked, day details, and The Show's upcoming cast. Producers edit days natively (anchors and PA with Randomize, show manager, show director, Spirit Week crews, notes) under the same pick rules as the website; the month menu has Anchors & PA counts (execs), Sync to Google Doc and Wipe anchors. **Announcements** shows the Slack #announcements feed, like the website.
- **Messages:** package group chats and direct messages, with unread counts on the tab.
- **More:** Grades (overall, packages, participation by week, livestream hours, portfolio), Extensions (request, agree as a teammate, approve or deny as a producer), PA script (read; the week's announcers and producers edit), Package cycles (dates and winners), Equipment, Livestreams, **Teleprompter** (scripts, editing and the full-screen prompter), Settings, and every other Portal page. Producers also get **Producer tools**: Meetings (join, upcoming and past meetings with their notes), Package Cycles (roster editing as the website allows), Publishing Queue (move, remove, add, past shows, YouTube status, managers), Grade Editor (execs: cycle grades, check-ins, publishing, totals, missing, participation entry and approvals) and Submitted announcements (sections, copy, delete, invite viewers).

A few tools still open the matching Portal page inside the app: Final Cut grading, timecoded review, whole-show upload, package pills inside calendar cells, CSV export and the equipment kiosk.

- **Sign in with your school account.** The app opens a browser sheet to approve Portal (`/app-sign-in`), the same hand-off as InFocus for Mac. Google doesn't allow its sign-in inside apps, which is why it uses a sheet.
- **Notifications.** After the first sign-in the app asks to send notifications. You then get an iPhone notification for every email Portal sends you, under the same rules as the Mac app (see `notifications.md`). Tapping one opens its page in the app. Settings → Notifications → **iPhone app notifications** shows the status and has **Send test**.
- **Sign out** stops notifications on that iPhone.
- **While the Portal is closed** to students (`/maintenance`), the app shows the same notice and reopening time. The words and the time come from the Portal (`HUB_CLOSED_NOTICE` in `src/lib/portal-closure.ts`), and the app checks again by itself when the time comes, when it is opened and with **Check again**, so closing or reopening never needs an app release. Versions before 1.8.1 show a plainer message.

Portal pages opened inside the app show without the website's sidebar, header, bottom tab bar, tabs at the top of a page and package stage bar (the app sets the `infocus_embedded` cookie). Links outside Portal open in a browser sheet. The source is in the `infocus-drive` repo, `ios/`.

### App Review account

Apple's reviewers can't use a school account, so Portal has one demo account for them, set only in the server environment (`APP_REVIEW_EMAIL`, `APP_REVIEW_CODE`; see `docs/ENVIRONMENT.md`). It signs in with **Sign in with email** on the sign-in page, entering the fixed code from the App Store Connect review notes instead of a mailed one. The usual code limits still apply.

The account is walled off from the class:

- It sees only its own workspace, **App Review Sample**: one sample project with drawn mockups and a few comments, all fictional. It never sees InFocus News or any workspace open to all members.
- Its menu is **Dashboard** and **Settings**. Every other page sends it back to its dashboard, and every other API answers 403 (checked in `middleware.ts`). It has no assistant or messages.
- It is a reviewer in that workspace, so it can comment but can't upload or create projects.
- It never appears in any people list: rosters, pickers, Members, gradebooks, cast and anchor randomizers, counts.
- In Settings it can turn on iPhone notifications and send itself a test notification.

Set it up once with `npx tsx scripts/seed-app-review.ts` (with `APP_REVIEW_EMAIL` and the production database URL in the environment). `--remove` deletes the account and its workspace. Remove the account before unsetting `APP_REVIEW_EMAIL`: once the email is unset, it is no longer hidden from people lists.

## InFocus (for everyone)

The public app (bundle `com.infocuspaly.news`, App Store name "InFocus News"). No account is needed.

- **Home:** the latest show with the announcements read on it, the latest stories, and a banner when InFocus is live.
- **Shows:** every show by season, from the InFocus News YouTube playlists. A show's page plays it and lists its announcements. The list comes from the show's teleprompter **A2** bulletin, and only once the show is public on YouTube.
- **Stories:** every infocusnews.tv story, by category, with search and **Save for later**.
- **Live:** streams on now, upcoming public livestreams (Livestream tracker events marked **Public**, plus scheduled YouTube streams), and recent replays.
- **Submit an announcement:** the same form as `/submit-announcement` (see `announcements.md`).
- **Alerts:** optional notifications for new shows, new stories and streams going live, each toggled in Settings.

The app reads `GET /api/public/shows`, `/api/public/shows/{date}/announcements` and `/api/public/live`, which need no sign-in. The source is in the `infocus-news-app` repo.

### Public website player

The infocusnews.tv homepage embeds `/api/public/live/embed` from the Portal. It uses these same public feeds: the latest show is the default, and an active public YouTube livestream replaces it with a **LIVE NOW** heading. Live streams autoplay muted when selected (browsers usually block autoplay with sound); ordinary shows remain click-to-play. Scheduled streams and ended replays do not take over. While the page is visible, the player checks live status every minute and shows every five minutes; feed caching can add a short delay. When a successful live check finds no active stream, the player returns to the latest show without a manual WordPress edit. The embed needs no sign-in and exposes no YouTube credentials.

The homepage embed nameplate has a 4px InFocus Green (`#0B6E3E`) strip, to match the section titles on infocusnews.tv. The embed has its own stylesheet (`src/lib/homepage-player.ts`), so a seasonal change on the news site has to be made, and undone, there too.

## Seasonal themes

Both iPhone apps (the InFocus Portal app and the public InFocus app) ask the Portal which seasonal themes exist: `GET /api/public/seasons`, no sign-in, cached five minutes. It lists Halloween (Oct 15–31), Thanksgiving (Nov 1–30) and Christmas (Nov 28 – Dec 27) as inclusive month-day windows, checked in the phone's own time, with Christmas first when two overlap. An app shows a season only when the Portal lists it, keeps the last answer for when it's offline, and has its own switch to turn each season off. In the Portal app, signed-in catches count toward the same totals as the web: Christmas catches go to the Christmas leaderboard (`/api/christmas`), Halloween catches to your synced pumpkin and candy counts (`/api/halloween`). From version 1.6.1 the Portal app shows the season's lights, snow and visitors on every tab and screen; during Christmas a presents-and-treats counter sits at the top right of each tab, with your totals from every device (web and phone), and tapping it opens the Christmas leaderboard. Its Settings → Appearance has the same holiday switches as the web, except Sleigh bells (the app has no sounds): Christmas (with your presents and treats caught), Falling snow, Visitors (the lights and snow stay) and Holiday extras (hides every season's visitors, decorations, welcome and giant turkey but keeps the colors).
