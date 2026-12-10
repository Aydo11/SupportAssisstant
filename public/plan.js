// Shared by the server and the page: risk "batteries" and quarters from move-in.

// Risk 1-10 -> battery 1-5. High risk = low battery: 1-2 -> 5, 3-4 -> 4, 5-6 -> 3, 7-8 -> 2, 9-10 -> 1.
export const battery = (score) => Math.min(5, Math.max(1, 6 - Math.ceil(score / 2)));

// Clamps to the month's last day, so 30 Nov + 3 months is 28 Feb, not 2 Mar.
export const addMonths = (iso, m) => {
  const d = new Date(`${iso}T00:00:00Z`), day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + m);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
};
const dayBefore = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);

// Quarters from move-in up to and including the one today is in. Each ends with a review.
export function quarters(moveIn, today) {
  const out = [];
  for (let q = 1; q < 100; q++) {
    const start = addMonths(moveIn, 3 * (q - 1)), end = dayBefore(addMonths(moveIn, 3 * q));
    out.push({ q, start, end });
    if (end >= today) break;
  }
  return out;
}
