import test from "node:test";
import assert from "node:assert/strict";
import { visitPace } from "./public/visitpace.js";
import { resolveRisk, swapWeeks, timesSwapped, swapProblems } from "./public/swap.js";
import { overdueRisks, otherFocus } from "./public/focus.js";
import { canTarget } from "./public/pagectx.js";
const start = "2026-12-01T13:00:00Z";
const pace = (mins, stage = "focus", target = 90) => visitPace(start, new Date(Date.parse(start)+mins*60000), target, stage);

test("pace reserves closing and review time without creating activity records", () => {
  assert.equal(pace(20).activity,50);
  assert.equal(pace(60).activity,10);
  assert.match(pace(60).hint,/small step/);
  assert.equal(pace(70).activity,0);
  assert.equal(pace(25,"next").activity,0);
  assert.equal(pace(25,"felt").closing,5);
  assert.equal(pace(82).admin,8);
  assert.equal(pace(93).admin,0);
  assert.equal(pace(0,"focus",45).activity,25);
  assert.equal(visitPace("bad",new Date(),90,"focus"),null);
});
test("tenant check-in and worker transcription fields reject AI writes",()=>{
  for(const id of ["well","lv-well"]) assert.equal(canTarget({tag:"TEXTAREA",id}),false);
});
const risks = [{name:"Money and rent",score:7},{name:"Money management",score:6}];
test("ambiguous first words and partial text cannot assign a risk",()=>{
  assert.equal(resolveRisk(risks,"Money (6)"),undefined);
  assert.equal(otherFocus({risks},"money worries").risk,"");
  assert.equal(otherFocus({risks},"my MONEY management plan").risk,"Money management");
  assert.equal(resolveRisk(risks,"Money and rent (8)"),risks[0]);
  assert.equal(resolveRisk([risks[0]],"Money (6)"),risks[0]);
  assert.equal(resolveRisk([risks[0]],"moneybox",true),undefined);
});
test("working on one risk cannot clear another with the same first word",()=>{
  const r={risks,proofs:[],moveIn:"2026-11-01",notes:[{id:"a",date:"2026-12-05",created:"2026-12-05",risks:["Money management (6)"],text:"Practised budgeting."}]};
  assert.deepEqual(overdueRisks(r,"2026-12-08").map(x=>x.name),["Money and rent"]);
  const plan=["Other","Money management","Money and rent"].map((risk,i)=>({risk,week:i+1,title:risk}));
  assert.equal(swapWeeks(plan,1,{risk:"Money and rent"}).movedTo,3);
  assert.equal(timesSwapped([{fromRisk:"Money management"}],"Money and rent"),0);
  assert.deepEqual(swapProblems(risks,plan,plan.slice(0,2),3,["Money management"]).map(x=>x.risk),["Money and rent"]);
});
