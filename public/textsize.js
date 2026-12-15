// Text size: each worker's own, on this device ({ username: "s" | "l" }), kept through sign-out and offline.
// One zoom on the page areas (styles.css, html[data-text]); index.html puts the last one in place before the page paints.
export const TEXT_SIZES = [["s", "Smaller"], ["", "Normal"], ["l", "Larger"]];
const sizes = (store) => { try { return JSON.parse(store.getItem("textSize") || "{}") ?? {}; } catch { return {}; } };
export const textSize = (store, who) => { const v = sizes(store)[who]; return v === "s" || v === "l" ? v : v === undefined && lookIn(store).text ? "l" : ""; }; // the old device-wide Large / Extra large carries over
const lookIn = (store) => { try { return JSON.parse(store.getItem("look") || "{}") ?? {}; } catch { return {}; } };
export const setTextSize = (store, who, v) => store.setItem("textSize", JSON.stringify({ ...sizes(store), [who]: v === "s" || v === "l" ? v : "" }));
export function applyTextSize(v) {
  if (v) document.documentElement.dataset.text = v; else delete document.documentElement.dataset.text;
  localStorage.setItem("textNow", v);
}
