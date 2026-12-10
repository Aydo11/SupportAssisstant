# Pathway: full-day QA run (10 Dec 2026)

A run through the whole app as real staff on a normal day, in demo mode (`node server.js --demo`, mock AI), on branch `full-run-qa`.

- **Support worker** (jo.bloggs) on a phone (375×812): Today, two full sessions (Robin, then Alex after building a plan), a welfare call, a missed visit, a session cancelled by mistake, reload and Back mid-session, pick up a colleague's tenant, proof added to an old talk-only note, a handout.
- **Manager** (sam.patel) on a laptop and an iPad (768×1024): oversight dashboard, every flag opened, a file audit, an audit task set, then sent back and signed off, a tenant moved between workers, a worker's open session picked up.
- **Auditor, managing agent, RSL, admin** on a laptop: what each sees, plus 18 things each one should not be able to do, tried directly against the server. Admin added a staff member and a sign-in, and ran Today's audit, a file audit, Analyse support log (made-up CSV), Add resident (made-up PDFs), the Files drop sorter, search and Ask AI.

**How bad:** broken (wrong result, wrong permission, dead end) · confusing (works, but people will get it wrong) · slow · cosmetic.
**Status:** FIXED on this branch · REPORT (another session owns the area) · DECIDE (needs your call) · OPEN (not fixed yet).

Nothing was slow. With the mock AI every page and action answered in under 3 seconds. Real AI speed was not tested.

## Worst first

| # | How bad | Where | What I did | What happened | What should happen | Status |
|---|---|---|---|---|---|---|
| 1 | broken | Analyse support log | Uploaded a made-up CSV with one impossible date (31/02/2026) | The date became 3 Mar 2026. That one row produced a fake **Critical "No records for 272 days"** finding and a 38-week gap in the chart. | An impossible date should be skipped like any other unreadable date. | FIXED (`supportlog.js`, test added) |
| 2 | broken (permission) | Staff page, admin | Opened the "Move…" list on a tenant | It offered Alex Reid (admin), Priya Shah (auditor), Lee Turner (managing agent) and Rhona Price (RSL). The server accepted them, so the RSL could become a tenant's key worker. | Only support workers and managers can be key workers. | FIXED (`public/staff.js`, `public/staffview.js`, test added) |
| 3 | broken (phone) | Resident → Sessions → Record missed visit (and every other form that reports errors with `fail()`) | Pressed Save with "What happened" empty | Nothing seemed to happen. The message "Add your name and what happened." was put about 1,900px up the page, off-screen. | The message should be in view. | FIXED (`fail()` now scrolls to the top, as `alertInline()` already did) |
| 4 | broken (dead buttons) | Residents and Property pages, support worker | Looked at Residents | Workers saw **Add property** and **Edit property**. The server refuses both. The auditor and agent could also open the `#/property/new` form by its link. | Only managers and admins see them. | FIXED (`canEditProps()` in `shell.js`) |
| 5 | broken (dead links) | Dashboard, managing agent | Clicked "Open today's audit" and the Recent notes rows | Every one led to "You don't have access to this". | No link to a page they cannot open. | FIXED (links shown only when `canOpenPage` allows them) |
| 6 | confusing | "Before you finish: 1 note waiting to be signed" banner | Signed in as the auditor, managing agent and RSL | Each saw a reminder about Jo's unsigned note, which they cannot sign. | Only people who can sign notes see it. | FIXED (`reminders()` returns early unless `canAdd()`) |
| 7 | broken (accountability) | Every "Your name" box: missed visit, cancel session, sign note, welfare call, mark done, late entry | Sent a missed visit with `worker: "X"` while signed in as Jo | Saved as "X". With real sign-in, anyone can record or sign a note in someone else's name. | The server should stamp the signed-in person, and the box should show it read-only. A name typed for a picked-up session is a separate case. | DECIDE (it touches the approve and sign code that fix-with-ai is changing) |
| 8 | confusing (demo) | Today → "Start a session with someone else" | Looked for a colleague's tenant as Jo | Not shown. The only other worker, Tom Hart, has no manager in the demo, so Jo has no team-mates. The manager cannot see Tom's tenant Sam either. | For demos, put Tom under Sam Patel. `access.test.js` relies on Tom being in another team, so that test would need a third worker. | DECIDE (I tried the fix and reverted it because that test failed) |
| 9 | confusing | Check and sign → Back to "Write it up" → Write my note again | Used the compliance check's "Add" link to fix one gap | Both next steps I had already accepted came back as "2 waiting" and had to be accepted again. | Accepted steps stay accepted. | REPORT (Check and sign is fix-with-ai's area) |
| 10 | confusing | Check and sign, the CRM summary before signing | Accepted two next steps | The summary shown before signing ended "Next step: [NOT GIVEN]". After signing, the saved summary was correct. | The preview should match what will be saved. | REPORT (fix-with-ai) |
| 11 | confusing | Check and sign | Typed my own next step on Write it up | 2 AI suggestions still had to be accepted or removed before signing. | When the worker has given a next step, offer suggestions without blocking. | REPORT (fix-with-ai) |
| 12 | confusing | Session → Write it up | Answered "How has your mood been?" on Questions (a Mental health question) | The pattern check still said "Mental health is scored 6 but this note does not mention it". The check reads only the write-up, not the answers. | Count the Questions answers, or tell the worker to tick the risk. | OPEN |
| 13 | confusing | Get ready, after a welfare call | Did a full session, then a welfare call | The next Get ready took its focus from the welfare call's AI review ("follow up 'Next session'"), not the real session. | A welfare call should not replace the last session's review for planning. | OPEN |
| 14 | confusing | Sessions list | Saved a welfare call | Shown as "No proof yet · Talk only", like a failed session. | Welfare calls are not expected to have proof, so label them differently. | OPEN |
| 15 | confusing | Visit page, old note | Added a proof photo to a talk-only note with no outcome recorded | The pill changed from "Talk only" to **"Outcome achieved"**. | Proof on file is not the same as an outcome achieved. | OPEN |
| 16 | confusing | Actions → audit tasks | As the manager, pressed Mark done on Jo's task and then Sign off | The manager closed the task on Jo's behalf and then signed off their own claim. Also, after Jo said "done", the "No risk management plan" warning was still on the same page. | Sign-off by a different person than the one who did it, or at least show it. | DECIDE |
| 17 | confusing | Staff page → Move… | Chose a new key worker | A browser `prompt()` box asks for the reason. In the app's browser pane it was dismissed silently and nothing moved. iPads show these boxes inconsistently. | An inline reason box. | OPEN |
| 18 | confusing | Auditor: Files page, visit page | Looked around as the read-only auditor | The drop sorter, Upload, Edit and Add late entry are all shown. The server refuses them with a clear message. | Hide write buttons for read-only roles. | OPEN |
| 19 | confusing | Add resident → Key worker | Admin adding a tenant | The suggestions list held only "Jo Bloggs" (taken from existing tenants), not Tom Hart or the new Casey Newman. It is free text, so a typo makes a tenant whose key worker is not on the staff list. | Offer the staff list (workers and managers). | OPEN |
| 20 | confusing | Dashboard → "Risk not worked on" flags | Opened each flag | They open the Actions tab, not the session history or plan. | Open where the gap is. | OPEN |
| 21 | confusing | Analyse support log | CSV rows with a future date (20/12/2026) and Duration "abc" | Both accepted without a word. | Flag future dates and durations that are not numbers. | OPEN |
| 22 | confusing | File audit, no request date | Ran a file audit without filling the form | It still showed "117 days to the due date · Due Tue 6 Apr 2027". | No due date unless a request date is given. | OPEN |
| 23 | confusing | Add staff (admin) | Saved a new person with a 5-character password | The error showed, but the staff row had already been saved (only the sign-in failed), and the page was not refreshed. | Check the password first, or save both or neither. | OPEN |
| 24 | confusing | Copy for RMS → Copy all, on a phone | Pressed Copy all | When the clipboard is blocked the button says "Selected: press Ctrl+C". Phones have no Ctrl key. | "Selected: tap and hold, then Copy" on touch screens. | OPEN |
| 25 | confusing | Resident → Sessions → Record missed visit | Recorded a missed visit for Alex on the same day as a signed session | No question asked. | A gentle "You already saw Alex today. Still record a missed visit?" | OPEN |
| 26 | cosmetic | Demo mode: Get ready for any resident | Opened Get ready for Robin | The mock plan text talks about "Alex" and "Week 6" (Robin is in week 62). The mock 8-week plan always comes back as 4 weeks. | Demo only: the mock should use the resident's own name. | OPEN |
| 27 | cosmetic | Dates shown as 2026-12-16 | Dashboard recent notes, "Note not signed" flag, search results, day-audit findings | ISO dates sit next to friendly ones ("Thu 10 Dec"). The CRM text mixes "by 16/12/2026" and "by Thursday, 17 December 2026". | One UK format everywhere. | OPEN |
| 28 | cosmetic | Check and sign | Accepted the last suggestion | The "Ready to sign" toast sits on top of the Approve and sign button for a moment. The "I have read this note" checkbox has no accessible name (it reads as "on"). | Toast clear of the button; label linked to the checkbox. | REPORT (fix-with-ai) |
| 29 | cosmetic | Audit task default due date | Set a task on Thursday | Due date defaulted to Sunday 13 Dec. | Next working day or +3 working days. | OPEN |
| 30 | cosmetic | RSL governance | Managing agents table | "1 properties". | "1 property". | OPEN |
| 31 | cosmetic | Files drop sorter | Filed a dropped file | After filing, the row's resident box went back to "Pick…". Alex and Casey both show as "Room 2" (different houses) in the residents list. | Keep the choice; show the house too. | REPORT (design/Files area) |

## Checked and fine

Sign-in; Today; reload and Back/Forward mid-session (typed answers kept); Elaborate and Elaborate all; proof photo during a session; next steps; resident signature; "did not sign" with a reason; CRM summary and Copy for RMS values; welfare call; cancel session (with a clear message when the reason is missing); handout with Print/PDF; picking up an open session as manager ("Picking up" card shown); set an audit task, mark done, send back, sign off; Today's audit; worker audit; file audit; Add resident from forms through to save; Files drop sorter; search (Ctrl+K) with Ask AI; Ask about a resident.

Phone (375px) and iPad (768px): no page scrolls sideways (20 worker pages and 11 manager pages checked).

Server refusals: across 18 attempts each for the auditor, managing agent and RSL, every action they should not do was refused with a plain message. Examples: approve, missed visit, assign, create a sign-in, add a property, archive, read a proof; and Ask AI for the agent and RSL. The auditor's audit-task-only rule gives its own message. The RSL's search gives counts and initials only.

## Not covered

- Real Claude AI: everything ran on the mock. Real wording, speed and cost were not tested.
- Real file uploads from a phone camera: the photo was simulated with a generated image.
- Printing and PDFs: the buttons appear, but no output was checked.
- The 48-hour late-entry path and day close at 17:30 were not checked. The run was at 23:40, so the day was already closed.
