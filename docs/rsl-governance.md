# RSL governance: the brief

## Who the RSL is
In exempt (supported) accommodation the **RSL** (Registered Social Landlord) is the landlord. It does not deliver support itself: it contracts **managing agents**, who run **providers / schemes**, which run **properties**, where the **tenants** live and get support. The council pays enhanced Housing Benefit only if that support is "more than minimal", and the regulator holds the RSL responsible for it. So the RSL needs one honest picture of every tenant, without reading anyone's file.

## The hierarchy
`RSL → managing agent → provider / scheme → property → tenant`

- Every property has one managing agent and one provider (`managingAgent`, `provider` on the property record).
- Every tenant rolls up through **their property only**. A tenant is counted once, in one property, in one agent. A property with no agent set rolls up under **"No managing agent set"** and is flagged, so totals always add up.
- Archived tenants (moved out) are left out of every figure.

## What the RSL sees (home page)
1. **One governance score**: the average file audit score out of 20 across every audited tenant, with its RAG (GREEN 15–20, AMBER 10–14, RED 0–9) and the audit coverage next to it.
2. **Flags first**, worst first. Each says *what*, *how many*, *where* (agent and properties) and *since when*: auto-RED files, open safeguarding flags (count only), no contact for 14+ days, RED files with no tasks set, audits overdue, a score below the RSL's minimum, and an agent whose score dropped sharply since last month.
3. **A table of managing agents, worst first**: tenants, audit coverage (% audited in the last 3 months), average score /20, RAG mix (GREEN / AMBER / RED / not audited), % notes written on the day, % sessions with proof, open RED tasks, overdue tasks, and the trend in score against a month ago.
4. Click an agent → its properties (same columns) → anonymised tenant rows.

## Roll-up rules (one module: `governance.js`, tested)
- Averages are **weighted by tenants**: the overall score is the mean over all audited tenants, never a mean of agent means.
- **Unaudited is not zero.** A tenant with no audit is shown as "Not audited" and left out of the average; they still count in the coverage.
- Coverage = tenants with an audit in the last *N* days (RSL setting, default 90) ÷ tenants.
- An audit is **overdue** when the last audit (or the move-in, if never audited) is more than *N* days ago.
- % on the day and % with proof are counted over sessions in the last 90 days (missed visits left out), summed across tenants, then divided once.
- Trend = average score now − average of the scores on file 30 days ago (from each tenant's audit history).
- The same add-a-tenant step builds the property, agent and RSL totals, so they always agree.

## What the RSL controls
- **Thresholds**: minimum score, audit frequency (days), no-contact days, the size of drop that counts as sharp. Every change is logged with who and when.
- **Requests**: ask a managing agent for an audit or an action plan, with a due date and a note. The request is logged and shows to that agent (role `agent`) as a task on their dashboard; they reply when it is done. The RSL sees open and overdue requests.
- **Nothing edits records.** Settings and requests are new entries; tenant files are never changed.

## Data protection (what the RSL may and may not see)
- **May see**: counts, scores, percentages, agent and property names, and per tenant only **initials and a reference** (a keyed hash, not the tenant id or name).
- **May not see**: names, note text, quotes, flag text, worker names, or links into a file. The server builds the RSL's data already anonymised; the page never asks for more.
- Safeguarding is a **count only**, never what it is about.

## "Works at 150,000 tenants"
- Target: the RSL home page answers in **under 1 second**, drill-downs under 0.5 s, on a normal laptop.
- How: each tenant is reduced to one small row of facts (agent, property, last audit, counts). The roll-up is one pass over those rows (no nested searches), and the result is **cached** until something changes (a save, a settings change, or a new day).
- Measured with `node scripts/rsl-scale.js` on a fictional 150,000-tenant, 40-agent dataset (kept in its own file, never in `store.json`).
- The JSON file store will **not** do for real use at this size: it loads everything into memory and rewrites the whole file on every save. Real use needs a database (e.g. PostgreSQL) with a tenant-facts table kept up to date on each write and indexed by agent and property, so the roll-up is a `GROUP BY`.
- Exports: the RSL report as PDF (print-to-PDF, like the rest of the app) and CSV.

## Measured (this laptop, 10 Dec 2026, 150,000 fictional tenants, 40 agents, 21,488 properties)
- Roll-up from scratch: **150–240 ms**. Home page API, first call after a change: **0.2 s**; after that (cached): **4–16 ms**. Agent drill-down: **4 ms**; property: **13 ms**.
- Loading the 150,000-row file at server start: ~0.5–0.6 s, ~220 MB memory.
- Try it: `node scripts/rsl-scale.js`, then `$env:RSL_DATA="data/rsl-scale.json"; $env:PORT=3104; node server.js --demo` and pick the RSL role.
