# Navigation

Portal chrome follows the device's light or dark setting (Settings → Appearance & playback → Theme can pin Light or Dark). Sidebar depends on role. On phones and tablets under 1024px, a tab bar sits at the bottom of the screen: Dashboard (or Packages, or Home for executives), then up to three of My package, Groups, The Show, Calendar and Grades (whichever you have, in that order), and **More**, which opens the full sidebar. The ✱ button sits just above it. The iPhone app keeps its own navigation instead.

Sidebar category headings use compact spacing, with 0.675rem above each heading.

## Top bar

- The InFocus logo (in the sidebar; on phones and tablets, at the left of the top bar) goes to the dashboard.
- Breadcrumbs (for example, workspace / project / video) show on pages two or more levels deep; each is a link back up. Top-level pages show none, since the page title says where you are. When the trail is too long (often on phones), it scrolls sideways.
- **Search…** (a magnifier icon on phones; or ⌘K on a Mac, Ctrl+K on Windows) opens a command palette. Type a page name and press Enter to jump to any page you can open.
- **Account menu** (your picture, top right): your name and email, **View as…** (super admin, the adviser, and anyone with a limited View as grant; see `accounts-and-admin.md`), **Passwords** (associate producers and up, or anyone an exec shared a login with; see `passwords.md`), and **Sign out**.
- While viewing as someone, your picture in the top bar gets an amber ring, and a notice at the top of each page offers **Switch user** and **Stop viewing**.

## Sidebar, top to bottom

Tabs with no note are shown to everyone signed in.

**Top**

- Dashboard (students), Packages (associate producers) or Home (executive producers, the adviser and super admin; see dashboard-and-review.md)
- My package: reporters, and any producer (associate, executive, or super admin) who is on a package roster. Opens the stage you are working on (the latest unlocked one) and shows the total unread feedback on this cycle's package.
- Extension Requests (`/extension-requests`): reporters (students), to ask for more time and answer their group's requests. They see only requests for their own groups. A number shows how many are waiting on you.
- Grades (`/grades`): reporters and associate producers. Hidden for executive producers, the adviser, and super admin.
- Calendar: Master Calendar, with **Cycle Dates** (`/package-cycles`: stage dates for each cycle) as a tab in the top bar

**Producing** (associate producers and up)

- Groups, Package Cycle (roster)
- People: Members
- Meetings (opens `meet.infocusportal.com`). Calls open full screen at `meet.infocusportal.com/<id>` (see `meetings.md`)
- Extension Requests: the producers' approval queue (students have their own link in the top group and in the stage bar). A number shows how many requests are waiting on you.
- Coverage (`/coverage`): the Coverage Map, which campus groups InFocus has covered and which are gaps (`coverage.md`). Producers only.
- Grade Editor: executive producers, the adviser, and super admin. Participation is a tab inside it.

**Class**

- Announcements, with **Submitted** (everyone can read; associate producers and up can delete; executive producers and super admin can invite outside viewers) and **PA** (assigned announcers and producers can edit) as tabs in the top bar
- Ideas (`/ideas`: story ideas from Bay Area news and events, new every 2 days; see `ideas.md`)
- Managers (opens **Manager tools**, one row per manager area: equipment, livestream, website, social media; see `managers.md`)
- Class Board (`/class-board`): the classroom screen (see Other routes below)
- Applications (opens `applications.infocusportal.com`: leadership applications, see `applications.md`)
- Leaderboard (`/thanksgiving`): only while the Thanksgiving theme is on, in a year with a contest (the year of the close set in Admin; the dates below are 2026's, the defaults), until the winner is revealed (8:00 AM Fri, Nov 6, 2026). After that the link, the page, the Class Board top five, the leaderboard popup, the countdown strip, Cheat review and the Slack posts are gone; the leaves, pies and turkeys stay for the rest of November. A winner still picking a group for the prize (or an exec picking for them) can still open `/thanksgiving` for just that. In a year with no contest none of it runs. While it ran: the class Thanksgiving leaderboard: everyone's leaves caught, golden leaves, pies eaten, wishbones snapped, giant turkey sightings and pardoned turkeys this year, most points first. Every catch is one point; a golden leaf (rare, about one falling leaf in 150, and it falls faster) is five. **Harvest hour** is one hour picked in secret sometime between 4 and 8 PM Pacific on Thursday, Nov 5: every catch made during it counts double, shown in a **Bonus** column. Nobody is told the time ahead; when it starts, a strip under the top bar says **Harvest hour · Everything counts double** with a countdown, and a toast pops up. In the last hour before the close the same strip counts down to 11:59 PM with your own points. Next to each name, ▲ or ▼ shows how many places they moved since 24 hours ago (**New** if they weren't on the board then), and above the board a line tells you how far you are from first (or your lead). Until the board goes dark the top five are also posted as a picture to Slack #announcements every three hours (midnight, 6 AM, 9 AM, noon, 3, 6 and 9 PM Pacific; no 3 AM post); the last one is 9 PM Thursday. Whoever is first at 11:59 PM Pacific on Thursday, Nov 5, 2026 wins 2 extension days for their Cycle 2 package group; if their group already turned in its Final Cut, they give the days to a Cycle 2 group still working (see extensions.md). The last hour is blind: from 11:00 PM until the winner is revealed at 8:00 AM Friday, Nov 6, students see only their own points (no board, no places, no Class Board top five, no Slack standings), and the top bar's countdown shows your points instead. Only the super admin still sees the board then; execs and the adviser see only their own points, and the Cheat review table is hidden from them until the reveal. At 8:00 AM Friday the winner was announced in Slack #announcements with the top five as they stood at the close. The board keeps counting afterwards. Cheat checks: only real clicks count (not a script clicking the page or posting to the server), and each catch is checked for a human reaction time, click speed and per-minute, per-hour and per-day limits. Catches that fail don't count. A catch the browser sends twice (it retries a save it thought failed) is logged as "sent twice" and doesn't count against anyone. Going over a limit is a cooldown, not a ban: those catches just don't count until the minute, hour or day rolls over. An account with several catches no person could make (too-fast reactions or clicks, a script), clicks or reaction times spaced like a script, or nearly every leaf caught the instant it appears at the top of the window (an autoclicker's pattern), is flagged as **Disqualified**: it moves under the ranked players with a Disqualified tag and its totals struck through, unranked, and can't win until an exec clears it. Flagged people see a note on the page and can keep playing. Executive producers, the adviser and super admin see a **Cheat review** table under the board (rejected catches by reason, and a Flag / Clear button for each person). Every catch is logged with its time, for charts of the board over time.
- Leaderboard (`/christmas`): the same link, while the Christmas theme is on, from the opening set in Admin (2026: Nov 28) until the Christmas winner is revealed (8:00 AM Sat, Dec 12, 2026); it replaces the Thanksgiving link. The class Christmas leaderboard: everyone's presents caught (golden ones too), gingerbread men caught, cocoa sipped and shooting stars caught this season, most points first. Every catch is one point; a shooting star is five, and more shooting stars breaks a tie on points. Presents from a sleigh called by typing s-a-n-t-a, and the g-i-f-t present rain, never count. Catches count only in the season (Nov 28 through Jan 1, Pacific), so a super admin's preview never scores. The board also counts catches from the InFocus Portal iPhone app, credited to whoever is really signed in. Counts a browser kept before the board existed don't carry over. Whoever is first at 11:59 PM Pacific on Friday, Dec 11, 2026 wins 1 pre-approved extension day for their package group in the cycle running then (worked out from the cycle dates; see extensions.md). The last hour is blind exactly as at Thanksgiving: from 11:00 PM until the reveal at 8:00 AM Saturday, Dec 12, everyone but the super admin sees only their own points, and a strip under the top bar counts down to 11:59 PM with your points. There is no harvest hour. Executive producers, the adviser and super admin set each contest's opening (Christmas), close, dark hour, reveal, prize days, prize cycle and harvest hour window (Thanksgiving) in Admin, so next year's contests run by changing the dates; the 2026 values are the defaults. The ▲/▼ moves, the line saying how far you are from first, the once-per-browser popup (right after the Christmas welcome for a new browser), the Class Board top five, the Cheat review table and the same cheat checks all work as on `/thanksgiving`. The top five are posted to Slack #announcements every 3 days at noon Pacific (Dec 1, 4, 7 and 10); at 8:00 AM Saturday the winner is announced there with the top five as they stood at the close. The board keeps counting afterwards. After the reveal the link, page, popup and countdown are gone, except for a winner still picking a group for the prize (or an exec picking for them).

**Production**

- The Show (associate producers and up), with **Publishing Queue** as a tab in the top bar.
- Livestream Tracker (everyone).

**Tools**

- InFocus Drive (opens `drive.infocusportal.com` in a new tab)
- Teleprompter (opens `teleprompter.infocusportal.com`)

**Pinned at the bottom of the sidebar:** Admin Dashboard (executive producers, the adviser, and super admin), then Settings (everyone). Your name, **Passwords** and **Sign out** are in the account menu in the top bar.

**Tabs at the top of a page.** Pages that share one sidebar link show tabs across the top (for example Master Calendar | Cycle Dates). The sidebar link stays lit on every tab.

**The stage bar.** Every package page (Cycle guide, Brainstorming, A-roll/B-roll, Initial Cut, Final Cut, Extension Requests) opens with a bar across the top: one segment per stage with its number, its status (an icon and a word), its name, and a count of unread feedback on this cycle's package (earlier cycles never count). A green dot on a stage means its status changed (approved, revisions, a new review stage) since you last opened it in this browser. Each stage's top rule turns solid green once it is done; the page you are on has a green tint and underline. Later stages are visible but disabled until the previous stage unlocks. On the right: **Cycle guide** (`/information`) and, for students, **Extension requests** (icons only on narrower screens). On phones the four stages fill one row with short stage names and only the status icon (the unread count and green dot sit beside the stage number), and **Cycle guide** and **Extension requests** sit in a small row just under it.

**Sidebar statuses.** A small mark on the right of a sidebar item says something needs you or changed (screen readers hear it in words). Counts line up in one column:

- **My package**: unread feedback on this cycle's package. A second line names the stage with one tag when there is something to act on: **Revisions**, **Extension** (a student has an extension request to answer), or **Due today** / **Due tomorrow** / **Due Thu** when the stage closes within 72 hours and is still open.
- **Groups** (executive producers, the adviser, and super admin): for executives and super admin, Initial Cuts at Stage 3 that you have not approved yet; for the adviser, groups that need you (Stage 2).
- **Extension Requests**: requests waiting on you.
- **Meetings** (producers): a red **Live** tag while a meeting you can see is live.
- **Grade Editor** (executive producers, the adviser, and super admin): participation changes waiting for approval (not your own).
- **Livestream Tracker** (producers and livestream managers): livestream sign-up requests waiting.
- **Grades**: a green dot when a grade was released since you last opened Grades.
- **Admin Dashboard**: access requests waiting.

On the narrow icon sidebar (project and group stage pages), a dot on the icon stands for any of these, and hovering says what. On phones, tab icons carry the count or dot, and **More** gets a dot when something outside the tab bar changed.

## Portal assistant

Everyone signed in gets a green ✱ in the bottom-right of Portal. It opens a floating popup (a full-screen sheet on phones) with **Assistant** (chatbot) and **Messages** (group and direct chat). Unread messages show on the ✱. Ask “where is Groups?” (or another tab or package) and a **Take me there** card can open that page. Reporters cannot look up grades or producer-only surfaces. Associates cannot look up grades. Bare video review and the Class Board hide it so it does not cover the screen.

## Other routes

| Route | Who |
|---|---|
| `/` | Public home page. **Open InFocus Portal** goes to the dashboard (sign-in first if needed) |
| `/information` | **Cycle guide**: cycle rules for students (also in the stage bar) |
| `/projects/.../review` | Media review (producers / project members) |
| `/grade-editor` | Executives, adviser, super admin |
| `/class-board` | In the sidebar under **Class** as **Class Board**. Anyone signed in, or a classroom screen unlocked with the Class Board PIN. Shows the current cycle, livestreams, and calendar |
| `/master-calendar` **Anchors & PA** (in the header's ⋯ menu) | Executives, adviser, super admin |
| `/live` | Livestream dashboard. Anyone signed in, or signed-out crew with the livestream PIN (see `livestreams.md`) |
| `/equipment` | Equipment checkout (also `equipment.infocusportal.com`) |
| `/submit-announcement` | Public form, no Portal login |
| `/announcements/shared` | Submitted announcements for invited viewers, opened from an invite link |
| `/g/[token]` | Guest review link |
| `/privacy` | Public privacy policy for Portal and the InFocus apps, no login. Linked in the footer of every public page |
| `/support` | Public help page for Portal and the InFocus apps, no login. Linked in the footer of every public page |

## Pages you land on

| Route | When |
|---|---|
| `/sign-in` | Not signed in. After sign-in you go back to the page you asked for, or the dashboard |
| `/onboarding` | First sign-in, until you finish it (see `notifications.md`) |
| `/access-denied` | Your email is not on Portal (request access here), or you opened a producer-only page like `/passwords` |
| `/maintenance` | Only while maintenance mode is on. Students are sent here; associate producers and up keep full access. Shows the expected return date and a **Sign out** button. It is off right now |

Old addresses that forward: `/workspaces` → `/dashboard`, `/extensions` → `/extension-requests`, `/activity` → `/settings`. `/workflow` and `/security` are leftover pages from an older design. Nothing in Portal links to them, and they need sign-in.

**Temporarily paused (September 21, 2026):** The associate producer feedback form is disabled until the user requests re-enabling it. The Give feedback button is hidden and its API rejects new submissions. Existing responses remain available to authorized viewers. When enabled, student stages (Brainstorming, A-roll/B-roll, Initial Cut, Final Cut) have **Give feedback** beside the Refresh icon button in the page header. The popup accepts shared anonymous feedback about the assigned associate for current or previous roster cycles. Only executive producers and super admin see saved group responses in Groups → Associates → Feedback; advisers and associates cannot read them.
