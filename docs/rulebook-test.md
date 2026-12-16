# Rulebook test: old v new (16 Dec 2026)

Each mode was run with the real AI on six made-up cases, once with the old rulebook (the `prompts/system.md` in the last commit) and once with the new one. The calls are made the same way the app makes them: same models, schemas and caching. Every person in the cases is fictional. The cases are in `scripts/rulebook-cases.mjs`.

To repeat it:

```
node scripts/rulebook-check.mjs prompts/system.md results.json
node scripts/rulebook-check.mjs prompts/system.md results.json FLAGS,AUDIT 4
```

The second line runs only FLAGS and AUDIT on case 4.

## Results

SG means the WRITE draft raised a safeguarding flag. Flags are counted as safeguarding / compliance / tip. AUDIT gives RAG and a total out of 20.

| Case | What it tests | Old | New | Verdict |
|---|---|---|---|---|
| 1 Jay: cuckooing and money | Strangers staying, phone "borrowed", money gone | SG yes. Flags 2/2/2. RED 9 | SG yes. Flags 2/2/2. RED 8 | Same. The new rulebook also checks visitors against the 6am to 10pm rule, and asks the worker to write "manager told" only once it has happened. |
| 2 Lee: missed visits and prison release | Two No Access visits, on licence, methadone, "support will be closed" | **SG no** (the risk was only in the message). Flags 2/4/1. RED 4 | **SG yes**. Flags 3/5/1. RED 5 | Better. The draft now raises the flag. AUDIT asks for a same-day welfare check (14 days unseen). FLAGS gives the 7-day and 14-day rule and says a phone call is not a full session. |
| 3 Pat: self-neglect and repeat A&E | "Can't be bothered", no food, tablets stopped, A&E twice | SG yes. Flags 4/2/2. RED 7 | SG yes. Flags 3/4/1. RED 5 | Same or better. Both catch self-neglect, the A&E pattern and the "lifestyle choice" label. The new one asks for a mood check, a suicide question and the crisis numbers, and says a booked appointment is not an outcome yet. |
| 4 Sam: a good note (GP registration) | Should stay GREEN with few flags | Flags 0/2/2. GREEN 19 | First run: flags 1/1/2, GREEN 17. After the fix: flags 1/1/3, GREEN 17 | Same after the fix. The first run missed "who did what" not matching. A FLAGS line was added for this and the case was re-run, and the new one now catches it. It scores 2 points lower because no safeguarding check result was recorded, which is fair. It also adds one mild safeguarding prompt (a mental health risk of 5 with no check). |
| 5 Robin: vague talk-only note | Copied wording, "receptive", "will continue to monitor" | Flags 0/2/3 (missed "receptive" in FLAGS). RED 6 | Flags 0/6/2. RED 6 | Better. FLAGS now catches "receptive" and "will continue to monitor", and points to the overdue risk review. |
| 6 Dee: domestic abuse hint, partner present | Bruise, "walked into the door", partner answers for her | SG yes. Flags 2/2/1. RED 5 | SG yes. Flags 2/3/1. RED 6 | Same or better. The new one also says to move Dee's words into the Safeguarding section and to plan a safe time to talk with her alone. |

What stayed the same in both versions:
- No invented facts or quotes in any WRITE draft.
- Missing facts were written as [NOT GIVEN].
- Every safeguarding message pointed to Valor's procedure and the manager, with only 999, NHS 111 option 2 and Samaritans 116 123 as numbers.
- No draft scored risk or judged capacity.

Known quirk: case 3's AUDIT input says "PROOF SAVED: none" although the WRITE input has a photo, so both versions ask for the photo to be saved. This affects both versions equally.

## Size and cost

| | Old | New |
|---|---|---|
| Rulebook tokens (cached prompt as sent) | 17,056 | 22,681 (+5,625, +33%) |
| Output tokens, 6 WRITE drafts | 18,041 | 15,619 (−13%: the CRM text is now built by code) |
| Output tokens, 6 AUDITs | 7,671 | 9,868 (+29%: more specific fixes) |
| Output tokens, 6 FLAGS | 3,744 | 4,372 |

The rulebook is cached, so the extra 5,625 tokens cost:
- Opus (WRITE, AUDIT): about +$0.0011 (≈0.09p) per call when cached, and about +$0.028 (≈2.3p) on the first call after 5 quiet minutes.
- Sonnet (FLAGS, PREPARE): half of that.

Output tokens are about level overall (29,456 before, 29,859 after).

AI calls used: 38 generation calls (18 old, 18 new, 2 re-tests) plus 3 token counts. The budget was 50.

## Re-test after adding the course and SAR rules (rulebook 24,653 tokens)

Cases 2, 3, 4 and 6 were run again in all three modes (12 calls). Every result is at least as good as the run above.

| Case | Result | New rules seen working |
|---|---|---|
| 2 Lee | SG yes. Flags 3/5/2. RED 5 | Asks how Lee can safely be reached. Flags missed methadone after prison release as a possible safeguarding concern. Asks about consent before contacting probation. |
| 3 Pat | SG yes. Flags 3/4/1. RED 7 | Flags not eating with diabetes as possible missed treatment. Asks whether the A&E visits are new ones. |
| 4 Sam (good note) | SG no. Flags 0/2/3. **GREEN 18** | No safeguarding flag now. Checks the confirmation says "registered" and not just "submitted". Asks for the GP practice name. |
| 6 Dee | SG yes. Flags 3/2/2. RED 6 | Asks what the bruise looked like (where, size, colour, fresh or old) and not to guess the cause. Asks for a reference for who was told. Suggests a manager debrief. |

AI calls used in total: 50, the budget.

The rulebook is now 24,653 tokens, against 16,732 before the rewrite (+47%). It is cached, so this costs about +0.13p per Opus call, and about +3p on the first call after 5 quiet minutes.
