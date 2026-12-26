// The rules of a My Place practice week. No screen code here. A week is plain data (week.js); a play is the list of choices
// made. The state is always worked out again from that list, so rewinding to a decision is just a shorter list: money, time
// and groceries all come back with it. All money is whole pence, and every penny is in the purse or in spent.
export const pounds = (p) => `£${Math.floor(p / 100).toLocaleString("en-GB")}${p % 100 ? `.${String(p % 100).padStart(2, "0")}` : ""}`;

// A rule: { ticket: true, plan: ["bus", "walk"], food: { max: 599 } }. Every part has to fit.
export const fits = (rule, facts) => Object.entries(rule ?? {}).every(([k, want]) => {
  const v = facts[k] ?? false;
  if (Array.isArray(want)) return want.includes(v);
  if (typeof want === "object") return Number(v) >= (want.min ?? -Infinity) && Number(v) <= (want.max ?? Infinity);
  return v === want;
});
const spare = (s) => s.mins - s.trip;
export const facts = (s) => ({ ...s.flags, ...s.purse, start: s.start, due: s.due, meals: s.meals, spare: spare(s) });
const isMoney = (k, s) => k in s.purse || ["start", "due", "paid"].includes(k);
export const fill = (text, s) => { const f = facts(s); return text.replace(/\{(\w+)\}/g, (_, k) => (isMoney(k, s) ? pounds(f[k] ?? 0) : String(f[k] ?? ""))); };
// The lines that fit now, from ["always", { if, text }].
export const lines = (list, s) => (list ?? []).filter((x) => fits(x.if, facts(s))).map((x) => fill(x.text ?? x, s));
const tally = (s) => ({ purse: { ...s.purse }, meals: s.meals, spare: spare(s), trip: s.trip, route: s.route, spent: s.spent.reduce((t, x) => t + x.p, 0), have: [...s.have] });

const whole = (p) => { if (!Number.isInteger(p) || p < 0) throw new Error("Money must be whole pence"); return p; };
const price = (s, op) => whole(typeof op.pay === "string" ? facts(s)[op.pay] : op.pay);
const missing = (s, op) => Math.max(0, price(s, op) - op.from.reduce((t, k) => t + s.purse[k], 0));
function run(s, op) {
  if (!fits(op.if, facts(s))) return;
  if ("pay" in op) {
    if (missing(s, op)) throw new Error("Not enough money");
    s.flags.paid = price(s, op);
    let due = s.flags.paid;
    for (const from of op.from) { const p = Math.min(due, s.purse[from]); if (p) { s.purse[from] -= p; s.spent.push({ p, from, what: op.for }); due -= p; } }
  }
  if ("move" in op) {
    if (!(op.from in s.purse) || !(op.to in s.purse) || whole(op.move) > s.purse[op.from]) throw new Error("Not enough money");
    s.purse[op.from] -= op.move; s.purse[op.to] += op.move;
  }
  s.meals += op.meals ?? 0; s.mins += op.mins ?? 0; s.trip = op.trip ?? s.trip; s.route = op.route ?? s.route;
  if (op.uses) s.have = s.have.filter((x) => !op.uses.includes(x));
  Object.assign(s.flags, op.set);
}

// What the player can do now. short: how many pence are missing for it (0 = can do it).
export const options = (sc, s) => (sc.steps[s.step]?.choices ?? []).filter((c) => fits(c.if, facts(s)))
  .map((c) => ({ ...c, label: fill(c.label, s), cost: c.cost && fill(c.cost, s), short: (c.do ?? []).filter((op) => "pay" in op && fits(op.if, facts(s))).reduce((t, op) => t + missing(s, op), 0) }));

// One pick: { choice }, { choice, split: { food: 2500 } } (share out the money), { choice, made: {...} } (from the kitchen),
// or { move, from, to } (between pots, any time; the week does not move on).
function take(sc, s, pick) {
  const step = sc.steps[s.step], before = tally(s), at = { step: s.step, day: step?.day, title: step && fill(step.title, s), route: !!step?.route };
  if ("move" in pick) {
    run(s, { move: pick.move, from: pick.from, to: pick.to });
    return void s.log.push({ ...at, moved: true, label: `Moved ${pounds(pick.move)} from ${sc.pots[pick.from]} to ${sc.pots[pick.to]}`, say: [], sources: [], before, after: tally(s) });
  }
  const c = options(sc, s).find((x) => x.id === pick.choice);
  if (!c || c.short) throw new Error("That choice is not open now");
  if (c.kind === "split") for (const [to, p] of Object.entries(pick.split)) run(s, { move: p, from: "left", to });
  if (c.kind === "kitchen") {
    const m = pick.made;
    run(s, { pay: m.spent, from: ["food"], for: "Food shop" });
    run(s, { meals: whole(m.meals), set: { portions: whole(m.portions), cooked: "kitchen" } });
    s.have = m.have ?? s.have; s.takeaway = m.takeaway ?? [];
  }
  for (const op of c.do ?? []) run(s, op);
  s.log.push({ ...at, label: c.label, say: lines(c.say, s), sources: c.sources ?? [], official: c.official, before, after: tally(s) });
  s.step = typeof c.next === "string" ? c.next : c.next.find((n) => fits(n.if, facts(s))).to;
}

export function replay(sc, surprise, picks) {
  const s = { step: sc.first, start: sc.money, due: sc.due, purse: Object.fromEntries(Object.keys(sc.pots).map((k) => [k, k === "left" ? whole(sc.money) : 0])), spent: [], meals: 0, mins: sc.mins, trip: 0, route: 0,
    have: [...sc.cupboard], flags: { ...sc.flags, ...sc.surprises[surprise], surprise }, log: [], takeaway: [] };
  for (const p of picks) take(sc, s, p);
  return s;
}

// Two ways of doing the same step, in one short line, from their log entries. "" when nothing differs.
export function compare(was, now) {
  const cost = now.route ? now.after.route - was.after.route : (now.after.spent - now.before.spent) - (was.after.spent - was.before.spent);
  const mins = now.route ? was.after.trip - now.after.trip : 0, meals = now.route ? 0 : (now.after.meals - now.before.meals) - (was.after.meals - was.before.meals);
  if (!cost && !mins && !meals) return "";
  const parts = [cost ? `costs ${pounds(Math.abs(cost))} ${cost > 0 ? "more" : "less"}` : "costs the same"];
  if (mins) parts.push(`gets you there ${Math.abs(mins)} minutes ${mins > 0 ? "earlier" : "later"}`);
  if (meals) parts.push(`covers ${Math.abs(meals)} ${meals > 0 ? "more" : "fewer"} ${Math.abs(meals) === 1 ? "meal" : "meals"}`);
  return `This ${now.route ? "route" : "way"} ${parts.join(" and ")}.`;
}
