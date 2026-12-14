# Meetings

Private video meetings for producers, with notes written on the InFocus Drive.

## Where meetings live

- Meetings have their own address: **meet.infocusportal.com**. The Meetings tab is at the top (`meet.infocusportal.com`), the InFocus Producer Meeting at **meet.infocusportal.com/producers**, and each meeting at `meet.infocusportal.com/<meeting id>`.
- Copy link, calendar invites and link previews all use these addresses. Old `infocusportal.com/meet/…` and `/meetings` links still work: they move to the meet address.
- The InFocus Portal iPhone app keeps opening meetings inside the app, as before.
- **The Meetings tab:** **Schedule** and **Start now** sit in the header (execs also get **Start private meeting…** from the arrow next to Start now).
  - **Join now** (at the top) lists meetings you can join right now: live ones (with a **Live** tag), and scheduled ones that have opened to join (from 5 minutes before the start, with a **Starting** tag), which move up out of Upcoming. An open Agenda panel stays open when its meeting moves up.
  - **Upcoming** lists the next 3 weeks, oldest first. Each row shows its day ("Today", "Tomorrow", "Sun 18") and time, how long it is, when it opens to join ("Opens 9:10 PM"), and its **Agenda** button. **⋯** on a meeting has **Copy link** (one-off meetings), and for hosts **Move…** and **Cancel meeting…**.
  - **Past** lists the most recent meetings, newest first, each with its day and time, how long it was and how many attended; click one for its notes. It shows the 5 most recent. **Show older** (with how many are left) opens 10 more at a time (up to the last 30), and **Show fewer** collapses it again.
  - The **InFocus Producer Meeting** card shows when it meets, the next date and its stable link, with **Copy link** and **Calendar invites**. It says **On now** while one is on.
  - In a wide window, Past and the InFocus Producer Meeting card sit beside Upcoming. On a phone, a tablet or a narrower computer window, an **Upcoming | Past** switch shows one list at a time (the browser remembers which), and the InFocus Producer Meeting card sits below it.
- In the Portal sidebar, **Meetings** shows a **Live** tag while a meeting you can see is live.
- Signing in from a meet link brings you back to that meeting.

## Who

- **Producers only** (associate producers and up). Reporters without a producer role don't see Meetings.
- **Any producer** can start a meeting ("Start now") or schedule one.
- **Hosts:** executive producers, the adviser, super admin, and whoever started the meeting.

## Execs-only meetings

- Executive producers, the adviser, and super admin can schedule a meeting for **Execs only** (Schedule → Who can join → Execs only).
- Only executive producers, the adviser, and super admin can see it, join it, or read its notes and transcript. Other producers can't see that it exists.
- Every exec is a host. Reminders and "waiting to join" pushes go to execs only.
- Calendar invites go only to invite-list addresses linked to an exec.
- Who can join is set when the meeting is created and can't be changed later.

## Invite-only meetings

- Only executive producers, the adviser, and super admin can create an **invite-only** meeting ("Only people I choose"). They pick at least one producer to invite.
- Only the creator and the invited producers can see it, join it, or read its notes. Everyone else, including uninvited executives, can't see that it exists.
- **Hosts:** the creator and any invited executives.
- The creator or an invited executive can change who's invited while the meeting is scheduled or live. If someone is taken off the list during the call, they're removed and the encryption key changes.
- Reminders and "waiting to join" pushes go only to people on the meeting.
- The InFocus Producer Meeting is always open to every producer.

## Schedule

- The **InFocus Producer Meeting** repeats every Sunday, Monday and Wednesday at 9:15 PM Pacific for 60 minutes. The next 21 days are always listed. Producer meetings are the night before class, so they stop for breaks: after the InFocus period's final (Period 1 Final, Dec 15, 2026), every slot is cancelled until the night before the first class back (Mon, Jan 4, 2027, before class on Jan 5). The Portal reads the final and the first class back from Paly's bell schedule each day; those slots show as cancelled and are cancelled on Google Calendar too. A break slot an exec moved by hand is left alone. The breaks are listed under **Admin → School year → School calendar → InFocus class period**.
- Executive producers, the adviser and super admin can change the days, start time and length in **Admin** (the producer meeting settings). Sunday, Monday and Wednesday at 9:15 PM for 60 minutes is the default. After a change, upcoming meetings that nobody moved by hand follow it: ones on a day that stays move to the new time and length, ones on a dropped day are cancelled, cancelled ones on a day that was added back are scheduled again (not during a break), and the new days' meetings are created. A meeting someone moved by hand is left as it is. The InFocus Producer Meeting card shows the new schedule.
- A host can **move** or **cancel** one occurrence (**⋯** on the meeting → **Move…** or **Cancel meeting…**). A moved occurrence stays moved; a cancelled one stays cancelled.
- A live meeting can't be moved or cancelled. Use **End for everyone**.
- **Stable link:** `meet.infocusportal.com/producers` always opens the current InFocus Producer Meeting (the live one, otherwise the next one). Before it opens, the page says when it opens.
- **Reminders:** a push 15 minutes before and again 5 minutes before a meeting starts ("… starts in 15 minutes", "… starts in 5 minutes. Join now."). Tapping it opens the call, in the iPhone and Mac apps too. Everyone gets them for open meetings (or only the picked people, when some were picked); invite-only meetings remind only the people on them. A meeting scheduled less than 15 minutes ahead skips the 15-minute reminder. Moving a meeting sends the reminders again at the new time.

## Calendar invites

- Invites are **Google Calendar events** sent from the InFocus Google account. Guests get Google's own invite email, and Google keeps their calendars up to date when something changes. The Portal sends no `.ics` files.
- Executive producers, the adviser, and super admin keep the list of email addresses (Meetings → **Calendar invites** on the InFocus Producer Meeting card). Every producer can open it to see how many addresses get invites and whether invites are working ("Invites are sent from … via Google Calendar", or "Last sync failed: …").
- An address can be **linked to a producer**. Invite-only meetings only invite addresses linked to the people on them.
- **InFocus Producer Meeting:** one repeating event (Sunday, Monday and Wednesday, 9:15 PM Pacific), linking to `meet.infocusportal.com/producers`. Every address on the list is a guest.
- Adding an address makes it a guest of the repeating event and of every upcoming meeting it qualifies for. Removing it takes it off them, and Google sends that person a cancellation.
- When a host moves or cancels one occurrence, only that day changes in everyone's calendar.
- **Other scheduled meetings** (set more than 10 minutes ahead) get their own event, linking to `meet.infocusportal.com/<id>`. Open meetings invite every address; invite-only meetings invite only the linked addresses of the people on them. Moving or renaming updates it; cancelling deletes it (guests get a cancellation); adding or removing someone from an invite-only meeting updates its guests. "Start now" meetings get no event.
- Changes reach Google in the background (retried if Google is briefly unavailable). **Sync now** re-checks everything.
- **Only upcoming dates change.** Past meetings keep what they said at the time:
  - If the InFocus Producer Meeting's title, link or description changes after it has already met, the repeating event is split: the old one ends at the last past date, and a new one (with the new details and the same guests) starts at the next date. Moved or cancelled upcoming dates are applied to the new one. Guests get Google's update.
  - If the days, time or length change in Admin, Google Calendar follows the same way: once the series has met, the old repeating event ends now (dates already past stay as they were) and a new one starts at the next date on the new schedule, with the same guests. Before the first date, the event is changed in place. A hand-moved meeting on a day the series no longer meets stays in the Portal but has no Google Calendar date.
  - Before the first date, the event is updated in place.
  - Adding or removing a guest updates the repeating event in place. Google lists guests for the whole series, so a new guest also shows on past dates there, but nothing else about past dates changes.
  - A meeting whose date has passed (including a one-off that has ended) is never edited or deleted.
- If Google Calendar isn't connected, no invites go out at all.

### One-time setup (super admin or adviser)

1. In the Google Cloud project that has the Portal's Google sign-in (the one used for YouTube), enable the **Google Calendar API**.
2. Admin → **System** → **Integrations** → **Google Calendar** → **Connect Google Calendar**, and sign in as the InFocus Google account. Allow calendar access.
3. In Meetings → **Calendar invites** (on the InFocus Producer Meeting card), press **Sync now** once to create the repeating event for everyone already on the list. **Sync now** also updates existing events whose title or link changed (for example after the move to meet.infocusportal.com).

This is separate from Admin → System → Integrations → **YouTube channel** (**Reconnect YouTube**) and doesn't change it.

## Joining

- A scheduled meeting **opens 5 minutes before it starts**, for everyone (hosts too). Earlier, joining says when it opens ("This meeting opens at 9:10 PM."). A meeting that's already live can always be joined.
- Hosts go straight in. Everyone else **asks to join** and waits until a host lets them in.
- **In the iPhone app**, tapping **Join** (or a meeting reminder) skips the preview screen: you join straight away with your mic and camera off, then turn them on in the call. The app doesn't ask again each time for camera and microphone access (iOS asks once). Screens before or after the call (opens at, not let in, ended) have a **Close** button that returns to the app.
- **Quick access** (host setting): producers join without asking. Someone a host removed or turned away still has to ask a host, every time they join again during that meeting.
- Hosts get a push when someone is waiting (at most every 2 minutes per person).
- If you rejoin after being let in (refresh, another device), you go straight back in.
- When the call ends for you (ended, removed, or an error screen), your mic, camera and screen share turn off. Rejoining from that screen starts muted.
- If the speaker you picked is unplugged (USB or Bluetooth), sound switches to the computer's default output.
- **Voice isolation** (on by default; each device remembers if you turn it off, and every device was reset to on on Oct 6, 2026) switches to the noise filter only once it has fully loaded, so the first words after unmuting aren't cut off. On a slow device that can't load it within 5 seconds, the browser's own noise suppression keeps working.

## In the call

- **Top bar:** the meeting title (click it for **Meeting details**), a lock (the call is encrypted; not on a narrow phone, where it's in Meeting details), the time (computer only) and how long you've been in the call. On the right, small status tags show what's going on: **Reconnecting**, how many people are **waiting** to join (hosts), your hand's place in line or how many hands are up, **Presenting**, **Notes on** (the Drive Scribe is taking notes) and the connection (a signal icon; **Unstable**, **Poor** or **Checking** when it isn't good). Waiting and hand tags open People. A long meeting title shortens before any tag is hidden. Phones show fewer tags, but Notes and the connection always show, and **Reconnecting** appears in words over the top of the video.
- **Bottom bar (computer):** mic, camera, **Share**, hand, react, **More** and **Leave** in the middle; **People**, **Chat** and **Agenda** on the right, with counts (people in the call and, for hosts, how many are waiting; unread messages; agenda items left). Hover a button to see its keyboard shortcut; **More** lists them all (⌘D mic, ⌘E camera, ⌘⌥H hand, ⌘⌥C chat; Ctrl and Alt on Windows).
- **Phones:** six buttons at the bottom: mic, camera, hand, **Chat**, **More** and leave. More has reactions, People, Agenda, Share screen (where the phone can), Watch a package cut, Meeting details, Host settings (hosts), Audio and video settings, self view and the layout. With the phone on its side there's no top bar: the six buttons, the time in call and the status tags run down the right edge.
- **People, Chat and Agenda** are tabs in one panel (a full-screen sheet on phones), so you can switch between them without closing it. People lists who's **waiting to join** (hosts), **raised hands** in order, and everyone else **in the call**.
- **Meeting details** has the link (**Copy link**), who can join, the encryption note and **Copy debug info**. For hosts it also has **Host settings** (see Host controls).

## Sharing

- On a computer, **Share** opens a menu: **Share screen, window or tab**, or **Watch a package cut** (and **Grading session** in an execs-only meeting). Where the browser can't share a screen (an iPad), the button is **Watch a package cut** itself. On a phone, **Watch a package cut** is in the More menu (iPhones can't share their screen, but they can watch along).
- **Share sound** (on by default, remembered on this device) sends the tab's or screen's sound with your share. Your browser's own picker then has a "share audio" checkbox. Sound works best when you share a Chrome tab. Sharing the whole screen carries sound on Windows. A single window carries no sound, and Safari and Firefox don't share sound at all.

### Watch together

- Pick any group's Initial or Final Cut, any version, from any cycle: cycle tabs at the top (newest first), search by topic or member, filter to Initial or Final, pick a version and press **Watch** (or double-click the version). Approved versions have a check.
- Everyone's device plays the video itself, straight from the Drive at full quality, and the call keeps everyone at the same moment. It starts two seconds after you press Watch so every device has time to load.
- **Anyone in the call** can play, pause, scrub, pick a different cut or stop it for everyone. Others see a short note ("Paused by Sage at 1:02"). Volume, mute and full screen are just for you.
- While it plays, notes pause (see Notes).
- It takes the main stage like a screen share. It keeps going if the person who started it leaves, and it ends with the meeting.
- If your browser blocks sound until you tap (iPhone), the video still plays in sync without sound; tap **Tap for sound**.
- While it plays, the title bar and the controls (progress bar, play, volume) fade away so the picture is clear. Point at the video (or tap it on a phone or iPad) to bring them back; they stay up while it's paused.
- When an **Initial Cut** is on the main stage, a comment box sits under the player, the same one as on the review page. A comment is pinned to where the video is at the moment you send it and lands on that version's review page like any other comment (same rules: an associate producer who isn't on the package can't comment after Stage 1).
- Any producer can watch any group's cut here, the same as in Groups. The call itself only passes which version is playing and where; the title comes from the Portal.

### Grading session (execs-only meetings)

- In an **Execs only** meeting, **Share** has a third choice, **Grading session** (on a phone it's in the More menu). It lists every Final Cut, from any cycle, that at least one executive producer hasn't finished scoring: oldest cycle first, then roster order. Each row shows the cycle, the version, the members, how many execs are done, and whether you've scored it. The first one is picked; press **Start grading** (or pick another, or double-click one).
- Starting plays that package's newest Final Cut for everyone, the same as Watch together, and opens the **Grading** panel beside the video. In an execs-only meeting, any Final Cut that plays opens that panel, however it was started.
- The panel shows the package, then **Group feedback**, then **Member grades**, the same scoring card as the Final Cut tab in Groups. Each exec enters their own quality and effort scores for every member, with a rubric if they want one, and presses **Save my scores**. Who has finished shows under Graders.
- **Group feedback** is one note for the whole group, and anyone in the call can type it. Before grades are published it saves itself a moment after you stop typing, and the others see it within about two seconds. Students can't see it until grades are published. If two people type at the same time, the last save wins. Once grades are published, typing no longer saves itself: press **Save feedback**, because that changes what students see.
- **Publish grades** works the same as on the Final Cut tab. It's the filled button once every member has an official grade.
- **Previous** and **Next** at the bottom of the panel play the package before or after this one in the queue for everyone. A package everyone has finished leaves the queue, and Next still goes to the one after it. The count between the buttons opens the queue.
- The **Grading** button (desktop, beside People) or **Show grading** / **Hide grading** (phone More menu) opens and closes the panel. Closing it keeps scores you've typed but not saved. On a phone the panel covers the video, so it starts closed. In a window narrower than 1280px, the Grading panel and People / Chat / Agenda take turns: opening one closes the other.
- If someone moves to another package while you're mid-sentence in the feedback, what you typed is still saved to the package you were on. Scores you typed but didn't save are lost, so press **Save my scores** before pressing Next.
- Scores, feedback and publishing follow the same rules as the Final Cut tab: only executive producers enter scores, and locked semesters can't be changed.

## Host controls

- Admit, deny, admit all, mute, remove, lower hands, quick access, notes on/off, End for everyone.
- **Where:** letting people in, muting, removing and lowering hands are in the **People** tab (**Admit all**, **Lower all** and **Mute all** sit on their lists). **Quick access**, **Notes**, **Notes for execs only** (execs only) and **End for everyone** are under **Host settings** in **Meeting details** (More → Host settings goes straight there). **Leave** also offers **End meeting for everyone**.
- If someone is still in the lobby after you let them in, press **Admit** again: it re-sends the "come in". If the call can't be reached, Admit says so instead of looking like it worked.
- **Remove** takes the person out and changes the meeting's encryption key, so they can't read or hear anything after that. They can ask to join again.
- When the last person leaves, the meeting ends by itself after a minute (the minute covers a refresh or a dropped connection). Notes start processing then.
- **Picking it up again:** a meeting that ended because everyone left can be rejoined for 15 minutes (for example, everyone dropped at once). Joining starts it again with a new encryption key, and notes start a new part. **End for everyone** is final: that meeting can't be reopened. The InFocus Producer Meeting link opens such a just-ended meeting while it can still be picked up.
- A meeting left running far past its time (8 hours after its start) is ended automatically.
- **Long meetings:** your connection to the call is renewed in the background, so meetings can run as long as needed.

## When the host leaves

- If the last host leaves the call, someone still in it becomes host so people can still be let in: another executive producer first, otherwise whoever has been in the call longest. The Notes participant never becomes host.
- Pressing **Leave** hands host over at once. If a host's connection just drops, the call waits 20 seconds in case they're coming back (a refresh); if they return in time, nothing changes.
- The new host keeps host for the rest of the meeting (admit, deny, remove, mute, end for everyone, settings). If the original host comes back, both are hosts.

## Link previews

- Sharing a meeting link in iMessage, Slack, Discord, WhatsApp, LinkedIn or Telegram shows a preview card with the meeting's title, its date and time (Pacific) or "Happening now" while it's live, and the agenda items that aren't checked off yet (the first three, then "+N more"). `meet.infocusportal.com/producers` (and the old `/meet/producers` link) shows the next InFocus Producer Meeting.
- The card shows the title, time and agenda only, never who is invited or attending. Anyone the link reaches can see the agenda, so keep private details out of agenda lines. A cancelled meeting shows "Cancelled · <title>"; a link to a meeting that doesn't exist shows "InFocus meeting".
- Opening the link still needs an InFocus sign-in.

## Privacy

- Audio, video, screen share and chat are encrypted on each device. The video service only relays scrambled data.
- The key is given only to people a host let in, and it's deleted when the meeting ends.
- Agendas are not end-to-end encrypted: they're stored in the Portal like meeting titles (see Agenda).

## Agenda

- Every meeting has its own agenda, including each producer meeting (Sunday, Monday and Wednesday each get a fresh one). Any producer who can see the meeting can add, edit, reorder and check off items; invite-only and execs-only agendas stay hidden from everyone else.
- **Meetings tab:** the **Agenda** button on a meeting (it shows how many items there are) opens the editor in a side panel (a bottom sheet on phones), with the add box pinned at the bottom. Drag the handle to reorder (or focus a handle, press Space, move with the arrow keys, press Space again). Click an item to edit it; delete has an Undo.
- **In the call:** the **Agenda** button (next to Chat and People; in More on phones) shows how many items are left and opens the Agenda tab: "3 of 7 done", a progress bar, and checkboxes. Checking an item off updates everyone's panel right away and shows who checked it. Anyone can add a quick item at the end; **Edit agenda** opens the Meetings tab's agenda panel in a new tab.
- Once a meeting ends or is cancelled, its agenda is read-only.
- Agenda text is stored in the Portal like the meeting title. Unlike call audio, video and chat, it is **not** end-to-end encrypted.

## Notes

- **On by default.** A host can turn them off for a meeting.
- While notes are on, a **Notes** participant appears in the call. It records each speaker, and after the meeting the Drive writes a transcript and a summary (decisions, open questions, action items). Saying the meeting is adjourned ("meeting adjourned") ends the transcript: anything said after that is left out of the transcript and the summary. The transcriber is given everyone's Portal name and nickname, so names come out spelled the way the class spells them. Audio and transcription stay on the school's Drive. The recording is kept there for 14 days in case the notes need to be redone, then deleted. The summary is written by Cloudflare Workers AI from the transcript text; Cloudflare keeps none of it and doesn't train on it. If Workers AI can't be reached, a smaller model on the Drive writes it instead.
- Notes pause while a package cut plays in **Watch together** and while anyone shares their screen with sound, so the video's audio stays out of the transcript (anything said over it is left out too). They pick up again when the cut is paused, ends or stops, or the sound share stops. When a cut plays to the end, the call pauses it there by itself.
- **All producers** can read the summary and the full transcript on `/meetings/<id>`. For invite-only meetings, only the people on that meeting can.
- **Notes email:** when the notes are ready after a meeting ends, they're emailed with the summary and a link to the notes and transcript. The InFocus Producer Meeting's notes go to **every producer**, whether they came or not. Any other meeting's notes go only to the people who were in it (anyone removed doesn't get them). People who turned email off in Settings don't get it; a notification email set in Settings is used instead of the account email.
- **Notes for execs only:** executive producers, the adviser and super admin can turn on **Notes for execs only** under **Host settings** any time before the meeting ends. Then only they can read that meeting's summary and transcript, and the notes email goes only to them. Everyone else sees "Notes for this meeting are only for execs and the adviser." on the notes page. Other hosts (a meeting's creator, someone handed host) don't see this switch.
- If the notes can't start, the meeting carries on and the notes show as failed. The notes page says why (for example "could not join the meeting").
- **Notes in parts:** if the notes taker stops while people are still in the call (a crash, its time limit), a new part starts automatically (at most once every 10 minutes). Each finished part adds its summary under "Part 2", "Part 3" and so on, and the transcript shows every part in order. A part still recording never hides an earlier finished one.
- Notes that stay "processing" for 12 hours, or "recording" an hour after the meeting ended, are marked failed with the reason.

## Limits

- Use Chrome or Safari (including the iPhone and Mac apps). Firefox isn't supported yet.
- No recording, live captions, guests from outside the Portal, or breakout rooms.
- If the month's free video allowance is nearly used up, new meetings can't start and no one new can join a call in progress until next month. Calls already running carry on, and people in them can rejoin.

## Encryption limits

- Chat messages are tied to the sender, the meeting and the message. A message that doesn't match the person the room says sent it shows as "Couldn't verify this message".
- Audio and video frames are encrypted with the shared meeting key but are not tied to a sender. Anyone already in the meeting has that key, so in theory they could send media that appears under someone else's tile. People outside the meeting can't.
- Meeting pages (`/meet/…`, `/meet-scribe`) load no analytics.

## Debugging a call

When a call goes wrong ("we couldn't hear each other"), there is a record to look at afterwards.

- **What's logged:** the meeting room writes one line per event to Cloudflare Workers Logs: people connecting and leaving (with the close reason), who is host, tracks being shared, every audio/video connection request to Cloudflare (status and timing), limits being hit, rekeys and the meeting ending. Each browser in the call also reports a short connection summary every 10 seconds (connection state, network path, packets sent and received per person, audio level, decryption problems) and reports problems the moment they happen (connection failed, audio blocked, a retry, Leave pressed).
- **What's never logged:** names, emails, chat, the meeting key, room tickets, audio or video. People appear only by their internal id.
- **Reading the logs:** `npm run meetings:logs -- <meeting id or latest> [--since 2h] [--uid <id>] [--json]` prints a timeline and marks problems with `!!`. It needs `CLOUDFLARE_ACCOUNT_ID` and a Cloudflare API token with **Workers Observability: Edit** (see the top of `scripts/meetings-logs.ts`). For a live view: `npx wrangler tail infocus-meeting-room --format json`.
- **Copy debug info:** in a call, open **Meeting details** (click the meeting title, or More → Meeting details) and press **Copy debug info**. It copies the meeting id, your internal id, your browser, the app version and the last ~200 diagnostic entries, with no names or content, for pasting into a bug report.

