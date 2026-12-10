# Access levels

Each person sees and can do only what their job needs. The **server** checks every request (`access.js`), so hiding a
menu is never the only lock. A refused request gets a plain message ("You don't have access to this..."), never an empty page.

Lines marked **CHOICE** are defaults we picked. Each one is easy to change: tell us which way you want it.

## Who sees which tenants

| Role | Tenants they can open |
|---|---|
| Support worker | Their own tenants (they are the key worker), plus a tenant whose session they picked up, while that session is open. |
| Team manager | Tenants whose key worker is in their team (everyone who reports to them, at any depth) or themselves. No other team. |
| Internal auditor | Every tenant, read-only. |
| Managing agent | Tenants living in properties their organisation manages (the property's "Managing agent" matches the agent's "Organisation" on the Staff page). |
| RSL | None. Anonymised figures only (Governance page). |
| Admin | Every tenant. Every time an admin opens a file it is logged. |

**CHOICE: cover.** A worker sees the names and rooms (nothing else) of tenants whose key worker has the same manager.
Pressing **Pick up** starts a session in the worker's name; the file opens to them until the note is signed or the session is
cancelled, and it is logged. *Other option:* workers see every file in their team all the time (wider, less private).

## What each role can do

✅ = yes, in their tenants only. ❌ = no (the server refuses). 👁 = read only.

| What | Support worker | Team manager | Internal auditor | Managing agent | RSL | Admin |
|---|---|---|---|---|---|---|
| Residents list | ✅ own + picked up | ✅ team | 👁 all | 👁 their properties: name, room, key worker, dates, scores | ❌ | ✅ all |
| A resident's file (plan, risks, forms, sessions) | ✅ | ✅ | 👁 | ❌ (**CHOICE**, see below) | ❌ | ✅ (logged) |
| Notes and their text | ✅ write and read | ✅ write and read | 👁 read, cannot write or correct | ❌ dates and Green/Amber/Red only, no text | ❌ | ✅ (logged) |
| Session drafts (autosaved typing before the note is signed) | ✅ own + picked up | ✅ team | ❌ (**CHOICE**: a draft is not a record, so it is not audited) | ❌ | ❌ | ✅ |
| Proofs, photos, form files (downloads) | ✅ | ✅ | 👁 | ❌ | ❌ | ✅ (logged) |
| Audits: run a file audit, day audit, worker audits | ❌ see their own worker audit and today's list | ✅ team | ✅ all | 👁 counts only | 👁 counts only | ✅ |
| Audit results (score, RAG) | ✅ | ✅ | ✅ | 👁 score and RAG, not the written findings | 👁 anonymised (Governance) | ✅ |
| Actions / to-do | ✅ add, done, drop | ✅ + sign off / send back audit tasks | ✅ set, sign off, send back **audit tasks only** | ❌ | ❌ | ✅ |
| Staff page | ❌ | 👁 own team | ❌ | ❌ | ❌ | ✅ |
| Assign a key worker | ❌ | ✅ within their team | ❌ | ❌ | ❌ | ✅ |
| Sign-in accounts (usernames, temporary passwords) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Add a tenant, properties | ✅ add tenant | ✅ add tenant, edit properties | ❌ | 👁 their properties | ❌ | ✅ |
| Move out / move back in | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ |
| RSL governance | ❌ | ❌ | ❌ | reply to RSL requests for their organisation | ✅ | 👁 |
| Settings (own password, own photo, theme) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Exports and PDFs of a file | ✅ | ✅ | ✅ | ❌ | ❌ (Governance CSV is anonymised) | ✅ |
| Search | ✅ | ✅ | ✅ | names and figures only, no note text | counts and initials only | ✅ |
| Ask AI about a resident | ✅ | ✅ | ✅ | ❌ (it reads note text) | ❌ | ✅ |
| Weekly digest | ✅ | ✅ | ✅ | names and figures only | counts and initials only | ✅ |
| Analyse support log | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ |
| AI activity log | ❌ | ✅ team's entries | ✅ | ❌ | ❌ | ✅ |
| File access log | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |

**CHOICE: the managing agent sees names but not note text.** They run the building, so they need to know who lives in each
room, when each tenant was last seen and how their file scores. What was said in a session is personal support detail they
do not need for that, so notes, proofs, photos, forms and the written audit findings stay with the support provider.
*Other options:* (a) no names either, initials only like the RSL; (b) read whole files of their tenants, like the auditor.

**CHOICE: workers do not run audits.** The audit tools sit with managers and auditors. Workers still see their own day list
and their own worker audit.

## The file access log

Every time someone **other than the tenant's key worker** opens a tenant's file, downloads a proof or form, or uses the file
(asks the AI about it, runs an audit, exports it, writes in it), one line is added: who, their role, when, which tenant, what.
Lines are only ever added. The same person, file and page within 30 minutes is one line, so moving between tabs does not
flood it. Admins and auditors read it under **Dashboard → File access log**.

## Limits (be aware)

- Opening a file in the app is reported by the app when the page opens. Downloads and every action on a file are logged by the
  server on its own. Someone using browser developer tools could read a file they are already allowed to see without an
  "opened" line. To close that, the full file would have to be fetched one tenant at a time; planned with the database.
- The day audit's overall counts (not names) cover the whole organisation for every role.
- The file audit compares a tenant's notes with other tenants' notes to catch copied text; a finding can name the other
  tenant to the person running the audit (managers, auditors, admins).
