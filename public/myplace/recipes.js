// The recipe library for the kitchen game, as plain data, and the sums on it. No DOM: kitchen.js draws, kitchen.test.js checks.
// Ingredients and made-up prices are the ones in flows/meal-week.js, so there is one price list.
// Food safety lines come only from the official pages named beside them, opened on 2026-12-26. No person has signed the recipes off.
import { ITEMS } from "../flows/meal-week.js";

export const PRICE = Object.fromEntries(ITEMS.map(([id, , p]) => [id, p]));
export const NAME = Object.fromEntries(ITEMS.map(([id, n]) => [id, n]));
// How a thing is said in a sentence.
export const SAY = { bread: "bread", beans: "beans", pasta: "pasta", toms: "tinned tomatoes", rice: "rice", eggs: "eggs", spuds: "potato", onion: "onion", veg: "frozen veg",
  cheese: "cheese", lentils: "lentils", carrots: "carrots", stock: "stock cube", kidney: "kidney beans", mince: "mince", tuna: "tuna", wraps: "wraps", noodles: "noodles", soy: "soy sauce" };

// The 14 allergens food businesses must tell people about, in the page's own words (updated 7 August 2026):
// https://www.gov.uk/government/publications/food-allergy-and-intolerance-advice-for-consumers/food-allergy-and-intolerance-advice-for-consumers
export const ALLERGENS = ["celery", "cereals containing gluten", "crustaceans", "eggs", "fish", "lupin", "milk", "molluscs", "mustard", "peanuts", "sesame", "soybeans", "sulphur dioxide and sulphites", "tree nuts"];
// has: what the food is made from. some: what some brands add, so the card says to look for it. A food a recipe can use must have a line.
export const IN_FOOD = {
  bread: { has: ["cereals containing gluten"], some: ["soybeans", "milk", "sesame"] }, wraps: { has: ["cereals containing gluten"], some: ["soybeans", "milk"] },
  beans: { has: [], some: [] }, kidney: { has: [], some: [] }, toms: { has: [], some: [] }, rice: { has: [], some: [] }, spuds: { has: [], some: [] }, onion: { has: [], some: [] }, carrots: { has: [], some: [] },
  veg: { has: [], some: ["celery"] }, pasta: { has: ["cereals containing gluten"], some: ["eggs"] }, tuna: { has: ["fish"], some: ["soybeans", "mustard"] }, cheese: { has: ["milk"], some: [] },
};

// Storage lines: [words, source id in /api/support-links]. The Scottish row (id-scotland) is shown beside it where there is one. Where the two agencies differ the stricter one is used.
export const STORAGE = {
  cooked: [
    // FSA, How to chill, freeze and defrost food safely: "cool cooked food at room temperature and place in the fridge within one to two hours"; smaller portions cool faster.
    // https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely
    // FSS, Cooking food safely: the same ("ideally within 1 to 2 hours"). https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/cooking
    ["Put leftovers in small tubs so they cool fast. Get them in the fridge within 1 to 2 hours.", "food-chilling"],
    // FSA, Cooking your food, 7.1: "Eat leftovers within 48 hours or freeze them". FSS, Cooking food safely: "do not keep them for longer than 2 days".
    // https://www.gov.uk/government/publications/cooking-your-food/cooking-your-food
    ["Eat them within 2 days, or freeze them.", "food-leftovers"],
    // FSA, Cooking your food, 7.2: "only ever reheat once", "steaming hot throughout". FSS, Cooking food safely: the same.
    ["Reheat them once only, until steaming hot all the way through.", "food-leftovers"],
  ],
  rice: [
    // FSA, Home food fact checker (updated 21 August 2026): "chill it as quickly as possible, ideally within one hour"; do not leave rice in the pan to cool.
    // https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker
    // FSS, Food storage, Rice: the same. https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/food-storage
    ["This has rice in it, so be quicker. Take it out of the pan to cool. Get it in the fridge within 1 hour.", "food-rice"],
    // FSA, Home food fact checker: "no more than one day". FSS, Food storage and Cooking food safely: not "longer than 24 hours".
    ["Eat it within 24 hours.", "food-rice"],
    // FSA, Home food fact checker, and FSS, Food storage: never reheat rice more than once, steaming hot all the way through.
    ["Reheat it once only, until steaming hot all the way through.", "food-rice"],
  ],
  tin: [
    // FSA, How to chill..., and FSS, Food storage: do not keep food in an opened tin; put it in a covered container in the fridge; follow the label.
    // 2 days: FSS, Food storage, for food that goes off quickly and has no storage words on its label. FSA gives no number, so the stricter page is used.
    ["Put the other half of the tin in a tub with a lid, in the fridge. Go by the label. If it does not say, eat it within 2 days.", "food-chilling"],
  ],
  // FSA, How to chill..., and FSS, Cooking food safely: fridge between 0 and 5°C.
  fridge: [["Keep your fridge between 0 and 5°C.", "food-chilling"]],
};

const review = { factsChecked: "2026-12-26", signedOffBy: "" };
const sources = ["food-cooking", "food-chilling", "food-leftovers", "food-allergens"];
const HOT = "It should be steaming hot in the middle, not just at the edge."; // FSA, Cooking your food, 1 and 2; FSS, Cooking food safely
const HOT_FRIDGE = ["Put the hot pan in the fridge", "A hot pan warms up everything in the fridge. A small tub on the side cools fast.", "pan"]; // FSA, How to chill...: "Don't place hot or warm food in your fridge"
const TIN_WRONG = ["Heat it up in the tin", "Metal can spark in a microwave. Tip the food into a bowl first.", "tin"];
const spareBeans = { pick: "Save the other half of the {beans}", art: "tub", with: ["beans"], item: "beans", do: "Tip the spare {beans} into a tub with a lid. Put it in the fridge.", why: "That is half of another meal already sorted.", source: "food-chilling",
  wrong: [["Put the open tin in the fridge", "The tin can get into the food once it is open. A tub with a lid keeps it good.", "tin"]] };

// The ways a person can narrow the meals down. A recipe lists the ones it fits.
export const WAYS = [["any", "Any of them"], ["microwave", "Microwave only"], ["onepan", "One pan"], ["ten", "10 minutes"], ["easy", "I don't feel up to much cooking today"]];
// ingredients: id is the line; swaps are [id, amount]; optional can be left out. steps: {id} is filled with what the player picked for that line.
// A step shows only if: line (that line is not left out), item (that food is in the meal), unless (that food is not in the meal).
// wrong: [what they might tap, a kind reason, picture].
export const RECIPES = [
  { id: "beans-toast", name: "Beans on toast", portions: 1, minutes: 10, vegan: false, fits: ["ten", "easy"], kit: "Microwave and toaster", equipment: ["Microwave", "Toaster or grill", "Bowl", "Plate", "Tub with a lid"],
    ingredients: [{ id: "bread", amount: "2 slices", swaps: [["wraps", "1 wrap"]] }, { id: "beans", amount: "half a tin", swaps: [["tuna", "1 tin, drained"]] }],
    storage: "cooked", spare: "beans", sources, review,
    steps: [
      { pick: "Tip the {beans} into a bowl", art: "bowl", with: ["beans"], do: "Tip the {beans} into a microwave bowl. Put a plate on top, a bit loose.", why: "A loose cover stops splashes and still lets steam out.",
        wrong: [TIN_WRONG, ["Do the {bread} first", "It would go cold while you wait. Start with the job that takes longest.", "toast"]] },
      { pick: "Heat, stir, heat again", art: "microwave", with: ["beans"], timer: 2, do: "Heat for 1 minute. Stir. Heat for 1 more minute.", why: `Microwaves leave cold spots. A stir halfway fixes that. ${HOT}`, source: "food-cooking",
        wrong: [["Heat it without a stir", "Microwaves heat in patches, so the middle can stay cold. Stop halfway and stir.", "bowl"]] },
      { pick: "Toast the {bread}", art: "toast", with: ["bread"], do: "Toast the {bread}, or warm it under the grill. The {beans} can stand while you do.", why: "Now both are hot at the same time.",
        wrong: [["Heat the {beans} for 5 more minutes", "They are hot already. More time would dry them out.", "microwave"]] },
      { pick: "Check the middle, then serve", art: "serve", with: ["beans"], do: "Look for steam in the middle of the {beans}. Then spoon them on top.", why: HOT, source: "food-cooking",
        wrong: [["Check just the edge, then serve", "The edge gets hot first. The middle tells you if it is ready.", "bowl"]] },
      spareBeans ] },
  { id: "jacket", name: "Jacket potato", portions: 1, minutes: 15, vegan: false, fits: ["microwave", "easy"], kit: "Microwave only", equipment: ["Microwave", "Fork", "Knife", "Bowl", "Plate", "Tub with a lid"],
    ingredients: [{ id: "spuds", amount: "1 large", swaps: [] }, { id: "beans", amount: "half a tin", swaps: [["tuna", "1 tin, drained"]] }, { id: "cheese", amount: "a small handful, grated", swaps: [], optional: true }],
    storage: "cooked", spare: "beans", sources, review,
    steps: [
      { pick: "Wash and prick the {spuds}", art: "prick", with: ["spuds"], do: "Wash the {spuds}. Prick it all over with a fork.", why: "Steam needs a way out, or it can burst.",
        wrong: [["Wrap it in foil", "Foil is metal, so it can spark in a microwave. It needs no wrapping.", "tin"], ["Put it straight in", "Steam builds up inside and it can burst. Prick it first.", "microwave"]] },
      { pick: "Microwave the {spuds}", art: "microwave", with: ["spuds"], timer: 5, do: "Put it on a plate. Cook on high for 5 minutes.", why: "The {spuds} takes longest, so it goes first.",
        wrong: [["Heat the {beans} first", "They would go cold while the {spuds} cooks. Start with the slowest job.", "bowl"]] },
      { pick: "Turn it over and cook more", art: "microwave", with: ["spuds"], timer: 4, do: "Use a cloth, it is hot. Turn it over. Cook for 3 to 5 more minutes.", why: "It is ready when a knife slides in easily, right to the middle.",
        wrong: [["Cut it open now", "The middle is still hard. A few more minutes will do it.", "chop"]] },
      { pick: "Heat the {beans}", art: "microwave", with: ["beans"], timer: 2, do: "Put the {beans} in a bowl with a loose cover. Heat for 2 minutes. Stir halfway.", why: `The {spuds} stays hot in its skin while you do this. ${HOT}`, source: "food-cooking", wrong: [TIN_WRONG] },
      { pick: "Cut it open and fill it", art: "serve", with: ["beans"], do: "Cut a cross in the top and squeeze it open. Spoon in the {beans}.", why: "Opening it lets the steam out, so it goes fluffy.",
        wrong: [["Mash it all in a bowl", "You can if you like. But the skin works as a bowl, so there is less to wash up.", "bowl"]] },
      { pick: "Add the {cheese}", art: "serve", with: ["beans", "cheese"], line: "cheese", do: "Put the {cheese} on last.", why: "The heat melts it, so you do not need the grill.", wrong: [["Microwave it all again", "No need. It is hot enough to melt the {cheese}.", "microwave"]] },
      spareBeans ] },
  { id: "bean-rice", name: "Tomato rice and beans", portions: 2, minutes: 30, vegan: true, fits: ["onepan"], kit: "One pan on the hob", equipment: ["Hob", "1 big pan", "Sieve", "Knife", "Chopping board", "Tub with a lid"],
    ingredients: [{ id: "rice", amount: "150g, just over half a mug", swaps: [["pasta", "150g, about 1 and a half mugs"]] }, { id: "toms", amount: "1 tin", swaps: [["veg", "1 mug"]] },
      { id: "kidney", amount: "1 tin, drained", swaps: [["beans", "1 tin"]], optional: true }, { id: "onion", amount: "1, chopped", swaps: [["carrots", "1, cut small"]], optional: true }],
    storage: "cooked", sources: [...sources, "food-rice"], review,
    steps: [
      { pick: "Chop the {onion}", art: "chop", with: ["onion"], line: "onion", do: "Cut the {onion} into small bits. Tuck your fingertips in, away from the knife.", why: "Small bits cook faster, and all at the same time.",
        wrong: [["Put the hob on first", "Chop first. Then nothing burns while you are busy.", "pan"]] },
      { pick: "Boil the {rice}", art: "boil", with: ["rice"], timer: 10, do: "Boil a big pan of water. Add the {rice}. Cook for the time on the pack, about 10 minutes.", why: "Lots of water stops it sticking.",
        wrong: [["Cook the {rice} in the {toms}", "The {rice} would soak up the sauce and stay hard. Cook it in water first.", "tin"]] },
      { pick: "Turn the hob off, then drain", art: "drain", with: ["rice"], do: "Turn the hob off. Pour the pan slowly into a sieve in the sink. Keep the {rice} in the sieve.", why: "Pour away from you, because steam burns.",
        wrong: [["Drain it with the hob still on", "Turn it off first. Then there is one less hot thing to think about.", "pan"]] },
      { pick: "Soften the {onion}", art: "pan", with: ["onion"], line: "onion", timer: 5, do: "Put the {onion} in the same pan with a splash of water. Cook on medium for 5 minutes. Stir now and then.", why: "Going slowly makes it soft and sweet. Water works if you have no oil.",
        wrong: [["Turn the hob up to high", "It would burn outside before it goes soft inside. Medium gives you time.", "pan"]] },
      // Frozen veg can stand in for the tomatoes. FSA, Cooking your food, 6, and FSS, Cooking food safely: frozen vegetables must be cooked before you eat them.
      { pick: "Heat the rest, then add the {rice}", art: "pan", with: ["toms", "kidney", "rice"], timer: 5, do: "Put everything else in the pan. Heat for 5 minutes and stir, until it bubbles. Then stir in the {rice} until that is hot too.", why: `One pan means less washing up. ${HOT}`, source: "food-cooking",
        wrong: [["Mix it all up cold", "It needs heating right through. Look for steam and bubbles in the middle.", "bowl"]] },
      { pick: "Put one portion away, fast", art: "tub", with: ["rice", "toms"], item: "rice", do: "Serve one portion. Put the other in a flat tub to cool. Get it in the fridge within 1 hour.", why: "Cooked rice needs extra care. Eat it within 24 hours, so have it for lunch tomorrow.", source: "food-rice",
        // FSA, Home food fact checker: "It's not the reheating that causes the problem, but the way the rice has been stored".
        wrong: [["Leave it in the pan until morning", "Rice left out can make you ill, even if you heat it up again. Cool it fast instead.", "pan"], HOT_FRIDGE] },
      { pick: "Put one portion away", art: "tub", with: ["rice", "toms"], unless: "rice", do: "Serve one portion. Put the other in a tub to cool. Get it in the fridge within 1 to 2 hours.", why: "That is lunch for tomorrow.", source: "food-chilling",
        wrong: [["Leave it in the pan until morning", "Cooked food left out in a warm room can make you ill. Cool it, then get it in the fridge.", "pan"], HOT_FRIDGE] } ] },
];

export const recipe = (id) => RECIPES.find((r) => r.id === id);
// What the player starts with: each line as written.
export const basePicks = (r) => Object.fromEntries(r.ingredients.map((l) => [l.id, l.id]));
// Every choice for a line: [id, amount]; null = leave it out.
export const choices = (l) => [[l.id, l.amount], ...l.swaps, ...(l.optional ? [[null, ""]] : [])];
export const used = (picks) => Object.values(picks).filter(Boolean);
export const missing = (picks, have) => used(picks).filter((id) => !have.includes(id));
export const total = (ids) => ids.reduce((t, id) => t + PRICE[id], 0);
// The way to make it with this money and what the shop has today that changes the fewest things: { picks, cost }, or null.
export function fit(r, have, out, pot) {
  const all = r.ingredients.reduce((ways, l) => ways.flatMap((w) => choices(l).filter(([c]) => !c || have.includes(c) || c !== out).map(([c]) => ({ ...w, [l.id]: c }))), [{}]);
  const changes = (p) => Object.entries(p).filter(([line, id]) => id !== line).length;
  return all.map((picks) => ({ picks, cost: total(missing(picks, have)) })).filter((w) => w.cost <= pot).sort((a, b) => changes(a.picks) - changes(b.picks) || a.cost - b.cost)[0] ?? null;
}
// Allergens in what they picked: { has: [[allergen, [foods]]], some: [allergen] }. "some" leaves out any already listed.
export function allergens(picks) {
  const ids = used(picks), who = (a) => ids.filter((id) => IN_FOOD[id].has.includes(a));
  return { has: ALLERGENS.filter((a) => who(a).length).map((a) => [a, who(a)]), some: ALLERGENS.filter((a) => !who(a).length && ids.some((id) => IN_FOOD[id].some.includes(a))) };
}
export function storage(r, picks) {
  const ids = used(picks);
  return [...(ids.includes("rice") ? STORAGE.rice : STORAGE[r.storage]), ...(r.spare && ids.includes(r.spare) ? STORAGE.tin : []), ...STORAGE.fridge];
}
export const fill = (t, picks) => t.replace(/\{(\w+)\}/g, (_, line) => SAY[picks[line] ?? line]);
export const stepsOf = (r, picks) => r.steps.filter((s) => (!s.line || picks[s.line]) && (!s.item || used(picks).includes(s.item)) && (!s.unless || !used(picks).includes(s.unless)));
export const leftovers = (r) => (r.portions > 1 ? "Cooking two portions tonight gives you lunch tomorrow." : "One portion for tonight, so there is no cooked food to store.");
