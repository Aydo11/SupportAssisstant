// Chats: group chats and one-to-ones between staff. List → chat on a phone, side by side on a laptop.
// Shared app items are links: opening one goes through the normal access check. Rules: chat.js on the server.
import { icon, user, setChatBadge } from "/shell.js";
import { readFile } from "/files.js";
import { FOLDERS, folderName } from "/filemeta.js";
import { hideSensitive } from "/chatcheck.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => String(n).split(" ").map((p) => p[0]).join("").slice(0, 2);
const time = (iso) => { const d = new Date(iso), today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("en-GB", today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
const ROLE = { worker: "Support worker", manager: "Team manager", admin: "Admin", auditor: "Internal auditor", agent: "Managing agent", rsl: "RSL" };
const TYPES = "application/pdf,image/png,image/jpeg,image/webp";
const BANNER = `<div class="chat-banner" role="note">${icon("warn", 18)}<span>Don't share passwords or bank details. For safeguarding, use <b>Raise a safeguarding concern</b> on the resident's file, not chat.</span></div>`;

async function api(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  if (res.status === 401) location.reload();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, data });
  return data;
}

// ---------- Live updates: one stream per open app, polling if the stream cannot connect ----------
let onChange = null, feed = null, poll = 0;
const badge = async () => { try { const l = await api("/api/chats"); setChatBadge(l.unread, l.mentions); return l; } catch { return null; } };
export function startChatFeed(toast) {
  if (feed || poll) return;
  badge();
  const tick = (e) => {
    const d = e ? JSON.parse(e.data) : {};
    if (d.mention && d.mention !== user().name && !location.hash.startsWith(`#/chats/${d.chat}`)) toast(`${d.mention} mentioned you${d.name ? ` in ${d.name}` : ""}`);
    onChange ? onChange(d.chat) : badge();
  };
  if (!window.EventSource) { poll = setInterval(tick, 15e3); return; }
  feed = new EventSource("/api/chats/stream");
  feed.onmessage = tick;
  feed.onerror = () => { if (feed.readyState === EventSource.CLOSED) { feed = null; poll ||= setInterval(tick, 15e3); } }; // the browser retries by itself while CONNECTING
}

// ---------- The page: #/chats and #/chats/<id> ----------
export async function chatsPage({ app, residents, toast }, id) {
  const st = { reply: null, share: null, file: null, editing: null, lastCount: 0 };
  const list = await badge();
  if (!list) throw new Error("Chats could not load.");
  const me = user(), lead = ["manager", "auditor", "admin"].includes(me.role);
  document.body.classList.toggle("in-chat", !!id);
  document.body.classList.add("chat-page");
  app.innerHTML = `<div class="chat-wrap${id ? " has-chat" : ""}"><section class="chat-list" aria-label="Chats"></section><section class="chat-main" aria-label="Conversation"></section></div>`;
  const $ = (s) => app.querySelector(s), listEl = $(".chat-list"), main = $(".chat-main");

  function drawList(l) {
    const row = (c) => `<a class="chat-row${c.id === id ? " on" : ""}" href="#/chats/${c.id}"${c.id === id ? ' aria-current="page"' : ""}>
      <span class="avatar sm${c.kind === "group" ? " grp" : ""}">${c.kind === "group" ? icon("staff", 18) : esc(initials(c.name))}</span>
      <span class="chat-row-t"><b>${esc(c.name)}</b><span>${c.last ? `${esc(c.last.by === me.name ? "You" : c.last.by.split(" ")[0])}: ${esc(c.last.text)}` : `${c.members.length} members`}</span></span>
      <span class="chat-row-r">${c.last ? `<small>${esc(time(c.last.at))}</small>` : ""}${c.mentions ? `<b class="chat-at" aria-label="You were mentioned">@</b>` : ""}${c.unread ? `<b class="chat-n" aria-label="${c.unread} unread">${c.unread}</b>` : ""}</span></a>`;
    listEl.innerHTML = `<div class="row between chat-list-head"><h1>Chats</h1><div class="row">
        <button class="btn ghost sm" data-new="direct">${icon("person", 18)} Message</button>${lead ? `<button class="btn sm" data-new="group">${icon("add", 18)} New group</button>` : ""}</div></div>
      <div class="chat-rows">${l.chats.map(row).join("") || `<div class="muted chat-empty">No chats yet.${lead ? " Start a group for your team." : " Your manager adds you to your team's chat. You can message someone one-to-one."}</div>`}</div>
      ${l.others.length ? `<details class="fold"><summary>Other groups (members and audit log only)</summary>${l.others.map((c) => `<div class="chat-other"><b>${esc(c.name)}</b><span class="muted">${esc(c.members.join(", "))}</span>
        <div class="row"><button class="btn ghost sm" data-manage="${c.id}">Members</button><button class="btn ghost sm" data-audit="${c.id}">Audit log</button></div></div>`).join("")}</details>` : ""}
      <div class="chat-pop" hidden></div>`;
    listEl.querySelectorAll("[data-new]").forEach((b) => (b.onclick = () => newChat(b.dataset.new, l)));
    listEl.querySelectorAll("[data-manage]").forEach((b) => (b.onclick = () => manage(l.others.find((c) => c.id === b.dataset.manage), l, listEl.querySelector(".chat-pop"))));
    listEl.querySelectorAll("[data-audit]").forEach((b) => (b.onclick = () => auditLog(b.dataset.audit, listEl.querySelector(".chat-pop"))));
  }

  // A small form under the list: pick people (and a name for a group).
  function newChat(kind, l) {
    const pop = listEl.querySelector(".chat-pop"), people = kind === "group" ? l.canAdd.filter((p) => p.name !== me.name) : l.people;
    pop.hidden = false;
    pop.innerHTML = `<form class="card stack" id="nc"><h2>${kind === "group" ? "New group chat" : "Message someone"}</h2>
      ${kind === "group" ? `<label for="nc-name">Name</label><input id="nc-name" maxlength="60" placeholder="e.g. Harbour Row team" required>
        <fieldset class="roles"><legend>Who is in it${me.role === "manager" ? " (your team)" : ""}</legend>${people.map((p) => `<label class="check"><input type="checkbox" value="${esc(p.name)}"> ${esc(p.name)} <span class="muted">${esc(ROLE[p.role] ?? p.role)}</span></label>`).join("")}</fieldset>`
        : `<label for="nc-with">Who</label><select id="nc-with">${people.map((p) => `<option value="${esc(p.name)}">${esc(p.name)} (${esc(ROLE[p.role] ?? p.role)})</option>`).join("")}</select>`}
      <div class="row"><button class="btn">${kind === "group" ? "Create" : "Open chat"}</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
    pop.querySelector("[data-x]").onclick = () => (pop.hidden = true);
    pop.querySelector("#nc").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const c = await api("/api/chats/create", kind === "group" ? { name: pop.querySelector("#nc-name").value, members: [...pop.querySelectorAll("input:checked")].map((x) => x.value) } : { kind, with: pop.querySelector("#nc-with").value });
        location.hash = `#/chats/${c.id}`;
      } catch (err) { say(pop.querySelector("#nc"), err.message); }
    };
    pop.querySelector("input,select")?.focus();
  }

  function manage(chat, l, where) {
    const names = chat.members.map((m) => m.name ?? m), canAdd = l.canAdd.filter((p) => !names.includes(p.name)), canRemove = names.filter((n) => l.canAdd.some((p) => p.name === n) && n !== me.name);
    where.hidden = false;
    where.innerHTML = `<form class="card stack" id="mm"><h2>Members of ${esc(chat.name)}</h2><div>${names.map(esc).join(", ")}</div>
      ${canAdd.length ? `<label for="mm-add">Add</label><select id="mm-add"><option value="">Nobody</option>${canAdd.map((p) => `<option>${esc(p.name)}</option>`).join("")}</select>` : ""}
      ${canRemove.length ? `<label for="mm-rm">Remove</label><select id="mm-rm"><option value="">Nobody</option>${canRemove.map((n) => `<option>${esc(n)}</option>`).join("")}</select>` : ""}
      ${me.role === "manager" ? `<div class="muted">Managers can add and remove people in their own team.</div>` : ""}
      <div class="row"><button class="btn">Save</button><button type="button" class="btn ghost" data-x>Close</button></div></form>`;
    where.querySelector("[data-x]").onclick = () => (where.hidden = true);
    where.querySelector("#mm").onsubmit = async (e) => {
      e.preventDefault();
      const v = (s) => where.querySelector(s)?.value;
      try { await api("/api/chats/members", { chat: chat.id, add: [v("#mm-add")].filter(Boolean), remove: [v("#mm-rm")].filter(Boolean) }); toast("Members saved"); chatsPage({ app, residents, toast }, id); }
      catch (err) { say(where.querySelector("#mm"), err.message); }
    };
  }

  async function auditLog(chatId, where) {
    try {
      const log = await api(`/api/chats/audit?chat=${encodeURIComponent(chatId)}`);
      where.hidden = false;
      where.innerHTML = `<div class="card stack"><div class="row between"><h2>Audit log</h2><button class="btn ghost sm" data-x>Close</button></div>
        <div class="muted">Who joined, left, was added or removed, and the words of edited and deleted messages. Only ever added to.</div>
        ${log.map((e) => `<div class="chat-log"><b>${esc(e.who)}</b> ${esc(e.what)} <span class="muted">${esc(time(e.at))}</span>${e.before ? `<div class="muted">Before: “${esc(e.before)}”</div>` : ""}</div>`).join("") || `<div class="muted">Nothing yet.</div>`}</div>`;
      where.querySelector("[data-x]").onclick = () => (where.hidden = true);
    } catch (err) { toast(err.message); }
  }

  drawList(list);
  if (!id) { main.innerHTML = `<div class="chat-none muted">${icon("chats", 40)}<p>Pick a chat to read it.</p></div>`; onChange = async () => drawList(await badge() ?? list); return; }

  // ---------- One conversation ----------
  let data;
  try { data = await api(`/api/chats/messages?chat=${encodeURIComponent(id)}`); }
  catch (e) { main.innerHTML = `<div class="card"><h2>You don't have access to this</h2><div>${esc(e.message)}</div><a class="btn" href="#/chats">Back to chats</a></div>`; return; }
  const c = data.chat;
  main.innerHTML = `<header class="chat-head"><a class="icon-btn chat-back" href="#/chats" aria-label="Back to chats">${icon("back")}</a>
      <button class="chat-title" aria-expanded="false" aria-controls="chat-info"><b>${esc(c.name)}</b><span class="muted">${c.kind === "group" ? `${c.members.length} members` : "One-to-one"} · tap for details</span></button></header>
    <div id="chat-info" class="chat-info" hidden></div>
    <div class="chat-msgs" role="log" aria-live="polite" aria-label="Messages"></div>
    <form class="chat-compose" novalidate>${BANNER}
      <div class="chat-stage" hidden></div><div class="chat-warn" role="alert" hidden></div>
      <div class="chat-mention" role="listbox" aria-label="Mention someone" hidden></div>
      <div class="chat-tools">
        <label class="icon-btn" data-tip="Take a photo" aria-label="Take a photo">${icon("camera")}<input type="file" accept="image/*" capture="environment" class="sr" data-pick></label>
        <label class="icon-btn" data-tip="Attach a file" aria-label="Attach a file">${icon("clip")}<input type="file" accept="${TYPES}" class="sr" data-pick></label>
        <button type="button" class="icon-btn" data-share data-tip="Share from the app" aria-label="Share a resident's file, folder, proof or form">${icon("folder")}</button>
        <label class="sr" for="chat-text">Message</label><textarea id="chat-text" rows="2" placeholder="Message${c.kind === "group" ? " · type @ to mention" : ""}" maxlength="4000"></textarea>
        <button class="btn chat-send" aria-label="Send">${icon("chevron", 22)}<span>Send</span></button></div></form>
    <dialog class="chat-dialog"></dialog>`;
  const msgsEl = main.querySelector(".chat-msgs"), form = main.querySelector(".chat-compose"), text = main.querySelector("#chat-text"), dialog = main.querySelector("dialog");
  const stage = main.querySelector(".chat-stage"), warn = main.querySelector(".chat-warn"), mention = main.querySelector(".chat-mention");

  // Details: members, add/remove (leads), leave, audit log.
  main.querySelector(".chat-title").onclick = (e) => {
    const info = main.querySelector("#chat-info"), open = info.hidden;
    info.hidden = !open;
    e.currentTarget.setAttribute("aria-expanded", open);
    info.innerHTML = `<div class="card stack"><div><b>Members</b></div><div>${c.members.map((m) => `<span class="pill soft">${esc(m.name)} · ${esc(ROLE[m.role] ?? m.role)}</span>`).join(" ")}</div>
      <div class="row">${c.kind === "group" && lead ? `<button class="btn ghost sm" data-mng>Add or remove</button><button class="btn ghost sm" data-log>Audit log</button>` : ""}
      <button class="btn ghost sm" data-leave>Leave chat</button></div><div class="chat-pop" hidden></div></div>`;
    info.querySelector("[data-mng]")?.addEventListener("click", () => manage(c, list, info.querySelector(".chat-pop")));
    info.querySelector("[data-log]")?.addEventListener("click", () => auditLog(c.id, info.querySelector(".chat-pop")));
    info.querySelector("[data-leave]").onclick = async () => {
      if (!confirm(`Leave ${c.name}? You will stop seeing its messages.`)) return;
      try { await api("/api/chats/leave", { chat: c.id }); location.hash = "#/chats"; } catch (err) { toast(err.message); }
    };
  };

  const shareHref = (s) => s.kind === "resident" ? `#/residents/${encodeURIComponent(s.id)}` : s.kind === "folder" ? `#/residents/${encodeURIComponent(s.id)}/files?folder=${encodeURIComponent(s.folder)}`
    : `/api/${s.kind === "form" ? "form-file" : "proof-file"}?id=${encodeURIComponent(s.id)}&file=${encodeURIComponent(s.file)}`;
  const shareCard = (s) => s.blocked ? `<div class="chat-share blocked">${icon("warn", 18)}<span>${esc(s.label)}</span></div>`
    : `<a class="chat-share" href="${shareHref(s)}"${s.kind === "proof" || s.kind === "form" ? ' target="_blank" rel="noopener"' : ""}>${icon(s.kind === "folder" ? "folder" : s.kind === "resident" ? "person" : "pdf", 20)}<span><b>${esc(s.name)}</b><small>${esc(s.resident)} · opens only for people allowed to see this file</small></span></a>`;
  const fileCard = (a) => { const url = `/api/chat-file?chat=${encodeURIComponent(c.id)}&file=${encodeURIComponent(a.file)}`;
    return `<a class="chat-file" href="${url}" target="_blank" rel="noopener">${a.type.startsWith("image/") ? `<img src="${url}" alt="${esc(a.name)}" loading="lazy">` : `${icon("pdf", 22)} <b>${esc(a.name)}</b>`}</a>
      <small class="chat-stamp" title="SHA-256 fingerprint ${esc(a.sha256)}">${icon("verified", 14)} Stamped ${esc(time(a.at))} · fingerprint ${esc(a.sha256.slice(0, 8))}</small>`; };
  const words = (t) => esc(t).replace(new RegExp(`@(${c.members.map((m) => esc(m.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi"), '<b class="chat-mn">@$1</b>');
  const bubble = (m) => `<div class="chat-m${m.mine ? " mine" : ""}${m.mentionsMe ? " at-me" : ""}" data-id="${m.id}">
    ${m.mine ? "" : `<b class="chat-by">${esc(m.by)}</b>`}
    ${m.replyTo ? `<div class="chat-quote"><b>${esc(m.replyTo.by)}</b> ${esc(m.replyTo.text)}</div>` : ""}
    ${m.removed ? `<i class="muted">Message removed</i>` : `${m.text ? `<div class="chat-t">${words(m.text)}</div>` : ""}${m.attach ? fileCard(m.attach) : ""}${m.share ? shareCard(m.share) : ""}`}
    <div class="chat-meta"><small>${esc(time(m.at))}${m.edited && !m.removed ? " · edited" : ""}</small>
      ${m.removed ? "" : `<button type="button" class="linkish" data-reply>Reply</button>${m.canEdit ? `<button type="button" class="linkish" data-edit>Edit</button>` : ""}${m.mine ? `<button type="button" class="linkish" data-del>Delete</button>` : ""}`}</div></div>`;

  function drawMsgs(d) {
    const atEnd = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 80;
    msgsEl.innerHTML = d.messages.map(bubble).join("") || `<div class="muted chat-empty">No messages yet. Say hello.</div>`;
    if (atEnd || d.messages.length !== st.lastCount) msgsEl.scrollTop = msgsEl.scrollHeight;
    st.lastCount = d.messages.length;
    msgsEl.querySelectorAll(".chat-m").forEach((el) => {
      const m = d.messages.find((x) => x.id === el.dataset.id);
      el.querySelector("[data-reply]")?.addEventListener("click", () => { st.reply = m; drawStage(); text.focus(); });
      el.querySelector("[data-del]")?.addEventListener("click", async () => {
        if (!confirm("Delete this message? Everyone in the chat will see “Message removed”. Managers and admins can still read it in the audit log.")) return;
        try { await api("/api/chats/delete", { chat: c.id, msg: m.id }); refresh(); } catch (err) { toast(err.message); }
      });
      el.querySelector("[data-edit]")?.addEventListener("click", () => {
        el.querySelector(".chat-t").outerHTML = `<form class="chat-editf"><label class="sr" for="ed-${m.id}">Edit message</label><textarea id="ed-${m.id}" rows="2">${esc(m.text)}</textarea>
          <div class="row"><button class="btn sm">Save</button><button type="button" class="btn ghost sm" data-x>Cancel</button></div></form>`;
        st.editing = m.id;
        const f = el.querySelector(".chat-editf");
        f.querySelector("textarea").focus();
        f.querySelector("[data-x]").onclick = () => { st.editing = null; refresh(); };
        f.onsubmit = async (e) => {
          e.preventDefault();
          const body = { chat: c.id, msg: m.id, text: f.querySelector("textarea").value };
          try { await api("/api/chats/edit", body); }
          catch (err) {
            if (!err.data?.sensitive || !confirm(`${err.message}\n\nSave it anyway?`)) return toast(err.message);
            await api("/api/chats/edit", { ...body, confirmSensitive: true }).catch((x) => toast(x.message));
          }
          st.editing = null; refresh();
        };
      });
    });
  }
  async function refresh() {
    if (st.editing) return; // don't redraw under someone's edit
    try { data = await api(`/api/chats/messages?chat=${encodeURIComponent(id)}`); drawMsgs(data); } catch (e) { if (e.status === 403) location.hash = "#/chats"; }
    drawList(await badge() ?? list);
  }
  onChange = (chatId) => (chatId === id ? refresh() : badge().then((l) => l && drawList(l)));
  drawMsgs(data);
  drawList(await badge() ?? list); // reading cleared this chat's unread count

  // What is waiting to go with the message: a reply, a file or a shared item.
  function drawStage() {
    const bits = [st.reply && `<span>Replying to <b>${esc(st.reply.by)}</b>: ${esc((st.reply.text || "a file").slice(0, 60))}</span>`,
      st.file && `<span>${icon("clip", 16)} ${esc(st.file.name)} (${(st.file.size / 1e6).toFixed(1)} MB)</span>`,
      st.share && `<span>${icon("folder", 16)} ${esc(st.share.label)}</span>`].filter(Boolean);
    stage.hidden = !bits.length;
    stage.innerHTML = bits.map((b, i) => `<div class="chat-chip">${b}<button type="button" class="linkish" data-drop="${i}" aria-label="Remove">${icon("close", 16)}</button></div>`).join("");
    const keys = ["reply", "file", "share"].filter((k) => st[k]);
    stage.querySelectorAll("[data-drop]").forEach((b) => (b.onclick = () => { st[keys[b.dataset.drop]] = null; drawStage(); }));
  }
  main.querySelectorAll("[data-pick]").forEach((inp) => (inp.onchange = () => {
    const f = inp.files[0];
    inp.value = "";
    if (!f) return;
    if (!TYPES.split(",").includes(f.type)) return toast("Send a PDF, or a PNG, JPEG or WebP image.");
    if (f.size > 10e6) return toast(`${f.name} is over 10 MB.`);
    st.file = f; drawStage();
  }));

  // Share from the app: a resident's whole file, one folder, or one proof or form. Only what this person can open is listed.
  main.querySelector("[data-share]").onclick = () => {
    const rs = ["worker", "manager", "auditor", "admin"].includes(me.role) ? residents : []; // the agent and the RSL never share tenant files
    dialog.innerHTML = `<form method="dialog" class="stack"><div class="row between"><h2>Share from the app</h2><button class="btn ghost sm" value="x">Close</button></div>
      <div class="muted">It is shared as a link, not a copy. Anyone who opens it still needs to be allowed to see that resident's file.</div>
      <label for="sh-r">Resident</label><select id="sh-r">${rs.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}</select>
      <div class="sh-items stack"></div></form>`;
    const pickRes = () => {
      const r = rs.find((x) => x.id === dialog.querySelector("#sh-r").value);
      if (!r) return (dialog.querySelector(".sh-items").innerHTML = `<div class="muted">You have no residents' files to share.</div>`);
      const opt = (s, label, ico) => `<button type="button" class="sh-opt" data-s='${esc(JSON.stringify(s))}' data-l="${esc(label)}">${icon(ico, 20)}<span>${esc(label)}</span></button>`;
      const files = [...r.proofs.filter((p) => p.file).map((p) => [{ kind: "proof", id: r.id, file: p.file }, `${p.name}`]), ...(r.files ?? []).map((f) => [{ kind: "form", id: r.id, file: f.file }, `${f.name}`])];
      dialog.querySelector(".sh-items").innerHTML = `${opt({ kind: "resident", id: r.id }, `${r.name}'s file`, "person")}
        <div class="label">A folder</div>${FOLDERS.map((f) => opt({ kind: "folder", id: r.id, folder: f }, `${r.name}: ${folderName(f, r.formSet)} folder`, "folder")).join("")}
        ${files.length ? `<div class="label">One file</div>${files.map(([s, l]) => opt(s, `${r.name}: ${l}`, "pdf")).join("")}` : ""}`;
      dialog.querySelectorAll(".sh-opt").forEach((b) => (b.onclick = () => { st.share = { ...JSON.parse(b.dataset.s), label: b.dataset.l }; drawStage(); dialog.close(); text.focus(); }));
    };
    dialog.querySelector("#sh-r").onchange = pickRes;
    pickRes();
    dialog.showModal();
  };

  // @mentions: typing @ lists the members; tapping one puts in their full name.
  text.oninput = () => {
    const before = text.value.slice(0, text.selectionStart), q = /@([\w' -]{0,20})$/.exec(before)?.[1];
    const hits = q === undefined ? [] : c.members.filter((m) => m.name !== me.name && m.name.toLowerCase().startsWith(q.toLowerCase().trimStart()));
    mention.hidden = !hits.length;
    mention.innerHTML = hits.map((m) => `<button type="button" role="option" data-n="${esc(m.name)}">@${esc(m.name)}</button>`).join("");
    mention.querySelectorAll("button").forEach((b) => (b.onclick = () => {
      const start = before.lastIndexOf("@");
      text.value = `${text.value.slice(0, start)}@${b.dataset.n} ${text.value.slice(text.selectionStart)}`;
      mention.hidden = true; text.focus();
    }));
  };
  text.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); form.requestSubmit(); } };

  async function sendNow(extra = {}) {
    const btn = form.querySelector(".chat-send");
    btn.disabled = true;
    warn.hidden = true;
    try {
      const attach = st.file && { name: st.file.name, type: st.file.type, data: await readFile(st.file) };
      await api("/api/chats/send", { chat: c.id, text: text.value, replyTo: st.reply?.id, share: st.share && { kind: st.share.kind, id: st.share.id, file: st.share.file, folder: st.share.folder }, attach, ...extra });
      Object.assign(st, { reply: null, file: null, share: null });
      text.value = ""; drawStage(); refresh();
    } catch (err) {
      const d = err.data ?? {};
      warn.hidden = false;
      if (d.sensitive) {
        warn.innerHTML = `<b>${esc(err.message)}</b><div class="row"><button type="button" class="btn sm" data-hide>Hide them and send</button><button type="button" class="btn ghost sm" data-any>Send anyway</button><button type="button" class="btn ghost sm" data-x>Change it</button></div>`;
        warn.querySelector("[data-hide]").onclick = () => { text.value = hideSensitive(text.value); sendNow(extra); };
        warn.querySelector("[data-any]").onclick = () => sendNow({ ...extra, confirmSensitive: true });
      } else if (d.cannotSee) {
        warn.innerHTML = `<b>${esc(err.message)}</b><div class="row"><button type="button" class="btn sm" data-any>Share anyway</button><button type="button" class="btn ghost sm" data-x>Don't share</button></div>`;
        warn.querySelector("[data-any]").onclick = () => sendNow({ ...extra, confirmShare: true });
        warn.querySelector("[data-x]").addEventListener("click", () => { st.share = null; drawStage(); });
      } else warn.innerHTML = `${esc(err.message)} <button type="button" class="btn ghost sm" data-x>OK</button>`;
      warn.querySelector("[data-x]").onclick = () => { warn.hidden = true; text.focus(); };
    } finally { btn.disabled = false; }
  }
  form.onsubmit = (e) => { e.preventDefault(); if (text.value.trim() || st.file || st.share) sendNow(); };
  if (matchMedia("(pointer:fine)").matches) text.focus();
}
export const leaveChats = () => { onChange = null; document.body.classList.remove("in-chat", "chat-page"); };
const say = (form, msg) => { form.querySelector(".alert")?.remove(); form.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(msg)}</div>`); };
