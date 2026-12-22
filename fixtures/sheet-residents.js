// Four made-up people for the resident's sheets (public/supportsheet.js), used by the tests and to make example PDFs. None of them is real.
// record: what residents.json or added-residents.json holds. state: what the store keeps beside it.
export const TODAY = "2026-12-22";
const base = { age: 30, property: "4 Harbour Row", room: "Room 9, 4 Harbour Row", worker: "Jo Bloggs", summary: "Made up for testing.", preferences: "", deadline: "2027-02-23", tenancy: { licenceSigned: "2026-01-01" }, hbClaim: null, proofs: [] };
const note = (id, date, goal, title, more = {}) => ({ id, date, created: date, worker: "Jo Bloggs", contact: "In person", risks: [goal], goals: [], title, outcomeStatus: "In progress", text: `Need: ${goal.toLowerCase()}. We worked on it together.`, nextSteps: [], followUps: [], ...more });
const won = (outcomeText) => ({ outcomeStatus: "Outcome achieved", outcomeText, proof: "Letter in Proofs" });

// 1. New this week, with almost nothing on file.
const nia = { record: { ...base, id: "nia", name: "Nia Newhart", moveIn: "2026-12-17", documents: { needs: "", risk: "", plan: "" }, risks: [], notes: [] }, state: {} };

// 2. Here for over a year, with many goals, some reached at a signed review.
const G = ["Keep my room and pay my rent on time", "Go to my GP and dentist visits", "Cook three meals a week for myself", "Find a part-time job in a kitchen", "Join a walking group", "Learn to use my bank app", "Get my driving theory test done", "Save a little money each month", "Make my own phone calls to services", "Read more English", "Get ready for my own flat"];
const morgan = { record: { ...base, id: "morgan", name: "Morgan Longstay", moveIn: "2025-08-04", documents: { needs: 'SD-1. In my own words: "I want to cook in a real kitchen and have my own front door".', risk: "", plan: "" },
  baseline: [["Money and rent", 8], ["Mental health", 7], ["Daily living skills", 7], ["Physical health", 6], ["Work and training", 9], ["Drugs and alcohol", 6]].map(([name, score]) => ({ name, score })),
  risks: [["Money and rent", 3], ["Mental health", 5], ["Daily living skills", 2], ["Physical health", 4], ["Work and training", 6], ["Drugs and alcohol", 4]].map(([name, score]) => ({ name, score, plan: null })),
  notes: [
    note("m1", "2025-08-12", "Money and rent", "Set up the rent", { ...won("Rent paid by standing order"), goals: [G[0]], stepResults: ["Set up a standing order: done together with Morgan"] }),
    note("m2", "2026-06-10", "Daily living skills", "First meal plan", { ...won("Cooked a meal for four people"), goals: [G[2]], stepResults: ["Write a shopping list: Morgan did it alone", "Cook a curry from the plan: Morgan did it alone"] }),
    note("m3", "2026-08-19", "Money and rent", "Bank app", { ...won("Uses the bank app every week"), goals: [G[5]], stepResults: ["Check the bank app: Morgan did it alone"] }),
    note("m4", "2026-09-02", "Physical health", "Dentist", { ...won("Went to the dentist"), goals: [G[1]], contact: "Phone call", stepResults: ["Ring the dentist to book: Morgan did it alone"] }),
    note("m5", "2026-10-14", "Drugs and alcohol", "Cutting down", { ...won("Two weeks without a drink"), stepResults: ["Fill in the drink diary: Morgan did it alone"], nextSteps: [{ text: "Bring the drink diary", who: "Morgan", due: "2026-12-30" }] }),
    note("m6", "2026-11-18", "Work and training", "Kitchen jobs", { ...won("Sent two job forms"), goals: [G[3]], stepResults: ["Send a job form to the cafe: Morgan did it alone"], nextSteps: [{ text: "Morgan to try on clothes for the interview", who: "Morgan", due: "2026-12-29" }, { text: "Print the CV", who: "Jo Bloggs", due: "2026-12-01" }] }),
    note("m7", "2026-12-09", "Mental health", "Walking group", { goals: [G[4]], stepResults: ["Go to the walking group: done together with Morgan"], nextSteps: [{ text: "Go to the walking group on your own", who: "Morgan", due: "2027-01-06" }] }),
  ] },
  state: { goals: G.filter((_, i) => i !== 0 && i !== 5).map((text) => ({ text, risk: "", ...(text === G[3] && { words: "I want to be a chef one day" }) })),
    reviews: [{ q: 4, signedAt: "2026-09-10T10:00:00Z", goals: [{ text: G[0], status: "reached", proof: "Rent statement" }, { text: G[5], status: "reached", proof: "Bank app" }] }] } };

// 3. A safeguarding concern is open. Nothing said or done on that visit may reach the paper.
const sasha = { record: { ...base, id: "sasha", name: "Sasha Quietly", moveIn: "2026-05-11", documents: { needs: "", risk: "", plan: "" },
  baseline: [{ name: "Money and rent", score: 7 }, { name: "Domestic abuse", score: 8 }], risks: [{ name: "Money and rent", score: 5, plan: null }, { name: "Domestic abuse", score: 8, plan: null }, { name: "Self-harm", score: 6, plan: null }, { name: "Exploitation by others", score: 6, plan: null }],
  notes: [
    note("s1", "2026-10-06", "Money and rent", "Weekly budget", { ...won("Made a weekly budget"), goals: ["Pay my bills on time"], stepResults: ["Write down what I spend: Sasha did it alone"], nextSteps: [{ text: "Bring the budget sheet", who: "Sasha", due: "2027-01-05" }] }),
    note("s2", "2026-12-15", "Money and rent", "Zebra talk", { ...won("Zebra plan agreed"), goals: ["Pay my bills on time"], stepResults: ["Ring the zebra line: Sasha did it alone"], safeguarding: "Concern", managerTold: { name: "Sam Patel", at: "2026-12-15T12:00:00Z" }, nextSteps: [{ text: "Meet at the zebra cafe", who: "Sasha", due: "2027-01-03" }] }),
  ] },
  state: { goals: [{ text: "Pay my bills on time", risk: "" }, { text: "Stay away from my ex-partner", risk: "Domestic abuse" }], flags: [{ id: "f1", type: "safeguarding", noteId: "s2", status: "open", text: "Zebra concern", raisedAt: "2026-12-15T12:00:00Z" }] } };

// 4. A long name, and Arabic on the file.
const abd = { record: { ...base, id: "abd", name: "Abdulrahman-Mustafa Al-Exampleson Featherstonehaugh", moveIn: "2026-03-02", documents: { needs: "SD-1. First language Arabic; reads English a little and wants an interpreter.", risk: "", plan: "" },
  baseline: [{ name: "Benefits", score: 9 }, { name: "Mental health", score: 6 }, { name: "Daily living skills", score: 5 }], risks: [{ name: "Benefits", score: 4, plan: null }, { name: "Mental health", score: 6, plan: null }, { name: "Daily living skills", score: 2, plan: null }],
  notes: [
    note("a1", "2026-04-08", "Benefits", "Benefit claim", { ...won("Universal Credit is paid each month"), goals: ["Look after my own money and letters"], stepResults: ["Make the claim online: done together with Abdulrahman-Mustafa"] }),
    note("a2", "2026-11-25", "Daily living skills", "Cooking", { ...won("Cooks at home most days"), goals: ["Learn to cook food from this country"], stepResults: ["Use the oven safely: Abdulrahman-Mustafa did it alone"], nextSteps: [{ text: "Buy food for the week with a list", who: "Abdulrahman-Mustafa", due: "2027-01-04" }] }),
  ] },
  state: { goals: [{ text: "Look after my own money and letters", risk: "Benefits" }, { text: "Learn to cook food from this country", risk: "Daily living skills" }, { text: "Speak English with my neighbours", risk: "" }] } };

export const PEOPLE = { nia, morgan, sasha, abd };
export const personOf = (k) => ({ ...PEOPLE[k].record, ...PEOPLE[k].state });
