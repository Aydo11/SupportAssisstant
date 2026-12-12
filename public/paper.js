// A paper session sheet, for when there is no signal: printed from Get ready (with this resident's questions and risks) or
// blank from Help. Built as blocks for the PDF maker (pdfwrite.js). Typed up later in Pathway as a LATE ENTRY.
import { PRESENTED } from "./timeline.js";

const LINE = "_".repeat(86);
const lines = (n) => Array.from({ length: n }, () => ({ p: LINE, muted: true }));
const box = { box: true };
const blank = "\n";

// r: the resident (or null for a blank sheet). questions: [{ text }]. proof: things to collect today.
export function paperBlocks(r = null, questions = [], proof = []) {
  const qs = questions.length ? questions.map((q) => q.text ?? q) : ["", "", ""];
  return [
    { h1: "Paper session sheet" },
    { p: r ? `Resident: ${r.name}${r.room ? `, ${r.room}` : ""}${r.worker ? `. Key worker: ${r.worker}` : ""}` : `Resident: ${"_".repeat(30)}  Room: ${"_".repeat(10)}`, bold: true },
    { p: "Use this when there is no signal. Type it up in Pathway as soon as you can (Get ready > Type up a paper sheet). It is saved as a LATE ENTRY with the reason \"Paper sheet: no signal\".", muted: true },
    { h2: "The visit", band: true },
    { table: [["Date", "Start time", "End time", "Minutes"], [blank, blank, blank, blank]] },
    { table: [["Where", "Who was there"], [blank, blank]], widths: [180, 315] },
    { p: "Time on each part", bold: true },
    { table: [["What you did", "Minutes"], [blank, ""], [blank, ""], [blank, ""]], widths: [395, 100] },
    { h2: "Their questions", band: true },
    ...qs.flatMap((q, i) => [{ p: `${i + 1}. ${q || "Question:"}`, bold: true }, ...lines(2)]),
    { h2: "Their words", band: true },
    { p: "Write what they said exactly, in quotes.", muted: true },
    ...lines(3),
    { h2: "What happened", band: true },
    { p: "What did you do together?", bold: true }, ...lines(3),
    { p: "What did they do themselves?", bold: true }, ...lines(2),
    { p: "How did it go? Is it finished?", bold: true }, ...lines(2),
    { p: "How did they seem? (tick)", bold: true },
    ...[0, 4].map((k) => ({ p: PRESENTED.slice(k, k + 4).map((x) => `[ ] ${x}`).join("      ") })),
    { p: "Any safeguarding worries?   [ ] No worries    [ ] Yes (write it below and follow the procedure now)", bold: true }, ...lines(2),
    { h2: "Risks to cover", band: true },
    { table: [["Risk", "Score", "Worked on today?"], ...(r?.risks?.length ? r.risks.map((k) => [k.name, `${k.score}/10`, box]) : [[blank, "", box], [blank, "", box], [blank, "", box]])], widths: [300, 80, 115] },
    { h2: "Proof checklist", band: true },
    { table: [["Proof", "Got it"], ...[...proof, "Photo of a letter, screenshot or form", "No proof today (talk only)"].map((x) => [x, box])], widths: [395, 100] },
    { h2: "Next steps", band: true },
    { table: [["What will happen", "Who does it", "By when"], [blank, "", ""], [blank, "", ""], [blank, "", ""]], widths: [255, 140, 100] },
    { h2: "Signatures", band: true },
    { table: [["", "Signature", "Name", "Date"], ["Worker", "\n\n", "", ""], ["Resident", "\n\n", "", ""]], widths: [70, 185, 150, 90] },
    { p: "Resident did not sign? Say why: " + "_".repeat(50), muted: true },
  ];
}
