# After the visit (screens 10–13): notes from helper 3

There are 4 screens: `finish` (10, recap, 57 min), `check` (11, sign, 66 min), `sign` (12, sign, 80 min) and `done` (13, done).
Today the same work takes 5 views: the finish summary, then the stages Tell me and fill the gaps, Check the note, and Read back and sign on separate pages, then the resident page.

## 1. Before → after

| Today | After |
|---|---|
| Finish summary (`liveview.js` drawSummary): time and length, done/not today/said no counts, task rows, their words, photos, notes, worries, the 48 h line, Write it up now / Back to the session / Write it up later | **finish**: time and length, "Saved on this phone", "How the visit went" (each part with a status pill), and the not-done focus step with its reason box right there. The quiet actions are **Back to the visit** → `felt` and **Write it up later**, with the 48-hour / LATE ENTRY line on the page. |
| Stage 6 "Tell me and fill the gaps" (tellCard: voice recap, transcript, offline; then "Fill in the boxes", then answer what's still needed) | The recap moves onto **finish**: a big Say it, the transcript box marked "Your account", and "Works with no signal: kept on this phone". The gaps move into **check**: they sit inline in the note, and you fill them by tapping, typing or Say it. |
| Stage 7 "Check the note" (sections, sentence sources, must-fix list, questions before approval) | **check**: the note in its sections (noteHeadings order). Gaps are highlighted inline, AI lines are marked "Draft: check it" with a Looks right button, the tenant's quote is marked as their words, the safeguarding question sits in the note, and next steps show who, by when and whose idea. A checklist of 10 checks sits beside the note on laptop and is folded on phone. A block hint, such as "2 gaps to fill and 1 drafted line to check before you can sign", is shown, and while anything is left the main button reads "Fill the next gap (3 left)". |
| Stage 8 "Read back and sign" (read-back lines, That's right / Change this, signature pad, did not sign + why, CRM summary, declaration, sign blockers) | **sign**: kept as its own screen because the read-back is done with the tenant (turn the screen round or use "Show Alex"). It has the tenant's signature, the worker's declaration and a 4-item "To sign" list. If the declaration is not ticked, "Sign the note" shows "Tick the box above to sign". |
| (nothing: back to the resident page; nextprep made the next Get ready in the background) | **done**: signed time and on time, what happens next (manager sees it, tasks made, read-back result, how corrections work: LATE ENTRY only), and a preview card of next week's Get ready ("Next visit ready", preparation draft). The main action is **Next week's Get ready** → `ready-focus` and the quiet one is **Back to Today**. |

**Every check and audit rule is still there:**
- Their words, exactly (`tell` required): the check list, and the quote is marked "Alex's words".
- Nothing still needed (gaps) and Told about the visit: check items 1 and 5–6.
- Today's focus needs an outcome or reason (`focus` required): the reason box on finish, and check item 3.
- Next step: who, by when, whose idea (`next` required): the next steps table, and the "by when" gap.
- Safeguarding check answered (`felt` required): the question in the note. "Yes, I'm worried" opens Worried?.
- Full note / no must-fix / RED (`check`, signLeft): check item 8.
- Unchecked drafted lines (the tell-marks "check this"): check item 7.
- Proof: a photo or "No proof today" (soft): check item 9.
- 48-hour rule / LATE ENTRY: on finish ("Sign it by…"), check item 10, on sign ("Signing now is on time"), and on done (corrections are added as a LATE ENTRY).
- Read back and the change request (`readBackProblem`): the That's right / Change this chips, with a box in Alex's words.
- Signature or "did not sign" + why: on sign.
- Declaration "I have read this note and the summary…": on sign, and it blocks signing.
- CRM summary: on sign ("Short summary for the records system").
- AI-assisted line: on sign.
- Worried? stays in the header on finish, check and sign (until signed). The floating chat is on every screen ("Help me word this gap": the AI only uses what the worker said).
- Offline: "Saved on this phone" and the recap kept on this phone.

**Left out of the mockup:** sentence-source pop-ups (there is a hint line, "Tap any line to see where it came from"), suggested next steps waiting to be accepted, the word-count/fact check mode, and "Also in <language>" on the read-back. They are not drawn, not removed: each can sit in the same places.

## 2. Ideas used per direction

- **A · Calm (notion, superhuman, cal, wise):** a single hairline-split column with no cards. The checklist is a plain list with square ticks, beside the note on laptop and folded on phone. Finish folds "How the visit went" away so there is one thing at a time. Plain pale status pills (wise).
- **B · Warm (airbnb, basecamp, todoist, airtable):** white sheets with ring shadows (basecamp) and 20px radius cards (airbnb). A side card via `cols` on laptop (airbnb sticky side card) that folds into the page on phone. Round ticks with crossed-off done items (todoist). Airtable-style friendly tables for "How the visit went", next steps and "What happens next". The next-week card is pastel sky (basecamp).
- **C · Colourful (monday, oura, miro, spotify):** each card has a stage-coloured top band (miro tints / stage colours). Big rings show "6/7 parts done" on finish, "7/10 checks done" on check, "3/4 to sign" and ✓ on done (oura). Status pills everywhere (monday 6px pills). Pill buttons come from the kit (spotify).

## 3. For the lead (kit)

- `.mk-page h2{margin:26px 0 8px}` leaks into the frames, so every `<h2 class="h2">` gets a big top margin. I overrode it with `.x-after .h2{margin:0}`; the kit should scope that rule to `.mk-page > h2`.
- `.dev.phone` / `.dev.laptop` have a fixed height, so a tall review screenshot isn't possible. An opt-in `?tall=1` would help helpers check content below the fold.
- A progress, laptop: the "How it felt" name is cut to "How it f…" because the felt segment is only 5 min wide.
- The `K.actions` main button has no disabled/blocked style. I used a label that says what is left ("Fill the next gap (3 left)") and an `on()` handler instead.
- What I added in `after.js` `<style>` (all `.x-after`): `.x-sec` (A hairline sections / B+C cards with a `--band` top border in C), `.x-gap` (amber dashed "Needed" gap), `.x-draft` ("Draft: check it" AI pill), `.x-ok`, `.x-line.todo`, `.x-bigmic`, `.x-block` (blocked/ready hint), `.x-chk` (checklist), `.x-sig` (signature box), `.x-list`, `.x-ringrow`, `.x-fin`, `.x-rb`, `.x-nextcard`. The kit could absorb `.x-gap`, `.x-draft` and `.x-chk` as shared components.
