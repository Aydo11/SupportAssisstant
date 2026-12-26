// "My Week": what a tenant saves for themselves, and the support cards they choose to share. Pure: no files, no network.
// Kept apart from the resident's record (store["_my/<resident id>"], server.js), so nothing that reads a file, an export or an AI prompt can pick it up.
// An error message here never repeats what was typed: refusals are printed in the server's window.
export const FIELDS = ["want", "tryIt", "help", "when"];
export const EVERY = ["once", "week", "fortnight", "4weeks", "month"];
export const FROM = ["week", "kitchen", "plan", "own"];
export const DID = ["yes", "partly", "blocked", "skip"];
export const LIMITS = { pence: 5_000_000, rows: 40, cards: 30, replies: 40, followups: 30, words: 400, label: 60, prefs: 8000 };

const bad = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const ODD = "That did not come through properly. Please try again.";
const plain = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const shape = (x, keys) => { if (!plain(x) || Object.keys(x).some((k) => !keys.includes(k))) bad(ODD); return x; };
const list = (x, max, what) => { if (!Array.isArray(x)) bad(ODD); if (x.length > max) bad(`You can have up to ${max} ${what}. Take one out first.`); return x; };
const oneOf = (x, all) => (all.includes(x) ? x : bad(ODD));
const yesNo = (x) => (typeof x === "boolean" ? x : bad(ODD));
const idOf = (x) => (typeof x === "string" && /^[\w-]{1,40}$/.test(x) ? x : bad(ODD));
function words(x, what, max = LIMITS.words) {
  if (x === undefined || x === null) return "";
  if (typeof x !== "string") bad(ODD);
  const t = x.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim(); // the last two groups can make words read backwards
  return t.length > max ? bad(`${what} is too long. Use up to ${max} letters.`) : t;
}
const pence = (x, what, min = 0) => (Number.isInteger(x) && x >= min && x <= LIMITS.pence ? x : bad(`${what}: type an amount up to £50,000.`));
export const isDate = (x) => typeof x === "string" && /^20\d\d-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
const date = (x, what) => (isDate(x) ? x : bad(`${what}: pick a real date.`));
const plusDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

export function checkPlan(p) {
  shape(p, ["v", "now", "from", "until", "income", "charge", "spend", "aside"]);
  if (p.v !== 1) bad(ODD);
  const from = date(p.from, "Start date"), until = date(p.until, "Last date");
  if (until < from) bad("The last date is before the start date.");
  if (until > plusDays(from, 731)) bad("A plan can be up to 2 years long.");
  const row = (flag) => (x) => {
    shape(x, ["id", "label", "pence", "date", "every", flag]);
    return { id: idOf(x.id), label: words(x.label, "A name", LIMITS.label) || bad("Give each line a name."), pence: pence(x.pence, "Amount"), date: date(x.date, "Date"), every: oneOf(x.every, EVERY), [flag]: yesNo(x[flag]) };
  };
  const c = p.charge ?? null;
  if (c) shape(c, ["pence", "every", "next", "paid", "from"]);
  return { v: 1, now: pence(p.now, "Money you have now", -LIMITS.pence), from, until, // below zero: an overdrawn account
    income: list(p.income, LIMITS.rows, "lines").map(row("sure")),
    charge: c && { pence: pence(c.pence, "Service charge"), every: oneOf(c.every, EVERY), next: date(c.next, "Next service charge"), paid: yesNo(c.paid), from: oneOf(c.from, ["me", "record"]) },
    spend: list(p.spend, LIMITS.rows, "lines").map(row("flexible")),
    aside: p.aside == null ? null : pence(p.aside, "Money to set aside") };
}

// What they like and their goal: small plain values only, whichever activity asked. Never shown to staff.
export function checkPrefs(x, deep = 0) {
  if (!deep && (JSON.stringify(x) ?? "").length > LIMITS.prefs) bad(ODD); // lists too
  if (x === null || typeof x === "boolean" || (typeof x === "number" && Number.isFinite(x))) return x;
  if (typeof x === "string") return words(x, "One answer");
  if (deep > 3) bad(ODD);
  if (Array.isArray(x)) return list(x, LIMITS.rows, "choices").map((v) => checkPrefs(v, deep + 1));
  if (!plain(x)) bad(ODD);
  const keys = Object.keys(x);
  if (keys.length > LIMITS.rows || keys.some((k) => !/^[a-z][\w-]{0,39}$/i.test(k)) || JSON.stringify(x).length > LIMITS.prefs) bad(ODD);
  return Object.fromEntries(keys.map((k) => [k, checkPrefs(x[k], deep + 1)]));
}

const GONE = "That card is not on your list. Go back and open it again.";
const cardWords = (c, old = {}) => {
  shape(c, [...FIELDS, "from"]);
  const has = (k) => (k in c ? c[k] : old[k]), when = has("when") || "";
  return { want: words(has("want"), "What I want to do"), tryIt: words(has("tryIt"), "What I'll try"), help: words(has("help"), "What I'd like help with"), when: when && date(when, "When I want to check in"), from: oneOf(has("from") ?? "own", FROM) };
};
// Everything a tenant does with their own cards. cards is their own list, so another person's card id is simply not there.
export function cardOp(cards, b, { id, at }) {
  const find = () => cards.find((c) => c.id === b.id) ?? bad(GONE, 404);
  if (b.op === "save") {
    const old = b.id === undefined || b.id === null ? null : find(), w = cardWords(b.card, old ?? {});
    if (!FIELDS.some((k) => w[k])) bad("Write something in one of the boxes first.");
    if (old) return void Object.assign(old, w); // what was shared (old.shared.words) stays as it was sent
    if (cards.length >= LIMITS.cards) bad(`You can keep up to ${LIMITS.cards} cards. Delete one first.`);
    return void cards.push({ id, ...w, made: at, shared: null, worker: [], followups: [] });
  }
  if (b.op === "delete") return void cards.splice(cards.indexOf(find()), 1);
  if (b.op === "share") {
    const c = find(), fields = Array.isArray(b.fields) ? FIELDS.filter((k) => b.fields.includes(k) && c[k]) : bad(ODD);
    if (b.fields.some((k) => !FIELDS.includes(k))) bad(ODD);
    if (!fields.length) bad("Tick at least one part to share.");
    // card: the words on the preview. If the card was changed in another window since, nothing is sent.
    if (b.card !== undefined && (!plain(b.card) || Object.keys(b.card).length !== fields.length || fields.some((k) => b.card[k] !== c[k]))) bad("This card has changed. Look at the preview again, then send it.", 409);
    return void (c.shared = { fields, at, words: Object.fromEntries(fields.map((k) => [k, c[k]])) });
  }
  if (b.op === "unshare") { const c = find(); c.shared = null; c.followups.forEach((f) => { f.sharedWith = false; delete f.sentAt; }); return; }
  if (b.op === "followup") {
    const c = find(), f = shape(b.followup, ["at", "did", "words", "sharedWith"]), share = f.sharedWith === undefined ? false : yesNo(f.sharedWith), old = f.at && c.followups.find((x) => x.at === f.at);
    if (share && !c.shared) bad("Share the card first. Then you can share this too.");
    if (f.at !== undefined && !old) bad(GONE, 404);
    if (old) { // sharing one they saved earlier, or taking it back: the words are never changed here
      if (share && f.words !== undefined && f.words !== old.words) bad("This has changed. Look at the preview again, then send it.", 409);
      old.sharedWith = share; if (share) old.sentAt = at; else delete old.sentAt;
      return;
    }
    if (c.followups.length >= LIMITS.followups) bad("This card is full. Start a new card.");
    return void c.followups.push({ at, did: oneOf(f.did, DID), words: words(f.words, "What happened"), sharedWith: share, ...(share && { sentAt: at }) });
  }
  bad(ODD);
}

// ---------- The staff side: only what was sent, never the private card, how many there are, or when they were made ----------
export const forStaff = (cards = []) => cards.filter((c) => c.shared).map((c) => ({ id: c.id, at: c.shared.at, words: c.shared.words, worker: c.worker, followups: c.followups.filter((f) => f.sharedWith).map(({ at, did, words }) => ({ at, did, words })) }));

// Staff reply in their own space. The tenant's words are never touched.
export function replyOp(cards, b, { by, at, today }) {
  const c = cards.find((x) => x.id === b.card && x.shared) ?? bad("This card is not shared any more. Open the page again.", 409);
  const kind = oneOf(b.op, ["accept", "suggest", "update"]), text = words(b.text, "Your reply") || bad("Write what you will do, in a few plain words."), due = b.due ? date(b.due, "By when") : "";
  if (kind === "accept" && !due) bad("Pick the day you will do it by.");
  if (due && (due < today || due > plusDays(today, 366))) bad("Pick a day from today, up to a year away.");
  if (c.worker.length >= LIMITS.replies) bad("This card has all the replies it can hold. Ask them to start a new card.");
  c.worker.push({ by, at, kind, text, due });
}
// A promise made on a card, answered in a signed visit: the tenant sees what happened on their card. Only set words, the promise itself
// and the reason the worker was told they can hear. Nothing else from the note.
export function promiseNews(cards, followUps, { by, at }) {
  let told = 0;
  for (const f of followUps ?? []) {
    const c = f.card && cards.find((x) => x.id === f.card && x.shared), p = c?.worker.filter((x) => x.kind !== "suggest").at(-1);
    if (!p?.due || p.text !== f.text) continue;
    const say = (kind, text, due = "") => c.worker.push({ by, at, kind, text: text.slice(0, LIMITS.words ?? 400), due }), why = f.reason ? ` ${f.reason}` : "";
    if (f.status === "done") say("update", "This is done.");
    else if (f.status === "dropped") say("update", `This is not needed now.${why}`);
    else if (f.due) { say("update", `This is not done yet.${why}`); say("accept", p.text, f.due); }
    else continue;
    told++;
  }
  return told;
}
// Why a shared card needs its worker: "late" (a promised day has gone by with no word since), "new" (shared since the last reply), or null.
export function waiting(c, today) {
  if (!c.shared) return null;
  const last = c.worker.filter((x) => x.kind !== "suggest").at(-1), sent = [c.shared.at, ...c.followups.map((f) => f.sentAt ?? "")].sort().at(-1);
  return last?.due && last.due < today ? "late" : sent > (c.worker.at(-1)?.at ?? "") ? "new" : null;
}

// The demo's made-up example, so the whole loop shows at once: a goal, the worker's promise, what happened, what changed.
export function demoCards(today) {
  const on = (days, time) => `${plusDays(today, days)}T${time}:00.000Z`;
  const w = { want: "I want to cook tea twice this week.", tryIt: "I'll try one meal on Tuesday and one on Thursday.", help: "Help me find a time when I can use the kitchen.", when: plusDays(today, 5) };
  return [{ id: "c-demo-1", ...w, from: "kitchen", made: on(-9, "17:10"), shared: { fields: [...FIELDS], at: on(-9, "17:15"), words: { ...w } },
    worker: [{ by: "Jo Bloggs", at: on(-8, "09:30"), kind: "accept", text: "I'll ask the house when the kitchen is quiet, and tell you.", due: plusDays(today, -3) },
      { by: "Jo Bloggs", at: on(-1, "10:05"), kind: "update", text: "We agreed a quieter kitchen time on Thursdays: 4pm to 5pm.", due: "" }],
    followups: [{ at: on(-2, "18:20"), did: "partly", words: "I cooked once. The kitchen was busy on Thursday, so I want to try earlier next week.", sharedWith: true, sentAt: on(-2, "18:20") }] }];
}
