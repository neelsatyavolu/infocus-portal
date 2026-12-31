# InFocus Design System — 2027

The visual language of InFocus, Palo Alto High School's student broadcast network: the logo, colors, type, shapes, motion, and every on-air graphic built from them. Use this to make anything new (a graphic, a thumbnail, a slide, a web page) look like it belongs.

**Where to look:**
- The idea and what changed: just below
- Brand basics (everyone): sections 1–5 and 9
- On-air graphics: sections 6–8
- Websites and apps: section 10
- Slides: section 11
- Documents, email, social, and posters: section 12
- Copy-paste tokens: section 13
- Moving the Portal over: section 14

On-air files live in `Show Resources/InFocus 2026 Package`. Their design source is `_Working Files/Graphics Source/graphics.html`.

> **Status (Dec 30, 2026):** this document describes the new look for software, social, email, documents, and the lower and dual thirds. **The other show graphics and the slides keep the 2026 look**: announcements, TV standby, Follow InFocus, intro, outro, virtual sets, and every deck theme. The lower and dual third templates (Premiere, Resolve, the automatic editor and the staff clips) were rebuilt to match on Dec 30, 2026. The Portal, its emails and Equipment moved to this look on Dec 30, 2026. Drive and Post Maker still use the previous look until each is rebuilt. The previous version is in this file's git history.

**Which rules apply**

| Making | Follow |
|---|---|
| Portal, Drive, websites, email, documents, social, thumbnails | The new rules in sections 2–5, then 10 or 12 |
| Lower thirds, dual thirds | The new rules in sections 2–5, with sizes in section 6 |
| Announcements, standby, Follow InFocus, intro, outro | Section 6 as written, plus "The 2026 broadcast style" in section 4 |
| Slides, posters, set TVs | Section 11 or 12 as written, plus "The 2026 broadcast style" in section 4 |

## The idea: focus

A camera picks one thing to be sharp and lets the rest fall back. InFocus graphics and screens do the same. The story, the person or the next task is the loudest thing in view, and everything around it is quiet: flat neutral planes, one typeface, few lines, and a small amount of green.

| Choice | InFocus |
|---|---|
| Seen first | On air, the person or footage. In the Portal, what needs you next. |
| Neutrals | Ink and Soft White, with a very faint green cast |
| Typeface | Lexend |
| Accent | InFocus Green. Section 2 lists what may use it. |
| Motif | The lens ring from the logo. It shows progress and loading. |
| Cards | Borderless planes, a small step lighter or darker than the page |
| Density | Medium in the Portal, high in Drive and editing tools, low on infocusnews.tv |
| Signature movement | The lens turns into focus when the mark appears |

### What stayed and what changed

| Stayed | Changed |
|---|---|
| The logo, every logo file and all logo rules | Square corners became one rounded outline per object |
| All show graphics except lower and dual thirds, and all slides | Lower and dual thirds only on air |
| Every brand hex: Ink, InFocus Green, Green on Dark, Record Red, Soft White, Mist | Main buttons are Ink or Soft White, and green is kept for a short list |
| Lexend, with Geist Mono for timecodes and codes | Sentence case everywhere: no caps labels, no wide tracking |
| The Ink tile, name plate and green role strip | The three read as one object, and the role is larger |
| The ±30° lens turn | One spring for movement in software, and one plain wipe for nameplates |
| Flat color: no gradients, shadows or glass | Borders and rules are mostly gone, and space does the separating |

---

## 1. Logo

### Anatomy
The wordmark is **infocus** in heavy, rounded geometric lowercase:

- **"in"** in InFocus Green, with the **red record dot** as the dot of the i.
- **"f"** and **"cus"** in Ink.
- The **"o" is the icon**: a green three-quarter ring (the lens barrel) around a six-blade camera aperture, with two ink **broadcast arcs** radiating from the top right.

The icon on its own (ring + aperture + arcs + red dot) is the mark for small and square spaces.

The icon carries the system: it sits in the Ink **tile** at the end of every nameplate, its **ring** shows progress and loading in software, the **red dot** means "live", and the **aperture** is the outro's closing move.

### Files (`01 Logos`)
| File | Use |
|---|---|
| `Wordmark/infocus-wordmark-color.png` | Default, on white or light backgrounds |
| `Wordmark/infocus-wordmark-white.png` | On dark footage or Ink (Soft White letters, green "in", red dot) |
| `Wordmark/infocus-wordmark-on-black.png` | Color wordmark pre-set on a black field |
| `Wordmark/infocus-wordmark-mono-black.png` / `-mono-white.png` | One-color uses (print, embossing, busy photos) |
| `Icon/infocus-icon-color.png` / `-white.png` | Square spaces, watermarks, nameplate tile |
| `Icon/infocus-channel-avatar-1800.png` | YouTube / Instagram / TikTok profile picture |
| `Favicon/favicon-16/32/512.png` | Browser tabs and app icons |

Wordmark masters are 4107 × 1100 px, and the icon is 1024 px. The email signature logo is in `Branding & Design/Email Signature`.

Every "white" version of the logo (white wordmark, on-black, mono-white, white icon, avatar, favicons) uses **Soft White `#ECEFEA`**, not pure `#FFFFFF`. Pure white letters read harsh on screen. The pure-white originals are kept in `_Working Files/Logo Backups (pure white, before 2026-09-26)`.

### Rules
- **Clear space:** keep empty space around the logo at least the diameter of the red dot on every side.
- **Minimum size:** wordmark 120 px wide on screen (0.75 in in print). Below that, use the icon.
- **Don't** recolor the parts, swap the red dot for another color, stretch, rotate, add shadows/outlines/glows, rebuild the lettering in another font, or put the color wordmark on mid-tone or busy backgrounds. Use the white or mono version there.
- The logo keeps its own geometry. Rounding the plate around it never changes the mark.
- Old logos (`Branding & Design/Old Logos`, `Show Resources/Old Graphics`) are retired.

---

## 2. Color

| Token | Hex | Role |
|---|---|---|
| **Ink** | `#0F110F` | Primary dark: plates, cards, TV standby, main buttons on light, the "f"/"cus" of the logo. Use instead of pure black. |
| **InFocus Green** | `#0B6E3E` | The brand color and the accent on light backgrounds. On air it fills the role strip. Carries Soft White text. |
| **Green on Dark** | `#2BB36E` | The same accent for *text and small marks on Ink*. Never a large fill. |
| **Record Red** | `#EE3A2A` | The dot in the logo, and a dot that means live or recording. Never text, never an area. |
| **Soft White** | `#ECEFEA` | Every "white" on dark: names, titles, main buttons, and the white parts of the logo. Never pure `#FFFFFF` for text or the logo. Pure white is still fine as a *background* (light cards, the white card behind a QR code). |
| **Mist** | `#DCE2DE` | Secondary text on dark: announcement points, taglines. |
| Dot (unlit) | `#2E1412` | Only in the outro, the record dot before it lights. |

**Ink is the main action.** The most important button is Ink on light and Soft White on dark.

**Green is rare.** These are the only things that may use it:

1. The logo.
2. On air, on slides and on thumbnails: the green strip, panel or band, labels, URLs and bullet dots that sections 6, 11 and 12 describe.
3. In software: links, the focus ring, controls that are on or checked, and the lens ring while something loads or progresses.
4. In print and social: the section label and the @infocusnews handle.
5. State, with a word beside it: "Approved", "Saved".

If two green things are in view, check that both are on this list.

**Red is rarer.** It appears in the logo, and in one more dot per view when something is live or recording. The announcement and slide header bands keep their red dot.

**Contrast:** Soft White on Ink (about 16:1) and on InFocus Green (about 5.5:1) both pass WCAG AA for text. Don't put Green on Dark text on InFocus Green.
**Errors and delete buttons** don't use Record Red. Interfaces use the separate Danger colors in section 10.

---

## 3. Typography

**Lexend** is the brand typeface (`02 Fonts`): every name, title, label and sentence. Use three weights: Regular 400, Medium 500 and SemiBold 600. Bold 700 is only for the labels on announcements and slides. Hierarchy comes from size first, then weight.

**Geist Mono** is the one companion. Use it for text people read digit by digit or watch change: timecodes, running timers, number columns that must line up, IDs and codes. Lexend's digits are all different widths and the font has no tabular-figures option, so a running clock set in Lexend shifts side to side. Dates, times and counts that sit still are Lexend.

Install both fonts on every editing computer first; the `Install … Graphics` files inside the InFocus 2026 Package folder do it for you.

| Use | Weight | Style |
|---|---|---|
| Names, headline titles | SemiBold 600 | Tight tracking (−1 to −2%), sentence case; names as the person writes them |
| Roles, section labels | Medium 500 | Sentence case, normal tracking |
| Body, points, handles | Regular 400 / Medium 500 | Normal tracking |
| URLs | SemiBold 600 | Normal tracking, Green on Dark on Ink |

- Sentence case, with no all-caps labels and no wide letterspacing. Announcements and slides are the exception: their labels stay in spaced caps. Abbreviations stay as they are (PA, ASB, LIVE).
- One loudest thing per view: a name, a title or a number.
- Two weights per graphic. No italics or underlines, except a link's underline.

---

## 4. Shape language

- **One outline per object.** A nameplate is a single rounded shape. The tile, plate and strip inside it meet in straight edges and share its outer corners, so no piece has its own rounding. Never round only one corner.
- **Corners grow with size.** Each kind of thing has one radius:

| Thing | On screen (web and app) | On a 1920 × 1080 frame |
|---|---|---|
| Buttons, fields, menu items | 8px (10px on phones) | – |
| Wells, menus, thumbnails in a list | 12px | – |
| Cards, lower and dual thirds | 14px | 20px |
| Dialogs, sheets, large panels, photos | 20px | 28px |
| Tags, chips, avatars, dots, switches | Round | Round |

- **Nested corners.** A shape inside another uses the outer radius minus the gap between them.
- **The tile.** An Ink tile holds the icon at the inner end of every nameplate.
- **Flat color.** No gradients, bevels, drop shadows or glass. Depth comes from the footage on air and from plane steps on screen. Menus and dialogs that float over content are the one exception in software (section 10).
- **Space before lines.** Separate things with space first and a plane step second. Use a rule only between rows of the same list.
- **Safe areas.** Lower-third graphics sit on the title-safe line (bottom edge at y = 972 in 1080p), 150 px in from the side.

### The 2026 broadcast style

Announcements, Follow InFocus, slides and posters keep these rules:
- Plates, panels and cards have **square corners**. The QR card keeps its 14 px corners.
- Kickers and labels are **ALL CAPS** with +11% tracking (labels) or +18% (kickers).
- The header band has a red dot, a kicker, the wordmark and a 3 px rule.
- Pieces wipe open one after another, on the broadcast curves in section 5.

---

## 5. Motion

Things move from where they were to where they are, so the motion says what happened. Movement comes first, and a fade only softens it.

| Curve | Value | Use |
|---|---|---|
| **The spring** | `--spring` in section 13, 420 ms. Software only. | Anything that travels, turns or changes size. It passes its target by about 1.5% and settles. |
| Leave | `cubic-bezier(0.7, 0, 0.84, 0)`: 130–220 ms on screen | Exits. Leaving is quicker than arriving. |
| Dissolve | `cubic-bezier(0.65, 0, 0.35, 1)` | Full-frame fades on air and between slides |
| Plain ease | `ease`, 150 ms | Color changes. Color never springs. |

Announcements, Follow InFocus, the outro and slides keep the **2026 broadcast curves**: ease out `cubic-bezier(0.16, 1, 0.3, 1)` for entrances, ease in `cubic-bezier(0.7, 0, 0.84, 0)` for exits, ease in-out `cubic-bezier(0.65, 0, 0.35, 1)` for full-frame moves, and back out `cubic-bezier(0.34, 1.56, 0.64, 1)` for the red dot's pop.

**Lower and dual thirds are plainer than everything else:** one wipe in, one wipe out, and a text fade (section 6).

- **The lens turns.** Whenever the mark appears or leaves on its own, it rotates ±30° and scales from 80–86%, as if a lens were focusing. Nothing else rotates, and it doesn't turn inside a nameplate.
- **Things come from somewhere.** A nameplate opens from its tile side, a menu grows from its button, and a page arrives from the side it is on. Nothing flies in from off-screen.
- **On air,** announcements and Follow InFocus build in pieces, about 1.0 s in and 0.7 s out. Leave on-screen time to the editor. The templates keep their in/out timing however long the clip is stretched.
- **Numbers roll** in the direction they changed.
- Apart from the red dot's pop, no bounces. No spins, blur-ins, typewriter text or idle loops. A live dot may fade in and out slowly.

---

## 6. On-air graphics

All are 1920 × 1080. MOGRT (Premiere) and `.drfx` (DaVinci Resolve) versions match the rendered ProRes versions. Overall sizes and positions match the previous package, so existing timelines and switcher setups keep working.

### Lower third (`05 Lower Thirds`)
- One rounded object, 126 px tall with a 20 px outer radius: Ink tile (126 px, icon inside), Ink name plate (76 px tall) and InFocus Green role strip (50 px tall).
- Name: Lexend SemiBold 45 px, Soft White. Role: Medium 26 px, sentence case, Soft White. Both start on the same left edge.
- The plate and strip share one width, set by whichever text is longer.
- Bottom-left: 150 px from the left, bottom edge on y = 972.
- **In (0.5 s):** the whole plate wipes open from its tile side in one move on `cubic-bezier(0.16, 1, 0.3, 1)`, and the name and role fade in where they sit. **Out (0.4 s):** the text fades and the plate wipes closed the same way.
- **Keep it basic.** No logo turn, bounce, overshoot, or text that slides. The outline stays rounded at every frame.
- **Length:** 5.3 s from open to close by default: 0.5 s in, 4.4 s held, and 0.4 s out. The templates can be stretched, and the in and out keep their timing.
- A ready-made transparent clip for everyone on staff is in `Roster (ProRes)`.

### Dual third (`06 Dual Thirds`)
- Two lower thirds, the right one mirrored (tile on the outside), each 290 px in from its edge so it sits under its anchor.
- Both share one width (the wider of the two) so the pair looks balanced. Same timing and 5.3 s default length as the lower third.

### Announcement (`07 Announcements`)
- A full-frame Ink card, made to be seen on the set TVs (about 58% size), so the type is large.
- Header: red dot + **ANNOUNCEMENTS** kicker (Bold 38 px, Green on Dark, +18%) on the left, Soft White wordmark (70 px tall) on the right, with a 3 px Soft White rule at 30% opacity under it. Margins are 120 px.
- Title: SemiBold 116 px, Soft White. Points: Regular 64 px, Mist, with Green-on-Dark bullet dots. **Up to 5 points, short phrases.** Text shrinks to at most 80% to fit, and past that the card should be split into two.
- Optional image on the right (e.g. a QR code) on a pure white 440 px card with 14 px corners (QR codes need true white to scan).
- **Sequence:** the card is solid from the first frame to the last. It opens on the centered icon (the TV Standby frame), the icon turns away, then the header, rule, title and points build in. At the end the content fades and the icon turns back in and holds, ending on the TV Standby frame again. Full screen over footage, the editor adds a short dissolve at each end.

### TV standby (`09 TV Standby`)
- Ink with the icon centered (300 px). It's exactly the first and last frame of the announcement.
- The Left/Right set TVs show this whenever no announcement is up, so they **never show the blue key color**. On the TVs, an announcement reads as logo → announcement → logo, with no pop.
- **Live setup:** the TriCaster holds the sets and this still; the announcements come from a Premiere laptop over NDI. Because each announcement starts and ends on this exact frame, the TriCaster cuts its TVs from the still to the NDI feed (parked on the announcement's first frame) and back with no flash. In the Premiere sequence the TV Standby sits on V1 so the gaps between announcements show the logo, not black.

### Follow InFocus (`08 Follow InFocus`)
- A corner card at the **top left** (x 48, y 40): Ink tile + Ink "Follow InFocus" plate (square, like the lower third), with a Green panel below listing the handles in Soft White Medium 26 px:
  - Instagram + YouTube **@infocusnews**
  - TikTok + X **@palyinfocus**
  - Web **infocusnews.tv**
- Transparent ProRes 4444, 7 s. It opens in square pieces, with its own motion (logo square, then the plate and a green strip wipe out), then the logo column and green panel unroll down together as one block while the handles land. The exit is the reverse: the column and panel roll up together, the strip and plate wipe back, and the square closes on the logo. The column and panel always share one bottom edge, so the card never shows stepped shapes.

### Intro (`03 Intro & Outro`)
- 13.8 s, 1080p. A fast, music-cut montage of our own footage (spirit week, packages, drone, class photos) that lands on the 2026 wordmark on the music hit. It holds the logo, then fades to black over the last 0.5 s as the music ends, so the switcher cuts from black to the studio.

### Outro (`03 Intro & Outro`)
- On black: the Soft White wordmark (1180 px wide) reveals left to right with the original InFocus outro music, and the red dot lights on the music's peak (1.32 s).
- Below it: "Palo Alto High School's Student Broadcast Network" (Regular 32 px, Mist) and **infocusnews.tv** (SemiBold 38 px, Green on Dark). The legal line "© 2027 InFocus and Palo Alto High School" sits on title-safe.
- **Ending:** the dot fades fully out, the frame closes like an aperture into the "o", then fades to black.

---

## 7. Virtual sets (`04 Virtual Sets`)

Three still backgrounds (1920 × 1080 PNG) for the switcher, keeping the classic three-camera layout:

- **Middle:** two-anchor desk, with a wide window onto **Paly's Tower Building** behind. The window and slat walls run to the top of frame, with no header bar across the top. The desk follows the 2024 set's footprint (deep top, ends curving toward the camera) so the anchors' arms rest on it instead of floating.
- **Left / Right:** angled views (about 28°) of the same room with the curved round desk, each with a TV on a floor stand. The TV screens are pure key blue `#0047BB`, at Left x 57–1176, y 114–739 and Right x 743–1860, y 110–738, the same pixels as the old sets.
- **No header bar on any angle:** the windows and slat walls run past the top of frame in all three shots, with no ceiling soffit.
- Materials: warm light-wood slat walls with thin InFocus Green reveals, gray desk with a curved front edge, and daylight through the windows. The brand colors only appear as accents, so the anchors stand out.

---

## 8. Formats & delivery

| Asset | Format |
|---|---|
| Intro / outro | 1080p H.264 MP4, high bitrate |
| Lower thirds, Follow InFocus | ProRes 4444 with alpha (transparent), 1080p, 29.97 fps |
| Announcements | ProRes 4444, 1080p, 29.97 fps, fully opaque (starts and ends on the TV Standby frame) |
| Editable templates | `.mogrt` (Premiere), `.drfx` (DaVinci Resolve) |
| Virtual sets, TV standby | 1920 × 1080 PNG |
| Logos | PNG with transparency |

Show frame rate is 29.97 fps (59.94 for studio recordings).

---

## 9. Making something new

1. Decide the one thing people should see first, and make it the largest.
2. Start from Ink or a light page. Add one green element from the list in section 2. Red is already in the logo.
3. Use Lexend in sentence case: SemiBold for the main line, Medium for labels, Regular for the rest.
4. Draw each object as one rounded outline, with the radius for its size (section 4). For slides and the show graphics that keep the 2026 look, use square plates instead.
5. Separate with space. Add a line only if the space isn't enough.
6. Animate it from where it comes from, on the spring, and turn the lens when the mark appears.
7. Check it on the actual footage or set, and at the size it'll really be seen (a TV on set is about half size).
8. For show graphics, edit `graphics.html` and re-run the render scripts rather than editing renders by hand. See the package README.

---

## 10. Web and interfaces (InFocus Portal, InFocus Drive, infocusnews.tv, dashboards)

### Planes and color

Light and dark are both designed, and the app follows the device by default. Settings can pin either one.

| Role | Dark | Light |
|---|---|---|
| Page | Ink `#0F110F` | `#F4F6F4` |
| Card / panel | `#191C19` | White `#FFFFFF` |
| Well (inside a card), row hover | `#232723` | `#EDF0EE` |
| Selected, pressed | `#2D322D` | `#E1E6E2` |
| Menu, dialog | `#1F231F` | White `#FFFFFF` |
| Row divider | `#2B302B` | `#E1E6E2` |
| Field and checkbox border | `#6B726D` | `#7F8782` |
| Primary text | Soft White `#ECEFEA` | Ink `#0F110F` |
| Secondary text | `#C3CAC5` | `#4B524D` |
| Muted text (metadata, placeholders) | `#A3ABA6` | `#5A615C` |
| **Main button** | Soft White `#ECEFEA`, Ink text | Ink `#0F110F`, Soft White text |
| **Accent** (links, focus, on, the ring) | Green on Dark `#2BB36E` | InFocus Green `#0B6E3E` |
| Warning | `#F2A516` | `#B45309` |
| Record Red | `#EE3A2A`, live dot only | `#EE3A2A`, live dot only |

- Cards are borderless. The step between planes separates them.
- Green, amber and Danger mark state: a small icon or dot beside a word. They don't fill rows, cards or banners.
- The page header is plain: a title on the page, one line of context under it. The Ink plate with a green strip is an on-air graphic and no longer appears as a web header.

### Danger colors (errors, destructive actions)
Record Red is a *brand* color and stays reserved for the dot. For "something is wrong / this will delete something", interfaces use a separate **Danger** set: a cooler crimson that reads as an alert, not as InFocus branding.

| Token | Hex | Use |
|---|---|---|
| **Danger** | `#C21F3A` | The final Delete / Remove / Revoke button with Soft White text; error text, icons and input borders on light |
| **Danger on Dark** | `#FF7A8A` | Error text, icons and borders on Ink |
| **Danger tint (light)** | `#FDECEE` | Hover on a quiet delete button, light |
| **Danger tint (dark)** | `#3A1218` | Hover on a quiet delete button, dark |

All pass WCAG AA contrast: Soft White on Danger is about 5.1:1, Danger on white about 5.9:1, and Danger on Dark on Ink about 7.6:1.

- **Destructive buttons:** use a Danger fill only for the final "are you sure?" confirm. Everywhere else, use a quiet button with Danger text.
- **Errors:** pair the color with an icon and words that say what happened and what to try ("Couldn't save. Check your connection and try again."). Never rely on color alone.
- Don't put Danger and Record Red next to each other, and don't use Danger for anything decorative.

### Type

| Style | Web size / line height | iPhone | Weight | Tracking |
|---|---|---|---|---|
| Display (infocusnews.tv hero) | 48–64px / 1.05 | 36–40 | SemiBold 600 | −2% |
| Page title | 28–32px / 1.15 | 26–28 | SemiBold 600 | −2% |
| Section title | 18–20px / 1.3 | 18–20 | SemiBold 600 | −1% |
| Row title, button | 14–15px / 1.4 | 16 | Medium 500 | 0 |
| Body | 15–16px / 1.55 (14px in dense tools) | 16 | Regular 400 | 0 |
| Label, caption, table header, tag | 12.5–13px / 1.4 | 13 | Regular 400 / Medium 500 | 0 |
| Data | 0.93× neighboring size | 0.93× | Geist Mono 400/500 | 0, tabular |

**Geist Mono** is for:
- timecodes and durations (`00:12:48:15`, `4:32`)
- running timers, including the teleprompter's clock, elapsed time and word/line counters
- numbers in table columns people compare
- IDs, checkout codes, commands and file names (`EP-0925`)

Everything else is Lexend, including dates ("Fri, Dec 4"), counts beside a heading, and numbers in sentences. **The teleprompter script stays in Lexend**, which was designed for reading ease. A big number that rolls may be Lexend if each digit sits in a fixed-width cell.

Keep lines of body text under about 70 characters.

### Spacing and layout
- Use a 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Things in a group are 4–12px apart, groups are 24–32px apart, and page sections are 48px apart. Groups must sit clearly further apart than the things inside them.
- Card padding is 20–24px (16px on phones). Cards are 16px apart.
- Page gutter: 20px on phones, 24px from 768px. Content is at most about 1240px wide (about 720px for reading pages).
- Sections are as tall as their content. Cards in a row end together or don't share a row.
- Breakpoints: 640, 768, 1024 (icon sidebar appears), 1280 (full sidebar). Design at phone width first. Wide tables scroll inside their own container, never the whole page.

### Components

| Component | Recipe |
|---|---|
| **Main button** | 38px tall (32 small, 44 on touch), 16px side padding, 8px radius, Medium 14px. Ink on light, Soft White on dark. One per view, labeled with a verb. |
| **Secondary button** | Same size, well fill, primary text. No border. |
| **Quiet button** | No fill until hover, then the well color. |
| **Quiet destructive** | Quiet button with Danger text. |
| **Destructive confirm** | Danger fill, Soft White text. Only inside the "are you sure?" step. |
| **Text field / select** | 40px tall (44 on touch), 8px radius, 1px field border, card fill, 16px text on phones (prevents iOS zoom). Focus: 2px accent ring. Error: Danger border, and a message below with an icon. |
| **Card** | Card plane, 14px radius, no border, no shadow. Don't put a card inside a card; use a well. |
| **List row** | 52–60px, Medium title over a muted caption, state at the right. Hover is a well with an 8px radius. |
| **Table** | Sentence-case muted headers, row dividers only, no zebra stripes. Compared numbers right-aligned in Geist Mono. |
| **State** | A 7px dot or 16px icon in the state color, then a word in primary text: "Due Friday", "Approved", "Behind". No filled badges. |
| **Tag / chip** | Round, well fill, 13px, 4px × 10px padding. For categories and filters. |
| **Navigation** | Sidebar: the current item sits on the "selected" plane with primary text. The plane fades out of one item and into the next, in place; it never slides past other items. An icon rail from 1024 to 1280px. Icons are 17px outline with a 1.6 stroke. |
| **Tabs / segments** | A well with a raised highlight that glides to the current one. |
| **Switch / checkbox** | Accent when on. Off is the field border color. |
| **Dialog** | 20px radius, scrim at 50% (no blur), section-title heading, main button at the right. Becomes a bottom sheet on phones. |
| **Menu / tooltip** | 12px radius, 6px padding, items at 8px radius. Grows from the control that opened it. |
| **Empty state** | One line and at most one button. |
| **Loading** | Skeleton in the shape of what's coming. When there is nothing to outline, the lens ring closes around as it loads. |
| **LIVE / recording** | The one Record Red dot, then "LIVE" or a running timecode. |

Menus and dialogs may use one soft shadow, `0 12px 40px rgb(0 0 0 / .18)`, because they float over other content. Nothing else has a shadow.

### Motion in software
- Anything that travels or changes size takes the spring at 420ms. Color takes 150ms.
- **One highlight glides** between tabs and segments inside a page, with no overshoot (280ms). Navigation changes shade in place.
- **Pages fade in with a 6px rise** (220ms, no overshoot) and never move sideways. Dialogs rise 10px into place, and disclosures unfold while what is below slides. Closing takes 200ms.
- **Small and solid:** an entrance starts at most 16px away and no smaller than 95%, and is fully opaque in the first third of the move. Sheets come from their own edge, solid.
- **Lists cascade once:** 10px each, 10ms apart, for the first 12 rows. A removed row leaves, then the rest close the gap. Re-sorted rows slide to their new places.
- **The lens ring** is the only thing that moves while work runs: uploads, renders, exports and full-page loads.
- Animate `translate`, `scale`, opacity and clipping, not width, height or shadows. A section that opens and a row that leaves may animate height. Progress bars slide a full-width fill. Never delay input, and don't animate while someone scrolls or holds a key.
- Reserve space for late content so nothing shifts under the pointer.
- **Interrupted moves carry on** from where things are on screen.
- Nothing loops except loading outlines (opacity 1 to 0.55 over 1.6s), loading bars, the lens ring and a live dot.
- With Reduce Motion on, everything appears in its final place, and scripted scrolling jumps.

### Icons and pictures
- One outline icon set at 16–17px with a 1.5–1.75 stroke. Color only for state.
- Main actions have a word beside the icon. An icon stands alone only when it is universal (search, close, more) or has a tooltip.
- Pictures are real: our footage, our photos, episode frames, people's faces. No filler art and no emoji.

### Voice
Short and plain. Buttons are verbs ("Submit cut", "Add anchor"). Leave a missing fact out instead of printing "Unknown" or "None set".

### iPhone
- The same system, larger and closer to the thumb. The gutter is 20pt and touch targets are at least 44pt.
- Bars are opaque, with no system glass. Dialogs become sheets.
- The main button sits at the bottom, above the keyboard.
- Text follows the system text size. Check the largest sizes too.
- Swipe-back always works. Returning to a tab finds it as it was left.

### Accessibility
- Text contrast passes WCAG AA: 4.5:1 for body text and 3:1 for large text.
- The row divider color is decoration only. Borders that show where a control is need 3:1, so fields and checkboxes keep their border.
- Every control has a visible focus ring. Touch targets are at least 44px.
- Status is never color alone.

---

## 11. Slides and presentations

Use this section for class decks, pitch decks, info-night slides, and anything shown on a projector or the set TVs. Build at **1920 × 1080 (16:9)**. In Google Slides, that's the default "Widescreen 16:9". Install Lexend and Geist Mono first; both are free on Google Fonts (in Google Slides, use Font → More fonts).

### Two looks
- **Ink deck (default):** Ink background, Soft White titles, Mist body text, and a Green band for emphasis. Use it for anything projected, on TV, or on screen.
- **Light deck:** white background, Ink titles, `#4B524D` body text, and InFocus Green for kickers, bullets, and bands. Green on Dark is never used on white. Use it for decks that will be printed or read as a handout.

### Grid
- Margins are **120px** on every side. Content sits on a 12-column grid with 24px gutters.
- **Header band** (from the announcement card): at the top left, a red dot and an ALL CAPS kicker (Lexend Bold 32–38px, Green on Dark, +18% tracking). At the top right, the white (Soft White) wordmark about 70px tall. Below both, a 3px Soft White rule at 30% opacity, about 200px from the top. On a light deck, the rule is Ink at 15% and the wordmark is the color one.
- Put the page number bottom-right in Geist Mono 20px, in Mist at 60%. It's optional.

### Type scale (1080p)

| Element | Size | Weight / color |
|---|---|---|
| Title slide headline | 116–140px | SemiBold, Soft White, −2% |
| Slide title | 72–96px | SemiBold, Soft White, −2% |
| Kicker / section label | 32–38px, ALL CAPS | Bold or Medium, Green on Dark, +18% |
| Body / bullets | 40–64px | Regular, Mist |
| Big stat | 160–220px | SemiBold, Soft White |
| Stat label | 28–32px, ALL CAPS | Medium, Mist, +11% |
| Captions, sources | 24–28px | Regular, Mist at 70% |

- **Nothing smaller than 24px.** On the set TVs a slide is seen at about half size, so for TV slides use body text of 56px or more.
- **At most 5 bullets, as short phrases.** Bullets are Green on Dark dots. If it doesn't fit at 80% size, split it into two slides.
- Keep each slide to two weights.

### Slide types
1. **Title:** Ink. The icon centered (300px) or the wordmark (about 1180px wide), with a headline and one Mist line below. The red dot is the only red.
2. **Section divider:** Ink, with one square InFocus Green plate across the lower third. It holds the section number as a kicker and the section title in Soft White. This is the lower third at slide scale.
3. **Content:** the header band, a slide title, then 3–5 bullets, or a two-column split with bullets on the left and an image on the right.
4. **Big number:** one stat, its label, and one line of context.
5. **Image:** a full-bleed photo or footage frame, with the title on a square Ink plate with a green strip in the lower-left. Don't put text straight on a busy photo.
6. **Quote:** the quote in SemiBold 64–72px Soft White (no italics, no giant quote marks), and the name and role underneath as a lower third (Ink plate, Green role strip).
7. **QR / link:** the QR code on a pure white 440px card with 14px corners, and the URL in SemiBold Green on Dark with +6% tracking.
8. **Closing:** the same as the title slide, with the Soft White wordmark and **infocusnews.tv**.

### Charts on slides and dashboards
- On dashboards, chart labels are sentence case. Series colors, in order: Green on Dark `#2BB36E` (on light, InFocus Green `#0B6E3E`), Mist `#DCE2DE` (on light, `#8F9892`), deep green `#08492A` (on light, `#7FC9A2`), then Amber `#F2A516` only to highlight one thing.
- Never use Record Red. Use Danger only for a value that's actually bad.
- Draw flat: no 3D, no gradients, no shadows. Use thin `#252925` gridlines or none.
- Label values and series directly instead of using a legend where you can. Axis labels are in label style; numbers are in Geist Mono.

### Animation
Use a dissolve (ease in-out) or a wipe between slides. Build bullets in one at a time on ease out. Don't use spins, bounces, zooms, or "fly in". If the logo animates, it turns ±30° as it appears.

---

## 12. Documents, print, email, and social

### Documents (Google Docs, PDFs, handouts, rubrics)
- Use the white page. Put the color wordmark top-left at 1.25–1.5in wide, with clear space around it.
- Title: Lexend SemiBold 26–30pt, Ink. Headings: SemiBold 14–16pt, Ink. Labels and table headers: Medium 9.5pt, `#4B524D`, sentence case. Body: Regular 10.5–11pt with 1.45 line spacing.
- Tables use thin `#E1E6E2` row rules and no fills or vertical lines.
- Green appears in the logo and links only.
- For print, don't flood pages with Ink backgrounds. Use White with Ink text.

### Email
- Email clients can't load CSS variables, so use literal hexes. Use the font stack `Lexend, 'Helvetica Neue', Arial, sans-serif`.
- Layout: a 600px column on `#F4F6F4`, with a white card at a 14px radius. The color wordmark sits above the card. No header band.
- One button: Ink `#0F110F` with Soft White text (`#ECEFEA`) and an 8px radius. Links are InFocus Green.
- The first line says what happened or what to do. Sentence case throughout.
- The email signature logo is in `Branding & Design/Email Signature`.

### Social and thumbnails
- **YouTube thumbnail (1280 × 720):** a real frame from the package with a rounded plate in the lower-left: Ink, 28px radius, with a green strip along the bottom inside the same outline. The plate holds a headline of 3–5 words in Lexend SemiBold, at least 96px, and the icon.
- **Instagram post (1080 × 1350) and story (1080 × 1920):** Warm White (`#FAF7F0`) by default. The full rules are in `docs/SOCIAL-MEDIA-DESIGN.md`; the Portal's Instagram Post Maker still draws the previous look. Keep text out of the top and bottom 250px on stories (UI overlaps there). Handles: **@infocusnews** (Instagram, YouTube), **@palyinfocus** (TikTok, X), and **infocusnews.tv**.
- **Profile pictures:** `Icon/infocus-channel-avatar-1800.png` only.

### Signage, posters, and the set TVs
- Use the Ink look with a 120px margin, a headline of 116px or more at 1080p (scale up for print), and a QR code on a pure white card.
- For the set TVs, check it at half size. When nothing else is up, the TVs show the TV standby (section 6).

---

## 13. Token reference

Copy this into any new web project. The Portal and Drive don't use these values yet (section 14).

```css
/* Fonts: https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap */
:root {
  /* Brand (same in both themes) */
  --ink: #0F110F;
  --soft-white: #ECEFEA;     /* every "white" on dark: text and logo, never #FFFFFF */
  --green: #0B6E3E;          /* InFocus Green */
  --green-on-dark: #2BB36E;  /* text and small marks on Ink */
  --record-red: #EE3A2A;     /* the live dot only */
  --mist: #DCE2DE;

  /* Planes (light) */
  --page: #F4F6F4;
  --card: #FFFFFF;
  --well: #EDF0EE;
  --selected: #E1E6E2;
  --float: #FFFFFF;
  --divider: #E1E6E2;
  --field: #7F8782;

  /* Text */
  --text: #0F110F;
  --text-2: #4B524D;
  --muted: #5A615C;

  /* Actions and state */
  --action: #0F110F;
  --on-action: #ECEFEA;
  --accent: #0B6E3E;         /* links, focus, on, the ring */
  --warning: #B45309;
  --danger: #C21F3A;         /* fill, with Soft White text */
  --danger-text: #C21F3A;
  --danger-tint: #FDECEE;

  /* Type */
  --font-sans: "Lexend", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, Menlo, monospace;

  /* Shape */
  --r-control: 8px;
  --r-well: 12px;
  --r-card: 14px;
  --r-sheet: 20px;
  --r-round: 999px;
  --shadow-float: 0 12px 40px rgb(0 0 0 / .18);  /* menus and dialogs only */

  /* Motion */
  --dur-spring: 420ms;
  --spring: linear(0, 0.0503, 0.1665, 0.3098, 0.4554, 0.5889, 0.7032, 0.796, 0.868, 0.9213, 0.9591, 0.9846, 1.0005, 1.0096, 1.014, 1.0152, 1.0145, 1.0127, 1.0105, 1.0083, 1.0063, 1.0046, 1.0031, 1.002, 1.0012, 1.0006, 1.0002, 1, 1);
  --leave: cubic-bezier(0.7, 0, 0.84, 0);
  --dur-leave: 180ms;
  --dur-color: 150ms;
}

.dark {
  --page: #0F110F;
  --card: #191C19;
  --well: #232723;
  --selected: #2D322D;
  --float: #1F231F;
  --divider: #2B302B;
  --field: #6B726D;
  --text: #ECEFEA;
  --text-2: #C3CAC5;
  --muted: #A3ABA6;
  --action: #ECEFEA;
  --on-action: #0F110F;
  --accent: #2BB36E;
  --warning: #F2A516;
  --danger-text: #FF7A8A;
  --danger-tint: #3A1218;
}

body { background: var(--page); color: var(--text); font: 400 15px/1.55 var(--font-sans); }
.card { background: var(--card); border-radius: var(--r-card); padding: 24px; }
.btn { height: 38px; padding: 0 16px; border: 0; border-radius: var(--r-control); font: 500 14px/1 var(--font-sans); background: var(--well); color: var(--text); }
.btn-main { background: var(--action); color: var(--on-action); }
.data { font-family: var(--font-mono); font-size: .93em; font-variant-numeric: tabular-nums; }
.live-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--record-red); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
```

**Tailwind:** map these to theme colors, map `rounded-md` to 8px, `rounded-lg` to 12px, `rounded-xl` to 14px and `rounded-2xl` to 20px, and leave only one shadow, for menus and dialogs.

### Quick check
This is for software, social, email, documents and nameplates. Slides and the other show graphics follow sections 6 and 11. If something has any of the following, it's drifting from the brand:
- a green main button, or green on something that isn't on the list in section 2
- all-caps labels or wide letterspacing
- one rounded corner, or pieces of one object rounded separately
- boxes with borders inside boxes with borders
- pure `#FFFFFF` text or logo on dark (use Soft White `#ECEFEA`)
- red anywhere except the logo and one live dot
- gradients, glass, or a shadow on something that isn't floating
- italics
- any font other than Lexend (plus Geist Mono for data)
- a big empty area nobody would have drawn on purpose

### Before calling it done
- [ ] Looked at it at 1440, 1000 and 390 wide, in light and dark. On air, looked at it over real footage.
- [ ] No odd empty space, cut-off names, or text touching an edge
- [ ] Empty, loading, error, signed-out and very long content all look designed
- [ ] Keyboard only, visible focus, large text and Reduce Motion all work
- [ ] Watched the motion as a recording: no flashes, jumps or doubled content
- [ ] Every feature from the old version is still there

---

## 14. How the Portal uses this

The theme follows the device by default (System), and Settings → Appearance can pin Light or Dark (`<html class="light">` / `dark`). Tokens live in `app/globals.css`, fonts load in `app/layout.tsx`, shared components are in `components/ui/` and `components/kit/` (read `components/kit/README.md` before building a screen).

### Color tokens

| CSS token | Meaning |
|---|---|
| `--background`, `--card`, `--well`, `--selected` | The planes, page to selected. Cards have no border. |
| `--fill`, `--fill-hover` | Quiet buttons, chips and tab strips. Translucent, so they read on any plane. |
| `--raised` | The gliding highlight inside a tab strip or segmented control |
| `--popover` | Menus, dialogs, sheets and toasts, with `--shadow-float` |
| `--primary`, `--primary-foreground` | The main action: Ink on light, Soft White on dark |
| `--accent`, `--accent-foreground` | InFocus Green, limited to the list in section 2 |
| `--foreground`, `--subtle`, `--muted-foreground` | Text, text 2, muted text |
| `--border`, `--input` | Row dividers; field and checkbox borders (3:1) |
| `--warning`, `--danger`, `--danger-text`, `--danger-tint` | State. The tint is hover only. |
| `--brand-red` | The one live dot |
| `--brand-fill` | On-air previews and seasonal art only |

Seasonal themes change only `--accent`, `--brand-fill` and `--brand-red`.

### Sizes

`h-control` (38px, 44 on phones), `h-control-sm` (32, 36 on phones) and `h-field` (40, 44 on phones) are the only control heights. Radii are `rounded-md` 8, `rounded-lg` 12, `rounded-xl` 14 and `rounded-2xl` 20.

### Buttons

| Variant | Look |
|---|---|
| `default` | Ink on light, Soft White on dark. One per view. |
| `secondary`, `outline` | The same quiet fill, no border |
| `ghost` | No fill until hover |
| `link` | Accent text |
| `destructive` | Solid Danger. Only for the final "are you sure?" confirm |
| `destructive-quiet` | Danger text, no fill |

### Motion

`--spring` at 420ms for transforms and size, 150ms ease for color. `components/kit/motion.tsx` has the gliding highlight, the one-time list cascade and unfolding disclosures, and `components/kit/lens-ring.tsx` the progress ring. Pages fade in with a 6px rise (`components/shell/page-enter.tsx`). Below 1024px they only fade, because pages there have fixed bottom bars. Reduced motion turns all of it off.

### Emails and livestream graphics

- `src/lib/email-layout.ts` holds the email recipe from section 12 as literal hexes (email clients don't support CSS variables). Build every email with `renderBrandedEmail`.
- `components/live/live.css` draws the OBS overlays and livestream graphics on a 1920 × 1080 stage. Only its lower thirds follow this system; its other graphics keep the 2026 look, as do the wordmark and icon in `public/live/`.
