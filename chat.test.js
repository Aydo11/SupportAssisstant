// Staff chats (chat.js, docs/access-levels.md "Chats"): the rules, then the real server signed in as several people.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createChat, changeMembers, leaveChat, postMessage, editMessage, deleteMessage, shareFor, cannotSee, mentionsIn, EDIT_MS } from "./chat.js";
import { sensitive, kindsIn, hideSensitive } from "./public/chatcheck.js";

const staff = [{ name: "Ann", role: "manager", manager: "" }, { name: "Jo", role: "worker", manager: "Ann" }, { name: "Kay", role: "worker", manager: "Ann" },
  { name: "Bo", role: "manager", manager: "" }, { name: "Tom", role: "worker", manager: "Bo" }, { name: "Ada", role: "admin", manager: "" }, { name: "Rho", role: "rsl", manager: "" }];
const who = (name) => ({ name, role: staff.find((s) => s.name === name).role });

test("membership: managers make groups from their own team, admins from anyone, workers only one-to-ones; anyone can leave", () => {
  const chats = [], logs = [];
  assert.throws(() => createChat(chats, logs, staff, who("Jo"), { name: "x", members: ["Kay"] }), /Only a manager, auditor or admin/);
  assert.throws(() => createChat(chats, logs, staff, who("Ann"), { name: "x", members: ["Tom"] }), /Tom is not in your team/);
  const team = createChat(chats, logs, staff, who("Ann"), { name: "Harbour Row team", members: ["Jo", "Kay"] });
  assert.deepEqual(team.members, ["Ann", "Jo", "Kay"]);
  const all = createChat(chats, logs, staff, who("Ada"), { name: "Managers", members: ["Ann", "Bo"] });
  assert.deepEqual(all.members, ["Ada", "Ann", "Bo"]);
  const dm = createChat(chats, logs, staff, who("Jo"), { kind: "direct", with: "Tom" });
  assert.equal(createChat(chats, logs, staff, who("Tom"), { kind: "direct", with: "Jo" }), dm); // one per pair
  assert.throws(() => changeMembers(dm, logs, staff, who("Ada"), { add: ["Kay"] }), /one-to-one/);
  assert.throws(() => changeMembers(team, logs, staff, who("Jo"), { add: ["Kay"] }), /Only an admin/);
  assert.throws(() => changeMembers(team, logs, staff, who("Bo"), { add: ["Tom"] }), /manager in this chat/); // Bo is not in it
  assert.throws(() => changeMembers(team, logs, staff, who("Ann"), { add: ["Tom"] }), /not in your team/);
  changeMembers(team, logs, staff, who("Ann"), { remove: ["Kay"] });
  changeMembers(all, logs, staff, who("Ada"), { add: ["Tom"] }); // admins manage any group
  assert.deepEqual(team.members, ["Ann", "Jo"]);
  leaveChat(team, logs, who("Jo"));
  assert.deepEqual(team.members, ["Ann"]);
  assert.throws(() => leaveChat(team, logs, who("Jo")), /Only members/);
  assert.deepEqual(logs.map((e) => e.what), ["Created the chat with Ann, Jo, Kay", "Created the chat with Ada, Ann, Bo", "Started a one-to-one chat", "Removed Kay", "Added Tom", "Left the chat"]);
});

test("posting: members only; @mentions; edit within 5 minutes; delete shows removed and keeps the words in the audit log", () => {
  const chats = [], logs = [], msgs = [];
  const c = createChat(chats, logs, staff, who("Ann"), { name: "Team", members: ["Jo", "Kay"] });
  assert.throws(() => postMessage(msgs, c, who("Tom"), { text: "hi" }), /Only members/);
  assert.throws(() => postMessage(msgs, c, who("Ada"), { text: "hi" }), /Only members/); // admins read no messages unless they are in the chat
  const m = postMessage(msgs, c, who("Jo"), { text: "Thanks @kay and @Ann, see you at 2" });
  assert.deepEqual(m.mentions, ["Ann", "Kay"]);
  assert.deepEqual(mentionsIn("@Tom hi", c.members), []); // not a member: no mention
  assert.throws(() => editMessage(msgs, logs, c, who("Kay"), { msg: m.id, text: "x" }), /your own/);
  editMessage(msgs, logs, c, who("Jo"), { msg: m.id, text: "See you at 3" });
  assert.equal(m.text, "See you at 3");
  assert.equal(m.edits.length, 1);
  assert.throws(() => editMessage(msgs, logs, c, who("Jo"), { msg: m.id, text: "4" }, Date.now() + EDIT_MS + 1000), /first 5 minutes/);
  assert.throws(() => deleteMessage(msgs, logs, c, who("Kay"), { msg: m.id }), /your own/);
  deleteMessage(msgs, logs, c, who("Jo"), { msg: m.id });
  assert.equal(m.text, "");
  assert.ok(m.removedAt);
  assert.deepEqual(logs.slice(-2).map((e) => [e.what, e.before]), [["Edited a message", "Thanks @kay and @Ann, see you at 2"], ["Deleted a message", "See you at 3"]]);
});

test("the sensitive-data warning: passwords, bank cards, bank details and NI numbers, not ordinary numbers", () => {
  assert.deepEqual(kindsIn("Her password is Sunny2024!"), ["a password"]);
  assert.deepEqual(kindsIn("card 4111 1111 1111 1111 exp 12/29"), ["a bank card number"]);
  assert.deepEqual(kindsIn("sort code 20-00-00 account 12345678"), ["bank details (sort code or account number)"]);
  assert.deepEqual(kindsIn("NI number AB 12 34 56 C"), ["a National Insurance number"]);
  assert.deepEqual(kindsIn("Ring 07700 900123 about the 2 o'clock, room 12, ref 1234 5678 9012 3456"), []); // fails the card check
  assert.deepEqual(kindsIn("I reset the password reminder"), []);
  assert.equal(hideSensitive("pin: 4421 then call"), "•••• then call");
  assert.equal(sensitive("AB123456C").length, 1);
  const chats = [], msgs = [], c = createChat(chats, [], staff, who("Ann"), { name: "T", members: ["Jo"] });
  assert.throws(() => postMessage(msgs, c, who("Jo"), { text: "his password is hunter22" }), (e) => e.status === 409 && e.extra.sensitive[0] === "a password");
  assert.equal(postMessage(msgs, c, who("Jo"), { text: "his password is hunter22", confirmSensitive: true }).text, "his password is hunter22");
});

test("a shared tenant item is a link: each reader gets the normal tenant check, and the RSL never sees a name", () => {
  const r = { id: "kit", name: "Kit Demo", worker: "Jo" }, share = { kind: "folder", id: "kit", folder: "proof", name: "Proofs folder" };
  const may = (me) => (x) => x.worker === me.name || (me.role === "manager" && me.name === "Ann") || me.role === "admin";
  assert.equal(shareFor(share, who("Jo"), r, may(who("Jo"))).resident, "Kit Demo");
  assert.deepEqual(shareFor(share, who("Tom"), r, may(who("Tom"))), { kind: "folder", blocked: true, label: "You don't have access to this." });
  assert.ok(!JSON.stringify(shareFor(share, who("Rho"), r, () => true)).includes("Kit")); // even if the check said yes, the RSL role never opens files
  const c = { members: ["Ann", "Jo", "Tom", "Rho"] };
  assert.deepEqual(cannotSee(c, staff, r, may), ["Tom", "Rho"]);
});

// ---- The real server, with demo sign-ins, on its own data folder.
const PORT = 33000 + Math.floor(Math.random() * 2000), dir = mkdtempSync(join(tmpdir(), "chat-")), base = `http://localhost:${PORT}`;
let server, jar = {};
before(async () => {
  server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "" } });
  let out = "";
  await new Promise((ok, no) => {
    server.stderr.on("data", (d) => (out += d));
    server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); });
    server.on("exit", () => no(new Error(out)));
  });
  for (const [, u, p] of out.matchAll(/^\s+\w+\s+([\w.]+)\s+(\S+)$/gm)) {
    const res = await fetch(`${base}/api/login`, { method: "POST", body: JSON.stringify({ username: u, password: p }) });
    jar[u] = res.headers.get("set-cookie").split(";")[0];
  }
});
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }); });
const call = async (u, path, body) => {
  const res = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie: jar[u] }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64").toString("base64");

test("server: create, post, read, unread counts and member-only access", async () => {
  assert.equal((await call("jo.bloggs", "/api/chats/create", { name: "Mine", members: [] })).status, 403);
  const c = (await call("sam.patel", "/api/chats/create", { name: "Harbour Row team", members: ["Jo Bloggs", "Rhona Price"] }));
  assert.match(c.json.error, /Rhona Price is not in your team/);
  const chat = (await call("alex.reid", "/api/chats/create", { name: "Harbour Row team", members: ["Jo Bloggs", "Sam Patel", "Rhona Price"] })).json;
  assert.equal((await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "Hello @Sam Patel" })).status, 200);
  const list = (await call("sam.patel", "/api/chats")).json;
  assert.equal(list.unread, 1);
  assert.equal(list.mentions, 1);
  const read = (await call("sam.patel", `/api/chats/messages?chat=${chat.id}`)).json;
  assert.equal(read.messages[0].text, "Hello @Sam Patel");
  assert.equal((await call("sam.patel", "/api/chats")).json.unread, 0);
  // Not a member: no messages, no posting, no files. The admin who made it then left sees the members and the audit log only.
  for (const u of ["priya.shah", "lee.turner"]) {
    assert.equal((await call(u, `/api/chats/messages?chat=${chat.id}`)).status, 403, u);
    assert.equal((await call(u, "/api/chats/send", { chat: chat.id, text: "hi" })).status, 403, u);
  }
  assert.equal((await call("alex.reid", "/api/chats/leave", { chat: chat.id })).status, 200);
  assert.equal((await call("alex.reid", `/api/chats/messages?chat=${chat.id}`)).status, 403);
  assert.deepEqual((await call("alex.reid", "/api/chats")).json.others.find((x) => x.id === chat.id).members, ["Jo Bloggs", "Sam Patel", "Rhona Price"]);
  assert.ok((await call("alex.reid", `/api/chats/audit?chat=${chat.id}`)).json.some((e) => e.what === "Left the chat"));
  assert.equal((await call("jo.bloggs", `/api/chats/audit?chat=${chat.id}`)).status, 403);
  assert.equal((await call("priya.shah", `/api/chats/audit?chat=${chat.id}`)).status, 403);
});

test("server: a shared tenant folder is checked again for each reader, with a warning first", async () => {
  const chat = (await call("alex.reid", "/api/chats/create", { name: "Mixed", members: ["Jo Bloggs", "Rhona Price", "Lee Turner"] })).json;
  const share = { kind: "folder", id: "kit", folder: "proof" };
  const warn = await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "Kit's proofs", share });
  assert.equal(warn.status, 409);
  assert.deepEqual(warn.json.cannotSee.sort(), ["Lee Turner", "Rhona Price"]);
  assert.equal((await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "Kit's proofs", share, confirmShare: true })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/chats/send", { chat: chat.id, share: { kind: "resident", id: "sam" }, confirmShare: true })).status, 403); // not Jo's tenant
  const seen = async (u) => (await call(u, `/api/chats/messages?chat=${chat.id}`)).json.messages.at(-1).share;
  assert.equal((await seen("jo.bloggs")).resident, "Kit Demo");
  assert.equal((await seen("alex.reid")).folder, "proof");
  for (const u of ["rhona.price", "lee.turner"]) {
    const s = await seen(u);
    assert.equal(s.blocked, true, u);
    assert.ok(!JSON.stringify(s).includes("Kit"), u);
  }
  // The link opens through the normal routes, which refuse the RSL.
  assert.equal((await call("rhona.price", "/api/residents?open=kit")).status, 403);
});

test("server: photos are stamped and fingerprinted, members only; sensitive words wait for confirmation; edits and deletes are logged", async () => {
  const chat = (await call("sam.patel", "/api/chats/create", { name: "Team", members: ["Jo Bloggs"] })).json;
  assert.equal((await call("jo.bloggs", "/api/chats/send", { chat: chat.id, attach: { name: "a.exe", type: "application/x-msdownload", data: PNG } })).status, 400);
  assert.equal((await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "", attach: { name: "door.png", type: "image/png", data: PNG } })).status, 200);
  const m = (await call("sam.patel", `/api/chats/messages?chat=${chat.id}`)).json.messages.at(-1);
  assert.match(m.attach.sha256, /^[0-9a-f]{64}$/);
  assert.ok(m.attach.at);
  const url = `/api/chat-file?chat=${chat.id}&file=${encodeURIComponent(m.attach.file)}`;
  assert.equal((await call("sam.patel", url)).status, 200);
  assert.equal((await call("alex.reid", url)).status, 403);
  const s = await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "card 4111 1111 1111 1111" });
  assert.equal(s.status, 409);
  assert.deepEqual(s.json.sensitive, ["a bank card number"]);
  await call("jo.bloggs", "/api/chats/send", { chat: chat.id, text: "Meet at 2" });
  const id = (await call("jo.bloggs", `/api/chats/messages?chat=${chat.id}`)).json.messages.at(-1).id;
  assert.equal((await call("sam.patel", "/api/chats/edit", { chat: chat.id, msg: id, text: "x" })).status, 403);
  assert.equal((await call("jo.bloggs", "/api/chats/edit", { chat: chat.id, msg: id, text: "Meet at 3" })).status, 200);
  assert.equal((await call("jo.bloggs", "/api/chats/delete", { chat: chat.id, msg: id })).status, 200);
  const last = (await call("sam.patel", `/api/chats/messages?chat=${chat.id}`)).json.messages.at(-1);
  assert.deepEqual([last.removed, last.text, last.edited], [true, "", true]);
  const log = (await call("sam.patel", `/api/chats/audit?chat=${chat.id}`)).json;
  assert.ok(log.some((e) => e.what === "Deleted a message" && e.before === "Meet at 3"));
  assert.ok(log.some((e) => e.what === "Edited a message" && e.before === "Meet at 2"));
});

test("server: the live stream tells a member a chat changed, without the words", async () => {
  const chat = (await call("sam.patel", "/api/chats/create", { name: "Live", members: ["Jo Bloggs"] })).json;
  const ctrl = new AbortController(), res = await fetch(`${base}/api/chats/stream`, { headers: { cookie: jar["jo.bloggs"] }, signal: ctrl.signal });
  assert.equal(res.headers.get("content-type"), "text/event-stream");
  const reader = res.body.getReader();
  await reader.read(); // ": open"
  await call("sam.patel", "/api/chats/send", { chat: chat.id, text: "secret words @Jo Bloggs" });
  let got = "";
  while (!got.includes("mention")) got += new TextDecoder().decode((await reader.read()).value);
  ctrl.abort();
  assert.ok(got.includes(chat.id));
  assert.ok(!got.includes("secret"));
});
