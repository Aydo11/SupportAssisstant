// Lone working (docs in README): a visit is started on the session screen, ended by Finish visit or "I've left safely",
// and checked by the server once a minute. Everything is one append-only list, store._loneLog (storedb.js LOGS): what is
// happening now is worked out from it, so nothing is ever changed or deleted. Pure: no files, no network.
//   start    { visit, worker, residentId, resident, address, dueAt }   extend { dueAt, mins }   end { how: finished | left | manager }
//   overdue  { dueAt } the worker's "Are you OK?" prompt    alert { alert, reason: overdue | sos, dueAt? }
//   location { alert, lat, lng, accuracy } once, if allowed     response { alert, outcome: safe | escalated }
export const DEFAULT_MINS = 90, GRACE_MINS = 15, EXTEND_MINS = [30, 60];

export function visitsOf(log = []) {
  const m = new Map();
  for (const e of log) {
    if (e.kind === "start") { m.set(e.visit, { id: e.visit, worker: e.worker, residentId: e.residentId, resident: e.resident, address: e.address, startedAt: e.at, dueAt: e.dueAt, lastCheckIn: e.at, endedAt: null, endHow: "", overdue: null, alerts: [] }); continue; }
    const v = m.get(e.visit);
    if (!v) continue;
    if (e.kind === "extend") Object.assign(v, { dueAt: e.dueAt, lastCheckIn: e.at });
    else if (e.kind === "end") Object.assign(v, { endedAt: e.at, endHow: e.how, lastCheckIn: e.how === "manager" ? v.lastCheckIn : e.at });
    else if (e.kind === "overdue") v.overdue = e.dueAt;
    else if (e.kind === "alert") v.alerts.push({ id: e.alert, reason: e.reason, at: e.at, dueAt: e.dueAt ?? null, location: null, responses: [] });
    else if (e.kind === "location" || e.kind === "response") {
      const a = v.alerts.find((x) => x.id === e.alert);
      if (a && e.kind === "location") a.location ??= { lat: e.lat, lng: e.lng, accuracy: e.accuracy, at: e.at };
      if (a && e.kind === "response") a.responses.push({ outcome: e.outcome, by: e.by, at: e.at });
    }
  }
  return m;
}

// What the minute check adds: the worker's prompt once the expected end passes, then a red alert for their manager
// GRACE_MINS later if they have not answered (ended or extended). Once per expected end, so it never repeats.
export function tick(log, now = new Date()) {
  const t = now.getTime(), at = now.toISOString(), out = [];
  for (const v of visitsOf(log).values()) {
    if (v.endedAt) continue;
    const due = Date.parse(v.dueAt);
    if (t >= due && v.overdue !== v.dueAt) out.push({ at, kind: "overdue", visit: v.id, worker: v.worker, dueAt: v.dueAt });
    if (t >= due + GRACE_MINS * 6e4 && !v.alerts.some((a) => a.reason === "overdue" && a.dueAt === v.dueAt))
      out.push({ at, kind: "alert", visit: v.id, worker: v.worker, alert: `${v.id}-o${due}`, reason: "overdue", dueAt: v.dueAt });
  }
  return out;
}

// An alert is open until a manager marks the worker safe. "Escalated" keeps it open, with the out-of-hours steps.
export const statusOf = (a) => (a.responses.some((x) => x.outcome === "safe") ? "safe" : a.responses.length ? "escalated" : "open");

// For the screens. see(worker): may this person see that worker (access.js seer, their team). now: the server's clock.
export function board(log, see, now = new Date()) {
  const visits = [...visitsOf(log).values()].filter((v) => see(v.worker));
  const first = (n) => String(n ?? "").split(" ")[0];
  const row = (v) => ({ id: v.id, worker: v.worker, resident: first(v.resident), residentId: v.residentId, address: v.address, startedAt: v.startedAt, dueAt: v.dueAt, lastCheckIn: v.lastCheckIn, endedAt: v.endedAt, endHow: v.endHow, late: !v.endedAt && now >= new Date(v.dueAt) });
  return {
    out: visits.filter((v) => !v.endedAt).map(row),
    alerts: visits.flatMap((v) => v.alerts.map((a) => ({ ...a, status: statusOf(a), visit: row(v) }))).filter((a) => a.status !== "safe").sort((a, b) => b.at.localeCompare(a.at)),
  };
}

// The address for a visit: the room and the property's address, or the room line on the resident's record.
export const addressOf = (r, p) => {
  const lines = p ? [r.roomName, ...(p.address?.lines ?? []), p.address?.postcode].map((x) => String(x ?? "").trim()).filter(Boolean) : [];
  return [...new Set(lines)].join(", ") || r.room || r.property || "Address not on file";
};

export const minsOk = (m) => (EXTEND_MINS.includes(Number(m)) ? Number(m) : null);

// The log page: newest first, filtered by worker and day (YYYY-MM-DD, UK day from the ISO time is close enough for a filter).
export function logRows(log, see, { worker = "", from = "", to = "" } = {}) {
  const who = new Map([...visitsOf(log).values()].map((v) => [v.id, v]));
  return log.filter((e) => see(e.worker) && (!worker || e.worker === worker) && (!from || e.at.slice(0, 10) >= from) && (!to || e.at.slice(0, 10) <= to))
    .map((e) => ({ ...e, resident: who.get(e.visit)?.resident ?? "", address: who.get(e.visit)?.address ?? "" })).reverse();
}
