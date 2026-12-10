# Auditor test: council / HB reviewer walk-through (10 Dec 2026)

Done as an internal auditor ("Ana Auditor"), then as manager "Mo Manager" and worker "Jo Bloggs", on the demo data (mock AI), port 3102, laptop size and iPad size (768x1024). Fictional residents only. This checkout has three residents (Alex, Sam, Robin); there is no Jamie in `data/residents.json`.

## What I ran

| Check | Result |
|---|---|
| File audit, Alex | 12/20 AMBER. Two High "scored N with no plan" findings: correct (Money 7, Mental health 6, no plan on the SD-9). |
| File audit, Sam | 12/20 RED (automatic: no records for 62 days, 10 Oct to 10 Dec). HB claim name "Sam Exampel" mismatch and passport scan in Proofs: both correct. |
| File audit, Robin | 9/20 RED. 28 copied notes (correct: the demo notes repeat every few weeks), 12 periods with no face-to-face visit, Work and training 6 with no plan. |
| Today's audit | Works. Shows 3 sessions "Missing" (weekly contact due) and whole-file rule counts. |
| Worker audit (Jo Bloggs) | Works. 10.5/20 average, RED worst, top 3 to fix with the residents and dates. |
| Analyse support log | Made-up RMS-style CSV for Sam (5 rows: a copied note written 17 days late, a "wifi password" in a note signed "Office", a low-mood disclosure with no referral, a 27-day gap). All of them were found. Nothing saved. |
| Task loop | Manager set 2 RED findings as tasks; worker marked both done; manager signed off one and sent one back. Dashboard "Needs your attention" showed both "Audit task to sign off" and "RED audit: no tasks set" for Sam. Everything is append-only (checked in the store). |
| PDF | Printed (10 pages). Every report section is in it; only the back link and buttons are hidden. The file name comes from the page title `Robin Placeholder - Jo Bloggs - Support Audit - RED - 2026-12-10`, which matches the format. |

## Problems, worst first

1. **Dead end: a manager could sign off a fix that never happened.** The worker types "added a late entry" and the manager sees only that sentence. Nothing shows whether a late entry exists. I signed off a task whose late entry was never written. **Fixed.**
2. **A missing finding: an undated risk assessment passed without a word.** Robin's SD-9 says only "reviewed quarterly", with no date. All the date rules (done within 6 weeks, 3-month review, redone in 12 months) quietly skipped, so a file 14 months old raised no risk-assessment finding at all. A council reviewer would ask for the date first. **Fixed** (new High rule "Risk assessment has no date").
3. **Findings did not link to the evidence.** A note finding gave "Source: Note for 3 Dec 2025" as plain text, so you had to hunt for it among 35 sessions. Findings that do not come from a note (no plan, no records, no in-person visit, late or overdue assessment) showed no source at all. **Fixed**: note findings now link to the note, and the others name the document (for example "SD-9 Risk assessment").
4. **Too much repetition.** Robin had 50 findings on screen and 56 items in the Actions "From the latest audit" list. "Set all as tasks" would have created 56 tasks, 28 of them for the same problem. The same repeated notes were also reported a second time as 4 "Same one-liner 8 times" findings. **Fixed**: one block (with a line and link per note) and one task per kind of finding, and no one-liner finding where the notes are already reported as copied. Robin's task list is now 10 items.
5. **Tasks lost track of their note.** A task said "Note copied from an earlier note" with no link, and the Late entry form did not pick the note. **Fixed**: tasks keep the note, show "open note", and the Late entry form opens on that note.

## Left as they are (and why)

- **Mock AI text is generic.** For example, it says "High risks without a plan" for Sam, whose only 5+ risk has a plan. That comes from the demo mock, not the rules; the real AI gets the rule facts.
- **Gaps are counted twice.** In the CSV analysis, a 27-day gap with no records is also inside a 34-day "no in-person" gap, so it counts against both. This needs a judgement on scoring, not a quick fix.
- **Bank statements are flagged as "ID or login kept in Proofs".** A reviewer may accept a bank statement as proof of rent support. That is a policy call for the user.
- **Today's audit can look contradictory.** It says "Day closed ✓ Everything started today is signed and audited" while also listing 3 sessions Missing. Both statements are true (the missing sessions were never started), but it reads oddly.
- **Dates in the worker audit.** Some lines use raw dates ("session 2026-10-28").
- **Task status is not in the PDF.** The PDF does not show which findings were set as tasks or signed off. That would need a new section.
- **Old tasks have no link.** Tasks set before this change have no note link or late-entry check. Only new tasks carry the note.
