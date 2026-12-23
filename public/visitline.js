// The visit's time line (mockups/session, direction A), the same on Get ready, the visit and the write-up:
// the sign-within time as the 4 visit stages and the write-up, sized by their usual minutes, a pin for now, and words for on time or behind.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); // as aiui.js, which needs the browser
import { TIMING, canWriteNote } from "./timeline.js";

export const VISIT_PLAN = [["checkin", "Check in", 10], ["focus", "Today's focus", 30], ["next", "Agree what's next", 10], ["felt", "How it felt", 5]];

// Past this many minutes the minutes mean nothing (a visit started days ago): the day and the 48-hour rule are said instead.
export const LONG_MINS = 180;
const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
// A visit started long ago, in words: when, and what to do under the 48-hour (late entry) rule. Never a huge count of minutes.
export const longAgo = (start, now = Date.now()) => canWriteNote(start, now)
  ? `Started ${day(start)}: sign within ${TIMING.lateEntryHours} hours of the visit, or it needs a late entry`
  : `Started ${day(start)}: over ${TIMING.lateEntryHours} hours, write a late entry`;

// m: minutes since Start (null before the visit), cur: the stage now ("ready", a VISIT_PLAN key or "write"), total: sign-within minutes,
// start: when the visit started (ISO), so a long-ago visit is said in words.
export function visitLine({ m = null, cur = "ready", total = 90, ended = false, pace = null, start = null, now = Date.now() }) {
  if (m != null && m > LONG_MINS && start) { const w = longAgo(start, now);
    return `<div class="lt lt-long" role="group" aria-label="${esc(w)}"><div class="lt-row"><span><b>${esc(w)}</b></span></div></div>`; }
  const write = Math.max(10, total - VISIT_PLAN.reduce((a, x) => a + x[2], 0)), segs = [...VISIT_PLAN, ["write", "Write-up", write]];
  let at = 0, endOf = 0;
  const bars = segs.map(([k, , len]) => { const f = m == null ? 0 : Math.max(0, Math.min(1, (m - at) / len)); at += len; if (k === cur) endOf = at;
    return `<span class="lt-seg${k === cur ? " here" : ""}" style="flex:${len}"><i style="width:${Math.round(f * 100)}%"></i></span>`; }).join("");
  const name = segs.find((x) => x[0] === cur)?.[1] ?? "Get ready";
  const late = m == null ? "" : !ended && m > endOf ? `${m - endOf} min behind` : "On time";
  const left = m == null ? "Not started" : `${Math.max(0, total - m)} min left of ${total}`;
  const head = m == null ? `<b>Get ready</b> · about ${total} min with the write-up` : `<b>${m} min in</b> · <span class="lt-now">${esc(name)} · </span>${late}`;
  return `<div class="lt" role="group" aria-label="${m == null ? `Not started. About ${total} minutes with the write-up` : `Time: ${m} minute${m === 1 ? "" : "s"} in, ${esc(name)}, ${late}`}"><div class="lt-row"><span>${head}</span><span>${left}</span></div>
      <div class="lt-bar" aria-hidden="true">${bars}${m == null || ended ? "" : `<span class="lt-pin" style="left:${Math.min(100, (100 * m) / total)}%"></span>`}</div>
      <div class="lt-names" aria-hidden="true">${segs.map(([k, w, len]) => `<span style="flex:${len}" class="${k === cur ? "here" : ""}">${esc(w)}</span>`).join("")}</div>
      ${pace ? `<p class="lt-pace${pace.closingNow ? " closing" : ""}"><b>${esc(pace.title)}:</b> ${esc(pace.hint)}</p>` : ""}</div>`;
}
