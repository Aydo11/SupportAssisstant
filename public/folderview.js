// Folders on the Residents page (residentsview.js): ready-made folders worked out from the list, "Our folders" that managers
// and admins make for the whole organisation (folders.js on the server), Empty rooms, and the room-by-room panel for a property.
import { ask } from "/ask.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const enc = encodeURIComponent;
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
export const FOLDER_EDITORS = ["manager", "admin"]; // the same rule as the server (folders.js)
const WORD = { GREEN: "Green", AMBER: "Amber", RED: "Red" };
const ICON = '<svg class="fd-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2h8.4A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" fill="currentColor"/></svg>';
const reload = () => dispatchEvent(new HashChangeEvent("hashchange"));

// Which folder the address is showing. One key per folder; anything else picked on top keeps the folder lit.
export function currentKey(q, me) {
  if (q.get("folder")) return `f:${q.get("folder")}`;
  if (q.get("view") === "empty") return "empty";
  if (q.get("archived") === "1") return "archived";
  if (q.get("filter") === "attention") return "attention";
  if (q.get("rag") === "RED") return "red";
  if (q.get("worker") && q.get("worker") === me) return "mine";
  if (q.get("provider")) return `p:${q.get("provider")}`;
  if (q.get("property")) return `h:${q.get("property")}`;
  return "all";
}

export function sideHtml(q, d, folders, editor, me) {
  const cur = currentKey(q, me), c = d.counts ?? {};
  const keep = new URLSearchParams(); for (const k of ["sort", "dir", "size", "group"]) if (q.get(k)) keep.set(k, q.get(k));
  const href = (k, v) => { const x = new URLSearchParams(keep); if (k) x.set(k, v); return `#/residents${x.size ? `?${x}` : ""}`; };
  let label = "All residents";
  const item = (key, text, link, n, sub = false) => {
    const on = key === cur;
    if (on) label = text;
    return `<a class="fd-i${on ? " on" : ""}${sub ? " sub" : ""}" href="${link}"${on ? ' aria-current="page"' : ""}>${ICON}<span class="fd-t">${esc(text)}</span>${n == null ? "" : `<span class="fd-n">${Number(n).toLocaleString()}</span>`}</a>`;
  };
  const group = (title, open, inner) => `<details class="fd-g"${open ? " open" : ""}><summary>${esc(title)}</summary>${inner}</details>`;
  const provs = d.choices.providers, props = d.choices.properties;
  const html = `<div class="fd-h">Ready-made</div>
    ${item("all", "All residents", href(), c.all)}${item("attention", "Needs attention", href("filter", "attention"), c.attention)}
    ${item("red", "Audited Red", href("rag", "RED"), c.red)}${item("empty", "Empty rooms", href("view", "empty"))}
    ${c.mine && c.mine < c.all ? item("mine", "My caseload", href("worker", me), c.mine) : ""}
    ${provs.length > 1 ? group("By provider", cur.startsWith("p:"), provs.map((p) => item(`p:${p}`, p, href("provider", p), null, true)).join("")) : ""}
    ${props.length ? group(`By property (${props.length})`, cur.startsWith("h:"), props.map((p) => item(`h:${p.id}`, p.name, href("property", p.id), null, true)).join("")) : ""}
    ${folders ? `<div class="fd-h">Our folders</div>${folders.map((f) => item(`f:${f.id}`, f.name, href("folder", f.id), f.count)).join("")}
      ${editor ? `<button type="button" class="fd-i fd-new" data-fd="new">+ New folder</button>` : folders.length ? "" : `<div class="fd-none muted">No folders yet. A manager can make them.</div>`}` : ""}
    <div class="fd-h">Tucked away</div>${item("archived", "Archived", href("archived", "1"), d.archived)}`;
  return `<nav class="fd-side card" aria-label="Folders"><button type="button" class="fd-toggle" aria-expanded="false" aria-controls="fd-list">${ICON}<span>Folder: <b>${esc(label)}</b></span><span aria-hidden="true">▾</span></button>
    <div class="fd-list" id="fd-list">${html}</div></nav>`;
}

export const folderHead = (f, editor) => `<div class="fd-head"><div><h2>${esc(f.name)}</h2><div class="muted">Our folder · ${plural(f.count, "resident")}${f.by ? ` · made by ${esc(f.by)}` : ""}</div></div>
  ${editor ? `<div class="row"><button type="button" class="btn ghost sm" data-fd="rename">Rename</button><button type="button" class="btn ghost sm" data-fd="delete">Delete folder</button></div>` : ""}</div>`;

export function sideWire(app, ctx) {
  const t = app.querySelector(".fd-toggle");
  t.onclick = () => { const on = t.getAttribute("aria-expanded") !== "true"; t.setAttribute("aria-expanded", on); app.querySelector(".fd-side").classList.toggle("open", on); };
  app.querySelectorAll("[data-fd]").forEach((b) => (b.onclick = () => FD[b.dataset.fd](ctx).catch(ctx.fail)));
}

const FD = {
  async new(ctx) { nameDialog("New folder", "", async (name) => { const list = await ctx.api("/api/folders", { op: "create", name }); ctx.toast("Folder made"); location.hash = `#/residents?folder=${enc(list.at(-1).id)}`; }); },
  async rename(ctx) { nameDialog("Rename folder", ctx.folder.name, async (name) => { await ctx.api("/api/folders", { op: "rename", id: ctx.folder.id, name }); ctx.toast("Folder renamed"); reload(); }); },
  async delete(ctx) {
    if (!(await ask({ title: `Delete the folder ${ctx.folder.name}?`, text: "Only the folder goes. Every resident and property in it stays on file, exactly as it is.", ok: "Delete folder", danger: true }))) return;
    await ctx.api("/api/folders", { op: "delete", id: ctx.folder.id });
    ctx.toast("Folder deleted"); location.hash = "#/residents";
  },
};

// A small dialog: a name box, or a folder to pick. done(value) runs on save; an error shows in the dialog.
function formDialog(inner, okLabel, done) {
  const dlg = document.createElement("dialog");
  dlg.className = "qt-dlg cl-dlg";
  dlg.innerHTML = `<form class="stack" method="dialog">${inner}<div class="alert" role="alert" hidden></div><div class="actions"><button class="btn" value="ok">${okLabel}</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
  document.body.append(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.querySelector("[data-x]").onclick = close;
  dlg.addEventListener("cancel", () => dlg.remove());
  dlg.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const a = dlg.querySelector(".alert");
    try { await done(new FormData(e.target)); close(); } catch (err) { a.hidden = false; a.textContent = err.message; }
  };
  dlg.showModal();
}
const nameDialog = (title, value, done) => formDialog(`<h2>${esc(title)}</h2><div class="muted">Everyone who works with residents sees our folders. Only managers and admins can change them.</div>
  <label>Name<input name="name" maxlength="60" required value="${esc(value)}" placeholder="e.g. Ladywood houses"></label>`, "Save", (f) => done(f.get("name")));

// Put properties or residents in a folder: an existing one, or a new one made on the spot.
export async function pickFolder(ctx, items, what, after = reload) {
  const folders = ctx.folders ?? [];
  formDialog(`<h2>Put ${esc(what)} in a folder</h2>
    <label>Folder<select name="id">${folders.map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}<option value="">A new folder…</option></select></label>
    <label>Name for a new folder <span class="muted">(only if you picked a new folder)</span><input name="name" maxlength="60"></label>`, "Put in folder", async (f) => {
    const id = f.get("id");
    if (id) await ctx.api("/api/folders", { op: "add", id, ...items });
    else await ctx.api("/api/folders", { op: "create", name: f.get("name"), ...items });
    ctx.toast("Put in the folder"); after();
  });
}

const rag = (x) => (x.score == null ? `<span class="pill soft">Not audited</span>` : `<span class="pill ${x.rag}">${WORD[x.rag] ?? ""} ${x.score}/20</span>`);

// The rooms of one property, room by room: who is in each (with their audit and key worker) and which are empty.
export async function roomsPanel(id, ctx, opener) {
  const [props, list] = await Promise.all([ctx.api("/api/properties"), ctx.api(`/api/caseload?property=${enc(id)}&size=200`)]).catch((e) => (ctx.fail(e), []));
  const p = props?.find((x) => x.id === id);
  if (!p) return;
  const byId = new Map(list.rows.map((x) => [x.id, x])), who = new Map(p.occupied.map((o) => [o.room, o]));
  const inFolder = ctx.folder?.props?.includes(id), addable = ctx.role !== "agent";
  const rooms = p.rooms.map((room) => {
    const o = who.get(room), x = o && byId.get(o.id);
    if (!o) return `<li class="fd-room free"><span class="fd-rn">${esc(room)}</span><span class="fd-who"><i>Empty room</i></span>${addable ? `<a href="#/add?prop=${enc(p.id)}">Add resident</a>` : ""}</li>`;
    if (!x) return `<li class="fd-room"><span class="fd-rn">${esc(room)}</span><span class="fd-who muted">Taken <span class="sr">(not on your list)</span></span></li>`;
    return `<li class="fd-room"><span class="fd-rn">${esc(room)}</span><span class="fd-who"><a href="#/residents/${enc(x.id)}">${esc(x.name)}</a><span class="muted">Key worker: ${esc(x.worker || "none")}</span></span>${rag(x)}</li>`;
  }).join("");
  const dlg = document.createElement("dialog");
  dlg.className = "fd-panel";
  dlg.setAttribute("aria-labelledby", "fd-ptitle");
  dlg.innerHTML = `<div class="fd-ptop"><div><h2 id="fd-ptitle" tabindex="-1">${esc(p.name)}</h2><div class="muted">${esc([...(p.address?.lines ?? []).slice(1), p.address?.postcode].filter(Boolean).join(", "))}${p.provider ? ` · ${esc(p.provider)}` : ""}</div>
      <div class="fd-occ"><b>${p.occupied.length} of ${plural(p.rooms.length, "room")} full</b>${p.free.length ? ` · <span class="good">${p.free.length} free</span>` : " · Full"}${p.archived ? ` · ${p.archived} moved out` : ""}</div></div>
    <button type="button" class="btn ghost sm fd-x" aria-label="Close">✕</button></div>
    <ul class="fd-rooms">${rooms}</ul>
    <div class="fd-pact"><a class="btn" href="#/residents?property=${enc(p.id)}">Show only these residents</a><a class="btn ghost" href="#/property/${enc(p.id)}">Rooms and address</a>
      ${ctx.editor && ctx.folders ? `<button type="button" class="btn ghost" data-pf="add">Put in a folder</button>${inFolder ? `<button type="button" class="btn ghost" data-pf="remove">Take out of ${esc(ctx.folder.name)}</button>` : ""}` : ""}</div>`;
  document.body.append(dlg);
  const close = () => { dlg.close(); };
  dlg.addEventListener("close", () => { dlg.remove(); opener?.focus(); });
  dlg.querySelector(".fd-x").onclick = close;
  dlg.onclick = (e) => { if (e.target === dlg || e.target.closest("a")) close(); }; // the backdrop, or a link that leaves
  dlg.querySelector('[data-pf="add"]')?.addEventListener("click", () => { close(); pickFolder(ctx, { props: [p.id] }, p.name); });
  dlg.querySelector('[data-pf="remove"]')?.addEventListener("click", async () => {
    try { await ctx.api("/api/folders", { op: "remove", id: ctx.folder.id, props: [p.id] }); ctx.toast("Taken out of the folder"); close(); reload(); } catch (e) { ctx.fail(e); }
  });
  dlg.showModal();
  dlg.querySelector("#fd-ptitle").focus();
}

// Empty rooms: every property with a free room, most free first. Pick one to see its rooms.
export async function emptyRooms(app, api, provider) {
  const box = app.querySelector("#fd-empty");
  const props = (await api("/api/properties")).filter((p) => p.free.length && (!provider || p.provider === provider)).sort((a, b) => b.free.length - a.free.length || a.name.localeCompare(b.name));
  const free = props.reduce((a, p) => a + p.free.length, 0);
  box.innerHTML = props.length ? `<div class="muted" aria-live="polite"><b>${plural(free, "empty room")}</b> in ${props.length.toLocaleString()} ${props.length === 1 ? "property" : "properties"}</div>
    <ul class="fd-props">${props.map((p) => `<li><button type="button" class="fd-prop" data-rooms="${esc(p.id)}" aria-haspopup="dialog"><span><b>${esc(p.name)}</b><span class="muted">${esc([p.provider, p.address?.postcode].filter(Boolean).join(" · "))}</span></span>
      <span class="pill">${p.free.length} of ${p.rooms.length} free</span></button></li>`).join("")}</ul>`
    : `<div class="muted">No empty rooms. Every property is full.</div>`;
}
