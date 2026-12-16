// A tenant agrees their support plan or a material sheet: their signature on the shared screen, or that they chose not to
// sign and why. Optional, and never needed to save the worker's note. Shared by the server, the page and the tests.
export const AGREE_WHAT = { plan: "Support plan", material: "Material sheet" };
export const SIG_MAX = 300e3; // bytes: a signature PNG is small

const bad = (msg) => { throw Object.assign(new Error(msg), { status: 400 }); };
const clip = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
// What the browser sent, checked. Returns { what, label, name, reason, png } (png: Buffer, or null when they chose not to sign).
export function checkAgree(b) {
  const what = AGREE_WHAT[b.what] ? b.what : bad("Say what is being agreed: the support plan or a material sheet.");
  const label = clip(b.label, 80) || AGREE_WHAT[what], name = clip(b.name, 80), reason = clip(b.reason, 300);
  if (b.declined) return reason ? { what, label, name, reason, png: null } : bad("Say why they chose not to sign.");
  if (!name) bad("Add the name of the person signing.");
  const png = Buffer.from(String(b.image ?? "").replace(/^data:image\/png;base64,/, ""), "base64");
  if (png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) bad("The signature did not come through. Ask them to sign again.");
  if (png.length > SIG_MAX) bad("The signature picture is too big. Clear it and sign again.");
  return { what, label, name, reason: "", png };
}

const nice = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
// "Signed by Alex Example on 16 December 2026", or "Chose not to sign on 16 December 2026: reason".
export const agreeLine = (a) => (a.declined ? `${a.name || "The tenant"} chose not to sign on ${nice(a.at)}: ${a.reason}` : `Signed by ${a.name} on ${nice(a.at)}`);
// The latest record for this plan or sheet (a new one replaces the old on screen; all are kept).
export const latestAgree = (list, what, label = AGREE_WHAT[what]) => (list ?? []).findLast((a) => a.what === what && a.label === label) ?? null;
