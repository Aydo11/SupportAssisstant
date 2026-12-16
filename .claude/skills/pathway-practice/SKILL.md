---
name: pathway-practice
description: Valor Housing support practice, UK safeguarding law and published Safeguarding Adults Review lessons behind Pathway's AI rulebook. Use when changing prompts/system.md, writing AI test cases, adding safeguarding, recording, audit or outcome rules, or checking whether a feature fits Valor policy, BVSC standards or UK law.
---

# Pathway practice knowledge

Pathway's AI follows `prompts/system.md`, called the rulebook. It is sent with every AI call, so it holds rules only, written short. This skill points to the deeper reference behind those rules. Use the reference when you change the rulebook, write test cases or check a feature.

## Where the knowledge lives

| File | What it holds |
|---|---|
| `prompts/system.md` | The rulebook: 11 numbered parts. Change a rule here. |
| `docs/rulebook.md` | Plain-English version for managers. |
| `docs/rulebook-audit.md` | Where every rule came from and where it lives now: the old rulebook, code rules, Valor policies (D), UK and Birmingham standards (E), the Level 5 Diploma course (E2), and conflicts Valor must decide (F). |
| `docs/sar-library.md` | Published Safeguarding Adults Reviews and national SAR analyses relevant to supported housing, with lessons linked to rulebook sections. |
| `docs/safeguarding-learning.md` | Lessons from 55 SARs (data in `docs/safeguarding-learning.json`). |
| `docs/person-centred-outcomes.md` | Research on person-centred outcomes. |
| `docs/tools-catalogue.md` | Shared-activity tools mapped to UK care and support standards. |
| `scripts/rulebook-check.mjs`, `scripts/rulebook-cases.mjs`, `docs/rulebook-test.md` | Test the rulebook with the real AI on six fictional cases, old against new. |

## Rules for changing the rulebook

1. Never break the standing rules in 1.1:
   - Fictional residents only until the DPIA is signed off.
   - The worker authors and signs every note.
   - Fixes are LATE ENTRY only.
   - Phone numbers and services come from the Services directory only.
   - The AI never scores risk, judges capacity or decides safeguarding.
   - Plain English at reading age 9 to 11.
   - No safety check, safeguarding question or audit rule is ever removed.
2. Keep the output formats in part 11 exactly. `ai.js` parses the replies against zod schemas.
3. Add every new rule to `docs/rulebook-audit.md` with its source.
4. Keep the rulebook lean. It is cached, but every token is paid on every call. Put case studies and background here or in `docs/`, not in the rulebook.
5. Re-test after a change, with a budget of about 50 AI calls. `.env` must be in the worktree, and you never read or print it.
   ```
   node scripts/rulebook-check.mjs prompts/system.md out.json
   ```
   Compare against a run with the previous rulebook. The new one must be at least as good on every case.
6. Test cases stay fictional. A published SAR may inspire a case's pattern, but never use its pseudonym, places or details.

## Law and standards: current versions

Course material often gives older law as current. Use the current version instead:

| Outdated | Use instead |
|---|---|
| "No Secrets" (2000) | Care Act 2014, s42 |
| Data Protection Act 1998 | DPA 2018 and UK GDPR. Residents see records by subject access request, not FOI, because Valor is not a public authority. |
| CQC essential standards | CQC quality statements, used as good practice only. Valor's support is not CQC-regulated. |
| LPS | Not in force. DoLS applies only in care homes and hospitals. In supported housing, a deprivation of liberty goes to the Court of Protection. The AI never suggests restrictions. |
| "Nothing is shared without consent" | Sharing to prevent serious harm is lawful. The manager decides (rulebook 7.3 and 7.4). |

Also in force:
- Housing Benefit exempt accommodation rules (HB Regs 2006, Sch 3 para 4)
- Supported Housing (Regulatory Oversight) Act 2023
- Birmingham Charter of Rights and the BVSC SEA Quality Standards
- Valor's policies; where Valor and the rulebook differ, the stricter applies.
