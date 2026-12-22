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

To run it on its own server with HTTPS and nightly backups, follow [docs/hosting.md](docs/hosting.md).

Everyone signs in. In demo mode the server prints one username and a fresh random password per role (worker, manager, admin, auditor, managing agent, RSL) to its console each time it starts. Outside demo mode an admin gives each person on the Staff page a username and a temporary password, which they must change when they first sign in. Five wrong passwords in a row lock an account for 15 minutes; a sign-in lasts 12 hours.

**First setup (not demo mode).** Outside demo mode Pathway starts empty: no made-up tenants, properties or staff. The first time it starts with no admin, its window shows a one-time setup code.
Open Pathway in a browser, choose **Set up Pathway**, and type that code, your organisation's name, and your name, username and password.
That makes the first admin. After that, setup is closed for good, and the admin adds everyone else on the Staff page.
A data folder is either demo or real for good: Pathway will not start `--demo` on real records, or for real on the demo's records. Give each its own `DATA_DIR`.

## How it works

| Step | Screen | API | Claude mode |
| --- | --- | --- | --- |
| 1 | Build roadmap (4, 8 or 12 weeks) | `POST /api/plan` | PLAN |
| 2 | Get ready: focus, why, Before / What to bring / After | `POST /api/prepare` | PREPARE |
| 3 | Session: resident's answers and "what you did" kept separate | `POST /api/write` | WRITE, then AUDIT as a separate call |
| 4 | Check and sign: sections tagged by source, audit score, RED blocks approval | `POST /api/approve` | – |
| 5 | Dashboard: notes and RAG counts | `GET /api/dashboard` | – |
| 0 | Forms: upload any provider's signed forms (PDF or photo); Claude decides each form's type from its content (needs assessment, risk assessment, support plan…; codes such as SD-9 or WR-9 map to types in `public/formtypes.js`, editable by admins in Settings), reads scores (other scales converted to 1-10, original kept), plans and goals; code checks them (`assessment.js`); worker confirms. Roadmap tab shows risk batteries (move-in vs now), quarters and goals | `POST /api/forms`, `POST /api/forms/confirm` | READDOCS |
| 5 | Sessions timeline (`public/timeline.js`): list with filters and "no contact" gaps, session detail, goal view, LATE ENTRY trail, missed visits, evidence pack (PDF), proof upload (server-stamped, SHA-256, never overwritten), alerts and worker figures on the Dashboard | `POST /api/missed`, `/api/late-entry`, `/api/proofs`, `GET /api/proof-file` | none |
| 7 | AI-first (`public/aicore.js`, `flags.js`, `search.js`, `digest.js`, `airoutes.js`): flags while typing and on the draft (pattern checks in code, judgement flags from Claude, manual "Flag" on selected text, roll-up on the Dashboard); "Ask AI..." edits with a before/after review per change (quotes, numbers and dates checked in code; signed notes only get a LATE ENTRY); global search (Ctrl/Cmd+K); "Ask about this resident"; weekly digest; append-only AI activity log | `/api/flags`, `/api/edit`, `/api/edit/apply`, `/api/search`, `/api/ask`, `/api/digest`, `/api/ailog` | FLAGS, EDIT, SEARCH, ASK, DIGEST |
| 6 | Support audit of the whole file, printable to PDF | `POST /api/audit` | Code checks (`audit.js`), then FILEAUDIT scores |

The support audit's factual checks (weekly coverage, late or batch notes, copies, risks without plans, HB claim, data protection) are plain code in `audit.js`, tested with `node --test`. Claude only scores the five areas and suggests actions; the RAG is worked out in code.

- The master prompt ("the rulebook") is in `prompts/system.md`. `docs/rulebook.md` explains it in plain English, `docs/rulebook-audit.md` shows where every rule lives, and `node scripts/rulebook-check.mjs` re-runs the made-up test cases against any version of it.
- Sample residents are in `data/residents.json`. Everything else is saved in the database, `data/pathway.db` (ignored by git; see below).
- Every reply is schema-checked JSON. Each AI job uses the model in the table below; Opus and Sonnet jobs have server-side refusal fallbacks turned on (Haiku has none).

## Two-step sign-in

- Two-step sign-in is **off by default**. Anyone can turn it on for themselves in **Settings → Two-step sign-in**: they scan a QR code with an app such as Microsoft Authenticator, type a code, and save 10 backup codes.
- To make it required, an admin opens **Settings → Two-step sign-in** and picks "Required for managers and admins" or "Required for everyone". People who need it set it up straight after their next password.
- Lost phone: an admin chooses **Reset two-step** on that person's Staff page (Sign-in tab). Admins can't reset their own; a lone admin signs in with a backup code instead.

## Where the data lives

- Everything the app saves is in one file: `data/pathway.db` (or `pathway.db` in `DATA_DIR` if you set it). It is a SQLite database, built into Node, so there is nothing extra to install. Uploaded files (proofs, request files, chat files) stay as files under `data/uploads` and `data/chat-uploads`.
- Each resident is one row. Notes, audit history, late entries, the logs and the daily audit runs are rows that are only ever added: the database itself refuses to change or delete them. A fix is always a LATE ENTRY.
- A save writes only what changed, all at once or not at all, so a crash can't leave half a save.
- Moving from the old files: the first time the new version starts, it reads `store.json`, `properties.json`, `added-residents.json` and `day-audits.jsonl` into the database in one go, then renames each to `*.migrated`. Nothing is deleted. Keep the `.migrated` files until you are happy, then archive them.
- The Residents list comes from the database 100 at a time (`GET /api/residents?limit=&offset=&property=&worker=&q=`). Pages that count every resident show "Load 100 more" when there are more.
- **Back up**: stop the server and copy `pathway.db`, or, while it runs, `node -e "new (require('node:sqlite').DatabaseSync)('data/pathway.db').exec(\"VACUUM INTO 'backup.db'\")"`. Copy the `-wal` file too if you copy by hand while it runs (better not to).
- **One server only.** One server process owns the database and keeps the working set in memory (see the `shortcut:` in `storedb.js`). To run several servers behind a load balancer, the next step is managed Postgres.

## Which AI model does each job

The table is `MODELS` in `ai.js`. A job not in it uses Opus.

| Model | Jobs | Why |
|---|---|---|
| Opus 5.5 (`claude-opus-5-5`) | WRITE, AUDIT, FILEAUDIT, EDIT, RISKDRAFT, PLAN | The signed note, the audit checks, fixes to the note and risk or plan drafts: the record and the checks on it |
| Sonnet 5.5 (`claude-sonnet-5-5`) | PREPARE, GUIDE, HANDOUT, TELL, ELABORATE, STEPS, ANALYSE, RISKQ, ASK, DEBRIEF, STUCK, FLAGS, READDOCS, WEEKLY, DIGEST, ASSIST, SEARCH, PAGEHELP, COUNCILLINES | Help while working; code checks each reply and the worker confirms it |
| Haiku 5.5 (`claude-haiku-5-5`) | WELFARE, SORT, COLUMNS, SHEET | Short, frequent jobs whose reply code checks or a person confirms |

**To change a job's model without editing code**, set `AI_MODEL_<JOB>` in the environment (or `.env`) and restart. In PowerShell:

```powershell
$env:AI_MODEL_WRITE = "claude-sonnet-5-5"; node server.js
```

Remove the setting to go back to the table. A model the app does not know is priced as Opus on the cost card.

**AI costs** (Settings, admins only) shows roughly what the AI cost today, in the last 7 days, per session note (all AI spend divided by notes written) and by model. It is worked out from each call's token counts at the list prices in `ai.js` (`PRICES`, at about £0.80 to the dollar), so the AI account's bill is the true figure. The store keeps the last 5,000 calls: the job, model, token counts and pence only, never anything about a tenant. The demo AI is free and is not counted.

## Not done yet

Password reset by email, two-step sign-in, document upload, a real database, proof photo upload, and the full oversight dashboard from the design mockup.
