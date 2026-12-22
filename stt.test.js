// The on-device voice tool (public/stt.js, stt-worker.js, server /vendor/ and /stt-config.json): which engine is used,
// that it never falls back to the online one by itself, phrases cut at pauses, and the SpeechRecognition look-alike.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pickEngine, engineChoice, setEngineChoice, segmenter, resample, cleanText, pickUkVoice, OnDeviceRecognition, ENGINES, isIos, engineSR, AskedRecognition } from "./public/stt.js";

const store = (v = {}) => ({ getItem: (k) => v[k] ?? null, setItem: (k, x) => (v[k] = String(x)) });

test("on this device is the default; the browser's online voice only when the worker picks it", () => {
  assert.equal(engineChoice(store()), "device");
  assert.equal(engineChoice(store({ voiceEngine: "nonsense" })), "device");
  const s = store();
  setEngineChoice("browser", s);
  assert.equal(engineChoice(s), "browser");
  setEngineChoice("anything else", s);
  assert.equal(engineChoice(s), "device");
  assert.deepEqual(ENGINES.map(([k]) => k), ["device", "browser"]);
  assert.match(ENGINES[1][1], /may send audio online/);
});

test("fallback: never to the online voice by itself; to the device when the browser has no voice", () => {
  assert.equal(pickEngine("device", { device: true, browser: true }), "device");
  assert.equal(pickEngine("device", { device: false, browser: true }), "", "no silent switch to Google: the microphones hide, typing works");
  assert.equal(pickEngine("browser", { device: true, browser: true }), "browser");
  assert.equal(pickEngine("browser", { device: true, browser: false }), "device", "Firefox: no browser voice, so the private one");
  assert.equal(pickEngine("browser", { device: false, browser: false }), "");
});

test("iPhone and iPad: never our own heavy tool, and the phone's voice typing only after a yes", async () => {
  const iphone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)" };
  assert.ok(isIos(iphone) && isIos({ userAgent: "Macintosh", platform: "MacIntel", maxTouchPoints: 5 }));
  assert.ok(!isIos({ userAgent: "Macintosh", platform: "MacIntel", maxTouchPoints: 0 }) && !isIos({ userAgent: "Android" }));
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const old = ["navigator", "localStorage", "confirm", "webkitSpeechRecognition"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  try {
    let asked = 0, yes = false;
    class Phone {}
    put("navigator", iphone); put("localStorage", store()); put("webkitSpeechRecognition", Phone); put("confirm", () => (asked++, yes));
    assert.equal(engineSR(), AskedRecognition);
    const no = new (engineSR())(), got = [];
    no.onerror = (e) => got.push(e.error); no.onend = () => got.push("end"); no.start();
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(got, ["not-allowed", "end"], "a no starts nothing and says to type");
    assert.equal(engineChoice(), "device");
    yes = true;
    assert.ok(new (engineSR())() instanceof Phone);
    assert.ok(new (engineSR())() instanceof Phone);
    assert.equal(asked, 2, "a yes is asked for once");
    delete globalThis.webkitSpeechRecognition;
    assert.equal(engineSR(), undefined, "no voice in this browser: the microphones hide");
  } finally { for (const [k, d] of old) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; }
});

test("phrases are cut at a pause; silence and clicks are dropped", () => {
  const rate = 1000, frame = (loud, n = 100) => new Float32Array(n).fill(loud ? 0.2 : 0);
  const cut = segmenter({ rate });
  for (let i = 0; i < 10; i++) assert.equal(cut.push(frame(false)), null); // 1s of silence: nothing
  assert.equal(cut.heard, false);
  for (let i = 0; i < 5; i++) assert.equal(cut.push(frame(true)), null); // 0.5s of talk
  let out = null;
  for (let i = 0; i < 9 && !out; i++) out = cut.push(frame(false)); // then a pause of about 0.8s ends the phrase
  assert.ok(out, "a phrase after the pause");
  assert.ok(out.length >= 1600 && out.length <= 1900, "talk, the pause and a short lead-in only");
  assert.equal(cut.heard, false);
  cut.push(frame(true, 100)); // 0.1s click
  for (let i = 0; i < 9; i++) assert.equal(cut.push(frame(false)), null, "a click is not a phrase");
  for (let i = 0; i < 3; i++) cut.push(frame(true));
  assert.ok(cut.flush(), "Stop keeps words said just before it");
  assert.equal(cut.flush(), null);
  const long = segmenter({ rate, max: 2 });
  let got = null;
  for (let i = 0; i < 25 && !got; i++) got = long.push(frame(true));
  assert.ok(got && got.length === 2000, "a long speech is sent in parts");
});

test("resampled to 16 kHz for Whisper; its made-up labels are never words", () => {
  assert.equal(resample(new Float32Array(48000), 48000).length, 16000);
  const r = resample(Float32Array.from([0, 1, 2, 3]), 32000);
  assert.deepEqual([...r], [0, 2]);
  assert.equal(cleanText(" [BLANK_AUDIO] "), "");
  assert.equal(cleanText("(music)"), "");
  assert.equal(cleanText("Thank you."), "");
  assert.equal(cleanText("Thank you for coming, Alex."), "Thank you for coming, Alex.");
  assert.equal(cleanText(" I rang the council [inaudible] today. "), "I rang the council today.");
});

test("Hear it: a UK English voice made on the device when there is one", () => {
  const v = (lang, localService, name) => ({ lang, localService, name });
  assert.equal(pickUkVoice([v("en-US", true, "US"), v("en-GB", false, "Online UK"), v("en-GB", true, "Hazel")]).name, "Hazel");
  assert.equal(pickUkVoice([v("en_GB", true, "Android UK")]).name, "Android UK");
  assert.equal(pickUkVoice([v("en-US", true, "US"), v("en-GB", false, "Online UK")]), null, "never an online voice: lang en-GB is still set");
  assert.equal(pickUkVoice(), null);
});

// ---- The SpeechRecognition look-alike, with a pretend microphone and worker ----
function fakeDevice(t, { reply = (m) => ({ type: m.type === "load" ? "ready" : "text", text: "We rang the council." }), mic = () => Promise.resolve({ getTracks: () => [{ stop() { mic.stopped = true; } }] }) } = {}) {
  const was = { navigator: globalThis.navigator, Worker: globalThis.Worker, AudioContext: globalThis.AudioContext, AudioWorkletNode: globalThis.AudioWorkletNode };
  const sent = [], nodes = [];
  Object.defineProperty(globalThis, "navigator", { value: { mediaDevices: { getUserMedia: mic } }, configurable: true });
  globalThis.Worker = class { constructor() { this.posted = sent; } postMessage(m) { sent.push(m); setTimeout(() => this.onmessage({ data: { id: m.id, ...reply(m) } }), 1); } terminate() {} };
  globalThis.AudioContext = class { sampleRate = 16000; audioWorklet = { addModule: async () => {} }; destination = {}; createMediaStreamSource() { return { connect() {} }; } close() { return Promise.resolve(); } };
  globalThis.AudioWorkletNode = class { constructor() { this.port = {}; nodes.push(this); } connect() {} };
  t.after(() => { Object.defineProperty(globalThis, "navigator", { value: was.navigator, configurable: true }); Object.assign(globalThis, { Worker: was.Worker, AudioContext: was.AudioContext, AudioWorkletNode: was.AudioWorkletNode }); });
  return { sent, nodes, mic };
}
const tick = (ms = 5) => new Promise((ok) => setTimeout(ok, ms));
const talk = (node, loudSec, quietSec) => { for (let i = 0; i < loudSec * 10; i++) node.port.onmessage({ data: new Float32Array(1600).fill(0.2) }); for (let i = 0; i < quietSec * 10; i++) node.port.onmessage({ data: new Float32Array(1600) }); };

test("the voice tool couldn't download: a clear error, and the words typed so far are untouched", async (t) => {
  const f = fakeDevice(t, { reply: () => ({ type: "error", message: "Failed to fetch" }) }), r = new OnDeviceRecognition(), log = [];
  Object.assign(r, { continuous: true, onstart: () => log.push("start"), onresult: () => log.push("result"), onerror: (e) => log.push(`error ${e.error}`), onend: () => log.push("end") });
  r.start(); await tick();
  talk(f.nodes[0], 1, 1);
  await tick(30);
  assert.deepEqual(log, ["start", "error network", "end"]);
});

test("dictation: words per phrase as final results, and Stop waits for the last words", async (t) => {
  const f = fakeDevice(t), r = new OnDeviceRecognition(), log = [];
  Object.assign(r, { continuous: true, onstart: () => log.push("start"), onend: () => log.push("end"), onerror: (e) => log.push(`error ${e.error}`) });
  r.onresult = (e) => log.push([...e.results].map((x) => x[0].transcript).join(""));
  r.start();
  await tick();
  assert.deepEqual(log, ["start"]);
  talk(f.nodes[0], 1, 1);
  await tick(20);
  assert.equal(log[1], "We rang the council.");
  talk(f.nodes[0], 1, 0); // still talking when Stop is tapped
  r.stop();
  assert.ok(!log.includes("end"), "not ended until the last words are worked out");
  await tick(20);
  assert.deepEqual(log.slice(2), ["We rang the council. We rang the council.", "end"]);
  assert.ok(f.sent.some((m) => m.type === "text" && m.audio instanceof Float32Array), "only sound to the worker on this device");
  assert.ok(f.mic.stopped, "the microphone is let go");
});

test("abort drops what wasn't worked out; a blocked microphone and silence say so", async (t) => {
  const f = fakeDevice(t), r = new OnDeviceRecognition(), log = [];
  Object.assign(r, { continuous: true, onresult: () => log.push("result"), onerror: (e) => log.push(`error ${e.error}`), onend: () => log.push("end") });
  r.start(); await tick();
  talk(f.nodes[0], 1, 0);
  r.abort();
  await tick(20);
  assert.deepEqual(log, ["error aborted", "end"]);

  const g = new OnDeviceRecognition(), log2 = [];
  globalThis.navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" }));
  Object.assign(g, { onerror: (e) => log2.push(e.error), onend: () => log2.push("end") });
  g.start(); await tick();
  assert.deepEqual(log2, ["not-allowed", "end"]);
});

test("a question or command: one phrase, then it ends by itself", async (t) => {
  const f = fakeDevice(t), r = new OnDeviceRecognition(), log = [];
  Object.assign(r, { onresult: (e) => log.push(e.results[0][0].transcript), onend: () => log.push("end") });
  r.start(); await tick();
  talk(f.nodes[0], 1, 1);
  await tick(20);
  assert.deepEqual(log, ["We rang the council.", "end"]);
});

test("server: the voice tool's code is served by Pathway, not a CDN; the model host can be changed", async () => {
  const PORT = 39000 + Math.floor(Math.random() * 900), dir = mkdtempSync(join(tmpdir(), "stt-")), url = `http://localhost:${PORT}`;
  const server = spawn(process.execPath, ["server.js", "--demo"], { cwd: new URL(".", import.meta.url), env: { ...process.env, PORT, DATA_DIR: dir, ANTHROPIC_API_KEY: "", VOICE_MODEL_HOST: "https://models.example.test/" } });
  try {
    await new Promise((ok, no) => { let out = ""; server.stdout.on("data", (d) => { out += d; if (out.includes("Pathway on")) ok(); }); server.on("exit", () => no(new Error(out))); });
    const js = await fetch(`${url}/vendor/transformers.min.js`);
    assert.equal(js.status, 200); assert.match(js.headers.get("content-type"), /javascript/); await js.arrayBuffer();
    for (const f of ["ort-wasm-simd-threaded.asyncify.wasm", "ort-wasm-simd-threaded.wasm"]) { const wasm = await fetch(`${url}/vendor/${f}`); assert.equal(wasm.headers.get("content-type"), "application/wasm"); await wasm.arrayBuffer(); }
    for (const f of ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.mjs"]) assert.equal((await fetch(`${url}/vendor/${f}`)).status, 200);
    assert.equal((await fetch(`${url}/vendor/../package.json`)).status, 404);
    assert.equal((await fetch(`${url}/vendor/ort.all.js`)).status, 404, "only the files the voice tool needs");
    assert.deepEqual(await (await fetch(`${url}/stt-config.json`)).json(), { host: "https://models.example.test/", model: "onnx-community/whisper-tiny.en" });
  } finally { server.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 20 }); }
  const worker = readFileSync(new URL("./public/stt-worker.js", import.meta.url), "utf8");
  assert.match(worker, /const ort = `\$\{location\.origin\}\/vendor\//, "ONNX Runtime from Pathway, not jsdelivr");
  assert.match(worker, /wasmPaths = \{ mjs: `\$\{ort\}\.mjs`, wasm: `\$\{ort\}\.wasm` \}/);
  assert.ok(!/cdn\.|jsdelivr|unpkg/.test(worker));
  const sw = readFileSync(new URL("./public/sw.js", import.meta.url), "utf8");
  assert.match(sw, /k\.startsWith\("pathway-shell"\) && k !== SHELL/, "an app update never deletes the voice tool kept for offline");
});
