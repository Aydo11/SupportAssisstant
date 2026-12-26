// "Friday is still three days away": the first My Place practice week, as data. engine.js has the rules; adding another week
// means another file like this one. Every person, price, time and event is made up. Real guidance is only ever a source id
// from the support links list, never written here. The only accommodation cost is the service charge; electricity is in it.
const BUS = { surprise: "bus" }, SHOP = { surprise: "shop" };

export const week = {
  id: "friday-three-days",
  title: "Friday is still three days away",
  about: ["You have {start}.", { if: { due: { min: 1 } }, text: "Your service charge is due." }, "There are two meals to plan, and you have an appointment on Friday."],
  money: 7000,
  due: 1850, // the service charge
  mins: 60, // free time on Friday morning before the journey
  mealsNeeded: 2,
  pots: { left: "Spare", charge: "Service charge", food: "Food", travel: "Travel" }, // "left" first: money not shared out yet
  flags: { appt: "10:30" },
  surprises: { bus: { busOff: true }, shop: { out: "eggs" } }, // a new week takes the next one, so it is never a surprise in a test
  cupboard: ["rice", "toms", "onion", "pasta"], // ids from ITEMS in flows/meal-week.js
  first: "plan",

  // What each thing in the flat shows when it is not the next thing to do.
  places: {
    kitchen: [{ text: "There's still food in from before." }, { if: { cooked: "kitchen" }, text: "The pan is drying on the rack." }],
    wallet: ["{left} spare, {charge} for the service charge, {food} for food and {travel} for travel."],
    phone: [{ if: { appt: "10:30" }, text: "No new messages. Your appointment is on Friday at 10:30." }, { if: { appt: "11:30" }, text: "Your appointment is now Friday at 11:30." }, { if: { appt: "phone" }, text: "They'll ring you on Friday at 10:30." }],
    door: [{ if: { plan: false }, text: "The bus stop is across the road, next to the shop." }, { if: { ticket: true }, text: "Your bus ticket is in your coat pocket." }, { if: { plan: "walk" }, text: "You're planning to walk on Friday." }, { if: { plan: "taxi" }, text: "You're planning a taxi on Friday." }],
  },

  // game: what the playable version says on the way in. tap and short: the same words, cut down to fit a sign or a bubble.
  steps: {
    plan: { game: { start: ["You have {start}. It has to last until Friday night."] },
      day: "Tuesday", place: "calendar", title: "Share out {start}", ask: "It has to last until Friday night. How much goes where?",
      tips: { charge: "{due} is due tomorrow. It includes your electricity.", food: "£8 to £12 covers two meals.", travel: "The bus is £4 return. A taxi is £9." }, sources: ["moneyhelper-budget"],
      choices: [{ id: "set", kind: "split", label: "Shared out {start}", next: "travel", say: [
        { if: { left: { min: 500 } }, text: "You kept {left} spare. That's what helps when a plan changes." },
        { if: { left: { max: 499 } }, text: "Nearly every pound has a job. If something changes, you can move money between pots." },
        { if: { food: { max: 299 } }, text: "{food} for food is tight, but there's rice, pasta, onions and tomatoes in the cupboard.", short: "{food} for food is tight. There's rice and pasta in the cupboard." }] }] },

    travel: { game: { start: ["You have an appointment on Friday at 10:30.", "Go out and plan the way."], out: ["How will you get there on Friday?"], taxi: ["Friday morning. I'll be here."] },
      day: "Tuesday", place: "door", route: true, title: "Friday's appointment, 10:30", ask: "It's at the health centre across town. How will you get there?", sources: ["travel-help"],
      choices: [
        { id: "bus", label: "Buy a bus ticket now", tap: "Bus stop", cost: "£4 return · 25 minutes", do: [{ pay: 400, from: ["travel", "left"], for: "Bus ticket" }, { trip: 25, route: 400, set: { plan: "bus", ticket: true } }], next: [{ if: { due: { max: 0 } }, to: "text" }, { to: "charge" }], say: ["Friday is paid for, there and back. The ticket works on any bus that day.", "You'll have {spare} minutes to spare on Friday morning."] },
        { id: "walk", label: "Plan to walk", tap: "Walk", cost: "£0 · 45 minutes", do: [{ trip: 45, route: 0, set: { plan: "walk" } }], next: [{ if: { due: { max: 0 } }, to: "text" }, { to: "charge" }], say: ["Free, and it doesn't depend on a bus.", "It takes longer, so Friday morning has {spare} minutes to spare."] },
        { id: "taxi", label: "Plan to get a taxi", tap: "Taxi rank", cost: "£9 on Friday · 10 minutes", do: [{ trip: 10, route: 900, set: { plan: "taxi" } }], next: [{ if: { due: { max: 0 } }, to: "text" }, { to: "charge" }], say: ["The quickest way, with {spare} minutes to spare.", "You'll pay on Friday, so £9 needs to still be there. You have {travel} in Travel and {left} spare."] }] },

    charge: { game: { start: ["A letter lands on the mat."], held: ["{due} is due today. Electricity is included."], jar: ["Carry it to the letter."], ask: "Can I pay it later?", heard: ["Yes. Thanks for telling me today.", "Let's talk about it on Monday."] },
      day: "Wednesday", place: "wallet", title: "Your service charge is due", ask: "{due} is due today. Electricity is included, so there's no separate bill. What do you do?",
      choices: [
        { id: "pay", label: "Pay it now", tap: "Pay it", cost: "{due}", do: [{ pay: "due", from: ["charge", "left"], for: "Service charge" }, { set: { charged: "paid" } }], next: "text", say: ["That's paid, and it's the biggest thing this week.", "You have {food} for food, {travel} for travel and {left} spare."] },
        { id: "talk", label: "Ask my support worker about paying it later", tap: "Ring my worker", cost: "£0 today", do: [{ set: { charged: "talk" } }], next: "text", sources: ["talk-to-us", "benefits-help"], say: ["You told them on the day, before anyone had to ask. In this story you agree to talk about it on Monday.", { text: "The {due} is still owed, so the money in your Service charge pot still has a job.", short: "The {due} is still owed. Keep that money in its jar." }] }] },

    text: { game: { start: ["Your phone is buzzing."], from: "Health centre" },
      day: "Wednesday", place: "phone", title: "Your phone buzzes",
      message: [{ if: BUS, text: "City Buses: the number 14 is cancelled on Friday until 11am. Sorry for the trouble." }, { if: SHOP, text: "Health centre: your appointment is Friday at 10:30. Ring us if you need to change it." }],
      twist: { if: BUS, title: "The bus is cancelled", rewindTo: "travel", affects: [{ if: { plan: "bus" }, text: "That was your bus on Friday. Your £4 ticket still works on other buses." }, { if: { plan: ["walk", "taxi"] }, text: "You weren't going on that bus, so your plan still works." }],
        clue: [{ if: { ticket: true }, text: "Your ticket works on any bus on Friday, and the number 14 is back at 11am. A later appointment would fit.", short: "Your ticket works on any bus on Friday. The 14 is back at 11am. A later appointment would fit." }, { if: { ticket: false }, text: "Nothing you planned uses that bus. You can ring if another time would suit you better, or leave it.", short: "Nothing you planned uses that bus. Ring if you like, or leave it." }] },
      ask: "You could ring the health centre. What do you say first?",
      choices: [
        { id: "clear", if: BUS, speech: true, label: "Hello. I've got an appointment on Friday at 10:30. My bus is cancelled. Can I change the time?", tap: "My bus is cancelled. Can I change the time?", next: "offer", say: ["You gave the day, the time and the reason in one go. They can find you straight away."] },
        { id: "later", if: SHOP, speech: true, label: "Hello. I've got an appointment on Friday at 10:30. Is there anything later that day?", tap: "Is there anything later that day?", next: "offer", say: ["You gave the day and the time first. They can find you straight away."] },
        { id: "short", speech: true, label: "I might not be able to come on Friday.", next: "offer", say: ["That's a fine way to start. They ask your name and the time of your appointment.", { text: "Having the letter or text in front of you makes that part easier.", short: "Keep the letter or text in front of you. It helps." }] },
        { id: "slow", speech: true, label: "I find phone calls hard. Can we go slowly, please?", tap: "Can we go slowly, please?", next: "offer", say: ["You can say this on any call. They slow down and ask one thing at a time.", { text: "You can also ask your support worker to sit with you while you ring.", short: "Your support worker can sit with you while you ring." }] },
        { id: "no-call", label: "Don't ring. Keep 10:30.", tap: "Put it down. Keep 10:30.", next: "cook", say: [{ if: { surprise: "bus", plan: "bus" }, text: "You keep the time you had. On Friday you'll need another way there." }, { if: { surprise: "bus", plan: ["walk", "taxi"] }, text: "Your way there never needed that bus, so nothing has to change." }, { if: SHOP, text: "10:30 works for you, so there's nothing to change." }] }] },

    offer: { game: { start: ["The health centre is on the phone."], from: "Health centre" },
      day: "Wednesday", place: "phone", title: "The health centre answers", message: [{ text: "We can do 11:30 on Friday, or the nurse can ring you at 10:30. Or you can keep the time you have.", short: "We can do 11:30 on Friday. Or the nurse can ring you at 10:30. Or keep the time you have." }], ask: "What do you say?",
      choices: [
        { id: "later", speech: true, label: "11:30 on Friday, please.", do: [{ mins: 60, set: { appt: "11:30", busOff: false } }], next: "cook", official: "gp-appointment", say: [{ text: "That gives you an hour more on Friday morning: {spare} minutes to spare.", short: "That gives you an hour more on Friday morning." }, { if: BUS, text: "The number 14 is running again by then." }] },
        { id: "phone", speech: true, label: "A phone appointment would help.", do: [{ trip: 0, set: { appt: "phone" } }], next: "cook", official: "gp-appointment", say: ["No travel on Friday, so you have {spare} minutes to get ready.", { text: "Charge your phone the night before and write down what you want to ask.", short: "Charge your phone the night before. Write down what you want to ask." }, { if: { ticket: true }, text: "Your £4 ticket is already paid. You can still use it to go into town." }] },
        { id: "keep", speech: true, label: "I'll keep 10:30, thank you.", next: "cook", official: "gp-appointment", say: ["You checked, and nothing was lost by asking.", { if: { surprise: "bus", plan: "bus" }, text: "On Friday you'll need another way there." }] }] },

    cook: { game: { start: ["Plan tonight's tea, and a meal for Friday."], out: ["The shop has no eggs left today."] },
      day: "Thursday", place: "kitchen", evening: true, title: "Two meals to plan", ask: "Tonight's tea and something for Friday. You have {food} in Food.",
      twist: { if: SHOP, title: "The shop is out of eggs", rewindTo: "plan", affects: ["Meals with eggs are off tonight. Everything else is still open."], clue: [{ text: "Look at what's already in the cupboard first. Rice or pasta with tomatoes and onion needs very little from the shop.", short: "Look in the cupboard first. Rice or pasta with tomatoes needs very little." }] },
      choices: [
        { id: "kitchen", kind: "kitchen", label: "Shop and cook in the kitchen", tap: "Shop and cook", cost: "Uses your Food pot", do: [{ if: { portions: { min: 2 } }, mins: 10 }], next: [{ if: { appt: "phone" }, to: "end" }, { to: "go" }], sources: ["food-leftovers", "food-chilling"], say: [
          { if: { portions: { min: 2 } }, text: "Cooking {portions} portions tonight gives you lunch tomorrow and frees up ten minutes before your appointment.", short: "You made {portions} portions. Tomorrow's lunch is done. That frees up ten minutes on Friday." },
          { if: { portions: { max: 1 } }, text: "One fresh meal for tonight. Friday's meal is still to plan." },
          "It cost {paid}, and Food has {food} left."] },
        { id: "cupboard", label: "Pasta and tomatoes from the cupboard", tap: "Pasta and tomatoes", cost: "£0 · 1 meal", do: [{ meals: 1, uses: ["pasta", "toms", "onion"], set: { cooked: "cupboard" } }], next: [{ if: { appt: "phone" }, to: "end" }, { to: "go" }], say: ["Tea for nothing, and {food} stays in Food.", "The pasta, tomatoes and onions are used up. There's rice left for Friday."] }] },

    go: { game: { start: ["Your appointment is at {appt}. Time to go."], out: [{ if: { busOff: true }, text: "The number 14 is cancelled until 11am." }, { if: { busOff: false }, text: "The number 14 is running." }] },
      day: "Friday", place: "door", route: true, compareTo: "travel", title: "Time to go", ask: "Your appointment is at {appt}. How do you get there?", sources: ["travel-help"],
      choices: [
        { id: "ticket", if: { ticket: true, busOff: false }, label: "Get the number 14 with your ticket", tap: "Number 14", cost: "Already paid · 25 minutes", do: [{ trip: 25, route: 400, set: { went: "bus" } }], next: "end", say: ["Your ticket covers it, there and back. You had {spare} minutes to spare."] },
        { id: "bus", if: { ticket: false, busOff: false }, label: "Get the number 14", tap: "Number 14", cost: "£4 return · 25 minutes", do: [{ pay: 400, from: ["travel", "left"], for: "Bus" }, { trip: 25, route: 400, set: { went: "bus" } }], next: "end", say: ["£4 there and back. You had {spare} minutes to spare."] },
        { id: "two-ticket", if: { ticket: true, busOff: true }, label: "Get two other buses with your ticket", tap: "Two other buses", cost: "Already paid · 40 minutes", do: [{ trip: 40, route: 400, set: { went: "two" } }], next: "end", say: ["Tuesday's ticket still works, so the change of plan costs nothing. You had {spare} minutes to spare."] },
        { id: "two", if: { ticket: false, busOff: true }, label: "Get two other buses", tap: "Two other buses", cost: "£4 return · 40 minutes", do: [{ pay: 400, from: ["travel", "left"], for: "Bus" }, { trip: 40, route: 400, set: { went: "two" } }], next: "end", say: ["£4 there and back, with one change. You had {spare} minutes to spare."] },
        { id: "walk", label: "Walk", cost: "£0 · 45 minutes", do: [{ trip: 45, route: 0, set: { went: "walk" } }, { if: { ticket: true }, route: 400 }], next: "end", say: ["Free, and nobody can cancel it. You had {spare} minutes to spare."] },
        { id: "taxi", label: "Get a taxi", tap: "Taxi", cost: "£9 · 10 minutes", do: [{ pay: 900, from: ["travel", "left"], for: "Taxi" }, { trip: 10, route: 900, set: { went: "taxi" } }, { if: { ticket: true }, route: 1300 }], next: "end", say: ["Door to door, with {spare} minutes to spare. You have {left} spare for the weekend."] }] },
  },

  // The calendar page: what is on each day, and what is covered.
  days: [
    { day: "Tuesday", lines: ["Share out {start}. Plan the journey."] },
    { day: "Wednesday", lines: [{ if: { due: { min: 1 }, charged: false }, text: "Service charge due: {due}." }, { if: { charged: "paid" }, text: "Service charge paid." }, { if: { charged: "talk" }, text: "Service charge: asked to talk about it." }] },
    { day: "Thursday", lines: ["Two meals to plan. {meals} of 2 done."] },
    { day: "Friday", lines: [{ if: { appt: "10:30" }, text: "Health centre, 10:30." }, { if: { appt: "11:30" }, text: "Health centre, 11:30." }, { if: { appt: "phone" }, text: "Health centre rings at 10:30." }] },
  ],

  end: { title: "That's your practice week",
    game: { start: ["That was your week. Tap a picture to try it another way."], call: ["Hello, it's the nurse. Is now a good time?", "Yes, thank you.", "10:30, and no travel. You were ready."], kept: ["It's on your noticeboard now."] }, // call: a phone appointment on Friday
    covered: [ // open: not settled yet, so it gets no tick
      { if: { charged: "paid" }, text: "Service charge: paid, with electricity included." }, { if: { charged: "talk" }, open: true, text: "Service charge: {due} still owed. You've asked to talk about it." },
      { if: { meals: { min: 2 } }, text: "Meals: both covered." }, { if: { meals: { max: 1 } }, open: true, text: "Meals: {meals} of 2. There's food in the cupboard for the other." },
      { if: { appt: "phone" }, text: "Appointment: by phone, with no travel." }, { if: { went: "walk" }, text: "Appointment: you walked there." }, { if: { went: ["bus", "two"] }, text: "Appointment: you got there by bus." }, { if: { went: "taxi" }, text: "Appointment: you got there by taxi." },
      "Money left: {left} spare, {charge} for the service charge, {food} for food, {travel} for travel."],
    // The first two that fit are shown.
    learned: [
      { if: { surprise: "bus", ticket: true, went: "two" }, text: "One cancelled bus isn't the end of a plan. There was another way." },
      { if: { appt: ["11:30", "phone"] }, text: "One phone call changed Friday. Places are used to people asking for another time." },
      { if: { portions: { min: 2 } }, text: "Cooking extra on one night takes a job off the next day." },
      { if: { charged: "talk" }, text: "Saying early that a payment is hard gives you more choices." },
      { if: { left: { min: 500 } }, text: "Money kept spare gives you room when something changes." },
      "Moving money from one pot to another is part of budgeting.",
      "A plan can change and still work."] },

  // Takeaways anyone can use, whatever they chose. They never say anything about the practice.
  takeaways: [
    { kind: "backup", title: "My backup plan for getting there", lines: ["Look for another bus, or see how long it takes to walk.", "Still can't get there in time? Ring the number on my letter.", "Ask for a later time, or a phone appointment.", "Keep a little money spare for the week of an appointment."] },
    { kind: "message", title: "A message to change an appointment", lines: ["Hello, my name is ____.", "I have an appointment on ____ at ____.", "I can't get there in time. Is there a later time, or can we do it by phone?", "Thank you."] },
  ],
};

// Practise with a copy of someone's own figures: the amount and the service charge, if they chose to copy them. Nothing else is used.
export const withFigures = (sc, { now, charge }) => ({ ...sc, money: now ?? sc.money, due: charge && !charge.paid ? charge.pence : 0 });

// A support card draft from a takeaway: their own goal if they set one, and one thing to try. Nothing about how they played.
const DRAFTS = { backup: ["Get to my appointment", "Keep a backup plan ready"], message: ["Get to my appointment", "Ring and ask for another time if I need one"] };
export const draftFor = ({ kind, title }, goal = "") => {
  const [want, tryIt] = DRAFTS[kind] ?? ["Cook at home", kind === "shopping" ? "Shop for what's on my list" : `Cook this: ${title}`];
  return { want: goal || want, tryIt, help: "", when: "", from: "week" };
};
