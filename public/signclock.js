// The calm "Session and write-up: 1 h 05 left" chip, on Get ready (once started), the session screen and Write up and sign.
// It counts from the server-stamped start kept on the phone, so it works with no signal. It never blocks anything.
// Screen readers hear it only when it turns amber and at time up, not every minute.
import { signClock, SIGN_AMBER_MINS } from "./timeline.js";

export function clockChip(el, startedAt, target) {
  if (!el || !signClock(startedAt, new Date(), target)) return;
  el.innerHTML = `<span class="sc-t"></span><span class="sr" role="status" aria-live="polite"></span>`;
  let last = "";
  const draw = () => {
    if (!el.isConnected) return clearInterval(t);
    const c = signClock(startedAt, new Date(), target);
    el.className = `sign-clock ${c.state}`;
    el.firstElementChild.textContent = c.text;
    if (last && c.state !== last) el.lastElementChild.textContent = c.state === "over" ? `Time up. ${c.text}.` : c.state === "amber" ? `${SIGN_AMBER_MINS} minutes left for the session and write-up.` : "";
    last = c.state;
  };
  const t = setInterval(draw, 15e3);
  draw();
}
