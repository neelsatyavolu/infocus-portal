# Coverage Map

Route: `/coverage` (sidebar → Producing → **Coverage**). Associate producers, executive producers, the adviser and super admin can open it. Reporters can't; they see the gaps through the Ideas page instead (`ideas.md`).

The Coverage Map answers "what are we missing?". It files every InFocus story under the campus groups it is about (football, theatre, ASB, PAUSD and the board, local businesses, and so on) and shows which groups haven't had a story in months.

## What you see

- **The map.** Groups sit under six areas: Sports, Arts and media, Clubs and student life, Academics, School and district, and Community. Each group is one row with a square per month, August to June. A darker green square means more stories that month (1, 2, or 3 or more). A square with a green outline has a package **in the works** (on the Package Cycle roster but not aired yet). Dashed squares are months still ahead. The row ends with the number of stories this school year and how long ago the group was last covered.
- **This year / All years** in the page header switches the squares from months to school years, going back to the oldest story on infocusnews.tv (2021).
- **Gaps to pitch.** A list beside the map (above it on phones) of groups with no aired story in 4 or more months and nothing in the works, never-covered groups first. Sports teams only count as gaps while they are in season; off-season teams say **Off season** on the map instead.
- Select a group (on the map or in the gap list) to open its stories, newest first, with links to infocusnews.tv or YouTube. It shows how many stories the group had this year and in all, and when it was last covered.

## Where the data comes from

- **infocusnews.tv:** every published post, except the daily bulletins and full-show episodes.
- **Portal packages:** every Package Cycle and Publishing Queue package with a topic, this year's included. A package counts as covered once its show date has passed or its YouTube upload is published; until then it is in the works. A package that was also posted to infocusnews.tv counts once.
- An AI model (Nemotron 3 Ultra on NVIDIA's hosted API) reads each story's title, topic and anchor toss and picks 1 to 3 groups from a fixed list. It only reads titles, never the videos, so a few stories may be filed under the wrong group. The list of groups is fixed in code (`src/lib/coverage-groups.ts`).

## When it updates

Every afternoon (2:30pm Pacific in standard time, 3:30pm in daylight time) Portal copies new and changed stories and files the new ones. That is an hour before the Ideas run, so each new Ideas set gets fresh gaps. The page header shows when the map was last updated.

## How it feeds Ideas

Each Ideas run gets the 8 most overdue in-season gaps and is asked to write about 3 of its ideas about them. Those ideas say **Coverage gap** on the Ideas page.

## For admins

- The tagger needs `NVIDIA_API_KEY` (`docs/ENVIRONMENT.md`). Without it, stories are still copied but not filed, and the map says how many are still being filed.
- infocusnews.tv is read through InFocus Drive, the same way stories are posted (`publishing-queue.md`).
- Changing the group list (`COVERAGE_TAXONOMY_VERSION` in `src/lib/coverage-groups.ts`) files every story again on the next run.
