import test from "node:test";
import assert from "node:assert/strict";
import { transcriptParts, wireRecap } from "./public/recap.js";

const result = (transcript, isFinal = true) => ({ 0: { transcript }, isFinal });
test("interim corrections never enter the final recap or duplicate an earlier phrase", () => {
  const first = result("We rang the office.");
  const a = transcriptParts([first, result("The fee was fifty", false)]);
  assert.equal(a.final, "We rang the office.");
  assert.equal(a.interim, "The fee was fifty");
  const results = [first, result("The fee was fifteen."), result("Sam paid.")];
  const b = transcriptParts(results, a.cursor);
  assert.equal(b.final, "The fee was fifteen. Sam paid.");
  assert.equal(transcriptParts(results, b.cursor).final, "");
});

function harness(t) {
  globalThis.window = new EventTarget();
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  t.after(() => { window.dispatchEvent(new Event("pagehide")); delete globalThis.window; delete globalThis.MutationObserver; });
  const doc = new EventTarget(), nodes = {};
  nodes["[data-voice-fix]"] = { hidden: true, querySelector: k => (nodes[k] ??= {}) };
  const card = { isConnected: true, dataset: {}, querySelector: k => nodes[k] ??= {} };
  const button = { ownerDocument:doc, closest:()=>card, querySelector:()=>({}), setAttribute(){} };
  const box = Object.assign(new EventTarget(), { value:"Initial words.", focus() { this.focused = true; } });
  let rec;
  class Speech {
    constructor() { rec=this; }
    start() { this.onstart(); }
    stop() { this.onend(); }
    abort() { this.aborted=true; }
  }
  wireRecap(button,box,Speech);
  button.onclick();
  return {box,button,card,doc,nodes,get rec(){return rec;}};
}
test("stopping and restarting appends confirmed speech to existing work", t => {
  const h=harness(t);
  assert.equal(h.rec.continuous,true);
  assert.equal(h.box.readOnly,true);
  h.rec.onresult({results:[result("Draft",false)]});
  assert.equal(h.box.value,"Initial words.");
  h.rec.onresult({results:[result("One.")]});
  h.button.onclick();
  assert.equal(h.box.readOnly,false);
  h.button.onclick();
  h.rec.onresult({results:[result("Two.")]});
  h.button.onclick();
  assert.equal(h.box.value,"Initial words. One. Two.");
});
test("a blocked microphone leaves the worker free to type", t => {
  const h=harness(t);
  h.rec.onerror({error:"not-allowed"});
  assert.match(h.nodes["[data-voice-state]"].textContent,/Try again.*blocked/);
  assert.equal(h.nodes["[data-voice-fix]"].hidden,false); // Try again and Type instead are offered
  h.nodes["[data-voice-type]"].onclick();
  assert.equal(h.box.focused,true);
  assert.equal(h.box.readOnly,false);
  assert.equal(h.box.value,"Initial words.");
});
test("leaving the resident or hiding the tab stops capture and detaches result handlers", t => {
  const h=harness(t);
  window.dispatchEvent(new Event("hashchange"));
  assert.equal(h.rec.aborted,true);
  assert.equal(h.rec.onresult,null);
  h.button.onclick();
  h.doc.hidden=true;
  h.doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(h.rec.aborted,true);
  assert.equal(h.card.dataset.listening,undefined);
});
test("automatic stop after 5 minutes in all leaves an editable draft; pauses count toward it", t => {
  t.mock.timers.enable({apis:["setInterval","setTimeout","Date"]});
  const h=harness(t);
  h.rec.onresult({results:[result("One.")]});
  t.mock.timers.tick(120000);
  h.button.onclick(); // pause
  assert.equal(h.box.readOnly,false);
  assert.match(h.nodes["[data-voice-state]"].textContent,/Paused/);
  h.button.onclick(); // resume: 3 minutes left
  assert.equal(h.nodes["[data-voice-time]"].textContent,"2:00");
  t.mock.timers.tick(179000);
  assert.equal(h.box.readOnly,true);
  t.mock.timers.tick(1000);
  assert.equal(h.box.readOnly,false);
  assert.match(h.nodes["[data-voice-state]"].textContent,/5 minutes is the most/);
  assert.equal(h.box.value,"Initial words. One.");
});
