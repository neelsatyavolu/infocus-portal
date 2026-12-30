# Coverage Map

Route: `/coverage` (sidebar → Producing → **Coverage**). Associate producers, executive producers, the adviser and super admin can open it. Reporters can't; they see the gaps through the Ideas page instead (`ideas.md`).

The Coverage Map answers "what are we missing?". It files every InFocus story under 78 groups Paly and its community actually have (each varsity team, Paly Theatre, Robotics, the district budget, Caltrain crossings, heritage months, and so on) and shows which haven't had a story in months, and which of those have something happening now.

The group list was researched in November 2026 from palyathletics.com, the 2026–27 course catalog, Paly Theatre, the student publications, PAUSD and the City of Palo Alto. Each group knows the months it is active (a team's season, Robotics' build and competition season) and this school year's dated moments (A Wrinkle in Time in November, Play-in-a-Day on Dec 19, AP exams May 3–14).

## What you see

- **The map.** Groups sit under seven areas, campus first and sports last: School and district, Clubs and student life, Academics, Arts and media, Palo Alto and the Bay Area, Nation and world, and Sports. Inside each area, groups with something happening now come first, then gaps, then the rest. Groups that are quiet until later in the year (mostly teams out of season) fold under **Later in the year** at the bottom of their area; select it to show them. Each group is one row with a square per month, August to June. A darker green square means more stories that month (1, 2, or 3 or more). A square with a green outline has a package **in the works** (on the Package Cycle roster but not aired yet). Lighter squares are months the group isn't active, such as a team's off season. Dashed squares are months still ahead. The row ends with the number of stories this school year and how long ago the group was last covered.
- **This year / All years** in the page header switches the squares from months to school years, going back to the oldest story on infocusnews.tv (2021).
- **Gaps to pitch.** A list beside the map (above it on phones) of groups with no aired story in 4 or more months and nothing in the works. Each says why it matters now ("Now: Play-in-a-Day (Dec 19)", "In season now", "Jan: Winter Rally"). Groups with something happening this month come first, then ones with something in the next two months, then year-round groups, each most overdue first. A group that's quiet until later (a team out of season) stays off the list and says when it picks up on the map ("Season starts in Feb").
- Select a group on the map or in the gap list to open a full-page view. It shows story counts, when the group was last covered, this year's calendar for it (the next two months marked **Soon**), story starters, the teams, clubs or programs it includes, and its stories, newest first, with links to infocusnews.tv or YouTube. **Back to map** or Esc returns to your place on the map.

## Where the data comes from

- **infocusnews.tv:** every published post, except the daily bulletins and full-show episodes.
- **YouTube:** every public video and past livestream on the InFocus channel (back to 2016), except full-show episodes, bulletins and Shorts (hashtag titles; they are re-cuts of a package). About two thirds of the archive, including game livestreams and many standalone packages, was never posted to infocusnews.tv. A video that is also a package or a website post (same title) counts once.
- **Portal packages:** every Package Cycle and Publishing Queue package with a topic, this year's included. A package counts as covered once its show date has passed or its YouTube upload is published; until then it is in the works. A package that was also posted to infocusnews.tv counts once.
- An AI model (Nemotron 3 Ultra on NVIDIA's hosted API) reads each story's title, topic and anchor toss and picks 1 to 3 groups from a fixed list. It only reads titles, never the videos, so a few stories may be filed under the wrong group. The list of groups is fixed in code (`src/lib/coverage-groups.ts`).

## When it updates

Every afternoon (2:30pm Pacific in standard time, 3:30pm in daylight time) Portal copies new and changed stories and files the new ones. That is an hour before the Ideas run, so each new Ideas set gets fresh gaps. The page header shows when the map was last updated.

## How it feeds Ideas

Each Ideas run gets the first 8 gaps on the list, with why each matters now and two story starters, and is asked to write about 3 of its ideas about them, using only those dates and angles. Those ideas say **Coverage gap** on the Ideas page.

## For admins

- The tagger needs `NVIDIA_API_KEY` (`docs/ENVIRONMENT.md`). Without it, stories are still copied but not filed, and the map says how many are still being filed.
- infocusnews.tv is read through InFocus Drive, the same way stories are posted (`publishing-queue.md`). YouTube captions for the lean check also come through Drive (`/api/service/youtube/transcript/<id>`, using `DRIVE_SERVICE_TOKEN`).
- The lean rubric is versioned (`LEAN_RUBRIC_VERSION` in `src/lib/coverage-lean-prompts.ts`); changing a prompt re-reads every story on the next check.
- Changing the group list (`COVERAGE_TAXONOMY_VERSION` in `src/lib/coverage-groups.ts`) files every story again on the next run.
- The calendar is labeled with the current school year (from Admin → Configuration's school years). Its moments are by month and repeat each year. Each August, update the dated moments and story starters (new fall play, new results) in `src/lib/coverage-groups.ts`.

## Political lean

Executive producers, the adviser and super admin can switch between **Map** and **Political lean** from the left menu on wide screens or the tabs at the top on smaller ones (`/coverage?tab=lean`). Associate producers and students don't. It is a newsroom self-check, run on demand with **Run check**, never automatically.

It rates InFocus the way AllSides rates news outlets, on AllSides' scale from −6 (left) to +6 (right) with five bands: Left, Lean Left, Center, Lean Right, Right.

- **What it reads:** every aired story from the past two school years. An AI model (Nemotron on NVIDIA) sorts each by title into no political issue, a local civic issue (school, district or city with no national party split), or a partisan issue (one where elected Democrats and Republicans take opposite sides). Every story that isn't clearly apolitical (partisan and local civic ones) and every commentary or editorial is then read in full from its YouTube captions, which InFocus Drive downloads on the NAS. The full reading decides the final category: the title screen alone misses some political stories.
- **How a story is scored:** three scores from −2 to +2, whether the story argues a side, loaded words in InFocus's own narration (what interviewees say doesn't count), and whether its sources lean one way. Their sum is the story's lean. Interviewing the people taking part in an event (marchers at a march, a campaign's organizers) is event coverage, not one-sided sourcing, and stating scientific consensus or official figures isn't loaded language. Because sourcing has no quote to check, one-sided sourcing alone moves a story at most one point (Lean, never Left or Right). Partisan stories are read three times and the middle reading is kept. Any quote the model gives is checked word for word against the transcript; made-up quotes are dropped, and a score left without a quote falls to 0.
- **News and Commentary** are scored separately and show how the stories spread on the same scale (how many lean left, are center, lean right), since an average of a few left stories and many center ones reads as Lean Left, like a paper's news and opinion pages, each with a 90% range and a confidence: fewer than 5 partisan pieces is **Not rated**; Medium is the highest until a student panel checks the model. Stories with no partisan issue never count toward a score, so a sports-heavy year doesn't read as "very Center".
- **Story choice** is the third card: whose concerns each political story's topic put front and center (a cause mainly championed on the left such as protests against immigration enforcement or climate action; one mainly championed on the right such as border security, crime, gun rights, parental rights or free speech on campus; a contest between both; or no side's agenda). It is AllSides' "bias by story choice" and never moves the lean scores. It reads **Lopsided** when at least 4 political stories centered a side's concern and 75% of them centered the same side, **Balanced** otherwise, and **Not rated** below 4. While it is lopsided, each Ideas set includes one balance idea (`ideas.md`). Dramatic wording that neither side owns ("pressure is mounting") is a sensationalism craft note, not a lean.
- **Also on the tab:** what the coverage was about (by area, with how much was political; topic choice is shown, never scored), issues where only one side was quoted, every partisan story with its scores and the quotes behind them (timestamps open the video at that moment), and craft notes such as opinion stated as fact or sensationalism, which are separate from lean.
- **Timing:** the first check reads every political story and takes about half an hour; you can leave the page. Later checks reuse saved readings and transcripts and only read new or changed stories. One check runs at a time.
- Center doesn't mean unbiased, and this isn't for grading reporters: it reports at the story and newsroom level.
