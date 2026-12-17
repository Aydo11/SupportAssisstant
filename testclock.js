// Tests only. The demo residents in data/residents.json have fixed dates (Robin's 12-week plan runs 1 Oct to 23 Dec 2026),
// so a test that starts the demo server and asks "what is this week?" breaks once the real date moves on.
// Importing this file first starts the clock at Thursday 10 Dec 2026, 10:00 (week 11 of Robin's plan) for this test file
// and every server it starts. Time still moves forward from there. Never imported by the app.
const START = Date.parse("2026-12-10T10:00:00Z");
if (!globalThis.Date.pinned) {
  const Real = globalThis.Date, shift = START - Real.now();
  globalThis.Date = class extends Real {
    static pinned = true;
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
  // Servers the test spawns with { ...process.env } get the same clock.
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --import=${import.meta.url}`.trim();
}
