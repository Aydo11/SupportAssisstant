// The kitchen game (public/myplace/kitchen.js and recipes.js), played through its real rules: the money always adds up, every swap is
// honest, there is always a way to finish, and each recipe card carries its allergens, storage and sources.
import test from "node:test";
import assert from "node:assert/strict";
import { ITEMS } from "./public/flows/meal-week.js";
import { RECIPES, WAYS, PRICE, ALLERGENS, IN_FOOD, STORAGE, recipe, basePicks, choices, used, missing, total, fit, allergens, storage, stepsOf, fill } from "./public/myplace/recipes.js";
import { newKitchen, act, result, spent, toBuy, nothingFits, planFor, checkedLine, realTotal } from "./public/myplace/kitchen.js";
import { beatsFor, worldAt, take, nameOf, SHELVES } from "./public/myplace/kitchen-hands.js";

const ALL = ITEMS.map(([id]) => id), FOODS = [...new Set(RECIPES.flatMap((r) => r.ingredients.flatMap((l) => choices(l).map(([c]) => c)).filter(Boolean)))];
const HAVES = [[], ["rice", "toms", "onion"], ["rice", "toms", "onion", "pasta"], ["bread"], ["beans", "eggs", "soy"], ["spuds"], ["toms", "veg", "carrots"], FOODS, ALL, ["not-a-food"]];
const POTS = [0, 1, 59, 60, 150, 195, 310, 460, 1500, 7000], OUTS = [null, ...ALL];
const ways = (r) => r.ingredients.reduce((a, l) => a.flatMap((w) => choices(l).map(([c]) => ({ ...w, [l.id]: c }))), [{}]);
const each = (fn) => HAVES.forEach((have) => OUTS.forEach((out) => POTS.forEach((pot) => fn({ have, out, pot }))));
const honest = (s, why) => {
  const sum = s.basket.reduce((t, id) => t + (s.shelf ? 0 : PRICE[id]), 0);
  assert.equal(spent(s), sum, why); assert.ok(sum >= 0 && sum <= s.pot, why);
  assert.equal(new Set(s.basket).size, s.basket.length, why); assert.ok(s.basket.every((id) => toBuy(s).includes(id)), why);
};
const cook = (s) => { act(s, "cook"); assert.equal(s.stage, "cook"); act(s, "start"); for (let i = 0; s.stage === "cook"; i++) { assert.ok(i < 40, "cooking ends"); act(s, "step", "0"); act(s, "next"); } assert.equal(s.stage, "home"); };
const checkResult = (s, have) => {
  const o = result(s);
  assert.equal(o.spent, o.basket.reduce((t, b) => t + b.pence, 0)); assert.ok(Number.isInteger(o.spent) && o.spent >= 0 && o.spent <= s.pot);
  assert.ok(have.filter((id) => !["kidney", "tuna"].includes(id)).every((id) => o.have.includes(id)));
  assert.deepEqual(o.takeaway.map((t) => t.kind), ["recipe", "shopping"]); assert.ok(o.takeaway.every((t) => t.title && t.lines.length && t.lines.every((l) => typeof l === "string" && !/undefined|\{|NaN/.test(l))));
  return o;
};

test("from any cupboard, pot and empty shelf in the shop there is a meal to finish, and the money is right all the way", () => {
  each(({ have, out, pot }) => {
    const why = JSON.stringify({ have: have.length, out, pot }), open = RECIPES.filter((r) => planFor(newKitchen({ have, out, pot }), r));
    if (!open.length) {
      const s = newKitchen({ have, out, pot });
      assert.ok(nothingFits(s) && act(s, "shelf"), why); honest(s, why); cook(s); assert.equal(checkResult(s, have).spent, 0);
    }
    for (const r of open) {
      const s = newKitchen({ have, out, pot });
      assert.ok(act(s, "meal", r.id), why); honest(s, why);
      act(s, "all"); honest(s, why);
      if (toBuy(s).some((id) => !s.basket.includes(id))) { assert.ok(act(s, "fit"), why); honest(s, why); act(s, "all"); honest(s, why); }
      assert.ok(!s.basket.includes(out), why);
      cook(s); const o = checkResult(s, have); assert.equal(o.recipeId, r.id); assert.equal(o.portions, r.portions);
    }
    const h = newKitchen({ have, out, pot }); act(h, "help"); const o = result(h); // asking for help is always there, and costs nothing
    assert.deepEqual([o.spent, o.recipeId, o.basket], [0, null, []]); assert.ok(o.takeaway[0].lines.length);
  });
});

test("the pot is made safe, and a meal that cannot be made cannot be chosen", () => {
  for (const pot of [-5, NaN, undefined, "x", 99.9]) { const s = newKitchen({ pot, have: [] }); assert.ok(Number.isInteger(s.pot) && s.pot >= 0); }
  const s = newKitchen({ pot: 100, have: [] });
  assert.equal(act(s, "meal", "jacket"), undefined); assert.equal(s.stage, "cupboard"); assert.equal(act(s, "meal", "nope"), undefined);
  assert.equal(act(newKitchen({ pot: 9000, have: [] }), "shelf"), undefined);
});

test("every swap changes the shop by exactly the price difference, and the meal can still be cooked", () => {
  for (const r of RECIPES) for (const have of HAVES) for (const full of [false, true]) for (const from of ways(r)) for (const l of r.ingredients) for (const [to] of choices(l)) {
    const s = newKitchen({ pot: 7000, have }); act(s, "meal", r.id); s.picks = { ...from }; if (full) act(s, "all");
    const need = total(toBuy(s)), paid = spent(s), old = from[l.id], cost = (id) => (id && !have.includes(id) ? PRICE[id] : 0);
    assert.ok(act(s, "swap", `${l.id}:${to ?? ""}`)); honest(s);
    assert.equal(total(toBuy(s)) - need, cost(to) - cost(old)); if (full && (cost(old) || !cost(to))) assert.equal(spent(s) - paid, cost(to) - cost(old));
    assert.equal(new Set(used(s.picks)).size, used(s.picks).length, "no food twice");
    act(s, "all"); cook(s); checkResult(s, have);
  }
});

test("a swap, an add or a whole shop that is over the pot is refused and changes nothing", () => {
  const s = newKitchen({ pot: 195, have: [] }); act(s, "meal", "beans-toast"); act(s, "all"); assert.equal(spent(s), 195);
  const before = JSON.stringify(s); assert.match(act(s, "swap", "bread:wraps"), /£0\.25 more/); assert.equal(JSON.stringify(s), before);
  assert.match(act(s, "swap", "beans:tuna"), /£0\.20 less/); assert.equal(spent(s), 175);
  assert.equal(act(s, "swap", "beans:rice"), undefined); assert.equal(act(s, "add", "cheese"), undefined);
  const t = newKitchen({ pot: 500, have: [], out: "bread" }); act(t, "meal", "beans-toast"); assert.equal(t.open, "bread"); assert.equal(act(t, "add", "bread"), undefined); assert.match(act(t, "all"), /no bread today/); assert.match(act(t, "cook"), /Still to sort/);
  assert.ok(act(t, "swap", "bread:wraps")); act(t, "all"); assert.equal(spent(t), 220);
});

test("allergens cover every food, use the official names, and follow the swaps", () => {
  assert.equal(ALLERGENS.length, 14);
  for (const id of FOODS) { assert.ok(IN_FOOD[id], `${id} has an allergen line`); [...IN_FOOD[id].has, ...IN_FOOD[id].some].forEach((a) => assert.ok(ALLERGENS.includes(a), a)); }
  const must = { bread: "cereals containing gluten", wraps: "cereals containing gluten", pasta: "cereals containing gluten", tuna: "fish", cheese: "milk" };
  for (const r of RECIPES) for (const picks of ways(r)) {
    const { has, some } = allergens(picks), names = has.map(([a]) => a);
    for (const id of used(picks)) { IN_FOOD[id].has.forEach((a) => assert.ok(has.find(([x]) => x === a)[1].includes(id))); IN_FOOD[id].some.forEach((a) => assert.ok(names.includes(a) || some.includes(a))); if (must[id]) assert.ok(names.includes(must[id])); }
    has.forEach(([, ids]) => assert.ok(ids.every((id) => used(picks).includes(id))));
  }
  for (const r of RECIPES.filter((x) => x.vegan)) assert.ok(r.ingredients.flatMap((l) => choices(l).map(([c]) => c)).every((id) => !["tuna", "cheese", "eggs", "mince"].includes(id)));
  assert.ok(RECIPES.some((r) => r.vegan));
});

test("every recipe is whole: portions, equipment, steps, storage, sources, and no claim that a person signed it off", () => {
  const OK = ["food-leftovers", "food-chilling", "food-cooking", "food-allergens", "food-rice"];
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  for (const [w] of WAYS.slice(1)) assert.ok(RECIPES.some((r) => r.fits.includes(w)), w);
  for (const r of RECIPES) {
    assert.ok(r.portions >= 1 && r.minutes > 0 && r.equipment.length && STORAGE[r.storage]); assert.ok(r.sources.length && r.sources.every((x) => OK.includes(x)));
    assert.deepEqual(r.review, { factsChecked: "2026-12-26", signedOffBy: "" }); assert.equal(checkedLine(r), "Food safety facts checked against official guidance on 26 December 2026");
    for (const picks of ways(r)) {
      const st = stepsOf(r, picks), kept = storage(r, picks);
      assert.ok(st.length >= 4); assert.ok(kept.length >= 4 && kept.every(([w, src]) => w && OK.includes(src)));
      assert.equal(kept.some(([w, src]) => /24 hours/.test(w) && src === "food-rice"), used(picks).includes("rice")); assert.equal(kept.some(([w]) => /2 days, or freeze/.test(w)), !used(picks).includes("rice")); assert.ok(kept.every(([, src]) => r.sources.includes(src)) && st.every((x) => !x.source || r.sources.includes(x.source))); assert.equal(kept.some(([w]) => /half of the tin/.test(w)), r.spare ? used(picks).includes(r.spare) : false);
      for (const x of st) { assert.ok(x.wrong.length >= 1 && x.wrong.length <= 2); [x.pick, x.do, x.why, ...x.wrong.flat()].forEach((t) => assert.doesNotMatch(fill(t, picks), /\{|undefined/)); if (x.source) assert.ok(OK.includes(x.source)); assert.ok(!x.timer || x.timer > 0); }
      // No step talks about a food that was left out.
      for (const l of r.ingredients) if (!picks[l.id]) st.forEach((x) => assert.ok(!`${x.pick}${x.do}${x.why}${x.wrong.flat().join("")}`.includes(`{${l.id}}`), `${r.id} ${l.id}`));
    }
  }
});

test("a wrong step costs nothing, back undoes, and the list view has the same steps", () => {
  const s = newKitchen({ pot: 1000, have: ["rice", "toms", "onion"] }); act(s, "meal", "bean-rice"); act(s, "all"); act(s, "cook"); act(s, "start");
  assert.match(act(s, "step", "1"), /Chop first/); assert.equal(s.at, 0); assert.equal(s.done, false); assert.equal(act(s, "step", "9"), undefined); assert.equal(act(s, "next"), undefined);
  act(s, "step", "0"); act(s, "next"); assert.equal(s.at, 1); act(s, "back"); assert.deepEqual([s.at, s.done], [0, true]); act(s, "back"); act(s, "back"); assert.equal(s.at, -1); act(s, "back"); assert.equal(s.stage, "shop"); assert.equal(spent(s), 60);
  act(s, "cook"); act(s, "plain", "1"); assert.ok(act(s, "cooked")); const o = result(s);
  stepsOf(recipe("bean-rice"), basePicks(recipe("bean-rice"))).forEach((x, i) => assert.ok(o.takeaway[0].lines.includes(`${i + 1}. ${fill(x.do, s.picks)}`)));
  assert.ok(!o.have.includes("kidney") && o.have.includes("rice")); assert.deepEqual(missing(s.picks, o.have), ["kidney"]);
});

test("real prices are the person's own: added up apart from the game, bad ones left out", () => {
  const s = newKitchen({ pot: 1000, have: ["rice"] }); act(s, "meal", "bean-rice"); act(s, "all"); cook(s);
  s.prices = { rice: "1.20", toms: "£0.45", onion: "lots" }; assert.equal(realTotal(s), 165); act(s, "got", "rice"); assert.equal(realTotal(s), 45);
  const o = result(s), shop = o.takeaway[1].lines; assert.ok(!shop.some((l) => /^Bag of rice/.test(l))); assert.ok(shop.some((l) => /tomatoes.*: £0\.45$/.test(l))); assert.ok(shop.some((l) => /typed in: £0\.45/.test(l))); assert.equal(o.spent, 220);
  ["toms", "kidney", "onion"].forEach((id) => act(s, "got", id)); assert.match(result(s).takeaway[1].lines[0], /Nothing to buy/);
});

// ---------- Played by hand ----------
const line = (t, why) => { assert.ok(t && !/undefined|null|NaN|[{}!]/.test(t), `${why}: ${t}`); assert.ok(t.split(/\s+/).length <= 12, `12 words or fewer: ${t}`); };
const cooking = (r, picks, at = 0) => Object.assign(newKitchen({ pot: 7000 }), { rid: r.id, picks, stage: "cook", at });

test("by hand: every step of every version of a meal can be done, in a few taps, with one short line each", () => {
  for (const r of RECIPES) for (const picks of ways(r)) {
    const s = cooking(r, picks), n = stepsOf(r, picks).length;
    for (let at = 0; at < n; at++) {
      const beats = beatsFor(s, at); assert.ok(beats.length, r.id);
      beats.forEach((b, k) => {
        const why = `${r.id} ${at}.${k}`; line(b.say, why); [...Object.values(b.no), ...Object.values(b.off)].forEach((t) => line(fill(t, picks), why));
        if (b.do === "carry") { assert.ok(b.tray.includes(b.item) || b.item === "tub" || (b.set === "open" && b.item === `tin:${worldAt(s, at, k).tin}`), why); assert.ok(b.to, why); line(nameOf(b.item), why); line(nameOf(b.to), why); }
        else if (b.do !== "wait") assert.ok(b.on && b.n >= 1 && b.n <= 6, why);
        assert.ok(!Object.keys(b.no).some((x) => x === (b.item ?? b.on)), `${why}: the right thing is never called wrong`);
        if (b.src) assert.ok(r.sources.includes(b.src), `${why}: ${b.src}`);
        assert.ok(Object.values(worldAt(s, at, k)).every((v) => v !== undefined && !Number.isNaN(v)), why);
      });
    }
    // Going back is looking earlier: the kitchen at any point depends only on where you are.
    assert.deepEqual(worldAt(s, 0, 0), beatsFor(s, 0)[0].start ?? {});
  }
});

test("by hand: each step that has a food fact shows it, and what is said about storing matches the recipe card", () => {
  for (const r of RECIPES) for (const picks of ways(r)) {
    const s = cooking(r, picks);
    stepsOf(r, picks).forEach((st, at) => { if (st.source) assert.ok(beatsFor(s, at).some((b) => b.src === st.source), `${r.id} ${at}`); });
    const said = stepsOf(r, picks).flatMap((_, at) => beatsFor(s, at)).map((b) => b.say).join(" ");
    if (r.id === "bean-rice") { assert.equal(/within 1 hour\./.test(said) && /within 24 hours/.test(said), picks.rice === "rice"); if (picks.rice !== "rice") assert.match(said, /within 1 to 2 hours.*within 2 days/s); }
  }
});

test("by hand: taking food off the shelf follows the same rules as the list, and the shop can always be finished", () => {
  assert.deepEqual([...SHELVES].sort(), [...ALL].sort());
  each(({ have, out, pot }) => {
    for (const r of RECIPES) {
      const s = newKitchen({ have, out, pot }); if (!planFor(s, r)) continue;
      act(s, "meal", r.id);
      for (const id of SHELVES) { const was = structuredClone(s), [t, went] = take(s, id); line(t, id); honest(s, id); assert.ok(!s.basket.includes(out) || have.includes(out)); if (!went && !have.includes(id)) assert.deepEqual([s.picks, s.basket], [was.picks, was.basket], `${id} changed nothing`); }
      // Whatever was picked up, putting it down and taking the plan's foods gets to the till.
      [...s.basket].forEach((id) => act(s, "remove", id)); act(s, "fit"); toBuy(s).filter((id) => !s.basket.includes(id)).forEach((id) => take(s, id));
      assert.ok(toBuy(s).every((id) => s.basket.includes(id)), JSON.stringify({ r: r.id, out, pot, picks: s.picks })); honest(s, r.id); assert.ok(act(s, "cook")); assert.equal(s.stage, "cook");
    }
  });
});
