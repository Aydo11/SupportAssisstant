# Notes: screens 1–3 (Today, Get ready) — helper 1

File: `today.js` (screens `today`, `ready-focus`, `ready-go`). Fictional data only: Alex Sample, Jordan Example, Riley Test, Casey Demo.

## 1. Before → after

### Today (`todayPage`, app.js ~2286)
| Today now | In the mockup |
|---|---|
| Up next big card: name, room, last seen, status pill (Due today / Overdue n days), Today's focus, "Before you go" risk pills (High, no plan yet), Open their page, Start visit, Record a call, Not today | **Kept** in the Up next card. Start visit is the one main button in the bottom bar; Record a call and Not today are the quiet buttons beside it. Both now open a sheet (call note; missed visit with reason, "try again" day, 999 and on-call). |
| Up next did not show what was agreed last week | **Added** "Agreed last week": what, who, by when, whose idea, status pill. |
| Later today rows (name, focus, status pill) | **Kept** (with a visit time). B: side card "Your day". C: one coloured card per visit. |
| Finish off rows: write up / sign, time left to sign, LATE ENTRY after 48 h | **Kept** as one row: "Sign your note for Casey Demo's visit · 21 hours left · after 48 hours it needs a LATE ENTRY". |
| Needs your attention, Seen by someone else, Rest of the week, Start a session with someone else (pick up), Weekly report, planner slots | **Moved** into one fold, "More for today" (Needs your attention, Rest of the week, Start a visit with someone else, Weekly report). Seen by someone else and planner slots are not drawn in the mockup: they would join the same fold. |
| — | **Added** one line: Start visit opens Get ready; the 90-minute clock starts only at "Start the visit". |

### Get ready (`chooseFocus` + `prep`, app.js ~964–1110, nextprep.js `checkCard`)
Today it is a focus page, then a long page (hero, props, "Before you go" strip, Know before you go in, Today's focus cards, Last time's steps, Questions, Material) plus a "More before you go" drawer with ~15 more cards. In the mockup: **two screens**.

**Screen 2, Choose today's focus** (was `chooseFocus` + the Today's focus cards on the prep page: **merged**)
- "Ask Alex: Which of these would you like to focus on today?" — kept.
- Up to 3 options from the plan, risks and last visit — kept: one **featured best-fit** card (bigger, why, risk score, "What you'll do" in one line) + 2 more ("another way" for a step that didn't work — kept from nextprep.js).
- Something else (in Alex's words, own box with Say it), **Talk it through** (opens the Ask chat), **Not today** (missed-visit sheet) — always visible.
- Who chose? (Alex chose / Alex didn't mind, so I chose) — kept.
- Kind of visit (Support / Review / Accompanied appointment) with its tip — kept, folded (it is rarely changed).
- Must check-in rule ("whatever Alex picks, a check-in on Money (5/10) stays in: not worked on for 3 weeks") — kept.
- Error "Pick one focus first" — not drawn; the best fit is picked by default, as in the app.
- One main button: **Use this focus** (was "Get ready with this focus").

**Screen 3, Know before you go** (was the prep page + the More drawer: **merged into one screen with folded sections**)
| Check in the app now | Where it is now |
|---|---|
| "Before you go" strip: Focus chosen, Questions ready, Material ready, "n of 3 ready. You can start now." | A: tick line under the title. B: side card with round ticks. C: ring "3/3" + done pills. |
| Today's focus, who chose, kind of session, Change | Focus block at the top + "Change the focus" (back to screen 2). |
| Open safeguarding flags (alert at the top, `sgTop`) | In "Know before you go in" as "Safeguarding: Nothing open / Open" — an open flag would also show as a red alert above everything (not drawn, Alex has none). |
| Know before you go in: top 2 risks, level, plan or no plan, See all risks | Kept, open by default. Added 999 and on-call line. |
| Check before you go (`checksFor`): reviews due, old assessment, risk with no plan, overdue steps, no goals in own words | Kept inside "Know before you go in" (shown: no plan for Money, Quarter 1 review due). |
| Last time in brief / handover-lite / handover card: we did, what came of it (talk only), their words, seemed, worries | **Merged** into one fold "Last time and what we agreed". |
| Last time's steps / Carried forward: who, by when, status (Not heard yet / Due today / Late), whose idea, another way | Same fold (table in B, rows in A and C). |
| About them (personCard, What to know, preferences, topics they said no to) | Fold "About Alex": name, language, likes, "Don't ask about: family". |
| Questions to ask (3) + Answer now (optional) + more from the guide only if there's time | Fold "Questions to ask", open by default. Now **editable** (change, remove, + Add a question). |
| Material to show (Preview), handout (also in another language), proof to collect today | Fold "Made for today": sheet "Groups near you" (Preview, **Show Alex**), **Watch and try** clip, Make handout + language, Proof to collect (photo), What to bring ticks. |
| Before / What to bring / After checklists | What to bring kept (ticks). "Before" is the ready strip. "After" belongs to the write-up (helper 3). |
| Session guide: today's steps, Show me how, What to do now | Fold "Guide steps and no signal" (steps). The Ask chat replaces "Show me how". |
| No signal: works offline, print a paper sheet, type up a paper sheet as LATE ENTRY | Same fold: "saved on this phone", Print a paper sheet. Typing up a paper sheet is a write-up task (not drawn here). |
| Time guide: about an hour; from Start you have 1.5 h to finish and sign | Clock line above the button: "Start the visit starts the 90-minute clock: about 55 min with Alex, then 35 min to write up and sign. Sign within 48 hours or it needs a LATE ENTRY." |
| Made-by-itself draft line (`madeLine`) | "Draft: check it. Made by itself on Tue 8 Dec from the signed note. Change anything before you use it." |
| Two Start buttons (hero + bottom) | **One**: "Start the visit" in the bottom bar → `checkin`. |
| Flow bar, stage bar, "More before you go" drawer, duplicate focus chips/pills (Main / Check-in), planned outcome, why this focus, where now | **Removed** as separate cards: the kit's progress bar replaces flow/stage bars; focus, why and outcome are in screen 2's featured card. |
| Work on something else this week (swap) | Covered by Something else / Change the focus. |

Worried? is not on screens 1–3 (BRIEF: from Start visit). 999 and on-call are on screen 3 and in the Not today sheet.

## 2. Sources used per direction (from BRIEF)
- **A · Calm and focused**: one 760px column (cal/notion); hairline rows, no shadows; wise numbered steps (1 Ask, 2 Pick, 3 Who chose; numbered folds on screen 3); superhuman "one task": everything but safety and questions folded; pale status pills.
- **B · Warm and friendly**: airbnb 20px cards with a side card on laptop (`cols`: "Your day" on Today, "What we agreed" on choose, "Before you go" checklist + risks on screen 3), folded into the page on phone; basecamp marker highlight on today's focus and warm paper; todoist round ticks (crossed off when done); airtable table for agreed steps.
- **C · Colourful with progress**: oura rings (visits today 0/3, risk 7/10, ready 3/3); monday status pills on every status; miro tint blocks and coloured top bands per section (red = safety, blue = questions, teal = material…); wide 2-column grid on laptop.

## 3. For the lead (kit.css / kit.js)
- `K.pill` adds "– " before amber ("not") words: on "Due today", "Medium" it reads like a minus sign. I used plain `<span class="pill …">` for statuses. Suggest no mark on `not`, or a clock icon.
- A progress (phone, before the visit): "Get ready · Visit at 10:00 · about 90 min with the write-up" wraps beside "Tue 15 Dec" / "Not started". Shorter text on phone?
- C progress on phone before the visit: the stage dots have no words (only colours) — breaks "words as well as colour".
- The phone Ask FAB sits over the right edge of content (pills, radio circles) at the bottom of the scroll; content needs bottom padding equal to the FAB, or the FAB should sit in the action bar on phone.
- `K.header` always draws a Back button; Today has no back. An option to hide it would help.
- Added scoped style (all `.x-today`): `.li` hairline rows, `.tm` time, `.kv` label/value rows, `.opt.feat` featured option + `.rd` radio dot + `.ic`, `.qs` editable questions (`field-sizing:content` textarea), `.mat` material tile, `.btn.sm`, chevron on `details` summaries and card-header folds, `.n1` number dot, `.ringrow`, `.g2` (laptop 2-column grid), `.bigbtns`, `.tint` (C). Worth moving `.li`, `.btn.sm`, the summary chevron and `.g2` into the kit.
