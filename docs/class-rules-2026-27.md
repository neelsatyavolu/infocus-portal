# InFocus 2026–27 Rules — Implementation Reference

Canonical summary of the rules the app enforces, derived from the *InFocus Master Document 2026-27*. When the document and this file disagree, the document wins — update this file to match.

## Producer roles

`PlatformRole` (`prisma/schema.prisma`):

| Role | Weight | Notes |
|---|---|---|
| `SUPER_ADMIN` | 3 | Hidden technical tier, hardcoded to `PLATFORM_SUPER_ADMIN_EMAIL`. Can assign roles and View as any user. |
| `EXECUTIVE_PRODUCER` | 2 | Heads of Operations & Production, Personnel & Staff, Creative & Content. |
| `ADVISER` | 2 | De facto super admin for platform administration (role assignment, View as, danger zone). Distinct in the approval chain. |
| `ASSOCIATE_PRODUCER` | 1 | Assigned packages in Groups. Not given a News / Feature / Commentary category on Producer Team. |

`isExecutiveProducer()` deliberately **excludes** `ADVISER`: the adviser satisfies stage 2 of the approval chain and never stage 3. `isPlatformSuperAdmin()` includes `ADVISER`. Student `/grades` is hidden for EP, adviser, and super admin. See `src/lib/platform-admin.ts`.

## Package cycles

Stages, in order — no stage may be skipped:

1. Package Pitching
2. Brainstorming & Proof of Contact
3. A-roll/B-roll
4. Initial Cut (approving a stage sends the latest cut to the next stage. Needs revisions keeps the package at that stage: the group uploads a new version and the same stage reviews it again. After sending it back, the reviewer can still use **Approve anyway** to send the latest version on)
5. Final Cut

Cycle count is configurable in `/admin` or via **Edit cycles** on `/package-cycles` (default 3, `ProgramSetting.cyclesPerSemester`). Stage dates live on `/package-cycles` (the **Cycle Dates** tab under Calendar).

Regular reporters complete **3 packages in semester 1** and **4 in semester 2**. Associate producers complete **2 in semester 1** and **3 in semester 2**. Requirements cap at how many cycles exist that semester. An AP who skips a cycle is not zeroed unless they still cannot meet the quota after remaining finals have passed. Extra packages they join can replace a weaker counted cycle. Executives can instead pick exactly which cycles count for an associate (Grade Editor → Total grade, the button beside their name); a picked cycle with no approved Final Cut is 0 after its deadline.

When an associate is a **member** of a package group, they get the student package pages (the stage bar: Brainstorming, A-roll/B-roll, Initial Cut, Final Cut) and work that package as a student. Producer review stays on Groups.

Cycles **1–3** are semester 1. **Stored cycle 4+ is semester 2 only**, shown as Cycle 1–3. Semester 2's cycles appear only after an admin resets semester 1 (Admin → Danger zone), which is allowed after S1's last turn-in day. Executives can finalize a semester's grades in the Grade Editor (saves each student's final grade with the portfolio counted as 100% and locks all grade edits); the reset keeps the saved grades 14 days for the Grade Editor and students' Home, then deletes them.

Seeded dates (`prisma/seed-cycles-2026-27.ts`): Cycle 1 and Cycle 3 only. **Cycle 2 is deliberately unseeded** — the master document lists its A-roll (Sep 16) and initial cut (Sep 21) before its own pitching date (Oct 2), which appears to be a typo for October. Enter those by hand.

Categories are `NEWS`, `FEATURE`, `COMMENTARY`. Package Cycle flags members who were in the same group last cycle.

## Approval chain

`src/lib/package-approval.ts`, `src/server/package-approval-service.ts`.

```
DRAFT → ASSOCIATE_REVIEW → ADVISER_REVIEW → EXECUTIVE_REVIEW → APPROVED
```

**Approval is anchored to the package (`PackageProgressRow`), not to a media
item.** The chain spans three artifacts — stage 1 and stage
2 review the initial cut, stage 3 the final cut — so keying it to one file
would split a single package's approval across two records and leave the final
cut's chain stuck at `DRAFT`.

### How students upload

- **Last turn-in day** — set per semester in Admin → School years (2026–27 S1: **December 13, 11:59:59 PM Pacific**). After it, members cannot start stage uploads or change brainstorm material until the S2 first show (`src/lib/work-turn-in.ts`); an upload already started may finish.
- **Reopen turn-in for one package** — while turn-in is closed, Admin → Overview → **Reopen turn-in** lets the adviser or super admin reopen one package for 12 h, 24 h, 48 h, 3 days, 7 days or until a chosen time (at most 30 days; `PackageProgressRow.turnInReopenedUntil`). That group can upload and change brainstorm material until then; **End now** closes it early. A rejected package can't be reopened.
- **Rejected packages** — an executive producer, the adviser or the super admin can **Reject** a package on Groups (`PackageProgressRow.rejectedAt`). It leaves every pending list, members can't upload, and each member's Final Cut becomes 0/50. Un-reject clears the mark but leaves the 0s for re-grading.
- **Initial Cut folder** — one media item per package. `v1` is the first initial cut;
  each revision after producer or adviser feedback adds a version.
  Using versions here keeps that feedback threaded across revisions.
- **Final Cut folder** — a separate media item. Its title is the package
  headline students must enter when they upload the Final Cut
  (`src/lib/package-headline.ts`).
- The progress row links both via `initialCutMediaItemId` and
  `finalCutMediaItemId`, and owns the approval chain.

Gates enforced in the service layer:

- `submitForReview()` requires `initialCutMediaItemId` — a package cannot enter
  the chain with nothing uploaded.
- Executive approval reviews the latest Initial Cut. Final Cut uploads only
  after `APPROVED`.

Sign-offs record `mediaItemId` so it is clear which cut each reviewer saw.
`/api/media/[mediaId]/package-approval` reverse-looks-up the package from a cut;
`/api/package-progress/[rowId]/approval` acts on the package directly.

- **Stage 1** — only the producer **assigned to the package group** on Package Cycle. That can be an associate (`assignedProducerUserId`) or an executive / super-admin (`assignedExecutiveProducerUserId`). An assigned EP or super-admin greenlights Stage 1 the same way an assigned AP does (typical when the usual AP is a student on that package). Other executives cannot skip this stage. If nobody is assigned, fall back to the associate who owns the package's category. A package with no category yet is open to any associate producer. Students keep revising until that assigned producer greenlights. Execs (including the adviser) assign one producer on `/package-progress` (roster: topic, members, assigned producer). Assignable EPs are `EXECUTIVE_PRODUCER` plus `SUPER_ADMIN`. Assigned EP is not a substitute for Stage 3: two distinct executive sign-offs are still required. `/groups` shows every package to EPs, the adviser, and super-admin; associates only see assigned groups (or their category when unassigned). Initial/final cut flags stay wired to media uploads; manual toggles set `initialCutManual` / `finalCutManual`.
- **Stage 2** — only the adviser (`PACKAGE_ADVISER_EMAIL`). Executives cannot advance this stage. Exception: while **Admin → Package Cycles → Skip Stage 2** is on (super admin or adviser only), Stage 1 approval sends a package straight to Stage 3, and turning it on moves every package waiting at Stage 2 to Stage 3 (executives are emailed). Turning it off moves nothing back (`src/server/skip-adviser-review.ts`).
- **Stage 3** — **two** distinct executive producers; **three** when `controversial` is set. The same executive cannot sign off twice. Stage 3 reviews the latest Initial Cut. `APPROVED` unlocks Final Cut; it does not mean airable.
- A denial keeps the package at the stage that denied it; the next upload is reviewed by that same stage. A Stage 3 denial clears earlier executive sign-offs, so the new version needs two fresh executive approvals.
- Nothing airs until a producer clicks **Send to queue**. `canPublish()` is no longer tied to approval.
- Social media bypasses the chain and is approved by the Head of Creative & Content.

## Grading

`src/lib/grading.ts`. Weighted **55 / 35 / 10**:

| Category | Weight | Composition |
|---|---|---|
| Packages | 55% | 50 pts per cycle final cut + 20 pts per cycle check-ins + 40 pts livestream credit (5 per hour × 8 hours) |
| Participation | 35% | 50 pts/week — 10 on Mondays (PA), 20 on Tue/Thu class days; Wed/Fri shows none; holidays 0; Mondays with no class (no Monday schedule that week) 0. First gradeable day is **Tuesday, August 18, 2026** (`FIRST_PARTICIPATION_DATE`). Earlier class days stay on the master calendar but do not count. Participation is entered in the Grade Editor’s **Participation** tab (`/grade-editor?view=participation`): executive producers, the adviser and super admin only; associate producers can neither see nor approve it. Full marks post immediately. A score below that day’s max needs another executive producer (not the person who entered it) to approve — the adviser can approve. Pending docked scores stay off the student gradebook. The adviser and other executive producers are emailed when a request is waiting. |
| Portfolio | 10% | Final portfolio out of 100; assumed 100 until a grader marks it |

**Null means ungraded and is excluded from both sides of the ratio; `0` means
graded and earned nothing.** This applies to every component — per-cycle final
cuts, per-cycle check-ins, and livestream credit. The portfolio is the exception:
unmarked, it counts as 100/100. A category whose
`possible` is 0 is dropped entirely and the remaining weights renormalise.

Conflating the two silently punishes students for cycles that have not happened
and work producers have not marked yet. Each check-in counts once that stage's
deadline has passed; a final cut counts once it has been graded.

**Deadline time:** every cycle date closes at **11:59 PM Pacific** on that day, not
midnight UTC (`src/lib/deadlines.ts`). One-off exception: the 2026-27 cycle 1 Final
Cut (due Sep 29) closed at **2 AM Pacific on Sep 30**, because students were moved to
cycle 2 early; uploads before then count as turned in on Sep 29.

`buildGradeSummary()` returns `percentage: null` and `letter: null` when nothing
is gradeable — a day-one student has no grade, not a 0% F.

**Check-ins**: the final cut is *not* a check-in. Four check-ins (pitching, proof of contact, a-roll/b-roll, initial cut) × 5 points = 20 per cycle. After a stage deadline, PoC and Initial Cut receive 5 points for submission and 0 for missing work. **A-roll/B-roll requires producer approval**: submitted work awaiting review or needing revisions receives 0/5 until approved. Pitching has no upload, so the producer mark is the credit signal. Approval still counts if the student submitted and a producer later marked the stage complete. Later stages stay ungraded until their own deadline. An approved extension moves every check-in deadline for each covered student by that student's granted days (`cycleCheckInDates(cycle, approvedExtensionDaysFor(row, userId))`). Students submit three proof-of-contact images and a brainstorm Google Doc on `/brainstorming`. The assigned producer still reviews that material on `/groups`; approval advances the workflow but is not required for the check-in grade after the deadline.

Executive producers and the adviser can override each check-in with 0–5 points in the Grade Editor cycle tabs. Overrides affect official grades after the stage deadline; choosing Automatic restores automatic scoring. Grade Editor also supports explicit Ungraded and Exempt states for each check-in and Final Cut. Both exclude earned and possible points, even after deadlines; zero remains a graded zero. In typed score fields, `-` means ungraded and `\` means exempt.

**Livestreams** are tracked natively at `/livestreams` (schedule, completion, sign-ups). Full credit is **8 completed hours per semester** (5 pts/hour → 40 pts). Partial scales linearly: 4h = 20 pts. Hours come from attendees on `COMPLETED` events in the current semester window (S1 Aug 13–Dec 18, S2 Jan 5–Jun 3). Appointed livestream managers are graded on managed livestreams instead: 10 pts per `COMPLETED` event they manage (event hours > 0), capped at 4 events = 40 pts. The Completion roster hides execs only (EP, adviser, super admin); associate producers are listed and still need livestream credit. Producers and appointed livestream managers edit the tracker; all members can view the schedule. All signed-in members, including producers, can request sign-ups except appointed livestream managers (even if they are also producers).

Livestream points count as soon as a student meets the requirement (8 hours, or 4 managed livestreams for appointed managers). Everyone else stays ungraded and excluded from totals until **two weeks before the semester ends, at midnight Pacific** (S1: December 4; S2: May 20), when their points post whether or not they finished. Completed hours remain visible in Grade Editor and student grade views. A semester with no completed events remains ungraded. A producer can set a student's livestream score by hand in the Grade Editor (Total view); it replaces the hours-based score for that semester and may exceed 40 (the extra counts).

## Revisions

`src/lib/package-revisions.ts`.

- After the effective deadline (final cut date + approved extension), a package with no final cut that cleared all three stages is **0/50**.
- Once that cut is submitted, **every executive producer** scores **each member** of the group: **quality out of 25** and **effort out of 25** (50 total). A member's official score is the average of the executives' totals, rounded to the nearest tenth. Associate producers do not grade. Late 20%/30% is a separate turn-in penalty, applied per member. On the Final Cut tab an executive producer can replace a member's automatic penalty with 5/10/15/20/30% (`PackageProgressMember.latePenaltyPercent`, null = automatic). This recomputes an already graded member's official score.
- Scores entered before Sept 26, 2026 as one group score out of 50 stay as they were. EPs can re-score those groups per member.
- Revisions are per member. After the first graded final cut, if **any member** scores **below 75%**, the group can upload one second revision. Members below 75% are re-scored, capped at **37/50**; members at 75% or above keep their grade. The late penalty still applies and is not removed by the second revision.
- Separately, an executive producer, the adviser or the super admin can reopen a submitted Final Cut (**Allow resubmit**, `PackageProgressRow.finalCutResubmitAllowed`). The group's next upload becomes a new version of the same cut: the original turn-in date still counts for lateness, existing scores and revision count stay, and no 75% cap applies. The upload clears the flag. When the below-75% second revision applies, it takes precedence.

## Extensions

`src/lib/package-extensions.ts`. The 14-day allowance pool is **abolished**.

- Request-only. A request covers the **entire package group** (the `PackageProgressRow` the
  student is on for that cycle). Every group member must agree before producers can act.
  Any member disagreement denies the request.
- Then **two distinct producer approvals** are required. Any single producer denial blocks it.
- The first approving producer sets the grant: days (0.1–30 with one decimal place, may differ from the request) and which
  group members it covers (`grantedDays`, `grantedUserIds`; empty = whole group). The second
  approval accepts those terms as-is.
- On approval, the group’s package progress `extension` flag is set. Deadlines and late penalties
  use each member’s own granted days (`approvedExtensionDaysFor`); uncovered members get none.
- Extensions **stack**: a member's days are the sum of every approved grant that covers them
  (8 days, then 3 more = 11), never just the longest one. Leaderboard prize grants are stored as
  the prize days alone for the same reason.
- Decimal days add exact hours to the 11:59 PM Pacific close (1.5 days = 11:59 AM two days later;
  `effectiveDeadline` leaves the offset and `deadlineClosesAt` adds it). Turn-in dates are whole
  days, so on the day a decimal extension closes the Final Cut upload time decides lateness.
- Execs (EP, adviser, super admin) may also grant an extension directly (`producerGranted`):
  no member agreement, the granting exec's approval counts as the first, and a second exec
  outside the group must approve. Other execs are emailed on creation.
- Every decided request or grant sends one email with all recipients in To. Approved goes to the
  covered students; denied goes to the covered students (the whole group unless the terms name
  members) with the denial reason. Execs can resend it with **Email group** on `/extension-requests`.
- A grant that covers only some members is private to them: uncovered students don't see it on
  `/extension-requests`, the Class Board (which shows whole-group grants only, `groupWideExtension`),
  or assistant lookups, and get no email.
- Past the extension deadline → **20%** reduction.
- More than **14 days** past → **30%**, and a second revision cannot repair it.

The pool is gone from the code too: nothing shows or charges extension days against a bank (`/extensions` redirects to `/extension-requests`). The old `PackageGrade` columns (`freeExtensionDays`, `extensionDaysApplied`, `extensionExempt`) stay in the schema; `src/lib/extensions.ts` now holds only date, late-day and admin-email helpers.

## Weekly schedule (2026–27)

| Day | Activity |
|---|---|
| **Monday** | PA announcements (short period) |
| **Tuesday** | Class |
| **Wednesday** | Show day (broadcast) |
| **Thursday** | Class |
| **Friday** | Show day (broadcast) |

Holidays / staff days cancel all activity (seeded from the PAUSD 2026–27 calendar in
`src/lib/school-schedule.ts`; overridable via `SchoolCalendarDay` / Admin). Days may
be switched around holidays with schedule overrides (`PA` / `SHOW` / `NONE` / `HOLIDAY`).
Finals weeks (Monday to Friday of any week with a finals day) have no shows, no PA, and no
participation points. They are read from Paly's bell schedule each day, not typed in.
Participation grades start **August 18, 2026** — August days before that remain
on the master calendar but are not scored. Show days stay Wednesday and Friday
starting **Friday, September 4, 2026** (`FIRST_SHOW_DATE`); earlier Wed/Fri are
class days, not air dates. Participation is scored on Tuesday and Thursday class meetings.

Subdomains:

- `grades.infocusportal.com` — student grade dashboard (Overview: packages, participation, livestream and portfolio; Gradebook with what-if)
- Grade Editor **Student** tab — producers open one reporter's Schoology-style All Grades table (same grouping as the student Gradebook; what-if does not save)
- `teleprompter.infocusportal.com` — teleprompter app
- `infocusportal.com` — main packages app

## Anchors and the show

`src/show-roles/lib/anchors.js`. Shows run **Wednesday and Friday**.

- Every show has two **Anchors** slots. Producers pick names on the master calendar or The Show, or press **Randomize** to fill both. There are no volunteer or random weeks; randomizing is a choice on any show.
- Randomize never picks someone who already anchored that month. A producer can still pick them by hand.
- Monday PA announcers are randomly drawn from people who are not anchoring that month.
- Randomize pulls from registered users who are not advisers, executive producers, or super-admin. EPs and super-admin can be picked by hand on the dropdowns but are never chosen by Randomize. Unique first names; full name if two people share a first name.
- The Show / show-roles generator loads the same registered-user roster. Generate Roles and role repick skip EPs, advisers, and super-admin; those people stay available in the manual picker.
- Generator cooldown covers the previous two saved shows before the selected date. Crew roles, anchoring, and show-manager duty by an associate producer all count; backup roles do not. Member recency uses the same assignments and counts shows, not days.
- Each show has one **show manager**. Default is a rotation through executive producers (including super-admin) and associate producers, first-name order from the first air date. Producers can override a date on The Show or the master calendar; later automatic days restart from the next person in the pool so the following show is not a duplicate. **Use rotation** / **Auto** clears the override. The adviser is not in the pool. The resolved name is on SHOW cells and in the Google Doc (SM).
- People assigned to that week’s PA are excluded from random anchors for both shows that week (Wednesday and Friday). Same people do not PA and anchor in the same week.
- Dropping an anchor slot requires **48 hours** notice (`hasSufficientAnchorNotice`, counted to 12:00 AM Pacific on the show day). Drop / swap requests go through producers (`src/server/anchor-slot-requests.ts`); later requests are recorded as late notice.
- Executives (and the adviser / super admin) can open **Anchors & PA** on the master calendar to see how many times each person has been assigned to anchor or PA.

`/api/show-roles/anchor-suggestion` returns read-only guidance for the master calendar. `/api/show-roles/show-manager` saves a per-show manager override. The publishing queue auto-assigns a package to the next upcoming show that has none yet. Producers can drag packages onto a show (max 2). Automatic assignment never stacks two packages on the same show.

## Known gaps

- Equipment kit manifests, return checklists, and damage reports are not built; `EquipmentItem.retailValueCents` exists to back the missing-item invoice but nothing consumes it yet.
- AI-use attestation and conflict-of-interest disclosure fields are not built.
- No voting/decision module (deliberately out of scope).
