# Ideas

Route: `/ideas` (**More** → Class → **Ideas**). Everyone signed in sees the same page: reporters, associate producers, executive producers, the adviser, and super admin.

Ideas is a list of suggested story ideas to help a group decide what to pitch. It does not replace pitching, and nothing on it is assigned to anyone. Pitching and approval still happen in class and on Groups (see `groups-and-review.md` and `student-work.md`).

## What you see

- A new set of about 12 ideas every 2 days. The page header shows the set's date, how many ideas it has, and how many local stories they came from, with a tag: **Latest** on the newest set or **Past set** on an older one. On your first visit after a new set arrives, the tag reads **New** instead of **Latest**. Portal remembers which sets you have seen separately on each browser, so the same set can show **New** again on another device.
- The header also says how often sets arrive. A short note under it, above the ideas, says each idea is a starting point for your pitch and that the ideas are written by AI.
- Ideas are grouped the same way packages are pitched: **News**, **Feature**, and **Commentary**, each with its number of ideas. Choose a category on the left to jump to that group. On smaller screens, the category links sit above the title.
- Each idea has a title, a short pitch, a **Paly angle** (how it connects to students and who you might interview), and **Based on** links to the news stories or event listings it came from. Links open the original site in a new tab.
- When InFocus's recent political stories mostly centered one side's concerns (Coverage → Political lean → Story choice reads Lopsided), one idea in each set is a **balance** idea: a concern, event, group or viewpoint more often raised on the other side that touches Paly, Palo Alto or teenagers. It says **Balance** and is meant to be reported straight, with people who hold that view explaining it in their own words, not as advocacy.
- A few ideas in each set are about **coverage gaps**: campus groups InFocus hasn't covered in months, from the producers' Coverage Map (`coverage.md`). These say **Coverage gap** and name the group ("InFocus hasn't covered Water polo in a while") instead of, or as well as, **Based on** links.
- **Past ideas** is a menu in the page header that lists every set by date, grouped by month. Pick a date to read that set. The newest is marked **Latest**. The ‹ and › arrows beside it step to the older or newer set. On a phone the menu and arrows sit at the top of the page, above the ideas.
- A link to a date with no set shows **No ideas for that date**, with a **Show latest ideas** button.

## Where the ideas come from

Portal reads public news and event feeds from around the Bay Area: Palo Alto and the Peninsula, the South Bay, San Francisco, the East Bay, region-wide outlets, and events listings. It only reads headlines and short summaries from the last 3 days, never full articles. An AI model (gpt-oss-120b on Cloudflare Workers AI) then suggests stories a student crew could localize.

- The ideas are written by AI, so details can be wrong. Open the linked stories and check the facts before you pitch.
- The links always point to real stories Portal read. The AI cannot add its own links.
- Before writing, the AI also gets up to 8 coverage gaps (campus groups with no story in 4 or more months, in-season sports only) and is asked to write about 3 of the ideas about them, without inventing facts about the group.
- The AI is told to skip graphic violence, sexual content, and crime stories about private people or minors.
- Nobody can edit, hide, or request ideas from the page (execs can only pause or resume new sets), and no one is notified when a new set arrives. The **New** tag on the page is the only sign.

## When new ideas arrive

Once a day in the afternoon (4:30pm Pacific in daylight time, 3:30pm in standard time) Portal checks whether the newest set is at least 2 days old. If it is, it writes a new one. If a run fails (for example most news sites were unreachable), there is no new set that day and Portal tries again the next afternoon.

Executive producers, the adviser and super admin see a **Pause ideas** button in the page header. While it is paused, the daily check writes no new sets (past sets stay readable), the header says **New ideas paused** instead of how often sets arrive, and the button reads **Resume ideas**. Resuming starts the normal 2-day schedule again at the next daily check.

## For admins

- The source list is fixed in code (`src/lib/idea-feeds.ts`). To add or remove a source, ask whoever maintains Portal.
- Ideas shares Cloudflare's free daily AI allowance with Meetings notes (see `meetings.md`). Writing a set takes one AI request, capped at about 660 neurons out of 10,000 a day. Portal makes at most one request a day (normally one every 2 days) and never retries a failed one the same day. It runs just before the allowance resets, so it does not take from the evening's meetings.
- If the Workers AI token is missing (`docs/ENVIRONMENT.md`), no ideas are written and the page says there are none yet.
