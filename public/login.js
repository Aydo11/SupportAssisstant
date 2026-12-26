// Sign-in page, the welcome animation, and the first sign-in steps (own password, then a short tour). The server sets the session cookie.
import { icon } from "/shell.js";
import { clearStaff } from "/offline.js";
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

function frame(app, inner, extra = "") {
  document.body.classList.add("signed-out");
  app.innerHTML = `<div class="login"><div class="login-head"><div class="login-brand si-logo"><img src="/icon.svg" width="40" height="40" alt=""><span>Pathway</span></div></div>
    ${inner}${extra}<p class="muted login-note">Prototype. Fictional residents only.</p></div>`;
}

function page(app, title, sub, fields, button, submit, step = [], extra = "") {
  frame(app, `<form class="card login-card" novalidate>${dots(...step)}<div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>
    <div class="alert" role="alert" hidden></div>${fields}<button class="btn login-go">${button}</button></form>`, extra);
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
    // Tab goes round the card's own buttons: the page behind (and the AI window, added later) can't take the keyboard.
    if (e.key === "Tab") { const all = [...el.querySelectorAll("[data-go]:not([hidden])")], i = all.indexOf(document.activeElement); e.preventDefault(); return all.at((i + (e.shiftKey ? -1 : 1)) % all.length).focus(); }
    if (e.key === "Escape" || (e.key === "Enter" && !e.target.closest?.("a,button"))) { e.preventDefault(); leave(); } // Enter on a button presses that button
  };
  addEventListener("keydown", key, true);
  el.querySelector("[data-go=continue]").onclick = leave;
  go.onclick = (e) => { e.preventDefault(); leave(e); };
  el.onclick = (e) => { if (!card.contains(e.target)) leave(); }; // tap outside the card
  return gone;
}

// The tour's pictures for support workers: small copies of Today, People and the Start sheet (as in the approved design). Fictional names.
const svg = (d) => `<svg class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ART = {
  today: (me) => `<div class="si-mini"><div class="si-band"><b>${greeting().replace(/^Good /, "").replace(/^./, (c) => c.toUpperCase())}, ${esc(firstName(me.name))}</b><div class="si-prog"><span>1 of 5 done</span><span class="si-bar"><i></i></span></div></div>
    <div class="si-up"><div class="si-row"><span class="si-av">AS</span><div><span class="si-k">Up next</span><span class="si-name">Alex Sample</span></div></div><span class="si-btn">Start visit</span></div></div>`,
  people: () => `<div class="si-list"><div class="si-search">${svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>')}<span>Search people</span></div>
    ${[["AS", "Alex Sample", "RED", "Overdue"], ["KD", "Kit Demo", "AMBER", "Due today"], ["DS", "Dee Sample", "GREEN", "On track"]].map(([a, n, k, w], j) => `<div class="si-row"><span class="si-av t${j}">${a}</span><span class="si-name">${n}</span><span class="si-st ${k}">${w}</span></div>`).join("")}</div>`,
  start: () => `<div class="si-menu"><div class="si-mrow on">${svg('<path d="M3 11 12 4l9 7v9H3z"/>')}Start a visit</div><div class="si-mrow">${svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>')}Record a call</div></div>`,
};
// A still copy of the phone tab bar, with the tab this step is about lit up. Decoration only: the real bar appears once the tour ends.
const TABS = [["Today", '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'], ["People", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'],
  ["Start", '<path d="M12 5v14M5 12h14"/>'], ["Chats", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"/>'], ["Me", '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>']];
const tabCopy = (on) => `<div class="si-tabs" aria-hidden="true">${TABS.map(([w, d], k) => `<span class="${k === 2 ? "start " : ""}${k === on ? "on" : ""}">${k === 2 ? `<i>${svg(d)}</i>` : svg(d)}${w}</span>`).join("")}</div>`;

function tour(app, me, step, of, finish, i = 0) {
  const s = tourSteps(me.role)[i], last = i === 2, at = step + i;
  const html = `<div class="card login-card tour${s.art ? " si-has-tabs" : ""}"><div class="si-tour-top"><span class="si-hello">Welcome to Pathway, ${esc(firstName(me.name))}</span><button type="button" class="linkish" id="t-skip" aria-label="Skip the tour">Skip</button></div>
    <div class="si-art" aria-hidden="true">${s.art ? ART[s.art](me) : `<span class="tour-ico">${icon(s.ico, 44)}</span>`}</div>
    <div><p class="si-step">Step ${at} of ${of}</p><h1 tabindex="-1">${s.title}</h1><p class="si-text">${s.text}</p></div>
    <div class="tour-go"><span class="dots" aria-hidden="true">${Array.from({ length: of }, (_, k) => `<i${k + 1 === at ? ' class="on"' : k + 1 < at ? ' class="done"' : ""}></i>`).join("")}</span>${i ? `<button type="button" class="btn ghost" id="t-back">Back</button>` : ""}<button type="button" class="btn login-go" id="t-next">${last ? "Get started" : "Next"}</button></div>
    ${last ? `<button type="button" class="linkish" id="t-help">Open the Help guides</button>` : ""}${s.art ? tabCopy(s.tab) : ""}</div>`;
  const old = app.querySelector(".tour"); // only the card changes between steps; the page around it stays still
  old ? (old.outerHTML = html) : frame(app, html);
  const card = app.querySelector(".tour");
  if (!calm.matches) card.animate([{ opacity: 0, transform: "translateX(16px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
  card.querySelector(i ? "h1" : "#t-next").focus();
  card.querySelector("#t-next").onclick = () => (last ? finish() : tour(app, me, step, of, finish, i + 1));
  if (i) card.querySelector("#t-back").onclick = () => tour(app, me, step, of, finish, i - 1);
  card.querySelector("#t-skip").onclick = finish;
  if (last) card.querySelector("#t-help").onclick = () => { history.replaceState(null, "", "#/help"); finish(); }; // no hashchange: the app starts on Help
}

// First sign-in: choose your own password (if it was a temporary one), then the tour, then into the app.
export function firstRun(app, me, start, needPassword) {
  const of = needPassword ? 4 : 3, done = () => start({ ...me, mustChange: false });
  if (!needPassword) return tour(app, me, 1, of, done);
  passwordPage(app, { first: true, step: [1, of], done: () => tour(app, me, 2, of, done) });
}

// summary(me): a promise of the welcome card's counts, asked for before the app starts loading underneath.
// A new Pathway with no admin yet: the first admin is made here, with the one-time code from the server's console.
function setupPage(app, done) {
  page(app, "Set up Pathway", "Make the first admin sign-in. You only do this once.",
    `<div><label for="su-code">Setup code</label><div class="muted hint" id="su-code-hint">It is shown in the server's window when Pathway starts.</div><input id="su-code" autocomplete="off" autocapitalize="none" spellcheck="false" required aria-describedby="su-code-hint"></div>
    <div><label for="su-org">Organisation name</label><input id="su-org" autocomplete="organization" required></div>
    <div><label for="su-name">Your full name</label><input id="su-name" autocomplete="name" required></div>
    <div><label for="su-user">Username</label><div class="muted hint" id="su-user-hint">3 to 40 letters or numbers. You can use dots and dashes.</div><input id="su-user" autocomplete="username" autocapitalize="none" spellcheck="false" required aria-describedby="su-user-hint"></div>
    ${pw("su-pw", "Password", "new-password", "At least 10 characters. A short sentence is easy to remember.")}${pw("su-again", "Password again", "new-password")}`,
    "Set up Pathway", async (v, say) => {
      if (v("su-pw") !== v("su-again")) return say("The two passwords are not the same.", document.getElementById("su-again"));
      await send("/api/setup", { code: v("su-code"), org: v("su-org"), name: v("su-name"), username: v("su-user"), password: v("su-pw") });
      done();
    });
}

export async function loginPage(app, start, summary, justSetUp = false) {
  const setup = await fetch("/api/setup").then((r) => r.json()).catch(() => ({}));
  if (setup.open) return setupPage(app, () => loginPage(app, start, summary, true));
  page(app, "Sign in", justSetUp ? "Pathway is set up. Sign in with the username and password you just chose." : "Use the username and password your manager gave you.", `<div><label for="li-user">Username</label><input id="li-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>${pw("li-pw", "Password", "current-password")}`,
    "Sign in", async (v) => {
      const res = await send("/api/login", { username: v("li-user"), password: v("li-pw") });
      const signedIn = async (res) => {
        const meRes = await fetch("/api/me");
        if (!meRes.ok) return location.reload();
        const me = await meRes.json(), fresh = res.mustChange || res.first;
        if (me.role === "tenant") { await clearStaff(); return location.replace("/my-place.html"); } // they signed in on the staff page
        if (fresh) return welcome(`Welcome to Pathway, ${firstName(me.name)}`).then(() => firstRun(app, me, start, res.mustChange)); // the tour starts after the welcome, not under it
        welcome(`Welcome back, ${firstName(me.name)}`, summary?.(me));
        start(me);
      };
      // Two-step: the code comes next, or setting it up when the organisation needs it. No session until then.
      if (res.twoStep === "code") return codePage(app, res.ticket, signedIn);
      if (res.twoStep === "setup") return twoStepSetup(app, { ticket: res.ticket, done: signedIn });
      signedIn(res);
    }, [], `<p class="si-offline"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 8.5a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 15.5a6 6 0 0 1 7 0M12 19h.01"/></svg><span>Support workers: once you're signed in, Pathway keeps working with no signal. Your notes save on your phone and send when you're back online.</span></p>`);
  app.querySelector(".login-go").insertAdjacentHTML("afterend", `<p class="login-help">Forgot your password? <b>Ask your manager.</b></p>`);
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
  if (!first) document.querySelector(".login-card").insertAdjacentHTML("beforeend", `<a class="btn ghost" href="#/settings" id="lg-cancel">Cancel</a>`), document.querySelector("#lg-cancel").addEventListener("click", () => location.reload());
}

export const signOut = async () => { await fetch("/api/logout", { method: "POST" }); location.replace("#/"); location.reload(); };

// ---------- Two-step sign-in (server: twostep.js) ----------
const codeField = (hint) => `<div><label for="ts-code">Code</label><div class="muted hint" id="ts-code-hint">${hint}</div>
  <input id="ts-code" inputmode="numeric" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" maxlength="12" required aria-describedby="ts-code-hint" class="ts-code"></div>`;

// After the password: the 6-digit code from the app, or a backup code if the phone is lost.
function codePage(app, ticket, done) {
  page(app, "Two-step sign-in", "Open the authenticator app on your phone. Type the 6-digit code it shows for Pathway.",
    codeField("The code changes every 30 seconds."), "Sign in", async (v) => {
      const res = await send("/api/login/code", { ticket, code: v("ts-code") });
      if (!res.usedBackup) return done(res);
      usedBackupPage(app, res, done);
    });
  app.querySelector(".login-go").insertAdjacentHTML("afterend", `<button type="button" class="linkish" id="ts-backup">Lost your phone? Use a backup code</button>`);
  app.querySelector("#ts-backup").onclick = (e) => {
    const input = app.querySelector("#ts-code");
    input.setAttribute("inputmode", "text");
    app.querySelector("#ts-code-hint").textContent = "Type one of the backup codes you printed or saved. Each one works once.";
    e.target.remove();
    input.focus();
  };
}

function usedBackupPage(app, res, done) {
  frame(app, `<div class="card login-card"><div><h1 tabindex="-1">You used a backup code</h1><p class="muted">That code won't work again. You have ${res.backupsLeft} left.
    If you have lost your phone or got a new one, set up two-step sign-in on it now. You get new backup codes too.</p></div>
    <button type="button" class="btn login-go" id="ts-new">Set up on my phone now</button><button type="button" class="btn ghost" id="ts-later">Not now</button></div>`);
  app.querySelector("h1").focus();
  app.querySelector("#ts-new").onclick = () => twoStepSetup(app, { done: () => done(res) });
  app.querySelector("#ts-later").onclick = () => done(res);
}

// Setting up: a QR code and the key as text, then a code from the app to prove it works, then the backup codes, shown once.
// ticket: straight after the password, when the organisation needs it. Without one, the person is signed in (Settings).
// code: from the old phone, or a backup code, when it is already on.
export async function twoStepSetup(app, { ticket, code, done }) {
  const st = await send("/api/twostep/start", ticket ? { ticket } : { code });
  page(app, "Set up two-step sign-in", ticket ? "Your organisation asks for two-step sign-in. It keeps records safe if someone learns your password. It takes about 2 minutes." : "After your password, Pathway will ask for a code from your phone.",
    `<ol class="ts-steps">
      <li>Get a free authenticator app on your phone, such as <b>Microsoft Authenticator</b> or <b>Google Authenticator</b>.</li>
      <li>In the app, add an account. Scan this code with your phone's camera.
        <div class="ts-qr">${st.qr}</div>
        <details class="ts-more"><summary>On this phone, or can't scan it?</summary>
          <p><a class="btn ghost sm" href="${esc(st.uri)}">Open in my authenticator app</a></p>
          <p>Or type this key into the app. Choose "time based" if it asks.</p>
          <p class="ts-keyrow"><code class="ts-key" id="ts-key">${esc(st.key)}</code><button type="button" class="btn ghost sm" id="ts-copy">Copy key</button></p></details></li>
      <li>Type the 6-digit code the app now shows.</li></ol>${codeField("It changes every 30 seconds.")}`,
    "Turn on two-step sign-in", async (v) => {
      const res = await send("/api/twostep/confirm", { ...(ticket && { ticket }), code: v("ts-code") });
      backupPage(app, res.backups, () => done(res));
    });
  if (!ticket) { app.querySelector(".login-go").insertAdjacentHTML("afterend", `<button type="button" class="linkish" id="ts-cancel">Cancel</button>`); app.querySelector("#ts-cancel").onclick = () => location.reload(); }
  app.querySelector("#ts-copy").onclick = async (e) => {
    try { await navigator.clipboard.writeText(st.key.replace(/ /g, "")); e.target.textContent = "Copied"; } catch { e.target.textContent = "Select the key and copy it"; }
  };
}

function backupPage(app, codes, done) {
  frame(app, `<div class="card login-card ts-backups"><div><h1 tabindex="-1">Two-step sign-in is on</h1>
    <p>Now save your <b>backup codes</b>. If you lose your phone, each one lets you sign in once. Print them or write them down, and keep them somewhere safe, not on your phone.</p>
    <p class="muted">You won't see these codes again.</p></div>
    <ol class="ts-codes">${codes.map((c) => `<li><code>${esc(c)}</code></li>`).join("")}</ol>
    <div class="row wrap"><button type="button" class="btn ghost" id="ts-print">Print</button><button type="button" class="btn ghost" id="ts-copyall">Copy all</button></div>
    <label class="check"><input type="checkbox" id="ts-saved"><span>I have saved my backup codes</span></label>
    <button type="button" class="btn login-go" id="ts-go" disabled>Continue</button></div>`);
  app.querySelector("h1").focus();
  app.querySelector("#ts-print").onclick = () => print();
  app.querySelector("#ts-copyall").onclick = async (e) => {
    try { await navigator.clipboard.writeText(`Pathway backup codes\n${codes.join("\n")}`); e.target.textContent = "Copied"; } catch { e.target.textContent = "Copy didn't work: please print or write them down"; }
  };
  app.querySelector("#ts-saved").onchange = (e) => (app.querySelector("#ts-go").disabled = !e.target.checked);
  app.querySelector("#ts-go").onclick = done;
}
