# Access levels

Each person sees and can do only what their job needs. The **server** checks every request (`access.js`), so hiding a
menu is never the only lock. A refused request gets a plain message ("You don't have access to this..."), never an empty page.

Lines marked **CHOICE** are defaults we picked. Each one is easy to change: tell us which way you want it.

## Who sees which tenants

| Role | Tenants they can open |
|---|---|
| Support worker | Their own tenants (they are the key worker), plus a tenant whose session they picked up, while that session is open. |
| Team manager | Tenants whose key worker is in their team (everyone who reports to them, at any depth) or themselves. No other team. |
| Internal auditor | Every tenant. Auditors are in-house: they can do everything a team manager can, for every tenant instead of one team. |
| Managing agent | Tenants living in properties their organisation manages (the property's "Managing agent" matches the agent's "Organisation" on the Staff page). |
| RSL | None. Anonymised figures only (Governance page). |
| Admin | Every tenant. Every time an admin opens a file it is logged. |

**Tenants (My Week) are not staff.** A tenant has their own sign-in and sees only their own plan and cards. They open no staff page or route, and are on no
staff list. Off until an admin turns on Tenant sign-in in Settings; do not do that for real tenants until the DPIA is signed off. No staff role, admin
included, can see a private plan or card, or that there is one. They are in the database file, so whoever runs the server could read them there.

**CHOICE: cover.** A worker sees the names and rooms (nothing else) of tenants whose key worker has the same manager.
Pressing **Pick up** starts a session in the worker's name; the file opens to them until the note is signed or the session is
cancelled, and it is logged. *Other option:* workers see every file in their team all the time (wider, less private).

## What each role can do

✅ = yes, in their tenants only. ❌ = no (the server refuses). 👁 = read only.

| What | Support worker | Team manager | Internal auditor | Managing agent | RSL | Admin |
|---|---|---|---|---|---|---|
| Residents list | ✅ own + picked up | ✅ team | ✅ all | 👁 their properties: name, room, key worker, dates, scores | ❌ | ✅ all |
| Saved views on the Residents page (their own) | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Bulk actions on ticked tenants (change key worker, archive, records request, audits, CSV, PDF) | ❌ | ✅ team only; new key worker must be in their team | ✅ all | ❌ | ❌ | ✅ all |
| A resident's file (plan, risks, forms, sessions) | ✅ | ✅ | ✅ | ❌ (**CHOICE**, see below) | ❌ | ✅ (logged) |
| Notes and their text | ✅ write and read | ✅ write and read | ✅ write and read | ❌ dates and Green/Amber/Red only, no text | ❌ | ✅ (logged) |
| Session drafts (autosaved typing before the note is signed) | ✅ own + picked up | ✅ team | ✅ | ❌ | ❌ | ✅ |
| Book the next visit (day and time) | ✅ own + picked up | ✅ team | ❌ | ❌ | ❌ | ✅ |
| Proofs, photos, form files (downloads) | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ (logged) |
| A provider's own forms (Dawson, Windrush, Concept, Reliance): fill in, sign, save as a zip | ✅ | ✅ | read only | ❌ | ❌ | ✅ |
| The letter that ends a licence | ❌ | ✅ | read only | ❌ | ❌ | ✅ |
| Audits: run a file audit, day audit, worker audits | ❌ see their own worker audit and today's list | ✅ team | ✅ all | 👁 counts only | 👁 counts only | ✅ |
| Staff action plans (from a worker audit; send, track, sign off) | 👁 own: mark actions done with a note | ✅ team: make, send, sign off | ✅ all | ❌ | ❌ | ✅ all, + all-staff summary |
| Audit results (score, RAG) | ✅ | ✅ | ✅ | 👁 score and RAG, not the written findings | 👁 anonymised (Governance) | ✅ |
| Actions / to-do | ✅ add, done, drop | ✅ + sign off / send back audit tasks | ✅ + sign off / send back audit tasks | ❌ | ❌ | ✅ |
| Staff page | ❌ | 👁 own team | 👁 everyone | ❌ | ❌ | ✅ |
| Staff profile (details, sign-in status, tenants, work, history) | 👁 own | 👁 own team | 👁 everyone | 👁 own | 👁 own | ✅ |
| Assign a key worker, "Move all to…" | ❌ | ✅ within their team | ✅ anyone | ❌ | ❌ | ✅ |
| Sign-in accounts: make, reset password, lock, change username or role, turn off (left) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| A tenant's My Week sign-in: make, reset password, turn off | 👁 is there one | ✅ team | 👁 is there one | ❌ | ❌ | ✅ |
| Cards a tenant chose to share: read, reply | ✅ own tenants | ✅ team | 👁 | ❌ | ❌ | ✅ |
| Add a tenant, properties | ✅ add tenant | ✅ add tenant, edit properties | ✅ add tenant, edit properties | 👁 their properties | ❌ | ✅ |
| Import from a spreadsheet (never deletes) | ❌ | ✅ residents | ✅ residents | ❌ | ❌ | ✅ properties, residents, staff |
| Move out / move back in | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ |
| RSL governance | ❌ | ❌ | ❌ | reply to RSL requests for their organisation | ✅ | 👁 |
| Assistant: page help ("What do I do here?", "How do I…?", "Why can't I sign?") | ✅ own tenants | ✅ team | ✅ all | 👁 how to use their own pages only, no resident details | 👁 how to use their own pages only, no resident details | ✅ |
| Session activities, and safeguarding guidance and contacts (Settings) | 👁 | ✅ | 👁 | ❌ | ❌ | ✅ |
| Settings (own password, own photo, theme) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Exports and PDFs of a file | ✅ | ✅ | ✅ | ❌ | ❌ (Governance CSV is anonymised) | ✅ |
| Search | ✅ | ✅ | ✅ | names and figures only, no note text | counts and initials only | ✅ |
| Ask AI about a resident | ✅ | ✅ | ✅ | ❌ (it reads note text) | ❌ | ✅ |
| Weekly digest | ✅ | ✅ | ✅ | names and figures only | counts and initials only | ✅ |
| Weekly report | ✅ own tenants | ✅ team, or one worker | ✅ all, or one worker | figures only, no names | figures only, no names | ✅ all, or one worker |
| Quarterly review (write and sign; later changes are late entries) | ✅ | ✅ + sign off | 👁 read | ❌ | ❌ | ✅ + sign off |
| Analyse support log | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ |
| AI activity log | ❌ | ✅ team's entries | ✅ | ❌ | ❌ | ✅ |
| File access log | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |

**CHOICE: the managing agent sees names but not note text.** They run the building, so they need to know who lives in each
room, when each tenant was last seen and how their file scores. What was said in a session is personal support detail they
do not need for that, so notes, proofs, photos, forms and the written audit findings stay with the support provider.
*Other options:* (a) no names either, initials only like the RSL; (b) read whole files of their tenants, like a manager.

| Records requests (councils, RSLs) | ✅ tick items on own tenants | ✅ raise for their team, tick, mark submitted | ✅ raise for anyone, tick, mark submitted | ❌ | ❌ | ✅ + withdraw |

**Nobody signs off their own work.** So audits stay credible, the server refuses (in plain words) when someone tries to sign off:
an audit task that is about their own note (they are its owner) or that they marked done themselves; their own worker audit;
or a records request where they ticked any item themselves. Someone else must do it. This applies to managers, auditors and admins alike.

**CHOICE: workers do not run audits.** The audit tools sit with managers and auditors. Workers still see their own day list
and their own worker audit.

## Sign-ins and leavers

- **Reset password**: Pathway makes a one-time temporary password (like `7ngb-9zjn-mz3u`). The admin sees it once, to give in person. The old password stops working, the person is signed out, and they must choose their own when they next sign in. Passwords are never shown, stored or logged; only a hash is kept.
- **Lock**: the person is signed out and cannot sign in until an admin unlocks it. Five wrong passwords still lock an account for 15 minutes on its own.
- **Turn off sign-in (left)**: their tenants must move to someone else first (the page offers to move them in the same step), and anyone who reports to them needs a new manager. Their record and history stay. Someone turned off cannot sign in, and cannot be picked as a key worker.
- Every change is in the person's **History** tab with who and when, along with tenants moved to or from them.
- **Caseload target** (Settings, admin, default 20): key workers over it show in red on the Staff pages.
- **Form pack** (Settings, admin only): every provider's blank forms at once (`form-templates.json` and the `.md` wording files), kept in the data folder with who added it and when, never in the code. Uploads are then recognised by their title and wording (`formpack.js`), with no AI. Without a pack, uploads are sorted by code and heading as before. As one zip, the pack also has the blank PDFs and `form-maps.json` (where each answer goes: positions and field numbers only). Forms are then filled in on the provider's own page (`public/pagefill.js`). A form whose positions were not checked against that exact PDF uses Pathway's own layout, and the screen says so.
- **Blank forms** (View blank, Print blank): workers, managers, admins and auditors, never managing agents. Termination letters are not for workers. A staff-only form is marked "for staff eyes only".
- **What was typed on a signed form** is kept beside it, for the people who can open that form. It is not in the residents list, exports or AI prompts.
- **Wording of one form** (Settings, admin only): each blank form is added here and kept in `DATA_DIR`, never in the code. Each upload is a new version. A form without its wording can't be filled in or signed. The National Insurance number is only in the finished PDF or zip.
- **AI costs** (Settings, admin only): roughly what the AI cost, from each call's job, model and token counts. No tenant data.

## Chats

Staff talk in **group chats** (for example "Harbour Row team", "Managers", "Safeguarding leads") and **one-to-one** chats.
The server checks every rule below (`chat.js`), so hiding a button is never the only lock.

| What | Support worker | Team manager | Internal auditor | Managing agent | RSL | Admin |
|---|---|---|---|---|---|---|
| Start a group chat | ❌ | ✅ with people in their team | ✅ with anyone on the staff list | ❌ | ❌ | ✅ with anyone on the staff list |
| Add or remove people in a group | ❌ | ✅ in groups they are in, people in their team | ✅ in groups they are in, anyone on the staff list | ❌ | ❌ | ✅ any group |
| Message someone one-to-one | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Read and post | ✅ chats they are in | ✅ chats they are in | ✅ chats they are in | ✅ chats they are in | ✅ chats they are in | ✅ chats they are in |
| Leave a chat | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit own message | ✅ first 5 minutes, shows "edited" | ✅ | ✅ | ✅ | ✅ | ✅ |
| Delete own message | ✅ shows "Message removed" | ✅ | ✅ | ✅ | ✅ | ✅ |
| A chat's audit log (joins, leaves, adds, removes, and the words of edited and deleted messages) | ❌ | ✅ chats they are in | ✅ chats they are in | ❌ | ❌ | ✅ any chat |

**Sharing in chat.** Files from a phone or computer (photos too) get a server time stamp and a SHA-256 fingerprint, like
proofs; same types (PDF, PNG, JPEG, WebP) and the same 10 MB limit. Only chat members can open them.
Things shared **from the app** (a proof, a form, a whole resident folder, a link to a resident's file) are **links, not copies**.
When someone opens one, the normal check runs for **them**: if they cannot open that tenant's file they see
"You don't have access to this", without the tenant's name. The managing agent and the RSL never open shared tenant items.
Before a resident's item is shared into a chat where some members cannot open that tenant's file, the sender is told who, and
must press **Share anyway**.

**Audits in chat.** "Send to chat" on a tenant's audit, a worker audit or the Audits list posts an **audit card**: tenant,
score out of 20 and RAG, why it is RED, the top findings, how many audit tasks are open, and "Open audit". The card follows
the same rule as a shared file: people who cannot open that tenant's file see "You don't have access to this". A worker
audit card follows the worker audit rule (the worker themself, their managers, auditors and admins). On a tenant's audit
card, **managers, auditors and admins** can press **Make action plan**; on any message that names a tenant they can press
**+ Task**. Both make ordinary audit tasks (the same as on the Actions tab): each owner must be able to open that tenant's
file, and the tasks show on the to-do list, calendar, dashboard and Actions tab, with a link back to the chat. A **plan
card** in the chat shows each task's state live. The owner (or anyone who can open the file) marks a task done from the
card; a manager, auditor or admin signs it off or sends it back, and **nobody signs off their own work**. Support workers
cannot make a plan.

**Privacy.** Every chat shows: "Don't share passwords or bank details; for safeguarding use Raise a safeguarding concern."
If a message looks like it has a password, a bank card number, a sort code or account number, or a National Insurance
number, it is held back: the sender can **hide them**, change the message, or send anyway.
Live updates only say "this chat changed"; the words are fetched through the normal member check.

**CHOICE: admins see who is in a chat and its audit log, not its messages.** An admin who is not a member can see the
names and members of group chats, change members and read the audit log, but cannot read the messages.
*Other options:* (a) admins can read every chat (wider, for investigations); (b) admins see nothing of chats they are not in.

**CHOICE: deleted and edited words stay in the audit log.** Members see "Message removed" or "edited"; managers in that
chat and admins can read the earlier words in the audit log. *Other option:* delete the words completely.

**CHOICE: anyone can message anyone on the staff list one-to-one**, including the managing agent and the RSL. *Other
option:* only within the same organisation, or only with their manager.

**CHOICE: people can only delete their own messages.** *Other option:* managers and admins can also remove other people's
messages from chats they manage.

## Lone working

- **Workers** (and anyone who visits) start, extend and end only their own visits, and send Help only on their own visit.
- **Managers** see their own team's visits, alerts and log, and answer their team's alerts. **Admins and the auditor** see everyone's.
- The location is taken once, only when Help is sent, and only if the phone allows it. Nothing is tracked outside a visit.
- Pathway never rings 999. The manager decides, using the out-of-hours steps the admin writes in Settings.
- Every start, added time, end, overdue check, help message, location and answer is added to the lone working log. Nothing in it is changed or deleted.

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
