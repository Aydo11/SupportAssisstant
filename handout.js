// Session handout for the resident: checks the AI's draft before the worker sees it.
// Phone numbers, web addresses and emails must come from the file; anything else is blanked for the worker to fill in.
const NUM = /(?:\+?\d[\d ()-]{6,}\d)/g, WEB = /\b(?:https?:\/\/|www\.)\S+|\b[\w.-]+@[\w-]+\.[\w.]+\b/gi;
const SCORE = /\b(?:risk|score)\w*\s*:?\s*\d+\s*\/\s*10\b|\b\d+\s*\/\s*10\b/gi;

export function checkHandout(h, source) {
  const known = String(source ?? "").toLowerCase().replace(/\s+/g, "");
  let blanked = 0;
  const fix = (t) => String(t ?? "").slice(0, 400)
    .replace(NUM, (m) => (known.includes(m.replace(/\s+/g, "").toLowerCase()) ? m : (blanked++, "[add the number]")))
    .replace(WEB, (m) => (known.includes(m.toLowerCase()) ? m : (blanked++, "[add the address]")))
    .replace(SCORE, ""); // resident copies never show risk scores
  const part = (p) => ({ title: fix(p?.title).slice(0, 80) || "Your plan for today", sections: (Array.isArray(p?.sections) ? p.sections : []).slice(0, 5).map((x) => ({ heading: fix(x.heading).slice(0, 60), lines: (Array.isArray(x.lines) ? x.lines : []).slice(0, 8).map(fix).filter(Boolean) })).filter((x) => x.lines.length) });
  const english = part(h);
  const lang = String(h?.translation?.language ?? "").trim().slice(0, 30);
  return { ...english, translation: lang && !/^english$/i.test(lang) ? { language: lang, ...part(h.translation) } : null, blanked };
}
