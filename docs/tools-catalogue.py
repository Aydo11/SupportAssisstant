# Builds docs/tools-catalogue.{xlsx,csv,md} from the table below. Standard library only.
# Run from the repo folder:  python docs/tools-catalogue.py
# Edit a tool: change its line in TOOLS (fields split by " | "), then run again.
import csv, os, zipfile
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------- Sources (every URL here was found in research, Dec 2026) ----------
U = {
    "cqc": "https://www.cqc.org.uk/guidance-regulation/providers/assessment/single-assessment-framework",
    "cqc_i": "https://www.cqc.org.uk/guidance-regulation/providers/assessment/single-assessment-framework/i-statements",
    "cqc_i_easy": "https://www.cqc.org.uk/sites/default/files/2024-05/20240507_i_quality_statements_easy_read.pdf",
    "cqc_reg9": "https://www.cqc.org.uk/guidance-regulation/providers/regulations-service-providers-and-managers/health-social-care-act/regulation-9",
    "cqc_review": "https://www.cqc.org.uk/publications/review-cqcs-single-assessment-framework-and-its-implementation/6-single-assessment-framework",
    "care_act": "https://www.legislation.gov.uk/ukpga/2014/23/section/1",
    "cass": "https://www.gov.uk/government/publications/care-act-statutory-guidance/care-and-support-statutory-guidance",
    "safeg6": "https://www.scie.org.uk/safeguarding/adults/introduction/six-principles/",
    "msp": "https://www.local.gov.uk/our-support/partners-care-and-health/care-and-health-improvement/safeguarding-resources/understanding-what-constitutes-safeguarding-concern/appendices",
    "mca": "https://www.legislation.gov.uk/ukpga/2005/9/section/1",
    "shroa": "https://www.legislation.gov.uk/ukpga/2023/26",
    "nshs": "https://www.gov.uk/government/consultations/supported-housing-regulation-consultation/outcome/supported-housing-regulation-consultation-government-response",
    "nsoe": "https://www.gov.uk/government/publications/supported-housing-national-statement-of-expectations/supported-housing-national-statement-of-expectations",
    "bham": "https://www.birmingham.gov.uk/news/article/833/new_charter_of_rights_and_quality_standards_for_exempt_supported_housing_launched",
    "bvsc": "https://www.bvsc.org/quality-standards",
    "charter": "https://homeless.org.uk/documents/135/Charter-Of-Rights-Provider-Guidance.pdf",
    "hl_standards": "https://homeless.org.uk/knowledge-hub/raising-the-standards-in-supported-accommodation-a-self-assessment-tool/",
    "homestar": "https://outcomesstar.org/home-star/",
    "recoverystar": "https://phw.nhs.wales/services-and-teams/improvement-cymru/our-work1/mental-health/outcome-measures/outcome-measures-tools/cluster-2-tools/mental-health-recovery-star/",
    "meam": "https://meam.org.uk/the-meam-approach/",
    "tip": "https://www.gov.uk/government/publications/working-definition-of-trauma-informed-practice/working-definition-of-trauma-informed-practice",
    "pie": "https://homeless.org.uk/areas-of-expertise/improving-homelessness-services/psychologically-informed/",
    "sbp": "https://www.gov.uk/government/publications/strengths-based-social-work-practice-framework-and-handbook",
    "scie_sb": "https://www.scie.org.uk/strengths-based-approaches/guidance/",
    "tlap": "https://thinklocalactpersonal.org.uk/_assets/Resources/MakingItReal/Reports/What-is-Making-it-Real-Easy-Read.pdf",
    "ng214": "https://www.nice.org.uk/guidance/ng214",
    "ng86": "https://www.nice.org.uk/guidance/ng86",
    "ng58": "https://www.nice.org.uk/guidance/ng58",
    "ng225": "https://www.nice.org.uk/guidance/ng225",
    "dal": "https://www.legislation.gov.uk/ukpga/2021/17",
    "sar1": "https://local.gov.uk/sites/default/files/documents/National%20SAR%20Analysis%20Final%20Report%20WEB.pdf",
    "sar2": "https://www.local.gov.uk/publications/second-national-analysis-safeguarding-adult-reviews-april-2019-march-2023",
    "sar_homeless": "https://www.local.gov.uk/sites/default/files/documents/25.158%20Briefing%20on%20Adult%20Safeguarding%20and%20Homelessness_03_1.pdf",
    "hf_patterns": "https://homeless.org.uk/documents/539/Exploring_patterns_of_Housing_First_support_2019.pdf",
    "scw": "https://socialcare.wales/cms-assets/documents/Friend-not-Foe-English.pdf",
    "mungos": "https://www.mungos.org/wp-content/uploads/2021/03/Recovery-Approach-Evidence-Review-Final-21-July-2020.pdf",
}

# Research behind a tool, from docs/person-centred-outcomes.md (PCO) and docs/safeguarding-learning.md (SAR, lesson numbers
# and case IDs as in that file and safeguarding-learning.xlsx). Keyed by tool title.
EVIDENCE = {
    "Who's in my home?": "SAR lesson 8 (exploitation and cuckooing seen but not named, 20 of 55 cases): SAR-31, SAR-33, SAR-29. sar2",
    "What I'd want if I'm not safe": "SAR: Making Safeguarding Personal, the person's voice missing (13 of 55 cases): SAR-41. sar2",
    "My first week": "SAR lesson 2 (moves and transitions were the danger points, 31 of 55 cases). sar2",
    "My use diary": "SAR lesson 5 (drink and drug use treated as a lifestyle choice, 25 of 55 cases): SAR-21, SAR-23. sar1",
    "Help me decide": "SAR lesson 3 (mental capacity assumed or recorded too simply, 28 of 55 cases): SAR-01, SAR-05, SAR-41. sar2",
    "My people": "PCO: before-and-after people maps show distance travelled (Derby Local Area Coordination). scie_sb",
    "What matters to me": "PCO: outcomes recorded in the person's own words (Social Care Wales recording guidance). scw",
    "Where am I now?": "PCO: measure distance travelled with the tenant, using self-ratings shown back to them. hf_patterns",
    "One goal, small steps": "PCO: break goals into small actions (St Mungo's recovery approach review, 2020). mungos",
    "My journey so far": "PCO: resident timelines of ups and downs (Housing First England, 2019). hf_patterns",
    "Things I'm keeping going": "PCO: 'maintenance' outcomes count, not only change (Social Care Wales). scw",
    "How I like my support": "PCO: choice and control over how support is given (Housing First England, 2019; Social Care Wales process outcomes). hf_patterns scw",
    "Is someone taking my money?": "SAR: financial abuse missed (10 of 55 cases), e.g. targeted after a benefit back payment: SAR-21, SAR-50. sar2",
    "If I have to leave here": "SAR lesson 2 (31 of 55 cases): death after eviction from an exempt-accommodation hostel, SAR-01; SAR-39. sar2 sar_homeless",
}

# ---------- Standards tab ----------
STANDARDS = [
    ("CQC single assessment framework", "Regulator's framework for health and adult social care: 5 key questions (Safe, Effective, Caring, Responsive, Well-led) and 34 quality statements, each with 'I statements' saying what people should experience.",
     "Supported exempt accommodation that gives support but no personal care is NOT CQC-registered. We use CQC quality statements and I statements as a quality benchmark and shared language only, not as a claim of regulation.", "cqc cqc_i cqc_i_easy cqc_review"),
    ("CQC Regulation 9: person-centred care", "Care must be appropriate, meet needs and reflect the person's preferences; people are supported to take part in decisions.", "Benchmark only (see above). Good model for what a support plan should show.", "cqc_reg9"),
    ("Care Act 2014, section 1: wellbeing", "Councils must promote wellbeing. Areas: (a) dignity, (b) physical and mental health and emotional wellbeing, (c) protection from abuse and neglect, (d) control over day-to-day life, (e) work, education, training or recreation, (f) social and economic wellbeing, (g) domestic, family and personal relationships, (h) suitability of living accommodation, (i) contribution to society.",
     "The duty sits with the council, but the areas are a good checklist for support plans. Catalogue column 'Care Act area' uses letters (a)-(i).", "care_act cass"),
    ("Safeguarding adults: six principles", "Empowerment, Prevention, Proportionality, Protection, Partnership, Accountability (Care and support statutory guidance, chapter 14). Making Safeguarding Personal: ask the person what outcome they want.",
     "Applies to all sectors. Tools never decide on safeguarding: they help the tenant say what they want; the worker follows the organisation's procedure.", "safeg6 cass msp"),
    ("Mental Capacity Act 2005, section 1", "Five principles: assume capacity; give all practicable help before deciding someone can't decide; an unwise decision is not proof of incapacity; best interests; least restrictive option.",
     "Tools support decision-making (principle 2). Nothing on screen assesses capacity.", "mca"),
    ("Supported Housing (Regulatory Oversight) Act 2023", "Gives councils oversight and licensing powers for supported exempt accommodation and a power to publish National Supported Housing Standards. In force 29 August 2023.", "Directly applies to Valor's sector once standards and licensing start.", "shroa"),
    ("National Supported Housing Standards (proposed)", "Government response proposes support standards themes: person-centred support (needs assessment, tailored support plan, move-on planning); empowerment (involvement, complaints); environment; staff and safeguarding; local need; statement of purpose. Not yet in force; regulations being drafted, further consultation expected.",
     "Themes taken from the response page summary; check final wording when published.", "nshs"),
    ("Supported housing: National Statement of Expectations (2020)", "Good practice for councils and providers: needs first, suitable placement, clear support plan, ongoing review with the person, clear move-on, transparent charges.", "Guidance, not law.", "nsoe"),
    ("Birmingham supported exempt accommodation", "Birmingham City Council's Charter of Rights (co-produced with residents) and the Supported Exempt Accommodation Quality Standards (with BVSC). Providers need both for full accreditation.", "Local to Valor. The council's own page blocked automated reading; summary from council news and partner pages.", "bham bvsc charter"),
    ("Outcomes Star: Home Star (was Homelessness Star)", "10 areas: Where I'm living; Caring for myself and my space; My money; Friends and relationships; My health; How I feel; How I spend my time; Alcohol and drugs; Safety and crime; Trust and hope. 5-stage Journey of Change: Stuck, Getting help, Believing and trying, Finding what works, Self-reliance.",
     "Licensed tool. The catalogue only maps to the public area names; it does not copy Star scales or wording.", "homestar"),
    ("Mental Health Recovery Star", "10 areas: managing mental health; physical health and self-care; living skills; social networks; work; relationships; addictive behaviour; responsibilities; identity and self-esteem; trust and hope.", "Licensed tool; public area names only.", "recoverystar"),
    ("Making Every Adult Matter (MEAM)", "Framework for multiple disadvantage. Seven elements: partnership, coproduction and vision; consistent caseload; coordination; flexible responses; service improvement and workforce development; measurement; sustainability and systems change.", "Shapes coordination tools (one plan, joined-up appointments).", "meam"),
    ("Trauma-informed practice (OHID working definition)", "Six principles: safety, trustworthiness, choice, collaboration, empowerment, cultural consideration.", "Every tool: tenant chooses, can stop, can keep things private.", "tip"),
    ("Psychologically informed environments (PIE)", "Five elements: psychological framework; physical environment and social spaces; staff training and support; managing relationships; evaluation of outcomes.", "Informs relationship-based, reflective tools.", "pie"),
    ("Strengths-based practice", "DHSC strengths-based social work practice framework and handbook (2019); SCIE: a collaborative process that builds on the person's strengths and assets.", "Every tool starts from what the tenant can do.", "sbp scie_sb"),
    ("Making it Real (TLAP) I statements", "Co-produced 'I' statements on wellbeing and independence, information and advice, active communities, flexible support, workforce, and risk and safety.", "Plain-English model for tenant-facing wording.", "tlap"),
    ("NICE guidance", "NG214 integrated health and social care for people experiencing homelessness (trust, trauma-informed, coordinated care, transitions); NG86 people's experience in adult social care; NG58 coexisting severe mental illness and substance misuse; NG225 self-harm.",
     "NICE pages blocked automated reading; titles and scope from search results. No clinical advice in any tool.", "ng214 ng86 ng58 ng225"),
    ("National analyses of Safeguarding Adults Reviews (LGA/ADASS)", "Two national analyses (2017-19 and 2019-23) of SARs in England, plus LGA briefings on safeguarding and homelessness. Recurring themes: multi-agency working, transitions, mental capacity, information sharing, self-neglect, exploitation.",
     "Our own study of 55 published SARs is in docs/safeguarding-learning.md and .xlsx; tools marked 'SAR' in the Evidence column come from it.", "sar1 sar2 sar_homeless"),
    ("Person-centred, outcome-based support", "Personal outcomes in the person's own words, strengths-based planning, co-production and distance travelled. Examples from Housing First England, St Mungo's, Social Care Wales and others.",
     "Our summary is in docs/person-centred-outcomes.md; tools marked 'PCO' in the Evidence column come from it.", "hf_patterns mungos scw scie_sb"),
    ("Homeless Link: Raising the standards in supported accommodation", "Self-assessment tool setting minimum and enhanced practice, with evidence to record.", "Useful for the 'evidence for audit' column.", "hl_standards"),
]

CQC = {  # code: (key question: statement, I statement in plain words - our paraphrase, not CQC's text)
    "S-SG": ("Safe: Safeguarding", "I feel safe and am supported to understand and manage risks."),
    "S-RISK": ("Safe: Involving people to manage risks", "I am supported to take the risks I choose, safely."),
    "S-TRANS": ("Safe: Safe systems, pathways and transitions", "When I move between services, my support carries on."),
    "S-ENV": ("Safe: Safe environments", "My home is safe and well looked after."),
    "S-MED": ("Safe: Medicines optimisation", "I get the help I want with my medicines."),
    "E-NEEDS": ("Effective: Assessing needs", "My needs are understood, in my words."),
    "E-HEALTH": ("Effective: Supporting people to live healthier lives", "I get help to stay well and look after my health."),
    "E-OUT": ("Effective: Monitoring and improving outcomes", "I can see how things are changing for me."),
    "E-CONSENT": ("Effective: Consent to care and treatment", "I make my own choices and say what I agree to."),
    "E-TOGETHER": ("Effective: How staff, teams and services work together", "The people helping me talk to each other, so I don't repeat my story."),
    "C-KIND": ("Caring: Kindness, compassion and dignity", "I am treated with kindness and respect."),
    "C-INDIV": ("Caring: Treating people as individuals", "My culture, beliefs and what matters to me are respected."),
    "C-ICC": ("Caring: Independence, choice and control", "I have control over my life and my support."),
    "C-IMMED": ("Caring: Responding to people's immediate needs", "I get help quickly when I need it."),
    "R-PCC": ("Responsive: Person-centred care", "My support is planned with me, around what matters to me."),
    "R-CONT": ("Responsive: Care provision, integration and continuity", "My support is joined up and doesn't drop when things change."),
    "R-INFO": ("Responsive: Providing information", "I get information I can understand, when I need it."),
    "R-LISTEN": ("Responsive: Listening to and involving people", "I can say what I think and it makes a difference."),
    "R-EQA": ("Responsive: Equity in access", "I can get the help I'm entitled to."),
    "R-EQO": ("Responsive: Equity in experiences and outcomes", "I am not treated unfairly because of who I am."),
    "R-FUTURE": ("Responsive: Planning for the future", "I can plan ahead for what I want."),
    "W-PART": ("Well-led: Partnerships and communities", "I am connected to my community and local help."),
}
CARE = dict(a="(a) dignity", b="(b) physical and mental health and emotional wellbeing", c="(c) protection from abuse and neglect",
            d="(d) control over day-to-day life", e="(e) work, education, training or recreation", f="(f) social and economic wellbeing",
            g="(g) domestic, family and personal relationships", h="(h) suitability of living accommodation", i="(i) contribution to society")
LEVEL = {"1": "1 Easy", "2": "2 Some thinking", "3": "3 Deeper"}

# Areas: code -> (name, extra sources for that area)
AREAS = {
    "MON": ("Money and debt", "nsoe"), "BEN": ("Benefits", "nsoe"), "TEN": ("Housing and tenancy", "nshs bham"),
    "MH": ("Mental health", "recoverystar ng225 tip"), "PH": ("Physical health", "ng214"), "SUB": ("Drugs and alcohol", "ng58 ng214"),
    "OFF": ("Offending and the justice system", "meam"), "DA": ("Domestic abuse", "dal safeg6"), "SOC": ("Friends, family and isolation", "tlap"),
    "WRK": ("Work, learning and volunteering", "sbp"), "IDD": ("ID, papers and getting online", "nsoe"), "DLS": ("Daily living skills", "sbp"),
    "SAF": ("Keeping safe and exploitation", "safeg6 msp"), "VOI": ("My voice, rights and choices", "mca charter nshs"),
    "HOPE": ("Hope, strengths and goals", "sbp scie_sb pie"), "MOV": ("Moving on", "nsoe nshs"),
}
BASE_SRC = "cqc_i care_act homestar"

# area | title | line | on screen (tenant) | worker | produced | note | private | risks/needs | CQC codes | Care Act | Star area |
# audit evidence | signposting | picture | level | minutes | effort | reuse
TOOLS = """
MON | What do I owe? | Put each debt on a card and see which ones to sort first. | Drag debt cards into two piles: 'Must pay first' (rent, council tax, energy, fines) and 'Can wait'. Tap a card to add who it's to and about how much. | Explains priority and non-priority debt. Checks amounts against letters. Drafts a referral to free debt advice if wanted. | A sorted debt list with the top three to deal with first. | Debts listed by type and priority; first steps agreed; any debt advice referral (drafted until confirmed). | No | Rent arrears, eviction risk, enforcement agents, court letters | S-RISK R-INFO | f | My money | Debts identified and prioritised with the tenant; advice offered with date. | Free debt advice service (from Services directory) | A stack of envelopes with one red one on top | 2 | 20 | M | bills
MON | When does my money come? | See which days money comes in and bills go out. | Drag money and bill tiles onto a month calendar. Days where money runs short turn red. | Checks payment dates (benefits, wages). Talks about moving a bill date. | A month calendar with tight days marked. | Payment and bill dates; tight days; changes agreed. | No | Running out before payday, missed direct debits | R-PCC C-ICC | d f | My money | Money calendar saved and reviewed. | Free debt advice service | A calendar with coins on some days | 2 | 15 | M | budget
MON | Where did my money go? | Tap what you spent each day and pick one thing to change. | Tap picture buttons each day (food, travel, phone, smoking, takeaways, other). Pick one thing to cut or swap. | Goes through the week without judging. Agrees one small change. | A one-week spending picture and one change to try. | Main spending areas; the change the tenant chose. | No | Money going too fast, food poverty | C-ICC E-OUT | d f | My money | Spending reviewed; tenant-led change recorded. | None needed | A shopping basket with a receipt | 1 | 10 | S | budget
MON | Is gambling costing me? | A private check on gambling and what you'd like to change. | Slide scales for how often and how it feels. Pick steps to try, like a bank gambling block or self-exclusion. Can choose 'not now'. | Listens. Explains gambling blocks and self-exclusion. Offers gambling support. | A private plan with one step, or none. | Gambling talked about privately; step chosen or declined; support offered. | Yes | Gambling harm, debt, arrears, low mood | S-RISK C-ICC | b f | My money | Harm discussed with consent; support offered. | Gambling support service; tenant's bank | A dice with a small padlock | 2 | 15 | M | alcohol
MON | Scam or real? | Look at messages and letters and spot the scams. | Swipe made-up example texts and letters into Scam, Real or Not sure. Then check one of their own together. | Shows warning signs. Helps report a scam and contact the bank if needed. | A 'scam signs' card to keep. | Scam awareness covered; any suspected scam and what was done. | No | Scams, fraud, financial abuse | S-SG R-INFO | c f | My money; Safety and crime | Prevention activity recorded (safeguarding: prevention). | Fraud reporting service (national); tenant's bank | A phone with a fishing hook | 1 | 10 | M | post
MON | Save a little | Pick something to save for and watch small amounts add up. | Pick a goal picture. Move a weekly amount slider and watch a jar fill week by week. | Helps set a real amount. Talks about safe places to save. | A goal card with weekly amount and target date. | Saving goal and weekly amount. | No | No money for emergencies | C-ICC R-FUTURE | f | My money | Goal set with review date. | Credit union or bank (generic) | A glass jar with coins | 1 | 10 | S | budget
BEN | Am I getting what I'm owed? | Answer easy questions to see which benefits to ask about. | Tap yes or no on picture questions (work, health, rent, caring, children). Get a list of benefits to check. | Runs a full benefits calculator with them. Drafts a referral to benefits advice. | A list of benefits to check and who will help. | Benefit check done; possible claims; referral drafted. | No | Low income, missed entitlement | R-EQA R-INFO | f | My money | Benefit check recorded; outcome checked next visit. | Welfare benefits advice service | A purse with a question mark | 2 | 20 | M | budget
BEN | Write in my journal | Get ready to write a message in your Universal Credit journal. | Pick what it's about (a change, a question, an appointment). Build the message from word tiles. Read it back. | Checks it's clear. The tenant sends it themselves. | A draft journal message. | Message drafted; who sends it and when. | No | Sanctions, unreported changes | C-ICC R-INFO | d f | My money | Tenant supported to self-manage claim. | None needed | A notebook with a speech bubble | 1 | 10 | S | call
BEN | My work coach list | Turn your claimant commitment into a simple weekly list. | Tick the tasks from their commitment. Drag each onto a day of the week. | Reads it through. Notes anything that doesn't fit their health or situation to raise with the work coach. | A weekly checklist. | Commitment understood; worries to raise. | No | Sanctions | R-INFO C-ICC | e f | My money; How I spend my time | Commitment explained; plan in place. | None needed | A clipboard with ticks | 1 | 15 | S | routine
BEN | My hard days, for an assessment | Show how your health affects a normal day, ready for a benefit assessment. | Walk through a day on a timeline. Tap what's hard (washing, cooking, going out, talking to people). Add what a bad day is like. | Lists evidence to gather (letters, reports). Offers benefits advice or an advocate. | A one-page 'my day' summary to take along. | Daily difficulties in the tenant's words; evidence list; who's helping. | Yes | Benefit refused or cut, appeal | E-NEEDS R-EQA | b f | My health; My money | Assessment preparation and evidence gathering recorded. | Welfare benefits advice service; independent advocacy | A sun and a cloud over a clock | 3 | 30 | L | health-appt
BEN | My money stopped | Work out what happened and get your money back on track. | Drag what happened into order on a timeline. Pick next steps: ask for the decision to be looked at again, ask for a hardship payment, sort food. | Explains reconsideration and hardship options. Links to food support today if needed. | A step list with deadlines. | What happened; steps and deadlines; food support. | No | Sudden income loss, hunger, arrears | C-IMMED R-EQA | f | My money | Crisis response recorded with deadlines met. | Welfare benefits advice; food support (Services directory) | A cracked piggy bank | 2 | 20 | M | essentials
BEN | Who pays my rent? | See what part of your rent is paid for you and what you pay. | Drag rent, service charge and personal charge tiles into 'Paid for me' and 'I pay'. | Explains housing benefit, eligible service charges and any personal charge. | A simple rent card. | Rent explained; any shortfall and plan. | No | Arrears from charges not covered | R-INFO | f h | My money; Where I'm living | Charges explained clearly (transparent costs). | Welfare benefits advice service | A house sitting on a coin | 1 | 10 | S | budget
TEN | My home rules | Find out what your licence or tenancy says, one rule at a time. | Flip cards: each rule in plain words. Mark each 'Got it' or 'Not sure'. | Explains the 'Not sure' ones. Notes questions for housing management. | A 'my home rules' card. | Terms explained; questions logged. | No | Breach, eviction | R-INFO | h a | Where I'm living | Tenancy or licence explained, with date. | Housing advice service | A door key with a tag | 1 | 15 | M | documents
TEN | Something's broken | Show what's broken and how urgent it is. | Tap the room, tap the item, pick how urgent. Add a photo if they want. | Logs it through the landlord's repair process. Sets a date to check it's done. | A repair report with a reference. | Repair reported; urgency; follow-up date. | No | Damp, mould, unsafe home | S-ENV | h | Where I'm living | Repair raised and chased to completion. | None (landlord process) | A spanner by a dripping tap | 1 | 10 | S | none (new)
TEN | My space, my way | Plan how you'd like your room to look and feel. | Pick jobs for each part of the room. Drag them onto a simple weekly rota. Add one thing to make it feel like home. | Supports without judging. Helps get anything missing. | A small room rota and one 'make it mine' idea. | Tenant's plan for their space. | No | Self-neglect, hoarding, low mood | C-ICC C-KIND | h d | Caring for myself and my space | Tenant-led plan for own space. | None needed | A plant on a windowsill | 1 | 10 | S | routine
TEN | Getting on with housemates | Sort out a problem with someone you live with. | Pick the problem (noise, kitchen, visitors, mess). Pick what you'd like to happen. Practise what to say. | Raises it with housing management or helps the tenant talk to them. | A plan or a message to send. | Issue; tenant's wanted outcome; action. | No | Conflict, anti-social behaviour, eviction | S-RISK S-ENV | g h | Where I'm living; Friends and relationships | Issue addressed early; outcome recorded. | Mediation service (generic) | Two mugs on a shared table | 2 | 15 | M | call
TEN | Pay back rent I owe | Make a plan to clear rent you owe that you can keep to. | Move a slider for what you can pay each week. See the date it will be cleared. | Agrees the plan with the landlord. Checks benefits are right first. | An arrears plan with a clear-by date. | Arrears amount; weekly payment; agreement. | No | Eviction, homelessness | S-RISK R-FUTURE | f h | My money; Where I'm living | Arrears agreement recorded and reviewed. | Free debt advice service | A house with a ticking clock | 2 | 15 | M | budget
TEN | What does this warning mean? | Make sense of a warning or notice and what to do next. | Pick the kind of letter. See a traffic light for how serious. Pick next steps with dates. | Explains it. Gets urgent housing advice if needed. Follows the pre-eviction process. | A step list with deadlines. | Notice type; deadline; actions. | No | Eviction, homelessness | S-RISK C-IMMED | h | Where I'm living | Notice handled before deadlines. | Housing advice service; legal advice (generic) | An envelope with a warning triangle | 2 | 15 | M | post
TEN | Is my home safe? | Check each room for things that aren't safe. | Tap each room. Tick smoke alarm, locks, damp, wiring, blocked exits. Mark a face for how safe it feels. | Reports problems to the landlord. Gives fire safety tips. | A home safety card. | Safety check results; problems reported. | No | Fire, hazards, unsafe home | S-ENV | h c | Where I'm living; Safety and crime | Home safety check recorded. | None (landlord process) | A smoke alarm on a ceiling | 1 | 10 | S | documents
MH | My week's weather | Pick the weather that matches each day of your week. | Tap a weather picture for each day. Add one word if they want. | Notices patterns over weeks. Asks what helped on the good days. | A week weather strip. | Mood across the week in the tenant's words. | Yes | Low mood, things getting worse | E-OUT C-KIND | b | How I feel | Mood tracked over time with the tenant. | None needed | A sun peeping behind a cloud | 1 | 5 | S | wellbeing
MH | My warning signs | Spot the signs you're starting to struggle and what helps. | Sort cards into green (when I'm well), amber (early signs) and red (crisis). Add what helps at each colour. | Agrees who to tell at amber. Links to the safety plan. | A traffic-light plan. | Warning signs and what helps, agreed with tenant. | Yes | Relapse, crisis | S-RISK R-FUTURE | b d | How I feel; Recovery Star: managing mental health | Relapse plan co-produced and reviewed. | GP; mental health crisis line (national, generic) | A set of traffic lights | 2 | 25 | M | wellbeing
MH | My calm kit | Pick the things that help you calm down. | Pick picture cards (breathing, music, a walk, cold water, a call) and add their own. Put them in order. | Tries one together, like slow breathing. | A calm kit card. | Coping ideas the tenant chose. | Yes | Anxiety, panic, self-harm urges | C-IMMED E-HEALTH | b | How I feel | Coping strategies recorded. | None needed | A small box with a feather | 1 | 10 | S | wellbeing
MH | Sort my worries | Put worries in boxes: can change, can't change, need help. | Type each worry on a card. Drag it into one of three boxes. Pick one to work on. | Helps plan one small step on one worry. | One worry with one step. | Worries sorted; step chosen. | Yes | Anxiety, overwhelm | C-KIND C-ICC | b d | How I feel | Tenant-led problem solving recorded. | NHS talking therapies (self-referral, generic) | Three boxes with lids | 1 | 15 | S | post
MH | My safety plan | Make a plan with steps for when you feel unsafe. | Step through: my warning signs, things I can do, people and places that help, who to call, making my space safer, my reasons to keep going. | Follows the organisation's procedure. Makes sure urgent help is there today if needed. Does not score risk on screen. | A safety plan card the tenant keeps. | Safety plan made or reviewed; who has a copy. Never the plan's private content unless the tenant agrees. | Yes | Suicidal thoughts, self-harm | S-RISK S-SG C-IMMED | b c | How I feel; Trust and hope | Safety plan in place and reviewed (informed by NICE NG225). | GP; mental health crisis service; emergency services | A lighthouse | 3 | 30 | L | wellbeing
MH | Better sleep | Look at your sleep and pick one thing to try. | Move a bedtime and wake-up slider for each night. Tick what stops sleep. Pick one tip. | Shares simple sleep tips. Suggests the GP if it carries on. | A sleep plan. | Sleep pattern; tip chosen. | No | Poor sleep, low mood | E-HEALTH | b | My health; How I feel | Health promotion recorded. | GP | A moon on a pillow | 1 | 10 | S | routine
MH | Name the feeling | Find a word for how you feel right now. | Tap a feelings wheel from big feelings to smaller ones. Pick a colour for how strong it is. | Listens and reflects back. | A feeling word for today. | Feeling named in tenant's words. | Yes | Low literacy for feelings, anger, distress | C-KIND | b | How I feel | Emotional check-in recorded. | None needed | A wheel of coloured slices | 1 | 5 | S | wellbeing
PH | Where does it hurt? | Tap where it hurts, ready to tell a doctor. | Tap a body outline. Pick what it feels like and how long it's been. | Helps book the GP. Gets urgent help if it sounds serious. Gives no medical advice. | A body map summary for the doctor. | Symptoms in the tenant's words; action taken. | Yes | Untreated health problems | E-HEALTH R-EQA | b | My health | Health need noticed and acted on. | GP; NHS non-emergency advice line | A body outline with a dot | 1 | 10 | M | health-appt
PH | Sign up with a GP or dentist | Find out how to join a GP or dentist near you. | Step-by-step checklist: find one, fill the form, what to say. Note: you can register with a GP without ID or proof of address. | Helps find practices and fill the form. | A registration checklist and the practice details. | Registration done or in progress. | No | No GP, poor access, dental pain | R-EQA E-HEALTH | b | My health | GP or dental registration recorded. | GP practice; NHS dental services (generic) | A tooth and a stethoscope | 1 | 15 | M | documents
PH | My medicines | List your medicines, when you take them and what they're for. | Build a card for each medicine (name, time, what for). Tick a daily grid. | Checks the list with the pharmacist if needed. Helps with collecting. Gives no medical advice. | A medicine card. | Medicines as the tenant reports them; support agreed. | Yes | Missed medicines, mixing with drugs or alcohol | S-MED | b | My health | Medicines support recorded. | Pharmacy; GP | A pill box with days of the week | 2 | 15 | M | routine
PH | Move more, my way | Pick a small way to be a bit more active. | Pick from picture cards (walk, swim, dance, garden, stretch). Set how often. | Finds free or cheap options. | An activity card. | Activity chosen; how often. | No | Poor health, low mood | E-HEALTH | b e | My health; How I spend my time | Health promotion recorded. | Local leisure or activity services (Services directory) | A pair of trainers | 1 | 10 | S | community
PH | Checks I'm due | Tick when you last had your teeth, eyes and feet checked. | Tick each check and roughly when. Overdue ones turn amber. Pick one to book. | Helps book. | A list of checks to book. | Checks due; one booked. | No | Neglected health | E-HEALTH | b | My health | Preventive health checks prompted. | GP; dentist; optician (generic) | An eye, a tooth and a foot | 1 | 10 | S | health-appt
PH | Smoking and vaping | Decide if you want to cut down or stop, and what help you'd like. | Slide 'how ready am I?'. Pick the help you'd like. | Offers the stop smoking service. | A quit plan or 'not now'. | Readiness; help chosen. | No | Smoking harm, cost | E-HEALTH C-ICC | b f | My health | Stop smoking support offered. | Stop smoking service (generic) | A cigarette snapped in half | 1 | 10 | S | alcohol
PH | Home from hospital | Plan your first week back home after hospital. | Day-by-day timeline: medicines, food, who's coming, appointments. | Joins up with the hospital and GP. | A first-week plan. | Discharge plan and who does what. | Yes | Readmission, falling through gaps | S-TRANS R-CONT | b h | My health; Where I'm living | Transition support recorded. | GP; community health team (generic) | A hospital bed and a front door | 2 | 20 | M | wellbeing
SUB | Staying safer | Pick the steps you take to use more safely. | Tick safer-use cards (not using alone, carrying naloxone, new kit, lower tolerance after a break). | Explains naloxone and where to get it. No judging. | A safer-use card. | Harm reduction talked about; naloxone offered or held. | Yes | Overdose, blood-borne viruses | S-RISK E-HEALTH | b c | Alcohol and drugs | Harm reduction recorded (NICE NG214). | Drug and alcohol service; pharmacy needle exchange | A shield with a water drop | 2 | 15 | M | drugs
SUB | My use diary | Track a week: when, how much, and what was going on. | Fill a simple grid by day: what, how much, mood, who with. | Looks for patterns together. | A week's diary. | Pattern noticed by the tenant. | Yes | Increasing use, harm | E-OUT C-ICC | b | Alcohol and drugs | Use monitored with consent. | Drug and alcohol service | A diary with a pen | 2 | 15 | M | alcohol
SUB | Triggers and swaps | Find what sets off cravings and what you could do instead. | Pair trigger cards (payday, a person, a place, a feeling) with swap cards. | Helps make swaps realistic. | A trigger-and-swap card. | Triggers and swaps chosen. | Yes | Relapse | S-RISK C-ICC | b d | Alcohol and drugs | Relapse prevention co-produced. | Drug and alcohol service; mutual aid group (generic) | Two arrows swapping places | 1 | 15 | S | alcohol
SUB | If someone overdoses | Learn the steps to help if someone overdoses. | Put picture steps in order: call 999, check breathing, recovery position, give naloxone, stay with them. | Checks they know where naloxone is kept. | An overdose steps card. | Overdose awareness covered. | No | Overdose deaths | S-SG | c | Alcohol and drugs; Safety and crime | Overdose response training recorded. | Emergency services; drug and alcohol service | A first aid kit | 1 | 10 | M | routine
SUB | Weigh it up | Look at what's good and not so good about using, and about changing. | Fill four boxes: good things about using, not so good, good things about changing, not so good. | Listens without pushing. | A weigh-it-up card. | The tenant's own reasons, in their words. | Yes | Ambivalence about change | C-ICC | b d | Alcohol and drugs; Trust and hope | Motivational conversation recorded. | Drug and alcohol service | A balance scale | 2 | 15 | S | housing
SUB | My recovery steps | Pick where you are now and your next step up. | Climb a five-step ladder (stuck, getting help, trying, finding what works, doing it myself). Pick the next step. | Agrees one action. | A ladder card. | Stage chosen by tenant; next step. | Yes | Long-term recovery | E-OUT R-PCC | b | Alcohol and drugs | Self-rated progress recorded over time. | Drug and alcohol service; recovery community (generic) | A ladder | 1 | 10 | S | steps
OFF | My licence in plain words | Turn your licence or probation conditions into a simple card. | Flip a card for each condition, in plain words. Mark 'Got it' or 'Not sure'. | Explains. Notes questions for the probation officer. | A conditions card. | Conditions understood; questions to ask. | Yes | Recall, breach | R-INFO S-RISK | d i | Safety and crime | Conditions explained. | Probation service | A folded paper with a tick | 1 | 15 | M | documents
OFF | All my appointments | Put probation and other appointments in one place. | Drag appointments onto a calendar. Clashes flash. | Helps sort clashes with each service. | An appointment calendar. | Appointments and clashes sorted. | No | Missed appointments, recall | R-CONT E-TOGETHER | d | Safety and crime | Coordination across services (MEAM). | None needed | A calendar with a pin | 1 | 10 | S | routine
OFF | Keep out of trouble | Mark people, places and times that lead to trouble, and your way round them. | Drag cards onto red and green zones. Add a 'what I'll do instead' for each red one. | Supports the plan. Shares relevant risks as the organisation's policy requires. | A 'my way round' card. | Risky situations and plan, in tenant's words. | Yes | Reoffending, exploitation | S-RISK | c d g | Safety and crime | Risk management co-produced. | Probation service | A road sign with a detour arrow | 2 | 20 | M | community
OFF | Talking about my record | Practise what to say about your record to an employer. | Answer simple questions to build a short, honest statement. Learn when you have to tell. | Explains spent and unspent convictions. Offers specialist advice. | A practice statement. | Disclosure practice done. | Yes | Barriers to work | R-EQA | e | How I spend my time; Safety and crime | Employment barrier addressed. | Criminal records advice service (generic) | A clean page with a pen | 2 | 20 | M | job
OFF | Ready for court | Get ready for a court date: where, when and what to bring. | Build a court card: date, time, place, how to get there, what to bring, who's coming. | Checks travel. Contacts the solicitor if needed. | A court card. | Court date and plan. | Yes | Missed court, warrant | R-CONT | d | Safety and crime | Court attendance supported. | Solicitor (generic); witness or court support (generic) | A gavel | 1 | 10 | M | health-appt
OFF | Something happened to me | Decide if you want to report a crime and what help you'd like. | Pick what happened (broad picture cards). Pick options: report it, get support, not now. | Supports their choice. Follows safeguarding if needed. | A plan or 'not now'. | Tenant's choice recorded. | Yes | Victimisation | S-SG C-ICC | c | Safety and crime | Making Safeguarding Personal: outcome asked. | Victim support service (generic); police | A hand holding an umbrella | 2 | 15 | M | wellbeing
DA | Is this OK? | Look at things a partner might do and decide if they're OK. | Sort made-up statements into OK, Not OK, Not sure. | Talks through answers. Gives information on support. | A card of 'healthy relationship' signs. | Healthy relationships covered; support offered. | Yes | Domestic abuse, coercive control | S-SG R-INFO | c g | Friends and relationships; Safety and crime | Awareness and support offered (Domestic Abuse Act 2021). | Domestic abuse support service; national domestic abuse helpline (generic) | Two hands, one open | 2 | 15 | M | post
DA | My keep-safe plan | Make a plan to stay safe, with a quick-hide button. | Step through: safe places, a code word, a ready bag, who to call. Quick-hide button on every screen. Shown on the Choose list under a neutral name. | Follows the organisation's domestic abuse and safeguarding procedure. Checks consent to share. | A plan kept only where it's safe. | That a safety plan exists; never its details on the shared screen. | Yes | Domestic abuse | S-SG S-RISK | c | Safety and crime | Safety planning recorded with consent. | Domestic abuse support service; police | A small backpack | 3 | 25 | L | wellbeing
DA | Who could I tell? | Pick the people and places you'd feel OK talking to. | Put people and services in circles: would tell, might tell, wouldn't. | Adds services from the directory. | A 'who I could tell' card. | Safe contacts identified. | Yes | Isolation, abuse | S-SG W-PART | c g | Friends and relationships | Support network mapped. | Domestic abuse support service | Circles around a small figure | 1 | 10 | S | community
DA | Lock down my phone | Check your phone so no one can track you. | Checklist: location sharing, passwords, shared accounts, apps you don't know. | Helps with each step. | A phone safety checklist. | Phone safety steps done. | Yes | Stalking, tech abuse | S-SG | c | Safety and crime | Online safety recorded. | Domestic abuse support service | A phone with a padlock | 2 | 15 | M | digital
SOC | My people | Put the people in your life in circles: close, OK, not good for me. | Drag people onto three rings. Mark one to see more and one to see less. | Listens. Notes strengths in their network. | A people map. | Support network and changes wanted. | No | Isolation, harmful relationships | W-PART C-INDIV | g | Friends and relationships | Network mapped (strengths-based). | None needed | Rings like a target | 1 | 10 | S | community
SOC | Get back in touch | Plan a small way to reconnect with someone. | Pick a person. Pick how (text, card, call, meet). Draft the first message. | Helps think about how it might go. | A draft message. | Who and how; message drafted. | No | Isolation, estrangement | C-ICC | g | Friends and relationships | Reconnection supported. | None needed | An envelope with a heart | 1 | 15 | S | call
SOC | Lonely times | Find the times you feel most alone and plan something for one. | Tap a week clock where it feels lonely. Pick something for one slot. | Suggests free activities. | A plan for one lonely time. | Lonely times; plan chosen. | No | Loneliness | W-PART E-HEALTH | e g | Friends and relationships; How I spend my time | Isolation addressed. | Community and befriending services (Services directory) | A clock with one chair | 1 | 10 | S | routine
SOC | Time with my family | Plan time with your children or family. | Build a visit card: who, where, when, what we'll do, what I need. | Helps with arrangements. Follows any contact arrangements in place. | A visit plan. | Family contact plan. | Yes | Family breakdown | C-INDIV R-PCC | g | Friends and relationships | Family contact supported. | Family support service (generic) | A park bench | 2 | 15 | M | health-appt
SOC | What I belong to | Pick what matters to you about your culture, faith or background. | Pick cards (faith, language, food, music, community, history) and add your own. | Finds groups or places to connect. | A 'what I belong to' card. | What matters culturally to the tenant. | No | Isolation, identity | C-INDIV R-EQO | a i | Trust and hope | Culture and identity respected (trauma-informed: cultural consideration). | Faith or community groups (Services directory) | A woven basket | 1 | 10 | S | community
WRK | What am I good at? | Find your skills from things you've already done. | Pick cards for things you've done (cared for someone, fixed things, cooked). See the skills they show. | Points out strengths. | A skills card. | Skills the tenant recognised. | No | Low confidence, long time out of work | C-ICC | e | How I spend my time | Strengths identified. | None needed | A toolbox | 1 | 10 | S | job
WRK | Build my CV | Make a simple CV by tapping in each part. | Fill sections with tiles and short typing. See the CV take shape. | Checks it. Helps print or save. | A one-page CV. | CV made. | No | Unemployment | R-EQA | e | How I spend my time | Employability support recorded. | Employment support service (generic) | A sheet of paper with lines | 2 | 25 | M | job
WRK | Practise an interview | Practise answers to common interview questions. | A question card appears. Type or say an answer. Rate how it felt. | Plays the interviewer. Gives kind feedback. | Practised answers. | Interview practice done. | No | Unemployment, anxiety | C-ICC | e | How I spend my time | Employability support recorded. | Employment support service (generic) | Two chairs facing | 2 | 20 | M | call
WRK | Learn something new | Pick something you'd like to learn and the first step. | Compare course ideas side by side (cost, time, where). | Finds courses. | A first step. | Learning goal and step. | No | Low skills | R-EQA | e | How I spend my time | Learning goal set. | Adult learning service (generic) | An open book | 1 | 15 | M | housing
WRK | Try volunteering | Try out volunteering ideas that fit your week. | Swipe idea cards. Keep the ones you like. | Looks for real options. | A shortlist. | Volunteering ideas. | No | Isolation, no routine | W-PART | e i | How I spend my time | Contribution to community. | Volunteering service (generic) | A watering can | 1 | 10 | S | community
WRK | Reading, writing and numbers | Choose everyday reading, writing or maths you'd like to get better at. | Pick everyday tasks (forms, texts, money, timetables). Mark which you'd like help with. | Finds a course or practises together. | A learning list. | Skills to work on. | No | Low literacy or numeracy | R-EQA | e | How I spend my time | Need identified; support offered. | Adult learning service (generic) | A pencil and a ruler | 1 | 10 | S | job
WRK | Will work pay? | See what happens to your money if you start work. | Move an hours slider. See wages and benefits change. | Runs a proper better-off calculation. | A 'better off' picture. | Better-off check done. | No | Fear of losing benefits | R-INFO | e f | My money; How I spend my time | Information given. | Welfare benefits advice service | A coin on a weighing scale | 2 | 15 | M | budget
IDD | Where my papers are | Make a map of where your important papers are kept. | Drag paper icons into places (folder, drawer, worker's safe). | Suggests a safe place. | A papers map. | Papers located. | No | Lost documents | R-INFO | d | Caring for myself and my space | Documents organised. | None needed | A folder | 1 | 10 | S | documents
IDD | Get on the voting list | Get registered so you can vote. | Step-by-step list. Tick each step. | Helps with the online form. | Registration done. | Registered to vote. | No | Exclusion | R-EQA | i | How I spend my time | Civic participation supported. | Electoral services (generic) | A ballot box | 1 | 10 | S | digital
IDD | Tell people I've moved | Tick everyone who needs your new address. | Checklist of who to tell (benefits, bank, GP, probation, family). | Helps with each one. | A change of address list. | Who's been told. | No | Missed letters | R-CONT | d | Where I'm living | Address changes done. | None needed | An envelope with an arrow | 1 | 10 | S | documents
IDD | Is this website safe? | Check if a website is safe before you type your details. | Look at made-up websites and tap the warning signs. | Explains. | A safety checklist. | Online safety covered. | No | Scams | S-SG R-INFO | c | My money; Safety and crime | Online safety recorded. | None needed | A padlock on a screen | 1 | 10 | M | digital
IDD | Health app on my phone | Learn to use a health app to see appointments and order repeat medicines. | Practice screens step by step. | Helps set it up. | App set up. | Health app set up. | No | Missed appointments | E-HEALTH R-EQA | b | My health | Digital inclusion and health access. | GP practice | A phone with a heart | 2 | 20 | M | digital
DLS | Cheap meal week | Plan cheap, simple meals for the week. | Drag meal cards onto days. A shopping list builds itself. | Checks the budget. | A meal plan and list. | Meal plan made. | No | Poor diet, food poverty | E-HEALTH | b f | Caring for myself and my space | Living skills recorded. | Food support (Services directory) | A plate with a fork | 1 | 15 | M | essentials
DLS | Cook one thing | Pick a simple recipe and follow it step by step. | Picture steps to tick off. | Supports in the kitchen. | A recipe card. | Cooked a meal. | No | Poor diet | E-HEALTH C-ICC | b | Caring for myself and my space | Living skills recorded. | None needed | A saucepan | 1 | 20 | S | steps
DLS | Washing clothes | Learn to use the washing machine and look after clothes. | Put steps in order. | Shows how. | A laundry card. | Skill practised. | No | Self-care | C-ICC | d | Caring for myself and my space | Living skills recorded. | None needed | A washing machine | 1 | 10 | S | steps
DLS | Warm and cheaper | Find small ways to keep warm and cut energy costs. | Tap items in a room picture. See tips. | Checks for grants. | A tips card. | Energy tips chosen. | No | Fuel poverty | S-ENV | f h | My money; Where I'm living | Fuel poverty addressed. | Energy advice service (generic) | A radiator | 1 | 10 | M | bills
DLS | Get there on my own | Plan a bus or train trip step by step. | Build a trip card. | Practises the trip. | A trip card. | Travel skill practised. | No | Isolation | C-ICC | d e | How I spend my time | Independent travel supported. | None needed | A bus | 2 | 20 | M | health-appt
DLS | Is this food OK? | Learn use-by and best-before dates. | Sort made-up food labels into OK, use today, bin. | Explains. | A food dates card. | Food safety covered. | No | Food poisoning, waste | E-HEALTH | b | Caring for myself and my space | Living skills recorded. | None needed | A carton with a date | 1 | 5 | S | post
SAF | Who's in my home? | Check if anyone is using your home or making you feel unsafe. | Place visitor icons (friends, family, people I don't know well, people who stay over) and mark how each makes you feel. Then sort made-up statements into OK, Not OK, Not sure. | Follows safeguarding procedure. | A plan. | Concern noted with consent. | Yes | Cuckooing, exploitation | S-SG | c h | Safety and crime; Where I'm living | Safeguarding recorded. | Police; safeguarding team | A front door ajar | 2 | 15 | M | post
SAF | Real friend? | Look at what a 'friend' asks you to do and decide if it's OK. | Sort made-up requests. | Explains exploitation. | A card. | Exploitation awareness. | Yes | Mate crime, exploitation | S-SG | c g | Friends and relationships; Safety and crime | Prevention recorded. | Safeguarding team | Two hands shaking | 2 | 15 | M | post
SAF | What I'd want if I'm not safe | Find out what happens if you tell us you're not safe, and what you'd want. | Flip cards on what happens. Pick what you'd want. | Explains safeguarding honestly. | A 'what I want' card. | Wanted outcomes recorded. | Yes | Abuse, neglect | S-SG R-LISTEN | c d | Safety and crime | Making Safeguarding Personal: outcomes recorded. | Safeguarding team | A hand holding a small house | 2 | 15 | M | documents
SAF | Is someone taking my money? | A private check on where your money went this week. | Tap where money went: rent, food, bills, given to someone, lent, borrowed, don't know. Mark any that didn't feel OK. | Asks gently about 'given' and 'don't know'. Follows safeguarding procedure if money is being taken. | A private money picture. | Where money went; any concern and what the tenant wants to happen. | Yes | Financial abuse, exploitation, cuckooing | S-SG S-RISK | c f | My money; Safety and crime | Financial abuse prevention recorded (Making Safeguarding Personal). | Safeguarding team; tenant's bank | A purse with a hand reaching in | 2 | 15 | M | budget
SAF | Going out safely | Plan a safer night out or trip. | Build a plan: who, where, getting home. | Supports. | A plan. | Plan made. | No | Personal safety | S-RISK | c | Safety and crime | Risk planning recorded. | None needed | A torch | 1 | 10 | S | wellbeing
VOI | My rights here | Find out what you can expect from your home and support. | Flip cards for each right. Mark 'Got it' or 'Ask'. | Explains each right. | A rights card. | Rights explained. | No | Not knowing rights | R-INFO | h d | Where I'm living | Charter of Rights explained, with date. | Independent advocacy (generic) | A scroll | 1 | 15 | M | documents
VOI | Tell us what's wrong (or right) | Tell us what's not right, or what's good, in your own words. | Build a message. Pick who sees it. | Passes it on through the complaints process. | A complaint or compliment. | Feedback logged and passed on. | No | Poor service | R-LISTEN | d | Trust and hope | Complaint or compliment logged. | Independent advocacy (generic) | A speech bubble | 1 | 10 | M | call
VOI | Help me decide | Weigh up a big choice with pictures and take your time. | Lay out options. Add good and not so good for each. Pick who to ask. | Records how the decision was supported. Does not assess capacity on screen. | A decision card. | Steps taken to support the decision. | No | Big decisions | E-CONSENT C-ICC | d | Trust and hope | Supported decision-making (Mental Capacity Act principle 2). | Independent advocacy (generic) | A signpost with two arrows | 2 | 20 | M | housing
VOI | What I agree to share | Choose what you're happy for us to share, and with whom. | Toggle each person or service on or off. | Records consent. | A consent card. | Consent choices recorded. | Yes | Information sharing | E-CONSENT | d a | Trust and hope | Consent recorded. | None needed | A folder with a key | 2 | 15 | M | documents
VOI | How's my support? | Tell us how your support is going with simple faces. | Tap faces for each question. | Acts on feedback. | A feedback record. | Feedback recorded. | No | Poor service | E-OUT R-LISTEN | d | Trust and hope | Tenant feedback recorded. | None needed | A smiley face | 1 | 5 | S | wellbeing
VOI | Have my say in the house | Share ideas for your house or join a residents' meeting. | Add idea cards. Vote on others' ideas. | Takes ideas to the meeting. | Ideas passed on. | Involvement recorded. | No | Not being heard | R-LISTEN W-PART | i | Where I'm living | Resident involvement recorded. | None needed | A round table | 1 | 10 | S | community
VOI | How I like my support | Choose how your visits go: when, where, and what helps when things are hard. | Pick visit time and place, texts or calls, what helps on a hard day, and what doesn't help. | Uses it to plan visits. Reviews it now and then. | A 'how I like my support' card. | Tenant's support preferences. | No | Disengagement, missed visits | C-ICC R-PCC | d | Trust and hope | Preferences recorded and used (Regulation 9 benchmark). | None needed | A diary with a heart on it | 1 | 10 | S | wellbeing
VOI | Would an advocate help? | Find out what an advocate does and if you'd like one. | Flip cards. Pick yes, no or later. | Refers if wanted. | A choice. | Advocacy offered. | No | Not being heard | R-EQA | d | Trust and hope | Advocacy offered. | Independent advocacy (generic) | A megaphone | 1 | 10 | S | documents
HOPE | What I'm proud of | Pick the things you're proud of and good at. | Pick strength cards and add your own. | Reflects strengths back. | A strengths card. | Strengths recorded. | No | Low self-esteem | C-KIND C-ICC | a | Trust and hope | Strengths-based practice recorded. | None needed | A star badge | 1 | 10 | S | wellbeing
HOPE | Where am I now? | Pick where you are on each part of your life, and see how it changes. | Ten life areas, each with five steps. Tap a step for each. Compare with last time. | Talks through changes. | A journey picture. | Self-rated progress over time. | No | All | E-OUT R-PCC | b d f g h | All ten Home Star-style areas | Outcomes evidence over time. | None needed | A compass | 2 | 25 | L | none (new)
HOPE | One goal, small steps | Break one big goal into small steps you can tick off. | Type a goal. Add steps. Tick them off over weeks. | Helps make steps small. | A goal card. | Goal and steps. | No | Feeling stuck | R-PCC R-FUTURE | d | Trust and hope | Goal-setting recorded. | None needed | Stepping stones | 1 | 15 | S | steps
HOPE | What matters to me | Sort cards to find what matters most to you right now. | Sort value cards into most, some, less. | Uses this to shape the support plan. | A 'what matters' card. | Priorities recorded. | No | All | R-PCC C-INDIV | a d | Trust and hope | Person-centred priorities recorded. | None needed | A heart in a hand | 1 | 15 | S | post
HOPE | Good things this week | Notice three good things from your week. | Pick or type three good things. | Celebrates them. | A good things card. | Good things noted. | No | Low mood | C-KIND | b | How I feel | Wellbeing recorded. | None needed | Three small flowers | 1 | 5 | S | wellbeing
HOPE | My journey so far | Draw the ups and downs of your story and mark what helped. | Drag points up and down along a timeline. Tag each with what was going on and what helped. | Listens. Notices what has helped before. | A journey timeline. | What has helped in the past, in tenant's words. | Yes | Low hope, repeating crises | C-INDIV R-PCC | b d | Trust and hope | Person-centred history recorded (trauma-informed). | None needed | A winding path over hills | 2 | 20 | M | none (new)
HOPE | Things I'm keeping going | Name what's going OK that you want to protect. | Pick cards for things going OK (my room, my meds, seeing my sister). Mark what helps keep each going. | Records these as outcomes too. | A 'keeping it going' card. | Things the tenant is keeping going. | No | Losing ground after progress | E-OUT C-ICC | b d | Trust and hope | Maintenance outcomes recorded. | None needed | A spinning plate | 1 | 10 | S | wellbeing
HOPE | Letter to future me | Write a short note to yourself a year from now. | Fill sentence starters. Pick when to open it. | Saves it. | A letter. | Letter written. | Yes | Hope | R-FUTURE | b | Trust and hope | Hope and goals recorded. | None needed | A sealed envelope | 2 | 20 | M | call
MOV | Am I ready to move on? | Check what's sorted and what's left before moving on. | Tick areas (money, ID, health, skills, support). | Agrees a move-on plan. | A readiness card. | Move-on readiness. | No | Stuck, unplanned move | R-FUTURE S-TRANS | h d | Where I'm living | Move-on planning recorded. | Housing options service (generic) | An open door | 2 | 20 | M | documents
MOV | Set up my new home | List what you'll need for your first place. | Tick items. See rough costs. | Finds grants. | A home list. | Set-up needs. | No | Tenancy failure | R-FUTURE | h f | Where I'm living; My money | Move-on preparation recorded. | Furniture or grant services (Services directory) | A box with a lamp | 1 | 15 | M | essentials
MOV | How do housing applications work? | Learn how housing lists and bidding work. | Step-by-step cards. | Helps apply. | An application plan. | Application status. | No | Homelessness | R-INFO R-EQA | h | Where I'm living | Housing application supported. | Council housing options (generic) | A row of houses | 2 | 20 | M | housing
MOV | Who'll be there after I move? | Plan who'll support you after you move. | Pick people and services. | Arranges handover. | A support card. | Support after move. | No | Isolation after move | S-TRANS R-CONT | g | Friends and relationships | Transition planned. | Floating support service (generic) | A bridge | 1 | 10 | S | community
MOV | Check a place to rent | Check a private rented room or flat before you agree. | Checklist (repairs, deposit, costs, safety certificates). | Checks paperwork. | A checklist. | Property checked. | No | Unsafe or unaffordable tenancy | R-INFO | h | Where I'm living | Informed choice recorded. | Housing advice service | A magnifying glass over a house | 2 | 20 | M | housing
MOV | If I have to leave here | Make a plan for the first three days if you have to leave suddenly. | Before a notice, eviction or release: tap where I'll sleep, money, medicines, food, phone charged, who I'll see. | Tells the agencies involved. Records who knows. Follows the organisation's procedure. | A first-three-days card. | Plan for the move; who was told and when. | No | Eviction, homelessness, death after moves | S-TRANS R-CONT S-RISK | h c | Where I'm living | Transition plan and who was told recorded. | Housing options service (generic); drug and alcohol service | A suitcase by a door | 2 | 20 | M | wellbeing
MOV | My first week | Plan your first week in a new home. | Day-by-day timeline. | Checks in during the week. | A week plan. | First week plan. | No | Tenancy failure | S-TRANS | h d | Where I'm living | Transition support recorded. | None needed | A doormat | 1 | 15 | S | wellbeing
"""

COLS = ["ID", "Support area", "Tool title (tenant's words)", "Card line", "What the tenant does on screen", "What the worker does",
        "What is produced or taken away", "What goes in the note", "Private?", "Good for which risks or needs",
        "CQC quality statement (benchmark)", "I statement (our plain-English paraphrase)", "Care Act wellbeing area", "Outcomes Star-style area",
        "Evidence for audit", "Signposting type (generic, never a named service)", "Picture idea for card art", "Level", "Time (minutes)",
        "Build effort", "Reuses existing flow", "Evidence from Pathway research (PCO = person-centred outcomes, SAR = safeguarding reviews)", "Source URLs"]


def rows():
    out, n = [], {}
    for line in TOOLS.strip().splitlines():
        f = [x.strip() for x in line.split(" | ")]
        assert len(f) == 19, (len(f), line[:60])
        (a, title, card, screen, worker, made, note, priv, risks, cqc, care, star, ev, sign, pic, lvl, mins, eff, reuse) = f
        assert a in AREAS and eff in "SML" and lvl in LEVEL and priv in ("Yes", "No"), line[:60]
        n[a] = n.get(a, 0) + 1
        codes = cqc.split()
        src = " ".join(U[k] for k in dict.fromkeys((BASE_SRC + " " + AREAS[a][1]).split()))
        out.append([f"{a}-{n[a]:02d}", AREAS[a][0], title, card, screen, worker, made, note, priv, risks,
                    "; ".join(CQC[c][0] for c in codes), " / ".join(CQC[c][1] for c in codes),
                    "; ".join(CARE[c] for c in care.split()), star, ev, sign, pic, LEVEL[lvl], mins, eff,
                    "" if reuse.startswith("none") else reuse,
                    " ".join(U.get(w, w) for w in EVIDENCE.get(title, "").split()), src])
    return out


TOP20 = [  # id, reason
    ("VOI-01", "Charter of Rights and proposed national standards both expect residents to know their rights; quick, low risk, strong audit evidence."),
    ("HOPE-02", "Gives outcomes evidence over time for every area (CQC 'monitoring and improving outcomes'); the backbone for reviews and audits."),
    ("MON-01", "Priority debts drive eviction; reuses the bills sorting board."),
    ("BEN-01", "Missed entitlement is common; one check can raise income and cut arrears."),
    ("TEN-06", "Notices have deadlines; fast, clear next steps prevent homelessness."),
    ("MH-02", "Relapse prevention co-produced with the tenant; reuses the wellbeing plan."),
    ("SUB-01", "Overdose is a leading cause of death in this group (NICE NG214); short, private, practical."),
    ("DA-01", "Opens a hard conversation safely through made-up examples; reuses the post sort."),
    ("VOI-03", "Puts Mental Capacity Act principle 2 into practice and records how a decision was supported."),
    ("SAF-01", "Cuckooing is a known risk in exempt accommodation; gives a safe way in."),
    ("BEN-05", "Crisis tool for sudden income loss; joins money and food support the same day."),
    ("TEN-05", "Arrears plans keep tenancies; slider reuses the budget board."),
    ("MH-05", "Safety plans are central to self-harm guidance (NICE NG225); bigger build, high value."),
    ("VOI-04", "Consent to share underpins every referral and audit."),
    ("SOC-01", "Strengths-based network map; fast and useful in every first visit."),
    ("PH-01", "Helps tenants who struggle to explain symptoms get to the GP."),
    ("BEN-04", "Benefit assessments are high-stakes; a clear 'my day' summary helps."),
    ("SUB-03", "Simple, private relapse prevention; reuses the alcohol plan."),
    ("MOV-01", "Proposed standards and the Statement of Expectations call for move-on planning."),
    ("VOI-02", "Complaints and feedback are a standards theme (empowerment); proves residents are heard."),
]


def write_csv(path, header, data):
    with open(path, "w", newline="", encoding="utf-8-sig") as fh:  # BOM so Excel on Windows reads it as UTF-8
        csv.writer(fh).writerows([header] + data)


def col(i):
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def sheet_xml(header, data, widths, filt):
    def cell(r, c, v, s):
        v = str(v)
        if v.isdigit():
            return f'<c r="{col(c)}{r}" s="{s}"><v>{v}</v></c>'
        return f'<c r="{col(c)}{r}" t="inlineStr" s="{s}"><is><t xml:space="preserve">{escape(v)}</t></is></c>'
    rows_xml = [f'<row r="1">{"".join(cell(1, c, h, 1) for c, h in enumerate(header))}</row>']
    for r, row in enumerate(data, start=2):
        rows_xml.append(f'<row r="{r}">{"".join(cell(r, c, v, 2) for c, v in enumerate(row))}</row>')
    cols = "".join(f'<col min="{i+1}" max="{i+1}" width="{w}" customWidth="1"/>' for i, w in enumerate(widths))
    last = f"{col(len(header) - 1)}{len(data) + 1}"
    af = f'<autoFilter ref="A1:{last}"/>' if filt else ""
    return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
            f'<cols>{cols}</cols><sheetData>{"".join(rows_xml)}</sheetData>{af}</worksheet>')


def write_xlsx(path, sheets):
    names = [s[0] for s in sheets]
    ct = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
          + "".join(f'<Override PartName="/xl/worksheets/sheet{i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for i in range(len(sheets)))
          + '</Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    wb = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
          + "".join(f'<sheet name="{escape(n)}" sheetId="{i+1}" r:id="rId{i+1}"/>' for i, n in enumerate(names))
          + '</sheets>'
          + (f'<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'{names[0]}\'!$A$1:${col(len(sheets[0][1])-1)}${len(sheets[0][2])+1}</definedName></definedNames>')
          + '</workbook>')
    wbrels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
              + "".join(f'<Relationship Id="rId{i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i+1}.xml"/>' for i in range(len(sheets)))
              + f'<Relationship Id="rId{len(sheets)+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
    styles = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
              '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
              '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
              '<fill><patternFill patternType="solid"><fgColor rgb="FF2E5E4E"/><bgColor indexed="64"/></patternFill></fill></fills>'
              '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
              '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
              '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
              '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>'
              '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs>'
              '</styleSheet>')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", ct)
        z.writestr("_rels/.rels", rels)
        z.writestr("xl/workbook.xml", wb)
        z.writestr("xl/_rels/workbook.xml.rels", wbrels)
        z.writestr("xl/styles.xml", styles)
        for i, (_, header, data, widths, filt) in enumerate(sheets):
            z.writestr(f"xl/worksheets/sheet{i+1}.xml", sheet_xml(header, data, widths, filt))


def main():
    tools = rows()
    ids = {t[0]: t for t in tools}
    assert len(tools) >= 80 and len({t[2].lower() for t in tools}) == len(tools), "need 80+ tools with unique titles"
    assert all(i in ids for i, _ in TOP20) and len(TOP20) == 20
    assert set(EVIDENCE) <= {t[2] for t in tools}, set(EVIDENCE) - {t[2] for t in tools}
    std = [[n, what, note, " ".join(U[k] for k in keys.split())] for n, what, note, keys in STANDARDS]
    areas = []
    for code, (name, _) in AREAS.items():
        ts = [t for t in tools if t[0].startswith(code + "-")]
        areas.append([name, code, str(len(ts)), str(sum(t[8] == "Yes" for t in ts)),
                      " / ".join(f"{e}:{sum(t[19] == e for t in ts)}" for e in "SML")])
    top = [[str(k + 1), i, ids[i][2], ids[i][1], ids[i][19], ids[i][20], why] for k, (i, why) in enumerate(TOP20)]
    write_csv(os.path.join(HERE, "tools-catalogue.csv"), COLS, tools)
    write_xlsx(os.path.join(HERE, "tools-catalogue.xlsx"), [
        ("Tools", COLS, tools, [9, 18, 26, 34, 45, 40, 30, 36, 8, 28, 32, 40, 30, 26, 32, 30, 26, 12, 8, 8, 12, 50, 50], True),
        ("Standards", ["Framework", "What it says", "How we use it / regulation note", "Source URLs"], std, [34, 70, 60, 60], False),
        ("Areas", ["Support area", "Code", "Tools", "Private tools", "Build effort (S/M/L)"], areas, [32, 8, 8, 12, 22], False),
        ("Top 20", ["Rank", "ID", "Tool", "Area", "Effort", "Reuses", "Why build it first"], top, [6, 9, 30, 26, 8, 12, 80], False),
    ])
    write_md(tools, areas, top, std)
    print(len(tools), "tools in", len(areas), "areas")


def write_md(tools, areas, top, std):
    L = ["# Shared activity tools: a catalogue for Pathway", "",
         f"This is a list of **{len(tools)} new tool ideas** for the shared tablet screen, across **{len(areas)} support areas**. "
         "None repeats the 15 tools Pathway already has (money board, job compare, recovery check-in, alcohol plan, post sort, phone call plan, "
         "routine, ID and documents, housing compare, appointment card, food and essentials, community, bills and letters, a plan for the next few days, one thing online).", "",
         "Full details are in `tools-catalogue.xlsx` (tabs: Tools, Standards, Areas, Top 20) and `tools-catalogue.csv`. "
         "Tools backed by our two research papers say so in the Evidence column: `person-centred-outcomes.md` (PCO) and `safeguarding-learning.md` (SAR, 55 published reviews). "
         "To change a tool, edit its line in `tools-catalogue.py` and run `python docs/tools-catalogue.py`.", "",
         "## Ground rules for every tool", "",
         "- Examples on screen are made up. No real names, phone numbers, links or local services: tools point to the app's Services directory.",
         "- Tenant-facing words aim for reading age 9 to 11.",
         "- The tenant chooses, can stop, and can keep things private (trauma-informed: safety, trust, choice, collaboration, empowerment, cultural consideration).",
         "- Tools start from strengths. They never score risk, assess capacity or give medical advice: the worker does that, following Valor's procedures.",
         "- A referral, booking or application is only 'drafted' until the worker confirms it really happened.", "",
         "## Is this CQC-regulated?", "",
         "No. Supported exempt accommodation that gives housing-related support, but no personal care, is not registered with the CQC. "
         "We still use CQC quality statements and 'I statements' as a shared language for what good looks like, because councils, auditors and partners "
         "know them. The rules that do apply are the Supported Housing (Regulatory Oversight) Act 2023, the coming National Supported Housing Standards "
         "and licensing, Birmingham's Charter of Rights and Quality Standards, and safeguarding duties. "
         "The 'I statements' in the catalogue are our own plain-English paraphrases, not CQC's wording.", "",
         "## Coverage", "", "| Area | Tools | Private |", "|---|---|---|"]
    L += [f"| {a[0]} | {a[2]} | {a[3]} |" for a in areas]
    L += ["", "## Build these first", "", "| # | Tool | Area | Effort | Why |", "|---|---|---|---|---|"]
    L += [f"| {t[0]} | {t[2]} ({t[1]}) | {t[3]} | {t[4]} | {t[6]} |" for t in top]
    L += ["", "## Standards used", ""]
    L += [f"- **{s[0]}**: {s[1]} {s[3]}" for s in std]
    L += ["", "## Limits of this research", "",
          "- The NICE and Birmingham City Council pages blocked automated reading. Their summaries come from search results and partner pages; check before quoting.",
          "- The National Supported Housing Standards are proposals, not yet law. Their themes are taken from a summary of the government response.",
          "- Outcomes Star and Recovery Star are licensed tools. We only use their public area names; 'Where am I now?' must not copy Star scales or wording.",
          "- The six safeguarding principles are from the statutory guidance chapter 14 as summarised by SCIE; the guidance page was too long to read automatically.", ""]
    with open(os.path.join(HERE, "tools-catalogue.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(L))


if __name__ == "__main__":
    main()
