# notes-live.md: the visit itself (screens 4–8, helper 2)

Five screens, in order: `checkin` (4 min) → `focus` (22) → `agree` (44) → `safe` (52) → `felt` (56, "1 min behind") → `finish`.
Every screen: `K.header(c, { worry: true })`, `K.progress(c)`, one main button, "Didn't happen?" quiet link (sheet `didnt`),
floating Ask chat with its own `ask` / `sugg` / `chatDemo`.

## 1. Before → after (session screen #/live)

| Before | After |
|---|---|
| Five bars stacked above the task (header, pill, 4-stage bar, voice bar, All tasks + dots + layout picker + stage block) | Header + the one kit progress bar, then the task. Nothing else above it. |
| Two clocks ("8 min in" and "1h 22 left") | One: the kit progress shows "22 min in · On time · 68 min left of 90" and the lateness ("1 min behind"). |
| 1 card per task, ~9 cards (3 check-in, 2 focus, agree, safe, felt…) | 5 screens. Check in merges last time's steps + what's gone well + today's questions (3 numbered parts on one screen). Today's focus shows step 1 then step 2 on the same screen (button "Save and next step"). Safeguarding gets its own screen. How it felt merges faces + their words + How did Alex seem. |
| Outcome row + Back/Next + Finish + tools bar (5–9 buttons) | One green button per screen. Done / Not today / They said no moved inside each question (chips). The rare paths sit behind "Didn't happen?" (kit sheet, reason box beside the choice). |
| Done marks and moves after a pause; tapping again undoes | Marking (chips) never moves you; only the green button moves on. |
| Six step-result buttons in the bottom bar | "How did it go?" chips inside the card: Done together / Did it alone / Tried / Blocked / Declined / Not discussed, with a status pill showing the choice. |
| Stage guidance only on the first task, as a long block | Each screen has its own "What to say" / "Ask Alex" box; the rest of the guide (what to expect, if they say no, tips, why this step) is one fold per step. |
| Voice bar always showing, bent Dictate button | Voice is inside every answer box (`K.ans`, "Say it"); listening state shown with provisional words (`mic=well` or `mic=q2`). |
| Seven tools in the bottom bar, two ways into the assistant | Tools in the header "…" sheet. Per direction 3 surfaced inline on focus (Their words, Photo proof, Note). One assistant: the floating chat. |
| Four layouts (Classic, Route, Cards, Climb) | One standard layout per direction. Removed. |
| Card floating in empty space on laptop | A: two columns inside the 1080 page on focus / agree / felt (do it ‖ record it). B: main cards + side "Today's visit" card. C: 2-column card grid. All drop to one column when the big chat takes half the page (container query). |
| Finish hidden until the last task | "Finish session" is the felt screen's main button; lateness shows in the progress from the start. |
| Captures don't know their question | Inline tools sit inside the step they belong to ("Add to this step" in B). |

Checks that survive (where):
- Safeguarding question: `safe` screen, "Any safeguarding worries today?", "Ask yourself" line word for word from liveview.js, "No worries today" / "Yes, I'm worried: raise a concern" (opens the kit `worry` sheet), 999 + on-call line, "When to raise a concern" fold (the 4 SAFETY lines from guide.js).
- Worried?: header on every screen.
- Reasons: "Didn't happen?" on every screen; the kit sheet says today's focus and safeguarding need a reason. The safe screen also says "Every visit needs an answer here. If it didn't happen, say why."
- Who / when / whose idea (+ optional size): agree screen chips (Alex / Sam / Both; Tomorrow / In a week / Next visit / Pick a date; Alex's idea / Agreed together / My idea; Small step / Stretch step), up to 3 steps, friendly table / pill list of what was agreed.
- Their exact words: green-edged `K.ans` "Alex's words" for what's gone well (question kept word for word: "What's gone well since last time?"), today's questions, felt in their own words. Worker's view (blue): What Alex did themselves, How did Alex seem.
- Photo proof, notes: inline on focus + "…" sheet everywhere. Material ("Groups near you", Ready), Watch and try, Show Alex (shared screen): option rows on focus. Guide: fold per step + "…". About Alex: "…" (and B's side card button). Assistant: floating chat. Voice: in every box + Voice command in "…".
- Offline drafts: focus header reads "No signal · saved on this phone"; others "Saved".
- Timer: kit progress on every screen.
- Last time's steps: 2 questions in the app's own wording ("Last time you were going to … How did that go?").
- Do together ticks with an "n of 3 done" count (ring in C).

## 2. Sources used per direction

- **A Calm and focused**: wise numbered steps (1, 2, 3 circles, ✓ when done) and pale status pills; notion/cal hairline sections, no cards or shadows; superhuman one-task focus (one column on phone, calm two-part split on laptop); cal 8px buttons and 760px column for the short safeguarding screen.
- **B Warm and friendly**: airbnb big 20px cards and a sticky side card on laptop that folds into the page on phone ("Today's visit · 3 of 8 done"); todoist tick circles and crossed-off tasks in the agenda and Do together; basecamp per-stage pastel paper (kit tint) and marker edge on "What to say"; airtable friendly "What we agreed" table/list (side card on agree) and the dashed "add a step" form; "Add to this step:" capture chips.
- **C Colourful with progress**: miro/monday stage-tinted hero with a ring (step 1/2, 2/3 agreed, 1/3 check in), 6px stage-coloured card bands, monday status pills everywhere a status shows (asked, Ready, Done together, Needs an answer); oura ring for Do together progress and a big 4/5 ring for How it felt; spotify round tool buttons and the #121212 dark ladder (`C-phone-felt-dark.png`).

## 3. For the lead (kit)

- Added a `<style>` block from live.js, all selectors `.x-live …` (sections, agenda, hero, grids, red option). `.x-live` is a size container: its 2-column grids switch on at 900px wide, so they collapse when the big chat is open.
- `K.ring` would help: three helpers draw rings by hand with `.ring`; the label shows "2/3" while the aria-label says "2 of 3 done together".
- `.opt` has no danger variant; I added `.x-live .opt.x-red`.
- The kit `didnt` sheet's reason text ("Alex wants to visit one first") fits focus only; a per-screen reason default would help (e.g. safe: "Ran out of time").
- The fab sits over the page content (not the button) on phone; it can cover the 5th face on felt. A bit more bottom padding in `.scroll` (e.g. 72px) would fix it for all screens.
- B's progress pills say "How it felt · now" on the safeguarding screen because PARTS has no safeguarding part; fine, but the lead may want "Wrap up" as the PARTS name.
- The mockup server on 127.0.0.1:3207 changed to serving the app part-way through, so the listening-state screenshot (`mic=well`) was not taken; all other shots were taken before that.
