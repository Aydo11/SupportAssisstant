# Shared activity tools: a catalogue for Pathway

This is a list of **100 new tool ideas** for the shared tablet screen, across **16 support areas**. None repeats the 15 tools Pathway already has (money board, job compare, recovery check-in, alcohol plan, post sort, phone call plan, routine, ID and documents, housing compare, appointment card, food and essentials, community, bills and letters, a plan for the next few days, one thing online).

Full details are in `tools-catalogue.xlsx` (tabs: Tools, Standards, Areas, Top 20) and `tools-catalogue.csv`. Tools backed by our two research papers say so in the Evidence column: `person-centred-outcomes.md` (PCO) and `safeguarding-learning.md` (SAR, 55 published reviews). To change a tool, edit its line in `tools-catalogue.py` and run `python docs/tools-catalogue.py`.

## Ground rules for every tool

- Examples on screen are made up. No real names, phone numbers, links or local services: tools point to the app's Services directory.
- Tenant-facing words aim for reading age 9 to 11.
- The tenant chooses, can stop, and can keep things private (trauma-informed: safety, trust, choice, collaboration, empowerment, cultural consideration).
- Tools start from strengths. They never score risk, assess capacity or give medical advice: the worker does that, following Valor's procedures.
- A referral, booking or application is only 'drafted' until the worker confirms it really happened.

## Is this CQC-regulated?

No. Supported exempt accommodation that gives housing-related support, but no personal care, is not registered with the CQC. We still use CQC quality statements and 'I statements' as a shared language for what good looks like, because councils, auditors and partners know them. The rules that do apply are the Supported Housing (Regulatory Oversight) Act 2023, the coming National Supported Housing Standards and licensing, Birmingham's Charter of Rights and Quality Standards, and safeguarding duties. The 'I statements' in the catalogue are our own plain-English paraphrases, not CQC's wording.

## Coverage

| Area | Tools | Private |
|---|---|---|
| Money and debt | 6 | 1 |
| Benefits | 6 | 1 |
| Housing and tenancy | 7 | 0 |
| Mental health | 7 | 6 |
| Physical health | 7 | 3 |
| Drugs and alcohol | 6 | 5 |
| Offending and the justice system | 6 | 5 |
| Domestic abuse | 4 | 4 |
| Friends, family and isolation | 5 | 1 |
| Work, learning and volunteering | 7 | 0 |
| ID, papers and getting online | 5 | 0 |
| Daily living skills | 6 | 0 |
| Keeping safe and exploitation | 5 | 4 |
| My voice, rights and choices | 8 | 1 |
| Hope, strengths and goals | 8 | 2 |
| Moving on | 7 | 0 |

## Build these first

| # | Tool | Area | Effort | Why |
|---|---|---|---|---|
| 1 | My rights here (VOI-01) | My voice, rights and choices | M | Charter of Rights and proposed national standards both expect residents to know their rights; quick, low risk, strong audit evidence. |
| 2 | Where am I now? (HOPE-02) | Hope, strengths and goals | L | Gives outcomes evidence over time for every area (CQC 'monitoring and improving outcomes'); the backbone for reviews and audits. |
| 3 | What do I owe? (MON-01) | Money and debt | M | Priority debts drive eviction; reuses the bills sorting board. |
| 4 | Am I getting what I'm owed? (BEN-01) | Benefits | M | Missed entitlement is common; one check can raise income and cut arrears. |
| 5 | What does this warning mean? (TEN-06) | Housing and tenancy | M | Notices have deadlines; fast, clear next steps prevent homelessness. |
| 6 | My warning signs (MH-02) | Mental health | M | Relapse prevention co-produced with the tenant; reuses the wellbeing plan. |
| 7 | Staying safer (SUB-01) | Drugs and alcohol | M | Overdose is a leading cause of death in this group (NICE NG214); short, private, practical. |
| 8 | Is this OK? (DA-01) | Domestic abuse | M | Opens a hard conversation safely through made-up examples; reuses the post sort. |
| 9 | Help me decide (VOI-03) | My voice, rights and choices | M | Puts Mental Capacity Act principle 2 into practice and records how a decision was supported. |
| 10 | Who's in my home? (SAF-01) | Keeping safe and exploitation | M | Cuckooing is a known risk in exempt accommodation; gives a safe way in. |
| 11 | My money stopped (BEN-05) | Benefits | M | Crisis tool for sudden income loss; joins money and food support the same day. |
| 12 | Pay back rent I owe (TEN-05) | Housing and tenancy | M | Arrears plans keep tenancies; slider reuses the budget board. |
| 13 | My safety plan (MH-05) | Mental health | L | Safety plans are central to self-harm guidance (NICE NG225); bigger build, high value. |
| 14 | What I agree to share (VOI-04) | My voice, rights and choices | M | Consent to share underpins every referral and audit. |
| 15 | My people (SOC-01) | Friends, family and isolation | S | Strengths-based network map; fast and useful in every first visit. |
| 16 | Where does it hurt? (PH-01) | Physical health | M | Helps tenants who struggle to explain symptoms get to the GP. |
| 17 | My hard days, for an assessment (BEN-04) | Benefits | L | Benefit assessments are high-stakes; a clear 'my day' summary helps. |
| 18 | Triggers and swaps (SUB-03) | Drugs and alcohol | S | Simple, private relapse prevention; reuses the alcohol plan. |
| 19 | Am I ready to move on? (MOV-01) | Moving on | M | Proposed standards and the Statement of Expectations call for move-on planning. |
| 20 | Tell us what's wrong (or right) (VOI-02) | My voice, rights and choices | M | Complaints and feedback are a standards theme (empowerment); proves residents are heard. |

## Standards used

- **CQC single assessment framework**: Regulator's framework for health and adult social care: 5 key questions (Safe, Effective, Caring, Responsive, Well-led) and 34 quality statements, each with 'I statements' saying what people should experience. https://www.cqc.org.uk/guidance-regulation/providers/assessment/single-assessment-framework https://www.cqc.org.uk/guidance-regulation/providers/assessment/single-assessment-framework/i-statements https://www.cqc.org.uk/sites/default/files/2024-05/20240507_i_quality_statements_easy_read.pdf https://www.cqc.org.uk/publications/review-cqcs-single-assessment-framework-and-its-implementation/6-single-assessment-framework
- **CQC Regulation 9: person-centred care**: Care must be appropriate, meet needs and reflect the person's preferences; people are supported to take part in decisions. https://www.cqc.org.uk/guidance-regulation/providers/regulations-service-providers-and-managers/health-social-care-act/regulation-9
- **Care Act 2014, section 1: wellbeing**: Councils must promote wellbeing. Areas: (a) dignity, (b) physical and mental health and emotional wellbeing, (c) protection from abuse and neglect, (d) control over day-to-day life, (e) work, education, training or recreation, (f) social and economic wellbeing, (g) domestic, family and personal relationships, (h) suitability of living accommodation, (i) contribution to society. https://www.legislation.gov.uk/ukpga/2014/23/section/1 https://www.gov.uk/government/publications/care-act-statutory-guidance/care-and-support-statutory-guidance
- **Safeguarding adults: six principles**: Empowerment, Prevention, Proportionality, Protection, Partnership, Accountability (Care and support statutory guidance, chapter 14). Making Safeguarding Personal: ask the person what outcome they want. https://www.scie.org.uk/safeguarding/adults/introduction/six-principles/ https://www.gov.uk/government/publications/care-act-statutory-guidance/care-and-support-statutory-guidance https://www.local.gov.uk/our-support/partners-care-and-health/care-and-health-improvement/safeguarding-resources/understanding-what-constitutes-safeguarding-concern/appendices
- **Mental Capacity Act 2005, section 1**: Five principles: assume capacity; give all practicable help before deciding someone can't decide; an unwise decision is not proof of incapacity; best interests; least restrictive option. https://www.legislation.gov.uk/ukpga/2005/9/section/1
- **Supported Housing (Regulatory Oversight) Act 2023**: Gives councils oversight and licensing powers for supported exempt accommodation and a power to publish National Supported Housing Standards. In force 29 August 2023. https://www.legislation.gov.uk/ukpga/2023/26
- **National Supported Housing Standards (proposed)**: Government response proposes support standards themes: person-centred support (needs assessment, tailored support plan, move-on planning); empowerment (involvement, complaints); environment; staff and safeguarding; local need; statement of purpose. Not yet in force; regulations being drafted, further consultation expected. https://www.gov.uk/government/consultations/supported-housing-regulation-consultation/outcome/supported-housing-regulation-consultation-government-response
- **Supported housing: National Statement of Expectations (2020)**: Good practice for councils and providers: needs first, suitable placement, clear support plan, ongoing review with the person, clear move-on, transparent charges. https://www.gov.uk/government/publications/supported-housing-national-statement-of-expectations/supported-housing-national-statement-of-expectations
- **Birmingham supported exempt accommodation**: Birmingham City Council's Charter of Rights (co-produced with residents) and the Supported Exempt Accommodation Quality Standards (with BVSC). Providers need both for full accreditation. https://www.birmingham.gov.uk/news/article/833/new_charter_of_rights_and_quality_standards_for_exempt_supported_housing_launched https://www.bvsc.org/quality-standards https://homeless.org.uk/documents/135/Charter-Of-Rights-Provider-Guidance.pdf
- **Outcomes Star: Home Star (was Homelessness Star)**: 10 areas: Where I'm living; Caring for myself and my space; My money; Friends and relationships; My health; How I feel; How I spend my time; Alcohol and drugs; Safety and crime; Trust and hope. 5-stage Journey of Change: Stuck, Getting help, Believing and trying, Finding what works, Self-reliance. https://outcomesstar.org/home-star/
- **Mental Health Recovery Star**: 10 areas: managing mental health; physical health and self-care; living skills; social networks; work; relationships; addictive behaviour; responsibilities; identity and self-esteem; trust and hope. https://phw.nhs.wales/services-and-teams/improvement-cymru/our-work1/mental-health/outcome-measures/outcome-measures-tools/cluster-2-tools/mental-health-recovery-star/
- **Making Every Adult Matter (MEAM)**: Framework for multiple disadvantage. Seven elements: partnership, coproduction and vision; consistent caseload; coordination; flexible responses; service improvement and workforce development; measurement; sustainability and systems change. https://meam.org.uk/the-meam-approach/
- **Trauma-informed practice (OHID working definition)**: Six principles: safety, trustworthiness, choice, collaboration, empowerment, cultural consideration. https://www.gov.uk/government/publications/working-definition-of-trauma-informed-practice/working-definition-of-trauma-informed-practice
- **Psychologically informed environments (PIE)**: Five elements: psychological framework; physical environment and social spaces; staff training and support; managing relationships; evaluation of outcomes. https://homeless.org.uk/areas-of-expertise/improving-homelessness-services/psychologically-informed/
- **Strengths-based practice**: DHSC strengths-based social work practice framework and handbook (2019); SCIE: a collaborative process that builds on the person's strengths and assets. https://www.gov.uk/government/publications/strengths-based-social-work-practice-framework-and-handbook https://www.scie.org.uk/strengths-based-approaches/guidance/
- **Making it Real (TLAP) I statements**: Co-produced 'I' statements on wellbeing and independence, information and advice, active communities, flexible support, workforce, and risk and safety. https://thinklocalactpersonal.org.uk/_assets/Resources/MakingItReal/Reports/What-is-Making-it-Real-Easy-Read.pdf
- **NICE guidance**: NG214 integrated health and social care for people experiencing homelessness (trust, trauma-informed, coordinated care, transitions); NG86 people's experience in adult social care; NG58 coexisting severe mental illness and substance misuse; NG225 self-harm. https://www.nice.org.uk/guidance/ng214 https://www.nice.org.uk/guidance/ng86 https://www.nice.org.uk/guidance/ng58 https://www.nice.org.uk/guidance/ng225
- **National analyses of Safeguarding Adults Reviews (LGA/ADASS)**: Two national analyses (2017-19 and 2019-23) of SARs in England, plus LGA briefings on safeguarding and homelessness. Recurring themes: multi-agency working, transitions, mental capacity, information sharing, self-neglect, exploitation. https://local.gov.uk/sites/default/files/documents/National%20SAR%20Analysis%20Final%20Report%20WEB.pdf https://www.local.gov.uk/publications/second-national-analysis-safeguarding-adult-reviews-april-2019-march-2023 https://www.local.gov.uk/sites/default/files/documents/25.158%20Briefing%20on%20Adult%20Safeguarding%20and%20Homelessness_03_1.pdf
- **Person-centred, outcome-based support**: Personal outcomes in the person's own words, strengths-based planning, co-production and distance travelled. Examples from Housing First England, St Mungo's, Social Care Wales and others. https://homeless.org.uk/documents/539/Exploring_patterns_of_Housing_First_support_2019.pdf https://www.mungos.org/wp-content/uploads/2021/03/Recovery-Approach-Evidence-Review-Final-21-July-2020.pdf https://socialcare.wales/cms-assets/documents/Friend-not-Foe-English.pdf https://www.scie.org.uk/strengths-based-approaches/guidance/
- **Homeless Link: Raising the standards in supported accommodation**: Self-assessment tool setting minimum and enhanced practice, with evidence to record. https://homeless.org.uk/knowledge-hub/raising-the-standards-in-supported-accommodation-a-self-assessment-tool/

## Limits of this research

- The NICE and Birmingham City Council pages blocked automated reading. Their summaries come from search results and partner pages; check before quoting.
- The National Supported Housing Standards are proposals, not yet law. Their themes are taken from a summary of the government response.
- Outcomes Star and Recovery Star are licensed tools. We only use their public area names; 'Where am I now?' must not copy Star scales or wording.
- The six safeguarding principles are from the statutory guidance chapter 14 as summarised by SCIE; the guidance page was too long to read automatically.
