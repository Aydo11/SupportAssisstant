// Changing the risk assessment between reviews, the roadmap weeks that follow from it, and risks suggested from sessions.
// Pure: shared by the server, the page and the tests. The worker (or manager) decides every score; nothing here scores a risk.
import { patternFlags } from "./aicore.js";
import { resolveRisk } from "./swap.js";

export const STATUS = { current: "Current", reduced: "Reduced", closed: "No longer current" };
export const HIGH_FROM = 5; // 5 or more needs a plan, so the manager hears of it the same day
// Risk names that are about someone being hurt or exploited: a new one, or one raised, goes to the manager the same day.
const SAFEGUARDING = /safeguard|abuse|exploit|cuckoo|self[- ]?harm|suicid|domestic|violen|missing|overdos|weapon|county lines/i;
const str = (x, n = 300) => String(x ?? "").trim().replace(/\s+/g, " ").slice(0, n);
const same = (a, b) => str(a).toLowerCase() === str(b).toLowerCase();
export const isCurrent = (k) => (k.status ?? "current") !== "closed";

// What changed from one version to the next, in plain words. Old risks are never dropped, only marked no longer current.
export function riskChanges(before = [], after = []) {
  const out = [];
  for (const k of after) {
    const o = before.find((x) => same(x.name, k.name));
    if (!o) { out.push(`New risk: ${k.name}, scored ${k.score}.`); continue; }
    if (o.score !== k.score) out.push(`${k.name}: score ${o.score} to ${k.score}.`);
    if ((o.status ?? "current") !== (k.status ?? "current")) out.push(`${k.name}: marked ${STATUS[k.status ?? "current"].toLowerCase()}.`);
    if (str(o.triggers) !== str(k.triggers)) out.push(`${k.name}: triggers updated.`);
    if (str(o.helps) !== str(k.helps)) out.push(`${k.name}: what helps updated.`);
  }
  for (const o of before) if (!after.some((k) => same(k.name, o.name))) out.push(`${o.name}: taken off.`);
  return out;
}

// Checks the worker's edit. before: the risks in the latest version (closed ones too). list: what the worker sent.
// Returns the new risks (other fields such as the plan date are kept), what changed, and whether the manager must be told.
export function checkEdit(before, list, reason) {
  const problems = [], risks = [];
  if (!str(reason)) problems.push("Say why you are changing the risk assessment.");
  for (const x of Array.isArray(list) ? list : []) {
    const name = str(x?.name, 80), score = Number(x?.score), status = STATUS[x?.status] ? x.status : "current";
    if (!name) { problems.push("Each risk needs a name."); continue; }
    if (risks.some((k) => same(k.name, name))) { problems.push(`${name} is on the list twice.`); continue; }
    if (!Number.isInteger(score) || score < 1 || score > 10) { problems.push(`Give ${name} a score from 1 to 10.`); continue; }
    const old = before.find((k) => same(k.name, name)) ?? {};
    risks.push({ ...old, name: old.name ?? name, score, status, triggers: str(x.triggers), helps: str(x.helps) });
  }
  for (const o of before) if (!risks.some((k) => same(k.name, o.name))) problems.push(`${o.name} can't be taken off. Mark it "No longer current" instead.`);
  const changes = riskChanges(before, risks);
  if (!problems.length && !changes.length) problems.push("Nothing has changed yet.");
  // A risk that is new or went up, and is now high or about safeguarding: Valor's procedure applies.
  const alerts = risks.filter((k) => isCurrent(k)).flatMap((k) => {
    const o = before.find((x) => same(x.name, k.name)), up = !o || k.score > o.score || !isCurrent(o);
    if (!up) return [];
    return [...(k.score >= HIGH_FROM && (!o || o.score < HIGH_FROM || !isCurrent(o)) ? [`${k.name} has gone up to ${k.score} (5 or more).`] : []),
      ...(SAFEGUARDING.test(k.name) ? [`${k.name} is a safeguarding risk.`] : [])];
  });
  return { problems, risks, changes, alerts };
}

// The roadmap after a change. Only weeks after this one (week > now) can change; this week and past weeks stay as they are.
// A week on a risk that is no longer current gets the current risk with the fewest weeks left; a new or raised risk of 5+
// with no week left takes the later week with the lowest score below its own. Returns the new weeks and what changed, with why.
export function resuggestWeeks(weeks = [], before = [], after = [], now = 0, first = "they") {
  const live = after.filter(isCurrent), out = weeks.map((w) => ({ ...w })), changed = [];
  const name = (w) => str(w.risk || w.title).replace(/\s*\(?\d+\)?$/, "");
  const riskOf = (w, list) => resolveRisk(list, name(w), true);
  const future = () => out.filter((w) => w.week > now);
  const weekFor = (k, why) => ({ title: k.name, outcome: `${first} and their worker agree one small step on ${k.name.toLowerCase()}, and do it.`, risk: `${k.name} (${k.score})`, proof: "A note of what was agreed, in their words", why });
  const put = (w, k, why) => { const i = out.indexOf(w); changed.push({ week: w.week, from: w.title, to: k.name, why }); out[i] = { ...weekFor(k, why), week: w.week }; };
  const count = (k) => future().filter((w) => riskOf(w, live) === k).length;
  for (const w of future()) {
    const o = riskOf(w, before);
    if (!o) continue;
    const k = live.find((x) => same(x.name, o.name));
    if (k && k.score !== o.score) { w.risk = `${k.name} (${k.score})`; changed.push({ week: w.week, from: w.title, to: w.title, why: `${k.name} score changed from ${o.score} to ${k.score}.` }); }
    if (k) continue;
    const pick = [...live].sort((a, b) => count(a) - count(b) || b.score - a.score)[0];
    if (pick) put(w, pick, `${o.name} is no longer current.`);
  }
  for (const k of live.filter((x) => x.score >= 5).sort((a, b) => b.score - a.score)) {
    const o = before.find((x) => same(x.name, k.name));
    if ((o && isCurrent(o) && o.score >= k.score) || count(k)) continue;
    const slot = future().map((w) => ({ w, s: riskOf(w, live)?.score ?? 0 })).filter((x) => x.s < k.score && !changed.some((c) => c.week === x.w.week && c.to !== c.from))
      .sort((a, b) => a.s - b.s || a.w.week - b.w.week)[0];
    if (slot) put(slot.w, k, o ? `${k.name} went up to ${k.score}.` : `${k.name} is a new risk (${k.score}).`);
  }
  // One line per week: the last reason given for it.
  const byWeek = [...new Map(changed.map((c) => [c.week, c])).values()].sort((a, b) => a.week - b.week);
  return { weeks: out, changed: byWeek };
}

// Possible risks from signed sessions: the word check and safeguarding words (aicore.js), and safeguarding flags on signed notes.
// notes: [{ id, date, text }]. flags: the file's flags. handled: [{ area, date }] accepted or "not now": hides that area's
// suggestions from sessions up to that date. since: oldest session date to look at. Never changes the assessment.
export function riskSuggestions({ notes = [], flags = [], risks = [], handled = [], since = "" }) {
  const found = new Map();
  const add = (n, area, words) => {
    if (!n || n.date < since || handled.some((h) => h.area === area && h.date >= n.date)) return;
    const was = found.get(area);
    if (!was || was.date < n.date) found.set(area, { area, noteId: n.id, date: n.date, words: str(words, 80) });
  };
  for (const n of notes) if (n.date >= since) for (const f of patternFlags(n.text, { today: n.date, hasProof: true })) if (f.area) add(n, f.area, f.match);
  for (const f of flags) if (f.type === "safeguarding" && f.noteId !== "draft" && f.status === "open") {
    const n = notes.find((x) => x.id === f.noteId);
    add(n, patternFlags(f.text).find((x) => x.area)?.area ?? "Safeguarding, abuse and exploitation", f.text || f.reason);
  }
  return [...found.values()].sort((a, b) => b.date.localeCompare(a.date)).map((s) => {
    const k = resolveRisk(risks.filter(isCurrent), s.area, true);
    return { ...s, key: `${s.noteId}|${s.area}`, risk: k?.name ?? "", name: k?.name ?? s.area, kind: k ? "change" : "new" };
  });
}
