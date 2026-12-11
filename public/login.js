// Sign-in page, and the "choose your own password" step after a temporary password. The server sets the session cookie.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LOGO = `<svg class="logo-mark" width="25" height="42" viewBox="8 2.4 16 27.2" aria-hidden="true"><rect x="8.2" y="2.6" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="8.2" y="8.2" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="8.2" y="13.8" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="8.2" y="19.4" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="8.2" y="25" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="13.8" y="2.6" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="19.4" y="8.2" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo)"/><rect x="13.8" y="13.8" width="4.4" height="4.4" rx="1.47" style="fill:var(--logo-accent)"/></svg>`;

const send = async (path, body) => {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
};
const pw = (id, label, auto) => `<div><label for="${id}">${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required>
  <button type="button" class="pw-show" aria-controls="${id}" aria-pressed="false">Show</button></div></div>`;

function page(app, title, sub, fields, button, submit) {
  document.body.classList.add("signed-out");
  app.innerHTML = `<div class="login"><div class="login-brand">${LOGO}<span>Pathway</span></div>
    <form class="card login-card" novalidate><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>
    <div class="alert" role="alert" hidden></div>${fields}<button class="btn login-go">${button}</button></form>
    <p class="muted login-note">Prototype. Fictional residents only.</p></div>`;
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
    if (empty) return say(`Fill in ${form.querySelector(`label[for=${empty.id}]`).textContent.toLowerCase()}.`, empty);
    go.disabled = true;
    try { await submit((id) => form.querySelector(`#${id}`).value, say); } catch (err) { say(err.message); }
    go.disabled = false;
  };
  form.querySelector("input").focus();
}

export function loginPage(app) {
  page(app, "Sign in", "", `<div><label for="li-user">Username</label><input id="li-user" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>${pw("li-pw", "Password", "current-password")}`,
    "Sign in", async (v) => { await send("/api/login", { username: v("li-user"), password: v("li-pw") }); location.reload(); });
}

// first: straight after signing in with a temporary password (nothing else works until it is changed).
export function passwordPage(app, { first = false, name = "", done } = {}) {
  page(app, first ? "Choose your own password" : "Change your password",
    first ? `Welcome${name ? `, ${esc(name)}` : ""}. You signed in with a temporary password from your admin. Pick one only you know: at least 10 characters.` : "At least 10 characters.",
    `${pw("pw-now", first ? "Temporary password" : "Current password", "current-password")}${pw("pw-new", "New password", "new-password")}${pw("pw-again", "New password again", "new-password")}`,
    "Save password", async (v, say) => {
      if (v("pw-new") !== v("pw-again")) return say("The two new passwords are not the same.", document.getElementById("pw-again"));
      await send("/api/password", { current: v("pw-now"), next: v("pw-new") });
      done ? done() : location.reload();
    });
  if (!first) document.querySelector(".login-card").insertAdjacentHTML("beforeend", `<a class="btn ghost" href="#/settings" onclick="location.reload()">Cancel</a>`);
}

export const signOut = async () => { await fetch("/api/logout", { method: "POST" }); location.replace("#/"); location.reload(); };
