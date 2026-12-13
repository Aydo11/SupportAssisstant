// Sign-in page, the welcome animation, and the first sign-in steps (own password, then a short tour). The server sets the session cookie.
import { icon } from "/shell.js";
import { tourSteps, firstName, greeting } from "/firstrun.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// The logo's stones in walking order: up the stem, round the bowl, the orange stone last.
const STONES = [[8.2, 25], [8.2, 19.4], [8.2, 13.8], [8.2, 8.2], [8.2, 2.6], [13.8, 2.6], [19.4, 8.2], [13.8, 13.8]];
const logo = (cls, w, h) => `<svg class="logo-mark ${cls}" width="${w}" height="${h}" viewBox="8 2.4 16 27.2" aria-hidden="true">${STONES.map(([x, y], i) =>
  `<rect x="${x}" y="${y}" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo${i === 7 ? "-accent" : ""})"/>`).join("")}</svg>`;

const send = async (path, body) => {
  let res, data;
  try { res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); data = await res.json(); }
  catch { throw new Error("Pathway could not connect. Check your internet and try again."); }
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
};
const pw = (id, label, auto, hint = "") => `<div><label for="${id}">${label}</label>${hint ? `<div class="muted hint" id="${id}-hint">${hint}</div>` : ""}<div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required${hint ? ` aria-describedby="${id}-hint"` : ""}>
  <button type="button" class="pw-show" aria-controls="${id}" aria-pressed="false">Show</button></div></div>`;
// "Step 2 of 4" with dots, on every first sign-in card.
const dots = (at, of) => (of ? `<div class="steps"><span class="dots" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i${i + 1 === at ? ' class="on"' : i + 1 < at ? ' class="done"' : ""}></i>`).join("")}</span><span class="muted hint">Step ${at} of ${of}</span></div>` : "");

function frame(app, inner) {
  document.body.classList.add("signed-out");
  app.innerHTML = `<div class="login"><div class="login-head"><div class="login-brand">${logo("", 34, 58)}<span>Pathway</span></div><p class="login-tag">Support records made simple</p></div>
    ${inner}<p class="muted login-note">Prototype. Fictional residents only.</p></div>`;
}

function page(app, title, sub, fields, button, submit, step = []) {
  frame(app, `<form class="card login-card" novalidate>${dots(...step)}<div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>
    <div class="alert" role="alert" hidden></div>${fields}<button class="btn login-go">${button}</button></form>`);
  const form = app.querySelector("form"), alert = form.querySelector(".alert"), go = form.querySelector(".login-go");
  form.querySelectorAll(".pw-show").forEach((b) => (b.onclick = () => {
    const input = form.querySelector(`#${b.getAttribute("aria-controls")}`), show = input.type === "password";
    input.type = show ? "text" : "password";
    b.textContent = show ? "Hide" : "Show";
    b.setAttribute("aria-pressed", show);
  }));
  form.oninput = () => (alert.hidden = true);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const empty = [...form.querySelectorAll("input")].find((i) => !i.value);
    const say = (msg, at) => { alert.textContent = msg; alert.hidden = false; at?.focus(); };
    if (empty) return say(`Type your ${form.querySelector(`label[for=${empty.id}]`).textContent.toLowerCase()}.`, empty);
    go.disabled = true;
    go.textContent = "Please wait…";
    try { await submit((id) => form.querySelector(`#${id}`).value, say); } catch (err) { say(err.message); }
    go.disabled = false;
    go.textContent = button;
  };
  form.querySelector("input").focus();
}

// The welcome card after signing in: hello, the date, a few counts for their role and the most important thing today.
// summary: a promise of { tiles, top } (firstrun.js welcomeSummary), or none for a first sign-in. The app loads underneath.
// It stays until Continue, Esc, Enter or a tap outside the card, because people need time to read it. Resolves once it has gone.
export function welcome(text, summary) {
  const now = new Date(), day = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const el = document.createElement("div");
  el.className = "welcome";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "wl-h");
  el.innerHTML = `<div class="welcome-card"><div class="welcome-head">${logo("welcome-logo", 30, 51)}<div><p class="muted">${greeting(now)} · ${day}</p><h1 id="wl-h">${esc(text)}</h1></div></div>
    ${summary ? `<div class="wl-tiles" aria-busy="true">${'<div class="wl-tile"><b>&nbsp;</b><span>&nbsp;</span></div>'.repeat(4)}</div><div class="wl-top" hidden></div>`
      : `<p class="wl-first">Let's take a quick look around, so you know where things are.</p>`}
    <div class="wl-go"><a class="btn ghost" data-go="top" hidden>Go there</a><button type="button" class="btn" data-go="continue">Continue</button></div></div>`;
  const others = [...document.body.children].filter((x) => !x.inert);
  others.forEach((x) => (x.inert = true)); // keyboard and screen readers stay in the card while it is open
  document.body.append(el);
  const card = el.querySelector(".welcome-card"), go = el.querySelector("[data-go=top]");
  const move = (node, frames, o) => (calm.matches ? null : node.animate(frames, { easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards", ...o }));
  move(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  move(card, [{ opacity: 0, transform: "translateY(16px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 360 });
  el.querySelectorAll(".welcome-logo rect").forEach((s, i) => move(s, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 240, delay: 100 + i * 35 })); // a soft shimmer up the logo
  el.querySelector("[data-go=continue]").focus();
  summary?.then(({ tiles, top }) => {
    if (!el.isConnected) return;
    const box = el.querySelector(".wl-tiles");
    if (!tiles.length) return box.remove();
    box.removeAttribute("aria-busy");
    box.innerHTML = tiles.map((t) => `<div class="wl-tile${t.n ? "" : " zero"}"><b>${calm.matches ? t.n : 0}</b><span>${esc(t.label)}</span></div>`).join("");
    box.querySelectorAll(".wl-tile").forEach((tile, i) => {
      move(tile, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: i * 60 });
      const n = tiles[i].n, b = tile.querySelector("b"), t0 = performance.now() + i * 60;
      if (calm.matches || !n) return (b.textContent = n);
      const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 450)); b.textContent = Math.round(n * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    const line = el.querySelector(".wl-top");
    line.innerHTML = `<span class="label">Most important today</span><span>${esc(top?.text ?? "Nothing urgent right now.")}</span>`;
    line.hidden = false;
    move(line, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: tiles.length * 60 });
    if (top?.href) { go.href = top.href; go.hidden = false; }
  }).catch(() => el.querySelector(".wl-tiles")?.remove()); // no signal: just the hello
  let done;
  const gone = new Promise((r) => (done = r));
  const leave = (e) => {
    if (!el.isConnected || el.dataset.leaving) return;
    el.dataset.leaving = 1;
    removeEventListener("keydown", key, true);
    others.forEach((x) => (x.inert = false));
    el.style.pointerEvents = "none";
    if (e?.currentTarget === go) location.hash = go.getAttribute("href");
    const out = calm.matches ? Promise.resolve() : Promise.all([card.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished,
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in", fill: "forwards" }).finished]);
    out.then(() => { el.remove(); done(); });
  };
  const key = (e) => {
    if (e.key === "Escape" || (e.key === "Enter" && !e.target.closest?.("a,button"))) { e.preventDefault(); leave(); } // Enter on a button presses that button
  };
  addEventListener("keydown", key, true);
  el.querySelector("[data-go=continue]").onclick = leave;
  go.onclick = (e) => { e.preventDefault(); leave(e); };
  el.onclick = (e) => { if (!card.contains(e.target)) leave(); }; // tap outside the card
  return gone;
}

function tour(app, role, step, of, finish, i = 0) {
  const s = tourSteps(role)[i], last = i === 2;
  const html = `<div class="card login-card tour">${dots(step + i, of)}<span class="tour-ico">${icon(s.ico, 28)}</span>
    <div><h1 tabindex="-1">${s.title}</h1><p class="muted">${s.text}</p></div>
    <div class="tour-go">${i ? `<button type="button" class="btn ghost" id="t-back">Back</button>` : ""}<button type="button" class="btn login-go" id="t-next">${last ? "Get started" : "Next"}</button></div>
    ${last ? `<button type="button" class="linkish" id="t-help">Open the Help guides</button>` : `<button type="button" class="linkish" id="t-skip">Skip the tour</button>`}</div>`;
  const old = app.querySelector(".tour"); // only the card changes between steps; the page around it stays still
  old ? (old.outerHTML = html) : frame(app, html);
  const card = app.querySelector(".tour");
  if (!calm.matches) card.animate([{ opacity: 0, transform: "translateX(16px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
  card.querySelector(i ? "h1" : "#t-next").focus();
  card.querySelector("#t-next").onclick = () => (last ? finish() : tour(app, role, step, of, finish, i + 1));
  if (i) card.querySelector("#t-back").onclick = () => tour(app, role, step, of, finish, i - 1);
  if (!last) card.querySelector("#t-skip").onclick = finish;
  else card.querySelector("#t-help").onclick = () => { history.replaceState(null, "", "#/help"); finish(); }; // no hashchange: the app starts on Help
}

// First sign-in: choose your own password (if it was a temporary one), then the tour, then into the app.
export function firstRun(app, me, start, needPassword) {
  const of = needPassword ? 4 : 3, done = () => start({ ...me, mustChange: false });
  if (!needPassword) return tour(app, me.role, 1, of, done);
  passwordPage(app, { first: true, step: [1, of], done: () => tour(app, me.role, 2, of, done) });
}

// summary(me): a promise of the welcome card's counts, asked for before the app starts loading underneath.
export function loginPage(app, start, summary) {
  page(app, "Sign in", "", `<div><label for="li-user">Username</label><input id="li-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>${pw("li-pw", "Password", "current-password")}`,
    "Sign in", async (v) => {
      const res = await send("/api/login", { username: v("li-user"), password: v("li-pw") });
      const meRes = await fetch("/api/me");
      if (!meRes.ok) return location.reload();
      const me = await meRes.json(), fresh = res.mustChange || res.first;
      if (fresh) return welcome(`Welcome to Pathway, ${firstName(me.name)}`).then(() => firstRun(app, me, start, res.mustChange)); // the tour starts after the welcome, not under it
      welcome(`Welcome back, ${firstName(me.name)}`, summary?.(me));
      start(me);
    });
  app.querySelector(".login-go").insertAdjacentHTML("afterend", `<p class="muted login-help">Forgot your password? Ask your manager or admin to reset it.</p>`);
}

// first: straight after signing in with a temporary password (nothing else works until it is changed).
export function passwordPage(app, { first = false, step, done } = {}) {
  page(app, first ? "Choose your own password" : "Change your password",
    first ? "You signed in with a temporary password from your admin. Now pick one that only you know." : "",
    `${pw("pw-now", first ? "Temporary password" : "Current password", "current-password")}${pw("pw-new", "New password", "new-password", "At least 10 characters. A short sentence is easy to remember.")}${pw("pw-again", "New password again", "new-password")}`,
    "Save password", async (v, say) => {
      if (v("pw-new") !== v("pw-again")) return say("The two new passwords are not the same.", document.getElementById("pw-again"));
      await send("/api/password", { current: v("pw-now"), next: v("pw-new") });
      done ? done() : location.reload();
    }, step);
  if (!first) document.querySelector(".login-card").insertAdjacentHTML("beforeend", `<a class="btn ghost" href="#/settings" onclick="location.reload()">Cancel</a>`);
}

export const signOut = async () => { await fetch("/api/logout", { method: "POST" }); location.replace("#/"); location.reload(); };
