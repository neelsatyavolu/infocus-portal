# Coverage Map

Route: `/coverage` (sidebar → Producing → **Coverage**). Associate producers, executive producers, the adviser and super admin can open it. Reporters can't; they see the gaps through the Ideas page instead (`ideas.md`).

The Coverage Map answers "what are we missing?". It files every InFocus story under 78 groups Paly and its community actually have (each varsity team, Paly Theatre, Robotics, the district budget, Caltrain crossings, heritage months, and so on) and shows which haven't had a story in months, and which of those have something happening now.

The group list was researched in November 2026 from palyathletics.com, the 2026–27 course catalog, Paly Theatre, the student publications, PAUSD and the City of Palo Alto. Each group knows the months it is active (a team's season, Robotics' build and competition season) and this school year's dated moments (A Wrinkle in Time in November, Play-in-a-Day on Dec 19, AP exams May 3–14).

## What you see

- **The map.** Groups sit under seven areas, campus first and sports last: School and district, Clubs and student life, Academics, Arts and media, Palo Alto and the Bay Area, Nation and world, and Sports. Inside each area, groups with something happening now come first, then gaps, then the rest. Groups that are quiet until later in the year (mostly teams out of season) fold under **Later in the year** at the bottom of their area; select it to show them. Each group is one row with a square per month, August to June. A darker green square means more stories that month (1, 2, or 3 or more). A square with a green outline has a package **in the works** (on the Package Cycle roster but not aired yet). Lighter squares are months the group isn't active, such as a team's off season. Dashed squares are months still ahead. The row ends with the number of stories this school year and how long ago the group was last covered.
- **This year / All years** in the page header switches the squares from months to school years, going back to the oldest story on infocusnews.tv (2021).
- **Gaps to pitch.** A list beside the map (above it on phones) of groups with no aired story in 4 or more months and nothing in the works. Each says why it matters now ("Now: Play-in-a-Day (Dec 19)", "In season now", "Jan: Winter Rally"). Groups with something happening this month come first, then ones with something in the next two months, then year-round groups, each most overdue first. A group that's quiet until later (a team out of season) stays off the list and says when it picks up on the map ("Season starts in Feb").
- Select a group (on the map or in the gap list) to open it: how many stories it had this year and in all, when it was last covered, this year's calendar for it (the next two months marked **Soon**), story starters, the teams, clubs or programs it includes, and its stories, newest first, with links to infocusnews.tv or YouTube.

## Where the data comes from

- **infocusnews.tv:** every published post, except the daily bulletins and full-show episodes.
- **YouTube:** every public video and past livestream on the InFocus channel (back to 2016), except full-show episodes and bulletins. About two thirds of the archive, including game livestreams and many standalone packages, was never posted to infocusnews.tv. A video that is also a package or a website post (same title) counts once.
- **Portal packages:** every Package Cycle and Publishing Queue package with a topic, this year's included. A package counts as covered once its show date has passed or its YouTube upload is published; until then it is in the works. A package that was also posted to infocusnews.tv counts once.
- An AI model (Nemotron 3 Ultra on NVIDIA's hosted API) reads each story's title, topic and anchor toss and picks 1 to 3 groups from a fixed list. It only reads titles, never the videos, so a few stories may be filed under the wrong group. The list of groups is fixed in code (`src/lib/coverage-groups.ts`).

## When it updates

Every afternoon (2:30pm Pacific in standard time, 3:30pm in daylight time) Portal copies new and changed stories and files the new ones. That is an hour before the Ideas run, so each new Ideas set gets fresh gaps. The page header shows when the map was last updated.

## How it feeds Ideas

Each Ideas run gets the first 8 gaps on the list, with why each matters now and two story starters, and is asked to write about 3 of its ideas about them, using only those dates and angles. Those ideas say **Coverage gap** on the Ideas page.

## For admins

- The tagger needs `NVIDIA_API_KEY` (`docs/ENVIRONMENT.md`). Without it, stories are still copied but not filed, and the map says how many are still being filed.
- infocusnews.tv is read through InFocus Drive, the same way stories are posted (`publishing-queue.md`).
- Changing the group list (`COVERAGE_TAXONOMY_VERSION` in `src/lib/coverage-groups.ts`) files every story again on the next run.
- The calendar is for one school year (`COVERAGE_CALENDAR_YEAR`). Each August, update the dated moments and story starters (new fall play, new results) in `src/lib/coverage-groups.ts`.
