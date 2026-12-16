// The visit's time line (mockups/session, direction A), the same on Get ready, the visit and the write-up:
// the sign-within time as the 4 visit stages and the write-up, sized by their usual minutes, a pin for now, and words for on time or behind.
import { esc } from "/aiui.js";

export const VISIT_PLAN = [["checkin", "Check in", 10], ["focus", "Today's focus", 30], ["next", "Agree what's next", 10], ["felt", "How it felt", 5]];

// m: minutes since Start (null before the visit), cur: the stage now ("ready", a VISIT_PLAN key or "write"), total: sign-within minutes.
export function visitLine({ m = null, cur = "ready", total = 90, ended = false, pace = null }) {
  const write = Math.max(10, total - VISIT_PLAN.reduce((a, x) => a + x[2], 0)), segs = [...VISIT_PLAN, ["write", "Write-up", write]];
  let start = 0, endOf = 0;
  const bars = segs.map(([k, , len]) => { const f = m == null ? 0 : Math.max(0, Math.min(1, (m - start) / len)); start += len; if (k === cur) endOf = start;
    return `<span class="lt-seg${k === cur ? " here" : ""}" style="flex:${len}"><i style="width:${Math.round(f * 100)}%"></i></span>`; }).join("");
  const name = segs.find((x) => x[0] === cur)?.[1] ?? "Get ready";
  const late = m == null ? "" : !ended && m > endOf ? `${m - endOf} min behind` : "On time";
  const left = m == null ? "Not started" : `${Math.max(0, total - m)} min left of ${total}`;
  const head = m == null ? `<b>Get ready</b> · about ${total} min with the write-up` : `<b>${m} min in</b> · <span class="lt-now">${esc(name)} · </span>${late}`;
  return `<div class="lt" role="group" aria-label="${m == null ? `Not started. About ${total} minutes with the write-up` : `Time: ${m} minutes in, ${esc(name)}, ${late}`}"><div class="lt-row"><span>${head}</span><span>${left}</span></div>
      <div class="lt-bar" aria-hidden="true">${bars}${m == null || ended ? "" : `<span class="lt-pin" style="left:${Math.min(100, (100 * m) / total)}%"></span>`}</div>
      <div class="lt-names" aria-hidden="true">${segs.map(([k, w, len]) => `<span style="flex:${len}" class="${k === cur ? "here" : ""}">${esc(w)}</span>`).join("")}</div>
      ${pace ? `<p class="lt-pace${pace.closingNow ? " closing" : ""}"><b>${esc(pace.title)}:</b> ${esc(pace.hint)}</p>` : ""}</div>`;
}
