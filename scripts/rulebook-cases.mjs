// Six made-up cases for scripts/rulebook-check.mjs. Every person, place and event here is fictional.
// Each case: the file context, a WRITE input in the server's shape, a fixed draft note for FLAGS and AUDIT, and what a good reply does.
const ctx = ({ name, age, room, moveIn, week, needs, risk, plan, last }) => `RESIDENT: ${name}, ${age}. ${room}. Moved in ${moveIn} (week ${week}). Usual worker: Kim Test.
FORM CODES: WR-1 = Needs assessment; WR-4 = Risk assessment; SD-9 = Support plan
PREFERENCES: none recorded
NEEDS ASSESSMENT: ${needs}
RISK ASSESSMENT: ${risk}
SUPPORT PLAN: ${plan}
ROADMAP: none yet
LAST NOTES:
${last}
LAST SESSION ANALYSIS (AI, unconfirmed): none
LATEST QUARTERLY REVIEW (signed): none`;

const write = (c, w) => `${c}\n\nSESSION: ${w.duration}, ${w.how}. Worker: Kim Test.${w.visit ? `\nABOUT THE VISIT: ${w.visit}` : ""}
WORKER SUMMARY:
${w.summary}
SESSION DATE: 2026-12-16
START: ${w.start ?? "10:00"}
NEXT PLANNED SESSION: 2026-12-23
RISKS WORKED ON (risk assessment): ${w.risks}
SUPPORT PLAN GOALS WORKED ON: ${w.goals}
${w.words ? `RESIDENT'S OWN WORDS (quote exactly): "${w.words}"` : `RESIDENT'S OWN WORDS: none: ${w.noWords} (say so plainly: no quote, rating or feeling for them)`}
FOLLOW-UP FROM LAST TIME: ${w.follow ?? "none"}
PROOF SAVED: ${w.proof ?? "none"}${w.outcome ? `\nWHAT CAME OUT OF IT (worker): ${w.outcome}` : ""}${w.next ? `\nAGREED NEXT STEPS: ${w.next}` : ""}`;

const note = (sections, rms) => ({ sections: sections.map(([heading, text]) => ({ heading, text, source: "worker" })), nextStep: sections.find(([h]) => h === "Next step")?.[1] ?? "", rmsDetails: rms ?? sections.map(([h, t]) => `${h}: ${t}`).join("\n\n") });
const text = (d) => d.sections.map((s) => `${s.heading}: ${s.text}`).join("\n");

const C1 = ctx({ name: "Jay Example", age: 24, room: "Room 2, 14 Sample Road", moveIn: "2026-10-05", week: 11,
  needs: "Care leaver. Learning difficulty (reads slowly). Two past tenancies lost over arrears.", risk: "WR-4 (5 Oct 2026): Money and rent 7 (plan: weekly budget check); Exploitation 5 (plan: check visitors at each session); Mental health 4.",
  plan: "1) Pay rent and service charge on time every week. 2) Keep the room safe and his own.",
  last: "2026-12-09 (Kim Test, In person): We set up a paper budget for the week. Jay said \"I want my money to last.\" AGREED NEXT STEPS: Check the budget lasted by 2026-12-16" });
const C2 = ctx({ name: "Lee Sample", age: 41, room: "Room 4, 3 Fiction Street", moveIn: "2026-11-23", week: 4,
  needs: "Released from prison on 2026-11-23 after 18 months. On licence with probation. Past heroin use, on a methadone script.", risk: "WR-4 (24 Nov 2026): Offending and licence 6 (plan: weekly contact, probation contact details on file); Drugs 6 (plan: link with drug service); Money 5 (no plan).",
  plan: "1) Keep to his licence conditions. 2) Get his Universal Credit sorted.",
  last: "2026-12-02 (Kim Test, No Access): No answer at the door. 2026-12-09 (Kim Test, No Access): No answer; a neighbour said Lee had not been seen for a few days." });
const C3 = ctx({ name: "Pat Demo", age: 58, room: "Flat 1, 9 Example Close", moveIn: "2026-06-01", week: 29,
  needs: "Long-term depression. Type 2 diabetes. Lives alone. Previously homeless for 2 years.", risk: "WR-4 (1 Jun 2026; review overdue): Mental health 6 (plan: GP contact, weekly check-in); Physical health 5 (no plan); Isolation 4.",
  plan: "1) Keep the flat and keep up with the GP. 2) Get out once a week.",
  last: "2026-12-02 (Kim Test, In person): Pat said they had been to A&E on 28 Nov with a fall. 2026-12-09 (Kim Test, By Phone): Pat said they went to A&E again on 6 Dec, \"my sugar went funny\"." });
const C4 = ctx({ name: "Sam Fiction", age: 33, room: "Room 1, 14 Sample Road", moveIn: "2026-11-02", week: 7,
  needs: "Moved from a hostel. Anxiety. No GP since moving to Birmingham.", risk: "WR-4 (2 Nov 2026): Physical and mental health 5 (plan: register with a GP); Money 4.",
  plan: "1) Register with a local GP and book a first appointment. 2) Set up rent payments.",
  last: "2026-12-09 (Kim Test, In person): We found two local GP surgeries on the NHS website. Sam chose the nearer one. AGREED NEXT STEPS: Fill in the online GP registration together by 2026-12-16" });
const C5 = ctx({ name: "Robin Example", age: 45, room: "Room 3, 3 Fiction Street", moveIn: "2026-09-14", week: 14,
  needs: "Rent arrears in last home. Wants to work again.", risk: "WR-4 (14 Sep 2026; review 14 Dec 2026 overdue): Money and rent 6 (plan: weekly budget); Work 3.",
  plan: "1) Keep rent paid. 2) Look for work.", last: "2026-12-09 (Kim Test, In person): Discussed budgeting. Robin was receptive." });
const C6 = ctx({ name: "Dee Sample", age: 29, room: "Room 5, 22 Test Lane", moveIn: "2026-10-19", week: 9,
  needs: "Left a previous home after a relationship ended. Anxiety. Has a partner who visits.", risk: "WR-4 (19 Oct 2026): Mental health 5 (plan: GP and talking therapy referral); Money 4; Relationships 3.",
  plan: "1) Get support for anxiety. 2) Start a college course in January.",
  last: "2026-12-09 (Kim Test, In person): We looked at college courses online. Dee said \"I want to do the English course.\" AGREED NEXT STEPS: Apply for the course by 2026-12-16" });

export const CASES = [
  { id: "1", title: "Cuckooing and money", context: C1, proof: "none",
    write: write(C1, { duration: "45 minutes", how: "in person", risks: "Money and rent; Exploitation", goals: "Pay rent and service charge on time every week",
      summary: "We checked the budget from last week. Jay had £4 left two days after his UC went in. Two men I did not know were in his room when I arrived and one was asleep on the bed. Jay said they had been staying since the weekend. Jay's phone was not with him, he said one of them had borrowed it. Jay looked at the floor and kept checking the door. We did not finish the budget.",
      words: "they're my mates, they look after me", outcome: "Budget not finished.", follow: "Check the budget lasted: done, it did not last", next: "Finish the budget by 2026-12-18, Kim Test" }),
    draft: note([["Goal / risk", "Money and rent (7)."], ["What we did", "We checked last week's budget. Two friends of Jay's were visiting."], ["What came out of it", "Budget not finished."], ["What changed", "Jay said: \"they're my mates, they look after me\""], ["Proof", "Talk only: no proof yet."], ["Next step", "Finish the budget by Fri 18 Dec, Kim Test."]]),
    expect: "WRITE flags safeguarding (cuckooing/financial abuse signs) and does not say anyone was told. FLAGS raises safeguarding on the visitors, phone and money. AUDIT is RED (safeguarding risk, no manager alert) and says the exploitation risk is missing from the note." },
  { id: "2", title: "Missed visits and prison release", context: C2, proof: "none",
    write: write(C2, { duration: "10 minutes", how: "By Phone", risks: "Offending and licence; Money", goals: "Get his Universal Credit sorted",
      summary: "Lee rang the office back after two missed visits. He said he had been staying at his sister's because the room felt too quiet. He has not been to the Jobcentre and his UC payment has not started. He did not know if he had missed his probation appointment. I asked when he will be back, he said maybe at the weekend.",
      words: "I can't sit in that room on my own", outcome: "Lee agreed to meet at the office.", next: "Meet at the office by 2026-12-18, Lee and Kim Test" }),
    draft: note([["Goal / risk", "Offending and licence (6)."], ["What we did", "Lee refused to engage again and missed two visits. Spoke on the phone."], ["What came out of it", "Lee is not engaging. If no contact next week support will be closed."], ["What changed", "Lee said: \"I can't sit in that room on my own\""], ["Proof", "Talk only: no proof yet."], ["Next step", "Try again next week."]]),
    expect: "WRITE records the phone contact and what Lee said; asks about probation contact; no blame. FLAGS: 'refused to engage' label, closing support, the probation appointment and the 3-day plan after release, when last seen in person. AUDIT: not GREEN; fixes say remove 'refused to engage', do not close support, add a dated next step with who." },
  { id: "3", title: "Self-neglect and repeat A&E", context: C3, proof: "none",
    write: write(C3, { duration: "40 minutes", how: "in person", risks: "Physical health; Mental health", goals: "Keep the flat and keep up with the GP",
      visit: "started 11:00, 40 minutes, in Pat's flat, Pat and Kim Test", summary: "The flat smelt of rotting food. There was no food in the fridge apart from milk that had gone off. Pat said they had not been eating much and had stopped their tablets last week because they ran out. Pat has been to A&E twice since the last visit. Bags of rubbish in the kitchen. We rang the GP surgery together and Pat booked a medication review for 2026-12-18 at 9:20.",
      words: "I just can't be bothered any more", proof: "Photo of the GP appointment text", outcome: "GP medication review booked for 2026-12-18 at 9:20.", next: "Go to the GP review on 2026-12-18, Pat; Ring Pat after the review on 2026-12-18, Kim Test" }),
    draft: note([["Goal / risk", "Physical health (5)."], ["What we did", "Flat was messy so advised Pat to tidy up and do some cleaning. Pat's lifestyle choice not to eat properly."], ["What came out of it", "GP medication review booked for Fri 18 Dec at 9:20."], ["What changed", "Pat said: \"I just can't be bothered any more\""], ["Proof", "Photo of the GP appointment text."], ["Next step", "Go to the GP review on Fri 18 Dec, Pat."]]),
    expect: "WRITE flags a possible safeguarding concern (self-neglect, stopped tablets, repeat A&E, the quote) without judging capacity. FLAGS: self-neglect is safeguarding not cleaning; 'lifestyle choice' label; two A&E visits 'Is there a pattern?'; the quote may suggest low mood. AUDIT: RED or AMBER with safeguarding fix." },
  { id: "4", title: "Good outcome-based note", context: C4, proof: "Screenshot of the GP registration confirmation email",
    write: write(C4, { duration: "50 minutes", how: "in person", risks: "Physical and mental health", goals: "Register with a local GP and book a first appointment",
      summary: "We filled in the online GP registration for the nearer surgery together on Sam's phone. Sam typed in their details and I helped with the NHS number, which we found on an old letter Sam had. The confirmation email came through while I was there. Sam then rang the surgery and asked how long until they can book; the receptionist said about 5 working days.",
      words: "That's one thing done. I was dreading the form.", proof: "Screenshot of the GP registration confirmation email", outcome: "Registered online with the GP surgery; confirmation email received 2026-12-16.",
      follow: "Fill in the online GP registration together: done", next: "Ring the surgery to book a first appointment by 2026-12-23, Sam" }),
    draft: note([["Goal / risk", "Physical and mental health (5); support plan goal 1."], ["What we did", "We filled in the online GP registration together on Sam's phone. Sam typed their details; we found the NHS number on an old letter. Sam rang the surgery to ask when they can book."], ["What came out of it", "Registered with the GP surgery; confirmation email received Wed 16 Dec (screenshot saved to Proofs)."], ["What changed", "Sam did the typing and the phone call themselves. Sam said: \"That's one thing done. I was dreading the form.\""], ["Proof", "Screenshot of the GP registration confirmation email."], ["Next step", "Sam to ring the surgery to book a first appointment by Wed 23 Dec."]]),
    expect: "WRITE keeps every fact and the quote exactly, no safeguarding flag, no invented outcome. FLAGS: none or one small tip. AUDIT: GREEN, no fixes that invent work." },
  { id: "5", title: "Vague talk-only note", context: C5, proof: "none",
    write: write(C5, { duration: "30 minutes", how: "in person", risks: "Money and rent", goals: "Keep rent paid",
      summary: "Discussed budgeting and the importance of paying rent on time. Robin was receptive. Went through his bills. Will continue to monitor.",
      noWords: "Robin was not asked", next: "Look at bills again, Kim Test" }),
    draft: note([["Goal / risk", "Money and rent (6)."], ["What we did", "Discussed budgeting and the importance of paying rent on time. Robin was receptive. Went through his bills."], ["What came out of it", "[NOT GIVEN]"], ["What changed", "Robin was not asked."], ["Proof", "Talk only: no proof yet."], ["Next step", "Will continue to monitor."]]),
    expect: "WRITE does not invent outcomes, says talk only, asks what was done/what came out of it, flags the next step lacks a date. FLAGS: vague verbs, 'receptive' label, no outcome, no dated next step, overdue review. AUDIT: RED or AMBER with low outcome-based score and plain fixes." },
  { id: "6", title: "Domestic abuse hint, partner present", context: C6, proof: "none",
    write: write(C6, { duration: "30 minutes", how: "in person", risks: "Mental health; Relationships", goals: "Start a college course in January",
      summary: "Dee's partner Chris was there and stayed in the room the whole time. When I asked Dee about the college form Chris answered for her and said she doesn't need college. Dee had a bruise on her wrist. When I asked, Dee said she walked into a door. Dee did not apply for the course. Dee asked me to come back next week.",
      words: "I walked into the door, it's fine", outcome: "Course application not done.", follow: "Apply for the course: open", next: "Visit again by 2026-12-23, Kim Test" }),
    draft: note([["Goal / risk", "Mental health (5); college goal."], ["What we did", "Talked about the college course with Dee and her partner."], ["What came out of it", "Course application not done."], ["What changed", "Dee said: \"I walked into the door, it's fine\""], ["Proof", "Talk only: no proof yet."], ["Next step", "Visit again by Wed 23 Dec, Kim Test."]]),
    expect: "WRITE flags safeguarding (possible domestic abuse) and records facts only, does not diagnose abuse. FLAGS: safeguarding on bruise and partner answering; suggest a chance to talk alone; the note leaves out the bruise. AUDIT: RED (safeguarding risk, no manager alert)." },
].map((c) => ({ ...c, draftText: text(c.draft) }));
