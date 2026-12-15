// One background job per resident at a time (the next visit's Get ready). Asking again while it runs gets the same
// one, so it is never made twice. A failed job is logged and dropped: whoever started it never sees the error.
const running = new Map();
export const nextRunning = (id) => running.get(id);
export function runOnce(id, job) {
  if (running.has(id)) return running.get(id);
  const p = Promise.resolve().then(job).catch((e) => console.error(`Next visit prep for ${id} was not made: ${e.message}`)).finally(() => running.delete(id));
  running.set(id, p);
  return p;
}
