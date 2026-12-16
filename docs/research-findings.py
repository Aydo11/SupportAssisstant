# Builds the research findings page; Edge prints it to docs/research-findings.pdf. Usage: python docs/research-findings.py . findings.html
# then: msedge --headless=new --no-pdf-header-footer --print-to-pdf=docs\research-findings.pdf file:///<full path>/findings.html
import csv, json, sys, html, collections
repo, out = sys.argv[1], sys.argv[2]
E = html.escape
tools = list(csv.DictReader(open(f"{repo}/docs/tools-catalogue.csv", encoding="utf-8-sig")))
sar = json.load(open(f"{repo}/docs/safeguarding-learning.json", encoding="utf-8"))
areas = collections.Counter(t["Support area"] for t in tools)
private = sum(t["Private?"] == "Yes" for t in tools)
evid = sum(bool(t["Evidence from Pathway research (PCO = person-centred outcomes, SAR = safeguarding reviews)"]) for t in tools)
byid = {t["ID"]: t for t in tools}
count = collections.Counter(th.lower() for c in sar["cases"] for th in c["themes"])
themes = sorted(((t["theme"], count.get(t["theme"].lower(), 0), t["learning"]) for t in sar["themes"]), key=lambda x: -x[1])
N = len(sar["cases"])

top10 = [("VOI-01", "Both Birmingham's Charter of Rights and the proposed national standards expect residents to know their rights."),
         ("HOPE-02", "Shows change over time in every area, which reviews and audits need."),
         ("MON-01", "Priority debts lead to eviction. Reuses the existing bills board."),
         ("BEN-01", "Missed benefits are common. One check can raise income and cut arrears."),
         ("TEN-06", "Notices have deadlines. Clear next steps help prevent homelessness."),
         ("MH-02", "A relapse plan made with the tenant. Reuses the wellbeing plan."),
         ("SUB-01", "Overdose is a leading cause of death in this group. Short, private and practical."),
         ("DA-01", "Opens a hard conversation safely, using made-up examples."),
         ("VOI-03", "Puts the Mental Capacity Act into practice by supporting the tenant's own decision."),
         ("SAF-01", "Cuckooing is a known risk in exempt accommodation. A safe way in.")]

def ul(items): return "<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"
def table(head, rows, cls=""): return (f'<table class="{cls}"><tr>' + "".join(f"<th>{h}</th>" for h in head) + "</tr>"
                                         + "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows) + "</table>")

body = f"""
<header><div class="kicker">Pathway · Valor Housing</div><h1>Research findings</h1>
<p class="lede">Shared-activity tools, person-centred outcomes and learning from safeguarding reviews, and what it means for Pathway.</p>
<p class="meta">December 2026 · Prepared for the Pathway team · Branch <code>tool-catalogue</code></p></header>

<section class="summary"><h2>At a glance</h2>
<div class="stats">
<div><b>{len(tools)}</b><span>new tool ideas</span></div>
<div><b>{len(areas)}</b><span>support areas</span></div>
<div><b>{N}</b><span>safeguarding reviews studied</span></div>
<div><b>14</b><span>person-centred case examples</span></div></div>
<p>We researched UK care and support standards, person-centred practice and published Safeguarding Adults Reviews. From that we built a catalogue of new shared-screen tools. We also added a short practice guide to Pathway's AI, and tested it with the real AI on a made-up note. Finally, we looked at how Pathway picks up on warning signs today, and how it could pick up more.</p></section>

<section><h2>1. The standards behind it</h2>
<p>Supported exempt accommodation that gives support but no personal care is <b>not regulated by the CQC</b> (Care Quality Commission). We use CQC quality statements and "I statements" only as a shared language for what good looks like. The rules that do apply to Valor are:</p>
{ul(["the Supported Housing (Regulatory Oversight) Act 2023, and the National Supported Housing Standards and licensing still to come;",
     "Birmingham's Charter of Rights and Supported Exempt Accommodation Quality Standards;",
     "safeguarding duties, and the six principles: empowerment, prevention, proportionality, protection, partnership and accountability."])}
<p>The catalogue also maps each tool to the Care Act 2014 wellbeing areas and to Outcomes Star-style areas (public area names only, because the Star is licensed). It also uses the Mental Capacity Act principles, trauma-informed practice, psychologically informed environments, strengths-based practice, Making Every Adult Matter and NICE guidance. Every source has its link in the spreadsheet.</p></section>

<section><h2>2. The tools catalogue</h2>
<p>We found <b>{len(tools)} tool ideas</b> across <b>{len(areas)} support areas</b>. None repeats the 15 tools Pathway already has. {private} are private, so the tenant chooses what is shown. {evid} are backed by our own two research papers.</p>
<p>Each tool lists what the tenant does on screen, what the worker does, what goes in the note, the standards it links to, the evidence it gives for an audit, the kind of service it points to (never a named one) and how much work it is to build.</p>
{table(["Support area", "Tools"], [(E(a), n) for a, n in areas.items()], "narrow")}
<h3>Build these 10 first</h3>
{table(["#", "Tool", "Effort", "Why"], [(i + 1, f"<b>{E(byid[k]['Tool title (tenant' + chr(39) + 's words)'])}</b><br><span class='muted'>{k} · {E(byid[k]['Support area'])}</span>", byid[k]["Build effort"], E(w)) for i, (k, w) in enumerate(top10)])}
<p class="muted">Effort: S is small, M is medium, L is large. The full Top 20 is in the spreadsheet.</p></section>

<section><h2>3. Person-centred, outcome-based support</h2>
<p>Good support starts from <b>what matters to the person</b>, in their own words, and builds on their strengths and the people in their life. A personal outcome is what the tenant wants for their life (for example, "I want to see my daughter at weekends"). A SMART goal is a step towards it. Both are needed, and they should be linked. We summarised 14 published examples from Housing First England, Crisis, St Mungo's, Shelter, Local Area Coordination and Social Care Wales.</p>
<h3>Top 5 for Pathway</h3>
<ol>
<li><b>Tenant's words at the centre.</b> Each outcome has the tenant's own words and "why it matters", carried into Get ready.</li>
<li><b>Tenant sets the agenda, and the note is read back.</b> Start with "What do you want to talk about?" and end by reading the note back.</li>
<li><b>Measure distance travelled together.</b> Use simple 1 to 5 self-ratings and before-and-after maps, shown to the tenant.</li>
<li><b>Notes that show change and reasons.</b> What mattered, what we did, what changed, why we decided, and next steps (who and when). "Keeping things going" counts as an outcome.</li>
<li><b>Strengths and curiosity, not blame.</b> Show strengths in Get ready, flag words like "non-compliant", and ask "unwilling or unable?" after missed visits.</li>
</ol></section>

<section><h2>4. Learning from safeguarding reviews</h2>
<p>We studied <b>{N} published Safeguarding Adults Reviews</b> (2017 to 2026) about homelessness, supported and exempt accommodation, drugs and alcohol, mental health, self-neglect, cuckooing and exploitation, domestic abuse and financial abuse. People are named only by initials or the review's own label.</p>
<h3>What kept going wrong</h3>
{table(["Theme", f"Cases (of {N})", "Learning"], [(E(t), n, E(l)) for t, n, l in themes[:10]])}
<h3>Top 5 for Pathway</h3>
<ol>
<li><b>Show the pattern, not just the latest event.</b> In Get ready, list every incident, crisis contact and missed visit over the last 90 days, without a score.</li>
<li><b>Treat moves as risk moments.</b> Before a notice, eviction, discharge or move, prompt for a plan and for who has been told.</li>
<li><b>Ask the capacity question.</b> When a tenant turns down help with something risky, prompt the worker to ask whether they could actually do what they said.</li>
<li><b>Spot cuckooing and exploitation.</b> Add the signs to the session and the write-up, plus a flag the worker sets themselves.</li>
<li><b>Make escalation easy.</b> Add a "Raise a concern" link to Valor's own procedure, a reminder when a concern has no outcome, and a list of the agencies involved with when each was last contacted.</li>
</ol></section>

<section><h2>5. Teaching Pathway's AI</h2>
<p>Pathway's AI doesn't learn by itself. It only knows what the app sends it each time. So we added a short <b>practice guide</b> from this research to the instructions every AI job gets (Get ready, the session guide, the write-up, the flag check and the audit). It helps the AI <b>notice and ask</b>. It never scores risk, judges mental capacity or decides whether something is safeguarding: the worker decides and follows Valor's procedure.</p>
<h3>Test with the real AI</h3>
<p>We sent a made-up draft note about a fictional tenant, "Jordan", to the app's real flag check, once with the old instructions and once with the guide. The note hid several warning signs: visitors staying over, a £1,800 back payment "lent out", missed visits, a fall and a police call-out, drinking called "a lifestyle choice", a refused referral, and an untidy room with out-of-date food.</p>
{table(["Sign in the note", "Old instructions", "With the practice guide"], [
 ("Visitors staying over", "Possible cuckooing", "Possible cuckooing, <b>and a chance to talk to Jordan alone</b>"),
 ("Untidy room, old food", "Called a judgement that might not be needed in the note", "<b>Possible self-neglect: a safeguarding concern, not just cleaning</b>"),
 ("Missed visits", "Raise with the manager", "<b>When was he last seen in person? Unwilling or unable? What's the plan to reach him?</b>"),
 ("Refused debt advice", "Record his reason", "His reason, <b>whether he understood the risk and could do what he said, without writing that he 'has or lacks capacity'</b>"),
 ("'Lifestyle choice'", "Remove it", "Remove it, <b>and record what the drinking means for his health and safety</b>"),
 ("Next step", "Add a date", "Add a date, <b>and ask who else is involved</b>")])}
<p>The old instructions were already good. They caught cuckooing, money, the pattern of incidents and the blaming labels. The guide added the checks it was meant to add, and nothing important was lost. This was one run each on one note, and the AI can answer a little differently each time, so it's a good sign, not proof.</p></section>

<section><h2>6. How Pathway picks up on warning signs</h2>
<p>Pathway has several layers that spot problems. None of them scores risk or decides anything. They <b>show the worker</b> what to look at, and the worker decides and follows Valor's procedure.</p>
{table(["Layer", "What it does now", "How it works"], [
 ("<b>1. Instant word check</b>", "Flags words like self-harm, suicidal, overdose, abuse, assault, threats, exploitation, county lines, cuckooing, knife, unsafe, scared and missing from home: 'tell your manager today'. It also flags labels such as 'non-compliant', talk-only notes, 'done' with no proof, another resident's name, future dates, copied wording, and a high risk (5 or more) the note doesn't mention.", "Plain code. Instant, works offline, costs nothing."),
 ("<b>2. Reminders on the file</b>", "Overdue actions and late contact show on the tenant's file and in Get ready.", "Plain code, from dates."),
 ("<b>3. AI flag check</b>", "Reads the whole draft note like an experienced colleague and flags what needs judgement. <b>Now uses the practice guide</b>, so it looks for patterns, moves, refusals, exploitation, money, self-neglect and missed visits.", "Real AI, when the note is written up."),
 ("<b>4. The write-up and the worker</b>", "The AI writing the note can raise a safeguarding alert. The worker can also mark 'concern' in the session.", "AI plus the worker's own choice."),
 ("<b>5. Audit</b>", "Marks a note RED if it shows a safeguarding risk but no manager was told.", "Real AI, before approval.")])}
<h3>What the test showed</h3>
<p>On Jordan's note, the <b>instant word check found only one thing</b>: the label "non-compliant". It found <b>no safeguarding signs</b>, because the note never uses words like "cuckooing" or "abuse". It says "they crash here", "lent most of it out" and "out-of-date food". Only the AI check (layer 3) picked these up. This matches the reviews: the signs were usually there, but nobody named them.</p>
<p>So today, spotting hidden signs depends on the AI. If the AI is busy or switched off, or a note is saved without the flag check, they can be missed.</p>
<h3>How to make Pathway pick up more (suggested next steps)</h3>
<ol>
<li><b>Teach the word check the everyday words.</b> Add phrases such as "staying over" or "crash here", "lent", "borrowed" or "gave him money", "back payment", "eviction", "notice", "discharged", "released", "lifestyle choice", "refused" or "declined", "not eating" and "out-of-date food". Each gives a specific question (for example "Who is staying? Could this be cuckooing?"), not a score. This is plain code: instant, free, and works without the AI.</li>
<li><b>Count the pattern in Get ready.</b> Show every incident, A&E visit, police contact, overdose and missed visit over the last 90 days in one list, so repeats can't hide in separate notes.</li>
<li><b>Flag moves coming up.</b> Set a "move coming up" flag from notice, discharge or release dates, with "who needs to know?" and a three-day plan.</li>
<li><b>Let the worker set an "exploitation concern" flag</b> that shows on every visit and in Get ready until it is closed with a reason.</li>
<li><b>Follow up concerns.</b> If a concern has no recorded outcome after a set number of days, remind the worker and their manager.</li>
<li><b>Let the tenant tell us.</b> Shared-screen tools such as "Who's in my home?" and "Is someone taking my money?" give tenants a safe way to show what's happening, in their own words.</li>
<li><b>List the other agencies involved</b> on the tenant's file, with when each was last contacted.</li>
</ol>
<p class="muted">Steps 1 to 5 are small code changes with no extra AI cost. They need your go-ahead before anyone builds them.</p></section>

<section><h2>7. Limits</h2>
{ul(["The NICE, CQC and Birmingham Safeguarding Adults Board websites blocked automated reading. Those summaries come from search results and partner pages, and Birmingham's own reviews still need checking by hand.",
     "Helper agents wrote the safeguarding case summaries, and only part of each long report was read. Read the original review before quoting a case.",
     "The National Supported Housing Standards are proposals and not yet law.",
     "Some review links contain the first name the review used, because that is how the files are named.",
     "We haven't tested the reading age of the tenant-facing text with a tool."])}</section>

<section><h2>Where everything is</h2>
{table(["File", "What it is"], [
 ("docs/tools-catalogue.xlsx (.csv, .md)", "The catalogue: Tools, Standards, Areas and Top 20 tabs"),
 ("docs/person-centred-outcomes.md", "Person-centred outcomes: principles, good notes, 14 case examples"),
 ("docs/safeguarding-learning.xlsx (.md, .json)", "55 safeguarding reviews: Cases, Themes and Sources tabs, plus changes for Pathway"),
 ("prompts/system.md, section PRACTICE GUIDE", "What Pathway's AI is now told")], "narrow")}
</section>"""

css = """@page{size:A4;margin:16mm 15mm 18mm}*{box-sizing:border-box}body{font:10.5pt/1.5 'Segoe UI',Arial,sans-serif;color:#1f2a27;margin:0}
header{border-bottom:3px solid #2e5e4e;padding-bottom:10px;margin-bottom:14px}.kicker{color:#2e5e4e;font-weight:600;letter-spacing:.04em;text-transform:uppercase;font-size:9pt}
h1{font-size:26pt;margin:2px 0 4px;color:#173a30}.lede{font-size:12pt;margin:0 0 4px}.meta{color:#667;font-size:9pt;margin:0}
h2{font-size:15pt;color:#173a30;margin:18px 0 6px;break-after:avoid}h3{font-size:11.5pt;margin:12px 0 4px;color:#2e5e4e;break-after:avoid}
section{break-inside:auto}.summary{background:#eef5f1;border-radius:8px;padding:10px 14px}.stats{display:flex;gap:10px;margin:6px 0}
.stats div{flex:1;background:#fff;border-radius:6px;padding:8px;text-align:center}.stats b{display:block;font-size:20pt;color:#2e5e4e}.stats span{font-size:9pt;color:#445}
table{width:100%;border-collapse:collapse;margin:6px 0 8px;font-size:9.5pt}th{background:#2e5e4e;color:#fff;text-align:left;padding:5px 6px}
td{padding:5px 6px;border-bottom:1px solid #d9e3de;vertical-align:top}tr{break-inside:avoid}table.narrow{width:auto;min-width:60%}
.muted{color:#667;font-size:9pt}ol li,ul li{margin-bottom:3px}code{font-size:9pt;background:#eef2f0;padding:0 3px;border-radius:3px}"""
open(out, "w", encoding="utf-8").write(f"<!doctype html><html lang='en-GB'><head><meta charset='utf-8'><title>Pathway research findings</title><style>{css}</style></head><body>{body}</body></html>")
print("ok", len(tools), len(areas), N)
