// Lone working on screen (server: lonework.js, /api/lone/*). The visit strip and the discreet Help on the session screen,
// the "Are you OK?" prompt for an overdue worker, the red alert bar for managers, the "Out on visits now" card and the log page.
// Location: navigator.geolocation once, only when Help is sent. Never tracked. Never rings 999: a manager decides.
import { icon } from "/shell.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hm = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
// The alarm for managers: two short beeps every 3 seconds (Web Audio, no sound file). Browsers only play sound after the person
// has clicked or tapped the page once, so the sound is made ready on the first tap.
let audio = null;
addEventListener("pointerdown", () => { try { (audio ??= new AudioContext()).resume(); } catch {} }, { capture: true });
const beep = () => { if (!audio || audio.state !== "running") return; for (const t of [0, 0.25]) {
  const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
  o.frequency.value = 880; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.4, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.22); } };
// "Get pop-up alerts on this device": asks the browser once. Blocked: says where to turn them on. Allowed or not possible: nothing.
export const popButton = () => (!("Notification" in window) ? "" : Notification.permission === "default" ? `<button type="button" class="btn ghost sm" data-lw-pop>Get pop-up alerts on this device</button>`
  : Notification.permission === "denied" ? `<span class="muted lw-popoff">Pop-up alerts are blocked on this device. Turn on notifications for this site in the browser's settings.</span>` : "");
export const wirePop = (root, toast) => root.querySelectorAll("[data-lw-pop]").forEach((b) => (b.onclick = async () => {
  const p = await Notification.requestPermission().catch(() => "denied");
  toast(p === "granted" ? "Pop-up alerts are on for this device." : "Pop-up alerts are off. You can turn them on in the browser's settings for this site.");
  root.querySelectorAll("[data-lw-pop]").forEach((x) => x.remove());
}));
const pop = (title, body, tag) => { try { if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body, tag }); } catch {} };

// Help, then the location once if the phone allows it. The alert never waits for the location.
export async function sendHelp(api, visit) {
  const { alert } = await api("/api/lone/help", { visit });
  navigator.geolocation?.getCurrentPosition((p) => api("/api/lone/location", { visit, alert, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }).catch(() => {}), () => {}, { timeout: 15000, maximumAge: 60000 });
  return alert;
}

// The confirm sheet for Help: plain words, nothing that looks like an alarm to someone watching the screen.
function helpSheet(api, visit) {
  const d = document.createElement("dialog");
  d.className = "lw-sheet"; d.setAttribute("aria-labelledby", "lw-help-h");
  d.innerHTML = `<form method="dialog" class="stack"><h2 id="lw-help-h">Message your manager?</h2><p>This tells your manager now, with where you are. They will get in touch.</p>
    <div class="row"><button class="btn" value="send" id="lw-help-send">Send</button><button class="btn ghost" value="">Cancel</button></div></form>`;
  document.body.append(d);
  d.addEventListener("close", async () => {
    if (d.returnValue !== "send") return d.remove();
    d.innerHTML = `<div class="stack" role="status"><h2 id="lw-help-h">Sending…</h2></div>`; d.showModal();
    let words = "Sent.";
    try { await sendHelp(api, visit); } catch { words = "Not sent: no signal. Phone your manager or on-call."; }
    d.innerHTML = `<form method="dialog" class="stack"><h2 id="lw-help-h" tabindex="-1">${esc(words)}</h2><div class="row"><button class="btn ghost">OK</button></div></form>`;
    d.querySelector("h2").focus();
    d.addEventListener("close", () => d.remove(), { once: true });
  }, { once: true });
  d.showModal();
}

// The strip under the session header: when the visit is due to end, +30 min, +1 hour, I've left safely. Returns end() for Finish visit.
export function visitStrip(host, { api, id, toast, ended = false }) {
  let v = null;
  const draw = () => {
    if (!v) return (host.innerHTML = "");
    host.innerHTML = v.endedAt ? `<div class="lw-strip muted" role="status">Visit ended ${esc(hm(v.endedAt))}</div>`
      : `<div class="lw-strip" role="group" aria-label="Visit time"><span>Visit ends <b>${esc(hm(v.dueAt))}</b></span>
        <button type="button" class="btn ghost sm" data-lw-add="30">+30 min</button><button type="button" class="btn ghost sm" data-lw-add="60">+1 hour</button>
        <button type="button" class="btn ghost sm" data-lw-left>I've left safely</button></div>`;
    host.querySelectorAll("[data-lw-add]").forEach((b) => (b.onclick = async () => { try { v = await api("/api/lone/extend", { visit: v.id, mins: Number(b.dataset.lwAdd) }); draw(); toast(`Visit ends ${hm(v.dueAt)}`); } catch (e) { toast(e.message); } }));
    const left = host.querySelector("[data-lw-left]");
    if (left) left.onclick = () => end("left").then(() => toast("Thanks. Your visit is ended."));
  };
  const end = async (how) => { if (!v || v.endedAt) return; try { v = await api("/api/lone/end", { visit: v.id, how }); draw(); } catch (e) { if (!e.offline) toast(e.message); } };
  const start = async () => { try { v = await api("/api/lone/start", { id }); draw(); if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {}); } catch { /* no signal: the session still runs; Help says to phone */ } };
  if (!ended) start();
  // Answered on the "Are you OK?" prompt: show the new end time, or that it has ended.
  addEventListener("lone-changed", async () => { if (!v || !document.contains(host)) return; try { v = (await api("/api/lone/mine")).find((x) => x.id === v.id) ?? { ...v, endedAt: new Date().toISOString() }; draw(); } catch {} });
  return { end, start, help: () => (v && !v.endedAt ? helpSheet(api, v.id) : toast("No visit is open. Phone your manager or on-call.")) };
}

// Every 30 seconds while signed in: a worker past their visit's end gets "Are you OK?"; a manager or admin gets the red alert bar.
export function watchLone({ api, user, toast }) {
  const seen = new Set(), hushed = new Set();
  let busy = false, ringing = [];
  // Rings while an open alert has not been heard: "Stop sound" or opening the Lone working page stops it.
  const hush = () => { ringing.forEach((a) => hushed.add(a.id)); ringing = []; document.querySelector("[data-lw-hush]")?.remove(); };
  setInterval(() => ringing.length && beep(), 3000);
  addEventListener("hashchange", () => location.hash.startsWith("#/lonework") && hush());
  const ask = (v) => {
    if (document.getElementById("lw-ok")) return;
    const d = document.createElement("dialog");
    d.id = "lw-ok"; d.className = "lw-sheet lw-ok"; d.setAttribute("aria-labelledby", "lw-ok-h");
    d.innerHTML = `<div class="stack"><h2 id="lw-ok-h">Are you OK?</h2><p>Your visit with ${esc(v.resident)} was due to end at ${esc(hm(v.dueAt))}.</p>
      <div class="lw-ok-btns"><button type="button" class="btn" data-a="add">I'm safe, add 30 min</button><button type="button" class="btn ghost" data-a="left">I've left</button><button type="button" class="btn ghost" data-a="help">I need help</button></div>
      <p class="muted">If you don't answer, your manager is told 15 minutes after the end time.</p></div>`;
    document.body.append(d);
    d.addEventListener("cancel", () => d.remove()); // asked again at the next check while it is still late
    d.querySelectorAll("[data-a]").forEach((b) => (b.onclick = async () => {
      try {
        if (b.dataset.a === "add") { await api("/api/lone/extend", { visit: v.id, mins: 30 }); d.remove(); toast("Thanks. 30 more minutes."); }
        if (b.dataset.a === "left") { await api("/api/lone/end", { visit: v.id, how: "left" }); d.remove(); toast("Thanks. Your visit is ended."); }
        if (b.dataset.a === "help") { await sendHelp(api, v.id); d.innerHTML = `<form method="dialog" class="stack"><h2 tabindex="-1">Sent.</h2><p>Your manager has been told.</p><div class="row"><button class="btn ghost">OK</button></div></form>`; d.querySelector("h2").focus(); d.addEventListener("close", () => d.remove()); }
        dispatchEvent(new Event("lone-changed"));
      } catch (e) { toast(e.offline ? "No signal. Phone your manager or on-call." : e.message); }
    }));
    d.showModal();
    navigator.vibrate?.([300, 150, 300]); // Android phones buzz; iPhones don't allow it from a web page
    if (document.hidden) pop("Are you OK?", `Your visit with ${v.resident} was due to end at ${hm(v.dueAt)}.`, `lw-${v.id}`);
  };
  const bar = (alerts) => {
    let el = document.getElementById("lw-bar");
    ringing = alerts.filter((a) => !hushed.has(a.id) && !location.hash.startsWith("#/lonework"));
    if (ringing.length) beep();
    if (!alerts.length) return el?.remove();
    if (!el) { el = document.createElement("div"); el.id = "lw-bar"; el.className = "lw-bar"; el.setAttribute("role", "alert"); document.body.prepend(el); }
    const a = alerts[0], what = a.reason === "sos" ? "asked for help" : "has not checked in";
    const html = `${icon("warn", 20)}<span><b>${esc(a.visit.worker)} ${what}</b> · ${esc(a.visit.address)}${alerts.length > 1 ? ` · and ${alerts.length - 1} more` : ""}</span><a class="btn sm" href="#/lonework">Open the alert</a>${ringing.length ? `<button type="button" class="btn sm" data-lw-hush>Stop sound</button>` : ""}`;
    if (el.dataset.html !== html) { el.innerHTML = el.dataset.html = html; } // the same words are not read out again every 30 seconds
    el.querySelector("[data-lw-hush]")?.addEventListener("click", hush);
    for (const x of alerts) if (!seen.has(x.id)) { seen.add(x.id); pop(`${x.visit.worker} ${x.reason === "sos" ? "asked for help" : "has not checked in"}`, x.visit.address, x.id); }
  };
  const check = async () => {
    const role = user().role;
    if (busy || !role) return;
    busy = true;
    try {
      if (["manager", "auditor", "admin"].includes(role)) bar((await api("/api/lone/now")).alerts.filter((a) => a.status === "open"));
      if (["worker", "manager", "auditor", "admin"].includes(role)) { const late = (await api("/api/lone/mine")).find((v) => v.late); if (late) ask(late); }
    } catch {} finally { busy = false; }
  };
  setInterval(check, 30e3);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
  addEventListener("lone-changed", check);
  check();
}

const outRow = (v) => `<li class="lw-row${v.late ? " late" : ""}"><div><b>${esc(v.worker)}</b> with ${esc(v.resident)}<div class="muted">${esc(v.address)}</div></div>
  <div class="lw-times"><span>Started ${esc(hm(v.startedAt))}</span><span>${v.late ? `<b class="bad">Due back ${esc(hm(v.dueAt))} · late</b>` : `Due back ${esc(hm(v.dueAt))}`}</span></div></li>`;

// "Out on visits now" for the Dashboard (managers and admins): their team only, from the server.
export async function outNowCard(host, api, toast) {
  let d;
  try { d = await api("/api/lone/now"); } catch { return; }
  const open = d.alerts.filter((a) => a.status !== "safe");
  host.innerHTML = `<section class="card lw-card" aria-labelledby="lw-now-h"><div class="row between"><h2 id="lw-now-h">Out on visits now</h2><div class="row">${popButton()}<a class="btn ghost sm" href="#/lonework">Lone working log</a></div></div>
    ${open.length ? `<div class="alert" role="alert">${open.length} lone working alert${open.length > 1 ? "s" : ""}. <a href="#/lonework">Open</a></div>` : ""}
    ${d.out.length ? `<ul class="lw-list">${d.out.map(outRow).join("")}</ul>` : `<div class="muted">No one in your team is out on a visit.</div>`}</section>`;
  wirePop(host, toast);
}

const STEPS_NONE = "Your admin has not added the out-of-hours steps yet. Admin: add them in Settings, under Lone working.";
const steps = (d) => `<div class="lw-steps"><div class="label">Out-of-hours steps</div><div class="lw-pre">${esc(d.outOfHours || STEPS_NONE)}</div>${d.onCall ? `<div>On-call: <a href="tel:${esc(d.onCall.replace(/[^\d+]/g, ""))}">${esc(d.onCall)}</a></div>` : ""}<div class="muted">Pathway never rings 999 for you. You decide.</div></div>`;
const WHAT = { start: "Started visit", extend: "Added time", end: "Ended visit", overdue: "Past end time: asked “Are you OK?”", alert: "Red alert", location: "Location sent", response: "Manager answered" };
const detail = (e) => e.kind === "extend" ? `+${e.mins} min, now ends ${hm(e.dueAt)}` : e.kind === "end" ? ({ finished: "Finish visit", left: "I've left safely", manager: `Marked safe by ${e.by}` })[e.how] ?? ""
  : e.kind === "alert" ? (e.reason === "sos" ? "Asked for help" : "No answer 15 minutes after the end time") : e.kind === "location" ? `${e.lat.toFixed(5)}, ${e.lng.toFixed(5)} (about ${e.accuracy} m)`
  : e.kind === "response" ? `${e.outcome === "safe" ? "Contacted, safe" : "Escalated"} · ${e.by}` : e.kind === "start" ? `Due back ${hm(e.dueAt)}` : "";

// #/lonework: open alerts (answer them), who is out now, and the log, filtered by worker and day.
export async function loneWorkPage(app, { api, toast, query = "" }) {
  const q = new URLSearchParams(query);
  const [now, log] = await Promise.all([api("/api/lone/now"), api(`/api/lone/log?${q}`)]);
  const alertCard = (a) => `<article class="card lw-alert${a.status === "escalated" ? " esc" : ""}" aria-labelledby="lw-a-${esc(a.id)}">
    <h2 id="lw-a-${esc(a.id)}">${a.reason === "sos" ? `${esc(a.visit.worker)} asked for help` : `${esc(a.visit.worker)} has not checked in`}${a.status === "escalated" ? ' <span class="pill RED">Escalated</span>' : ""}</h2>
    <dl class="lw-dl"><dt>Resident</dt><dd>${esc(a.visit.resident)}</dd><dt>Address</dt><dd>${esc(a.visit.address)}</dd><dt>Started</dt><dd>${esc(when(a.visit.startedAt))}</dd>
      <dt>Last check-in</dt><dd>${esc(when(a.visit.lastCheckIn))}</dd><dt>Alert</dt><dd>${esc(when(a.at))}</dd>
      ${a.location ? `<dt>Location</dt><dd><a href="https://www.openstreetmap.org/?mlat=${a.location.lat}&mlon=${a.location.lng}#map=18/${a.location.lat}/${a.location.lng}" target="_blank" rel="noopener">${a.location.lat.toFixed(5)}, ${a.location.lng.toFixed(5)}</a> <span class="muted">(about ${a.location.accuracy} m)</span></dd>` : ""}
      ${a.visit.endedAt ? `<dt>Since then</dt><dd>${esc(a.visit.worker.split(" ")[0])} ended the visit at ${esc(hm(a.visit.endedAt))}</dd>` : ""}</dl>
    ${a.status === "escalated" ? steps(now) : ""}
    <div class="row"><button type="button" class="btn" data-safe="${esc(a.id)}">Contacted, safe</button>${a.status === "escalated" ? "" : `<button type="button" class="btn ghost" data-esc="${esc(a.id)}">Escalated</button>`}</div></article>`;
  const f = (k) => esc(q.get(k) ?? "");
  app.innerHTML = `<div class="rc-page lw-page"><div class="row between"><h1>Lone working</h1>${popButton()}</div>
    <p class="muted">New alerts show as a red bar on every page and beep until you open them or press Stop sound. Keep Pathway open, with the sound on.</p>
    ${now.alerts.length ? now.alerts.map(alertCard).join("") : `<div class="card muted">No open alerts.</div>`}
    <section class="card" aria-labelledby="lw-out-h"><h2 id="lw-out-h">Out on visits now</h2>${now.out.length ? `<ul class="lw-list">${now.out.map(outRow).join("")}</ul>` : `<div class="muted">No one in your team is out on a visit.</div>`}</section>
    <section class="card" aria-labelledby="lw-log-h"><h2 id="lw-log-h">Lone working log</h2><div class="muted">Every start, added time, end, overdue check, help message and answer. Nothing here can be changed or deleted.</div>
      <form class="lw-filter row" id="lw-filter"><div><label for="lw-w">Worker</label><select id="lw-w" name="worker"><option value="">Everyone</option>${log.workers.map((w) => `<option${q.get("worker") === w ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></div>
        <div><label for="lw-from">From</label><input type="date" id="lw-from" name="from" value="${f("from")}"></div><div><label for="lw-to">To</label><input type="date" id="lw-to" name="to" value="${f("to")}"></div><button class="btn ghost">Show</button></form>
      ${log.rows.length ? `<div class="lw-scroll"><table class="lw-log"><thead><tr><th scope="col">When</th><th scope="col">Worker</th><th scope="col">What</th><th scope="col">Resident</th><th scope="col">Details</th></tr></thead><tbody>
        ${log.rows.map((e) => `<tr${e.kind === "alert" ? ' class="lw-red"' : ""}><td>${esc(when(e.at))}</td><td>${esc(e.worker)}</td><td>${esc(WHAT[e.kind] ?? e.kind)}</td><td>${esc(e.resident)}</td><td>${esc(detail(e))}</td></tr>`).join("")}</tbody></table></div>` : `<div class="muted">Nothing in the log for this choice.</div>`}</section></div>`;
  wirePop(app, toast);
  app.querySelector("#lw-filter").onsubmit = (e) => { e.preventDefault(); const p = new URLSearchParams([...new FormData(e.target)].filter(([, v]) => v)); location.hash = `#/lonework${p.size ? `?${p}` : ""}`; };
  const answer = (alert, outcome) => async () => {
    try { await api("/api/lone/respond", { alert, outcome }); toast(outcome === "safe" ? "Marked safe. Logged." : "Escalated. Logged."); dispatchEvent(new Event("lone-changed")); await loneWorkPage(app, { api, toast, query }); }
    catch (e) { toast(e.message); }
  };
  app.querySelectorAll("[data-safe]").forEach((b) => (b.onclick = answer(b.dataset.safe, "safe")));
  app.querySelectorAll("[data-esc]").forEach((b) => (b.onclick = answer(b.dataset.esc, "escalated")));
}
