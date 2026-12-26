// A tenant signing in to My Week: openSignIn(root, { onDone(home), onBack }). The server's own sign-in (auth.js) does the checking.
import { send, useCss, ico, esc } from "/myplace/cards.js";
import { clearStaff, staffUnsent } from "/offline.js";

export function openSignIn(root, { onDone = () => {}, onBack = () => {} } = {}) {
  useCss();
  const $ = (s) => root.querySelector(s);
  const pw = (id, label, auto, hint = "") => `<div class="cd-field"><label for="${id}">${label}</label>${hint ? `<span class="cd-hint" id="${id}-h">${hint}</span>` : ""}<div class="cd-pw"><input id="${id}" type="password" autocomplete="${auto}"${hint ? ` aria-describedby="${id}-h"` : ""}><button type="button" class="cd-btn" data-show="${id}" aria-pressed="false">Show<span class="cd-sr"> the password</span></button></div></div>`;
  const screen = (title, lead, fields, button, submit, after = "") => {
    root.innerHTML = `<div class="cd"><header class="cd-head"><button type="button" class="cd-quiet cd-back" data-back>${ico("back")}Back</button><h1 tabindex="-1" class="cd-h">${title}</h1></header><p>${lead}</p>
      <form class="cd-form" novalidate>${fields}<p class="cd-err" role="alert"></p><div class="cd-row"><button class="cd-btn cd-main">${button}</button></div></form>${after}</div>`;
    $("[data-back]").onclick = onBack;
    $(".cd-h").focus();
    root.querySelectorAll("[data-show]").forEach((b) => (b.onclick = () => { const i = $(`#${b.dataset.show}`), on = i.type === "password"; i.type = on ? "text" : "password"; b.firstChild.data = on ? "Hide" : "Show"; b.setAttribute("aria-pressed", on); }));
    const say = (m, at) => {
      const x = $(".cd-err");
      root.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
      if (at) { at.closest(".cd-field").append(x); at.setAttribute("aria-invalid", "true"); at.focus(); } else $("form .cd-row").before(x);
      x.innerHTML = ico("alert") + esc(m);
    };
    let busy = false;
    $("form").onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      const empty = [...root.querySelectorAll("form input")].find((i) => !i.value);
      if (empty) return say(`Type your ${$(`label[for="${empty.id}"]`).textContent.toLowerCase()} first.`, empty);
      const go = $("form .cd-row .cd-btn"), box = root.firstElementChild;
      busy = true; go.textContent = "Please wait…";
      try { await submit((id) => $(`#${id}`).value, say); } catch (err) { if (box.isConnected) say(err.message.replace(/ask an admin[^.]*/i, "ask your worker to help")); }
      busy = false; if (box.isConnected) go.textContent = button;
    };
  };
  const enter = async () => {
    try { onDone(await send("/api/my/home")); }
    catch (e) { if (e.status !== 403) throw e; await send("/api/logout", {}).catch(() => {}); throw new Error("This sign-in is for staff. Staff sign in on the main Pathway page."); }
  };
  const own = (temp) => screen("Choose your own password", "You used a password someone gave you. Now pick one only you know.", `${pw("cd-new", "New password", "new-password", "At least 10 letters or numbers. A short sentence is easy to remember.")}${pw("cd-again", "New password again", "new-password")}`, "Save my password", async (v, say) => {
    if (v("cd-new") !== v("cd-again")) return say("The two passwords are not the same.", $("#cd-again"));
    await send("/api/password", { current: temp, next: v("cd-new") });
    await enter();
  });
  screen("Sign in", "Sign in to save your plan and cards. You can look around without it.", `<div class="cd-field"><label for="cd-user">Username</label><input id="cd-user" autocomplete="username" autocapitalize="none" spellcheck="false"></div>${pw("cd-pass", "Password", "current-password")}`, "Sign in", async (v, say) => {
    if (await staffUnsent()) return say("A worker has notes on this phone that are not sent yet. Ask them to sign out of Pathway first.");
    const temp = v("cd-pass"), res = await send("/api/login", { username: v("cd-user"), password: temp });
    if (res.twoStep) return say("This sign-in is for staff. Staff sign in on the main Pathway page.");
    await clearStaff(); // a worker's phone: nothing of theirs opens for the tenant, even with no signal
    if (res.mustChange) return own(temp);
    await enter();
  }, `<p class="cd-small">Forgot your password, or don't have one? Ask your worker. On a shared phone or computer, sign out when you finish.</p>`);
}
