# Pathway (prototype)

An AI assistant for supported housing support workers. It turns a resident's needs assessment, risk assessment and support plan into an outcome-based roadmap, prepares each session (focus, questions, before / bring / after checklists), shapes the worker's rough answers into a proper session note, audits the note before it can be approved, and keeps the next session ready for any worker.

**Fictional residents only.** Do not put real tenant data in this prototype until a DPIA, secure hosting and a data processing agreement with the AI provider are in place.

## Run it

Needs Node 20+.

```bash
npm install
npm run demo          # no API key needed: canned AI replies, for clicking through
npm run try-ai        # demo logins and fictional residents, but real Claude (key in .env, see .env.example)
```

To use Claude Opus live:

```bash
ant auth login        # or set ANTHROPIC_API_KEY
npm start
```

Then open http://localhost:3000. Works on phones and laptops.

Everyone signs in. In demo mode the server prints one username and a fresh random password per role (worker, manager, admin, auditor, managing agent, RSL) to its console each time it starts. Outside demo mode an admin gives each person on the Staff page a username and a temporary password, which they must change when they first sign in. Five wrong passwords in a row lock an account for 15 minutes; a sign-in lasts 12 hours.

## How it works

| Step | Screen | API | Claude mode |
| --- | --- | --- | --- |
| 1 | Build roadmap (4, 8 or 12 weeks) | `POST /api/plan` | PLAN |
| 2 | Get ready: focus, why, Before / What to bring / After | `POST /api/prepare` | PREPARE |
| 3 | Session: resident's answers and "what you did" kept separate | `POST /api/write` | WRITE, then AUDIT as a separate call |
| 4 | Check and sign: sections tagged by source, audit score, RED blocks approval | `POST /api/approve` | – |
| 5 | Dashboard: notes and RAG counts | `GET /api/dashboard` | – |
| 0 | Forms: upload any provider's signed forms (PDF or photo); Claude decides each form's type from its content (needs assessment, risk assessment, support plan…; codes such as SD-9 or WR-4 map to types in `public/formtypes.js`, editable by admins in Settings), reads scores (other scales converted to 1-10, original kept), plans and goals; code checks them (`assessment.js`); worker confirms. Roadmap tab shows risk batteries (move-in vs now), quarters and goals | `POST /api/forms`, `POST /api/forms/confirm` | READDOCS |
| 5 | Sessions timeline (`public/timeline.js`): list with filters and "no contact" gaps, session detail, goal view, LATE ENTRY trail, missed visits, evidence pack (PDF), proof upload (server-stamped, SHA-256, never overwritten), alerts and worker figures on the Dashboard | `POST /api/missed`, `/api/late-entry`, `/api/proofs`, `GET /api/proof-file` | none |
| 7 | AI-first (`public/aicore.js`, `flags.js`, `search.js`, `digest.js`, `airoutes.js`): flags while typing and on the draft (pattern checks in code, judgement flags from Claude, manual "Flag" on selected text, roll-up on the Dashboard); "Ask AI..." edits with a before/after review per change (quotes, numbers and dates checked in code; signed notes only get a LATE ENTRY); global search (Ctrl/Cmd+K); "Ask about this resident"; weekly digest; append-only AI activity log | `/api/flags`, `/api/edit`, `/api/edit/apply`, `/api/search`, `/api/ask`, `/api/digest`, `/api/ailog` | FLAGS, EDIT, SEARCH, ASK, DIGEST |
| 6 | Support audit of the whole file, printable to PDF | `POST /api/audit` | Code checks (`audit.js`), then FILEAUDIT scores |

The support audit's factual checks (weekly coverage, late or batch notes, copies, risks without plans, HB claim, data protection) are plain code in `audit.js`, tested with `node --test`. Claude only scores the five areas and suggests actions; the RAG is worked out in code.

- The master prompt is in `prompts/system.md` (edit the [ORGANISATION], [MANAGING AGENT] and [RSL] placeholders).
- Sample residents are in `data/residents.json`. Approved notes are saved to `data/store.json` (ignored by git).
- Every reply is schema-checked JSON. Requests use `claude-opus-5-5` with server-side refusal fallbacks turned on.

## Not done yet

Password reset by email, two-step sign-in, document upload, a real database, proof photo upload, and the full oversight dashboard from the design mockup.
