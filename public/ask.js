// In-app pop-ups in place of the browser's own confirm() and prompt() boxes.
import { esc } from "/aiui.js";

// ask({ title, text, ok, cancel, danger }) -> true / false.
// ask({ ..., input: "start value" }) -> the typed text, or null if cancelled.
export function ask({ title, text = "", ok = "OK", cancel = "Cancel", danger = false, input }) {
  const d = document.createElement("dialog"), typed = input !== undefined;
  d.className = "chat-dialog ask-dlg";
  d.setAttribute("aria-labelledby", "ask-h");
  d.innerHTML = `<div class="stack"><h2 id="ask-h">${esc(title)}</h2>
    ${String(text).split("\n").filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join("")}
    ${typed ? `<input type="text" maxlength="120" aria-labelledby="ask-h" value="${esc(input)}">` : ""}
    <div class="row ask-btns"><button type="button" class="btn ghost" value="no">${esc(cancel)}</button><button type="button" class="btn${danger ? " danger" : ""}" value="yes">${esc(ok)}</button></div></div>`;
  document.body.append(d);
  const field = d.querySelector("input");
  return new Promise((done) => {
    d.querySelector('[value="no"]').onclick = () => d.close("no");
    d.querySelector('[value="yes"]').onclick = () => d.close("yes"); // no <form>: the app stops every form submit
    field?.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), d.close("yes")));
    d.onclick = (e) => e.target === d && d.close("no"); // click outside = cancel
    d.onclose = () => { const yes = d.returnValue === "yes"; d.remove(); done(typed ? (yes ? field.value.trim() || null : null) : yes); };
    d.showModal();
    (field ?? d.querySelector(danger ? '[value="no"]' : '[value="yes"]')).focus();
  });
}
