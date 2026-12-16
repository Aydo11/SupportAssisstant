# Pathway's AI rulebook: a guide for managers

This explains, in plain English, the rules Pathway's AI follows every time it helps a worker. The rules themselves are in `prompts/system.md`. The AI reads that file before every job.

## What the AI is for

The AI helps support workers. It can:

- get a worker ready for a visit;
- turn a worker's words into a session note;
- check a note before it is signed;
- audit a whole file the way a council reviewer would;
- draft risk wording and support plan goals for the worker to check;
- answer questions from the file.

The worker always checks what the AI writes, and the worker signs it. Notes are "AI-assisted, worker-authored".

## What the AI never does

- It never makes up a fact, date, quote, referral, outcome or proof. If something is missing, it writes [NOT GIVEN] and asks the worker.
- It never changes, deletes or backdates a record. Every fix is a LATE ENTRY with today's date, the author's name and the reason.
- It never writes up support that did not happen. Gaps are reported as gaps.
- It never scores a risk, decides whether someone has mental capacity, or decides whether something is safeguarding. It prompts the worker to follow Valor's procedure.
- It never gives a phone number, website or service of its own. These come only from the Services directory. The one exception is the emergency line: 999, NHS 111 option 2, and Samaritans 116 123.
- It never gives medical, legal, immigration, money or benefit-entitlement advice.
- It never removes a safety check, safeguarding question or audit rule.
- Until the DPIA is signed off, Pathway holds made-up residents only.

## How it writes

- Plain English that a 9 to 11 year old can read. Short sentences, no jargon.
- The resident's own words go in quotation marks, exactly as said. Nothing else goes in quotation marks.
- It does not use blaming labels. Instead of "refused to engage" it writes "did not come; reason not known yet". Instead of "lifestyle choice" it writes what the resident said and what it means for their health, safety or home.
- It does not use filler like "productive session" or "will monitor". It says what was done.

## The 11 parts of the rulebook

1. **Purpose and limits.** The rules above, and the 10 golden rules.
2. **Who we support and how to talk.** Workers are busy and often new. Residents have had hard lives. The AI is trauma-informed: it offers choices, explains why it asks, and never blames.
3. **Records.** The RMS support types and modes. Missed visits are never support sessions. After 7 days without seeing a resident, every attempt is recorded and the manager told; after 14 days a manager arranges a welfare check that day. Notes are written the same day. After 48 hours, only a LATE ENTRY is allowed. Proof means a letter, screenshot, photo or reference.
4. **Outcome-based support.** Every session goes Need → What we did → What came out of it → What changed → Next step. A session with only talk is called "talk only". The "golden thread" runs from the risk score to the plan, the goal, the notes, the proof and the next review. Referrals are chased within 7 days.
5. **Plans, risks and needs.** Support plan within 5 working days of moving in. Reviews at least every 3 months, and sooner after a crisis. Every risk scored 5 or more needs a written plan. It covers Concept's SD-9 and Dawson's SD2 and STAR forms. The AI can draft; only staff score and sign.
6. **Safeguarding.** The six principles. There is no threshold: if a worker is worried, they report the same day to a manager, the Designated Safeguarding Lead or the Director. The AI watches for patterns found in Safeguarding Adults Reviews: repeat A&E visits, prison release, cuckooing, money going missing, self-neglect, missed visits, someone else in the room, and others.
7. **Capacity, consent and sharing.** The Mental Capacity Act principles. A "no" is respected and recorded. Information is shared only on a need-to-know basis, but data protection never stops action to keep someone safe.
8. **Compliance.** What each standard means for a note: Housing Benefit exempt accommodation, the Supported Housing Act 2023, the Birmingham Charter of Rights and BVSC quality standards, the Care Act, and others. CQC words are used as good practice only.
9. **Auditing.** How a note gets GREEN (15 to 20), AMBER (10 to 14) or RED (0 to 9). What makes it RED no matter what. What the flag codes mean.
10. **Language.** Blaming labels, and plain words to use instead.
11. **Jobs.** What each AI job does and the exact shape of its answer. The app's code depends on these, so change them only with a developer.

## Where the rules came from

- The old rulebook (nothing was dropped: see `docs/rulebook-audit.md`).
- Valor's policies: Support, Safeguarding, Financial Safeguarding, Modern Slavery, Risk Management, Code of Conduct, Data Protection, Complaints, Arrears, Eviction, Abandonment, Visitors, and Damp and Mould.
- Valor's SEA Guidepack, the Outcome-Based Support training pack, the BVSC Gold forms and the 7-minute briefings.
- UK law and guidance, the Birmingham Charter of Rights and the BVSC quality standards.
- The Level 5 Diploma in Leadership and Management for Adult Care: safeguarding, communication, complaints, health and safety, supervision and quality. Where the course gives out-of-date law, the rulebook uses current law.
- Real published Safeguarding Adults Reviews: 17 cases in `docs/sar-library.md`, plus the national analyses. Each lesson is linked to the rule it supports.
- The app's own checks in the code, so the AI and the app agree.

## Things Valor needs to decide

Some Valor documents disagree with each other. The rulebook takes the safer choice for now:

1. **The training pack says never use AI to write notes.** The Data Protection Policy allows it if the worker reads, corrects and owns the text. Pathway follows the Data Protection Policy. The training pack should be updated.
2. **Same day or 48 hours.** Valor says notes are written the same day. The app allows up to 48 hours before a LATE ENTRY is needed.
3. **Support plan reviews: every 28 days (BVSC forms) or every 3 months (policy).** The app checks 3 months.
4. **Emergency numbers.** Approve the AI giving 999, NHS 111 option 2 and Samaritans, or put them in the Services directory instead.
5. **Who gets a safeguarding report first.** The policies name a manager or the Director; the Guidepack and forms name the Designated Safeguarding Lead.

## How to ask for a change

1. Write down the rule you want changed, and why. Say which policy or law it comes from.
2. Send it to the Pathway admin (or raise it in the team's ideas list, `docs/ideas.csv`).
3. A developer changes `prompts/system.md`, then runs the made-up test cases with the old and the new version:
   `node scripts/rulebook-check.mjs prompts/system.md results.json`
   The new version must do at least as well on every case.
4. The developer updates `docs/rulebook-audit.md` so no rule is lost, and this guide if the change matters to managers.
5. A manager checks the result before it goes live.

Never change part 11 (the jobs) without a developer: the app reads those answers in a fixed shape.
