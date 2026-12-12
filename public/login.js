// Sign-in page, the welcome animation, and the first sign-in steps (own password, then a short tour). The server sets the session cookie.
import { icon } from "/shell.js";
import { tourSteps, firstName } from "/firstrun.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// The logo's stones in walking order: up the stem, round the bowl, the orange stone last.
const STONES = [[8.2, 25], [8.2, 19.4], [8.2, 13.8], [8.2, 8.2], [8.2, 2.6], [13.8, 2.6], [19.4, 8.2], [13.8, 13.8]];
const logo = (cls, w, h) => `<svg class="logo-mark ${cls}" width="${w}" height="${h}" viewBox="8 2.4 16 27.2" aria-hidden="true">${STONES.map(([x, y], i) =>
  `<rect x="${x}" y="${y}" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo${i === 7 ? "-accent" : ""})"/>`).join("")}</svg>`;
// Calm background: stones along a winding path, lighting up one after another like footsteps.
const PATH = Array.from({ length: 14 }, (_, i) => `<i style="left:${3 + i * 7}%;top:${78 - i * 5 + 9 * Math.sin(i * 0.8) + (i % 2 ? 3 : -3)}%;animation-delay:${(i * 0.45).toFixed(2)}s"${i === 13 ? ' class="accent"' : ""}></i>`).join("");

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
  app.innerHTML = `<div class="login"><div class="login-bg" aria-hidden="true">${PATH}</div><div class="login-brand">${logo("", 34, 58)}<span>Pathway</span></div>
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

// The short welcome after signing in: the stones step into place, then the words. Tap or any key skips it.
// The page underneath is already loading, so it never slows anyone down.
export function welcome(text) {
  const el = document.createElement("div");
  el.className = "welcome";
  el.setAttribute("role", "status");
  el.innerHTML = `${logo("welcome-logo", 64, 109)}<p class="welcome-text">${esc(text)}</p>`;
  document.body.append(el);
  const moving = calm.matches ? [] : [...el.querySelectorAll("rect")].map((s, i) => s.animate([{ opacity: 0, transform: "translateY(8px) scale(.4)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 70, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "backwards" }))
    .concat(el.querySelector("p").animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 520, easing: "ease-out", fill: "backwards" }));
  let timer;
  const leave = (e) => {
    clearTimeout(timer);
    removeEventListener("keydown", leave, true);
    e?.preventDefault(); // the skipping key does not also type into the page underneath
    moving.forEach((a) => a.finish());
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm.matches ? 200 : 250, easing: "ease-in", fill: "forwards" }).finished.then(() => el.remove());
  };
  timer = setTimeout(leave, calm.matches ? 500 : 1250);
  el.onpointerdown = leave;
  addEventListener("keydown", leave, true);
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

export function loginPage(app, start) {
  page(app, "Welcome", "Sign in to Pathway, your support records.", `<div><label for="li-user">Username</label><input id="li-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>${pw("li-pw", "Password", "current-password")}`,
    "Sign in", async (v) => {
      const res = await send("/api/login", { username: v("li-user"), password: v("li-pw") });
      const meRes = await fetch("/api/me");
      if (!meRes.ok) return location.reload();
      const me = await meRes.json(), fresh = res.mustChange || res.first;
      welcome(fresh ? `Welcome to Pathway, ${firstName(me.name)}` : `Welcome back, ${firstName(me.name)}`);
      fresh ? firstRun(app, me, start, res.mustChange) : start(me);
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
