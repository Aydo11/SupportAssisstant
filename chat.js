// Staff chats: who may create, join, post, edit and delete, and how shared app items are shown to each reader.
// Pure: the server (server.js) does the files, the store and the live updates. Plain words: docs/access-levels.md, "Chats".
import { randomUUID } from "node:crypto";
import { teamUnder } from "./public/staff.js";
import { kindsIn } from "./public/chatcheck.js";

export const EDIT_MS = 5 * 6e4;
export const LEADS = ["manager", "auditor", "admin"];
// Roles that can open whole tenant files (access.js READERS). The managing agent and the RSL never open a shared tenant item.
const FILE_READERS = ["worker", "manager", "auditor", "admin"];
export const NO_ACCESS = "You don't have access to this.";
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
// 409 with the kinds found: the app shows the warning with "Hide them" and "Send anyway".
const stopSensitive = (kinds) => { throw Object.assign(new Error(`This message looks like it has ${kinds.join(" and ")}. Don't share passwords or bank details in chat.`), { status: 409, extra: { sensitive: kinds } }); };
const str = (v, max) => String(v ?? "").trim().slice(0, max);

export const isMember = (chat, name) => !!chat?.members.includes(name);
// Members only. Admins see that a chat exists and who is in it, never its messages (CHOICE in docs/access-levels.md).
export const memberOnly = (chat, me) => { if (!chat) fail("That chat does not exist.", 404); if (!isMember(chat, me.name)) fail("Only members of this chat can read or post in it.", 403); };

// Who this person may add to or remove from a group: admins and auditors anyone on the staff list, managers only their own team.
export function canManage(me, staff, name) {
  if (me.role === "admin" || me.role === "auditor") return staff.some((s) => s.name === name);
  if (me.role === "manager") return name === me.name || teamUnder(staff, me.name).has(name);
  return false;
}
export const pickable = (me, staff) => staff.filter((s) => canManage(me, staff, s.name)).map((s) => ({ name: s.name, role: s.role }));

const log = (logs, me, chat, what, extra = {}) => logs.push({ at: new Date().toISOString(), chat: chat.id, who: me.name, role: me.role, what, ...extra });

// A group (admins and managers) or a one-to-one (anyone, with anyone on the staff list; one per pair).
export function createChat(chats, logs, staff, me, b) {
  if (b.kind === "direct") {
    const other = str(b.with, 80);
    if (!staff.some((s) => s.name === other) || other === me.name) fail("Pick someone on the staff list.");
    const found = chats.find((c) => c.kind === "direct" && c.pair?.includes(me.name) && c.pair.includes(other));
    if (found) { if (!isMember(found, me.name)) found.members.push(me.name); return found; } // someone who left gets it back
    const chat = { id: randomUUID(), kind: "direct", name: "", pair: [me.name, other], members: [me.name, other], createdBy: me.name, createdAt: new Date().toISOString() };
    chats.push(chat);
    log(logs, me, chat, "Started a one-to-one chat");
    return chat;
  }
  if (!LEADS.includes(me.role)) fail("Only a manager, auditor or admin can start a group chat.", 403);
  const name = str(b.name, 60), members = [...new Set((Array.isArray(b.members) ? b.members : []).map((m) => str(m, 80)))].filter((m) => m !== me.name);
  if (!name) fail("Give the chat a name.");
  const bad = members.filter((m) => !canManage(me, staff, m));
  if (bad.length) fail(me.role === "manager" ? `${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not in your team.` : `${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not on the staff list.`);
  const chat = { id: randomUUID(), kind: "group", name, members: [me.name, ...members], createdBy: me.name, createdAt: new Date().toISOString() };
  chats.push(chat);
  log(logs, me, chat, `Created the chat with ${chat.members.join(", ")}`);
  return chat;
}

// Add or remove members of a group. Admins any group; managers groups they are in, people in their team.
export function changeMembers(chat, logs, staff, me, b) {
  if (!chat) fail("That chat does not exist.", 404);
  if (chat.kind !== "group") fail("A one-to-one chat cannot have more people. Start a group instead.");
  if (!LEADS.includes(me.role) || (me.role !== "admin" && !isMember(chat, me.name))) fail("Only an admin, or a manager in this chat, can change who is in it.", 403);
  const list = (x) => [...new Set((Array.isArray(x) ? x : []).map((m) => str(m, 80)))];
  const add = list(b.add).filter((m) => !isMember(chat, m)), remove = list(b.remove).filter((m) => isMember(chat, m));
  const bad = [...add, ...remove].filter((m) => !canManage(me, staff, m));
  if (bad.length) fail(me.role === "manager" ? `${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not in your team.` : `${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not on the staff list.`);
  if (!add.length && !remove.length) fail("Pick someone to add or remove.");
  chat.members = [...chat.members.filter((m) => !remove.includes(m)), ...add];
  if (add.length) log(logs, me, chat, `Added ${add.join(", ")}`);
  if (remove.length) log(logs, me, chat, `Removed ${remove.join(", ")}`);
  return chat;
}

export function leaveChat(chat, logs, me) {
  memberOnly(chat, me);
  chat.members = chat.members.filter((m) => m !== me.name);
  log(logs, me, chat, "Left the chat");
  return { ok: true };
}

// The names mentioned with @Name, members only.
export const mentionsIn = (text, members) => members.filter((m) => new RegExp(`@${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));

// A new message. share/attach are checked by the caller (server.js) before this runs. Sensitive words need confirmSensitive.
export function postMessage(msgs, chat, me, b, { attach = null, share = null } = {}) {
  memberOnly(chat, me);
  const text = str(b.text, 4000);
  if (!text && !attach && !share) fail("Type a message, or add a file.");
  const kinds = kindsIn(text);
  if (kinds.length && b.confirmSensitive !== true) stopSensitive(kinds);
  const replyTo = b.replyTo && msgs.some((m) => m.id === b.replyTo && m.chat === chat.id) ? b.replyTo : null;
  const m = { id: randomUUID(), chat: chat.id, by: me.name, at: new Date().toISOString(), text, replyTo, mentions: mentionsIn(text, chat.members.filter((x) => x !== me.name)), attach, share, edits: [] };
  msgs.push(m);
  return m;
}

// Own messages only. Edits within 5 minutes; the earlier text goes to the chat's audit log.
export function editMessage(msgs, logs, chat, me, b, now = Date.now()) {
  memberOnly(chat, me);
  const m = msgs.find((x) => x.id === b.msg && x.chat === chat.id);
  if (!m || m.removedAt) fail("That message is not there.", 404);
  if (m.by !== me.name) fail("You can only change your own messages.", 403);
  if (now - new Date(m.at) > EDIT_MS) fail("Messages can only be changed in the first 5 minutes. Send a new message instead.");
  const text = str(b.text, 4000);
  if (!text) fail("Type the new message, or delete it instead.");
  const kinds = kindsIn(text);
  if (kinds.length && b.confirmSensitive !== true) stopSensitive(kinds);
  log(logs, me, chat, "Edited a message", { msg: m.id, before: m.text });
  m.edits.push({ at: new Date(now).toISOString() });
  m.text = text;
  m.mentions = mentionsIn(text, chat.members.filter((x) => x !== me.name));
  return m;
}
// Shown to members as "Message removed". The words are kept only in the audit log (managers in the chat, admins).
export function deleteMessage(msgs, logs, chat, me, b) {
  memberOnly(chat, me);
  const m = msgs.find((x) => x.id === b.msg && x.chat === chat.id);
  if (!m || m.removedAt) fail("That message is not there.", 404);
  if (m.by !== me.name) fail("You can only delete your own messages.", 403);
  log(logs, me, chat, "Deleted a message", { msg: m.id, before: m.text, file: m.attach?.name ?? "" });
  Object.assign(m, { text: "", attach: null, share: null, mentions: [], removedAt: new Date().toISOString() });
  return m;
}

// A shared app item as this reader sees it. The usual tenant check runs for the reader, not the sender.
// may(r): may this reader open this tenant's file (access.js seer). Someone who may not gets no name, only "no access".
export function shareFor(share, reader, r, may) {
  if (!share) return null;
  if (!r || !FILE_READERS.includes(reader.role) || !may(r)) return { kind: share.kind, blocked: true, label: NO_ACCESS };
  return { ...share, resident: r.name };
}
// Who in the chat could not open what is being shared (the sender is warned before it goes).
export const cannotSee = (chat, staff, r, mayFor) => chat.members.filter((name) => {
  const s = staff.find((x) => x.name === name);
  return !s || !FILE_READERS.includes(s.role) || !mayFor({ name, role: s.role })(r);
});

// A message as a member sees it.
export function shapeMessage(m, msgs, me, share) {
  const reply = m.replyTo && msgs.find((x) => x.id === m.replyTo);
  return { id: m.id, by: m.by, at: m.at, text: m.removedAt ? "" : m.text, removed: !!m.removedAt, edited: m.edits.length > 0,
    mine: m.by === me.name, mentionsMe: m.mentions.includes(me.name), canEdit: m.by === me.name && !m.removedAt && Date.now() - new Date(m.at) < EDIT_MS,
    replyTo: reply ? { id: reply.id, by: reply.by, text: reply.removedAt ? "Message removed" : reply.text.slice(0, 120) || (reply.attach ? reply.attach.name : "Shared item") } : null,
    attach: m.attach && { name: m.attach.name, type: m.attach.type, size: m.attach.size, at: m.attach.at, sha256: m.attach.sha256, file: m.attach.file },
    share };
}

// The chat list line: unread and @mentions since this person last read it.
export function summaryFor(chat, msgs, me, readAt = "") {
  const mine = msgs.filter((m) => m.chat === chat.id), last = mine.at(-1), fresh = mine.filter((m) => m.at > readAt && m.by !== me.name && !m.removedAt);
  const name = chat.kind === "direct" ? chat.pair.find((n) => n !== me.name) ?? chat.name : chat.name;
  return { id: chat.id, kind: chat.kind, name, members: chat.members, createdBy: chat.createdBy, unread: fresh.length, mentions: fresh.filter((m) => m.mentions.includes(me.name)).length,
    last: last ? { by: last.by, at: last.at, text: last.removedAt ? "Message removed" : last.text.slice(0, 80) || (last.attach ? `📎 ${last.attach.name}` : "Shared an item") } : null };
}

// ---------- Audits in chat ----------
// An audit card is a shared item like a file (shareFor decides who sees it). A plan card lists real audit tasks (public/todo.js actionOp).
const SEVS = ["Critical", "High", "Medium"];
// The tasks ticked in "Make action plan" or "+ Task", checked before any is saved. ownerOk(name): may this person own a task on this tenant?
export function planTasks(list, ownerOk) {
  const tasks = (Array.isArray(list) ? list : []).slice(0, 30).map((t) => ({ text: str(t?.text, 300), owner: str(t?.owner, 80), due: str(t?.due, 10),
    severity: SEVS.includes(t?.severity) ? t.severity : "", ref: str(t?.ref, 200), noteId: str(t?.noteId, 80), message: str(t?.message, 600) }));
  if (!tasks.length) fail("Tick at least one task.");
  for (const t of tasks) {
    if (!t.text) fail("Every task needs words to say what to do.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.due)) fail(`Give "${t.text.slice(0, 40)}" a due date.`);
    if (!ownerOk(t.owner)) fail(`${t.owner || "Nobody"} cannot open this tenant's file, so cannot own "${t.text.slice(0, 40)}". Pick someone who can.`);
  }
  return tasks;
}
// The worst findings first, one line per title.
export const topFindings = (findings, n = 3) => [...new Map([...findings].sort((a, b) => SEVS.indexOf(a.severity) - SEVS.indexOf(b.severity)).map((f) => [f.title, { severity: f.severity, title: f.title }])).values()].slice(0, n);
