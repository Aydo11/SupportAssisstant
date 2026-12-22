// Made-up signed forms for the demo and the tests: plain text PDFs (fictional people only), one per provider style.
// Run `node scripts/fake-forms.js` to write them to fixtures/forms. The demo reader (ai.js) reads their words, so it types them by content.
import { writeFileSync, mkdirSync } from "node:fs";

// A one-page PDF with one line of text per entry. Uncompressed, so the words can be read back.
export function pdf(lines) {
  const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const text = `BT /F1 11 Tf 50 780 Td 14 TL ${lines.map((l) => `(${esc(l)}) Tj T*`).join(" ")} ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

// File names say nothing about the form, so the type has to come from the words.
export const FORMS = {
  "kit-scan-1.pdf": ["Windrush Housing WR-9 Risk Assessment", "Name: Kit Demo", "Date: 2026-12-01", "Scale: 1 (low) to 5 (high)",
    "Risk: Money and rent | Score: 4/5 | Plan: Weekly budget check; rent by direct debit", "Risk: Mental health | Score: 3/5 | Plan: GP review booked",
    "Risk: Isolation | Score: Low", "Signed: yes"],
  "kit-scan-2.pdf": ["Windrush Housing WR-11", "Name: Kit Demo", "Date: 2026-12-01",
    "Goal: Pay rent on time every week | Risk: Money and rent", "Goal: Keep GP appointments | Risk: Mental health", "Signed: yes"],
  "kit-scan-3.pdf": ["Windrush Housing WR-1 Referral and Needs Assessment", "Name: Kit Demo", "Age: 29", "Move-in: 2026-11-16", "Date: 2026-11-16",
    "Needs: Help with budgeting after rent arrears; low mood; wants volunteering.", "Signed: yes"],
  "sam-scan-1.pdf": ["SD-9 Risk Assessment", "Name: Sam Example", "Date: 2026-12-02",
    "Risk: Mental health | Score: 5 | Plan: Anxiety plan reviewed", "Risk: Education and training | Score: 4", "Risk: Money | Score: 3", "Signed: yes"],
};

if (process.argv[1]?.endsWith("fake-forms.js")) {
  const dir = new URL("../fixtures/forms/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const [name, lines] of Object.entries(FORMS)) writeFileSync(new URL(name, dir), pdf(lines));
  console.log(`Wrote ${Object.keys(FORMS).length} made-up forms to fixtures/forms`);
}
