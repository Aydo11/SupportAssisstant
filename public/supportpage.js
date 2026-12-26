// The tenants' "Get support" page (/support.html): open to anyone, no tenant data. The list and its rules: supportlinks.js.
import { SEED, NATIONS, SECTIONS, linksFor, nationOf, slug, isUk, isOld, esc, digits, niceDate, copyLink } from "/supportlinks.js";

const $ = (id) => document.getElementById(id), KEY = "supportNation", today = new Date().toISOString().slice(0, 10);
const saved = () => { try { return nationOf(localStorage.getItem(KEY)); } catch { return ""; } }; // storage can be blocked
const remember = (n) => { try { localStorage.setItem(KEY, n); } catch {} };
const say = (words) => { $("say").textContent = ""; setTimeout(() => ($("say").textContent = words), 50); }; // emptied first, so the same words are read out again

const fromLink = nationOf(new URLSearchParams(location.search).get("nation"));
let nation = fromLink || saved(), links = SEED.filter((l) => l.section === "urgent"), state = "loading";
if (fromLink && !saved()) remember(fromLink);

const where = (l) => (isUk(l) ? "All of the UK" : l.nations.join(", ").replace(/, ([^,]+)$/, " and $1"));
const card = (l) => { const of = `<span class="gs-sr">: ${esc(l.publisher)}, ${esc(l.title)}</span>`;
  return `<li class="gs-card"><h3><span>${esc(l.publisher)}</span>${esc(l.title)}</h3>
  <p>${esc(l.about)}</p>
  <div class="gs-do">${l.phone ? `<a class="gs-btn" href="tel:${esc(digits(l.phone))}">Call ${esc(l.phone)}</a>` : ""}${l.text ? `<a class="gs-btn" href="sms:${esc(digits(l.text))}">Text ${esc(l.text)}</a>` : ""}<a class="${l.phone || l.text ? "gs-quiet" : "gs-btn"} gs-open" href="${esc(l.url)}" rel="noopener noreferrer">Open page${of}</a><button type="button" class="gs-quiet" data-copy="${esc(l.url)}"><span data-l>Copy link</span>${of}</button></div>
  <p class="gs-small"><b>${esc(where(l))}</b> · Checked ${niceDate(l.checked)}${isOld(l, today) ? ". This may have changed, so check it on their page." : ""}</p></li>`; };
const was = new Map(), put = (el, html) => { if (was.get(el) !== html) { was.set(el, html); el.innerHTML = html; } }; // unchanged parts stay put, so nobody loses their place

function draw() {
  put($("urgent-list"), linksFor(links, "urgent", nation).map(card).join(""));
  $("pick-why").textContent = nation ? `You see help for ${nation}.` : "Pick one to see the right numbers and links.";
  put($("note"), state === "failed" ? `<div class="gs-note"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg><div><h3>The rest of this page did not load</h3><p>The urgent help above still works.</p><button type="button" class="gs-btn" id="again">Try again</button></div></div>` : state === "loading" ? `<p class="gs-small">Loading more help…</p>` : "");
  const rest = state === "ready" ? SECTIONS.filter(([id]) => id !== "urgent" && links.some((l) => l.section === id && (!nation || l.nations.includes(nation)))) : [];
  $("jump").hidden = !rest.length;
  put($("jump"), `<h2>More help</h2><ul>${rest.map(([id, name]) => `<li><a class="gs-btn" href="#${id}">${esc(name)}</a></li>`).join("")}</ul>`);
  put($("more"), rest.map(([id, name]) => { const list = linksFor(links, id, nation);
    return `<section id="${id}" aria-labelledby="${id}-h" tabindex="-1"><h2 id="${id}-h">${esc(name)}</h2>
      ${id === "energy" ? `<p>Some homes include gas or electric in what you already pay. Not sure? Ask your support worker.</p>` : ""}
      ${list.length ? `<ul class="gs-list">${list.map(card).join("")}</ul>` : ""}${nation ? "" : `<p><a href="#pick">Pick where you live</a> to see ${list.length ? "more" : "this"}.</p>`}</section>`; }).join(""));
  const days = links.map((l) => l.checked).sort(), a = niceDate(days[0]), b = niceDate(days.at(-1));
  $("sources").textContent = `They were last checked ${a === b ? `on ${b}` : `between ${a} and ${b}`}.`;
}

async function load() {
  state = "loading"; draw();
  try {
    const res = await fetch("/api/support-links", { signal: AbortSignal.timeout(10000) }), got = res.ok && (await res.json()).links;
    if (!got?.length) throw new Error("no list");
    links = got; state = "ready";
  } catch { state = "failed"; say("The rest of this page did not load. The urgent help still works."); }
  draw();
  // A link such as /support.html#energy: its section was not there when the page opened.
  if (state === "ready" && location.hash.length > 1) $(location.hash.slice(1))?.scrollIntoView();
}

$("nations").innerHTML = NATIONS.map((n) => `<label class="gs-chip"><input type="radio" name="nation" value="${n}"${n === nation ? " checked" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>${n}</span></label>`).join("");
$("nations").onchange = (e) => {
  nation = e.target.value; remember(nation);
  const u = new URL(location); u.searchParams.set("nation", slug(nation)); history.replaceState(null, "", u); // the address can be shared as it stands
  draw(); say(`Now showing help for ${nation}.`);
};
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-copy]");
  if (c) copyLink(c, c.dataset.copy, say);
  if (e.target.id === "again") { $("main").focus(); load(); }
  if (e.target.closest('a[href="#pick"]')) { e.preventDefault(); $("pick").scrollIntoView({ block: "center" }); $("nations").querySelector("input").focus({ preventScroll: true }); }
});
load();
