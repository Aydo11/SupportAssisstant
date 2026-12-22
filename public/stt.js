// Speech to text on this device: Pathway's own voice tool (Whisper, run by transformers.js in a Web Worker: stt-worker.js).
// Audio never leaves the device. The first time, the worker gets the voice tool's files (about 42 MB) and the browser keeps
// them, so it works offline after that. The browser's own speech service (SpeechRecognition) is only used when the worker
// picks "Browser voice" in Settings: in Chrome and Edge it sends the audio to Google or Microsoft.
// OnDeviceRecognition looks like the browser's SpeechRecognition (start, stop, abort, onstart, onresult, onerror, onend),
// so every voice button uses either one the same way (mic.js picks). Reading aloud (speechSynthesis) is ukUtterance below.

// ---- Which engine: the worker's choice on this device. Never falls back to the online one without them choosing it. ----
export const ENGINES = [["device", "On this device"], ["browser", "Browser voice (may send audio online)"]];
export const engineChoice = (store = globalThis.localStorage) => (store?.getItem("voiceEngine") === "browser" ? "browser" : "device");
export const setEngineChoice = (v, store = globalThis.localStorage) => store?.setItem("voiceEngine", v === "browser" ? "browser" : "device");
export function pickEngine(choice, has) {
  if (choice === "browser" && has.browser) return "browser";
  return has.device ? "device" : ""; // "" hides the microphones: typing always works
}
const g = globalThis;
// iPhone and iPad: Safari closes a page that uses too much memory, and Whisper does that (seen on a real iPhone, 22 Dec 2026:
// "A problem repeatedly occurred"), so our own tool never runs there. An iPad can call itself a Mac: the touch screen tells.
export const isIos = (n = g.navigator) => /iPhone|iPad|iPod/.test(n?.userAgent ?? "") || (n?.platform === "MacIntel" && n.maxTouchPoints > 1);
export const has = () => ({
  device: !!(!isIos() && g.isSecureContext && g.Worker && g.WebAssembly && g.AudioWorkletNode && g.navigator?.mediaDevices?.getUserMedia),
  browser: !!(g.SpeechRecognition || g.webkitSpeechRecognition),
});
export const engine = () => pickEngine(engineChoice(), has());
// The class every voice button uses (new SR()), or undefined when neither engine works here.
const browserSR = () => g.SpeechRecognition || g.webkitSpeechRecognition;
export const engineSR = () => (isIos() && has().browser ? AskedRecognition : { device: OnDeviceRecognition, browser: browserSR() }[engine()]);
// iPhone and iPad: the phone's own voice typing, after one clear yes (kept as Browser voice in Settings), never by itself.
const ASK = "Use this phone's own voice typing?\n\nIt turns speech into text. Apple may do this online, so the sound can leave this phone. Use made-up practice records only for now.\n\nCancel: type instead, or use the microphone on your keyboard.";
export function AskedRecognition() {
  if (engineChoice() !== "browser") {
    if (!g.confirm(ASK)) return { start() { setTimeout(() => { this.onerror?.({ error: "not-allowed" }); this.onend?.(); }); }, stop() {}, abort() {} };
    setEngineChoice("browser");
  }
  return new (browserSR())();
}
export const staysOnDevice = () => engine() === "device";

// ---- Pure helpers (tested in stt.test.js) ----
// Splits the microphone's sound into phrases at pauses, so words arrive while people are still talking.
// quiet: below this loudness (RMS) is silence. gap: seconds of silence that end a phrase. max: longest phrase in seconds.
export function segmenter({ rate, quiet = 0.012, gap = 0.8, lead = 0.3, min = 0.25, max = 20 }) {
  let parts = [], n = 0, voiced = 0, silent = 0;
  const take = () => {
    const out = new Float32Array(n), ok = voiced >= min;
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    parts = []; n = 0; voiced = silent = 0;
    return ok ? out : null; // a click or a cough is dropped
  };
  return {
    push(frame) {
      let e = 0;
      for (const x of frame) e += x * x;
      const sec = frame.length / rate, loud = Math.sqrt(e / (frame.length || 1)) > quiet;
      parts.push(frame); n += frame.length;
      if (loud) { voiced += sec; silent = 0; } else if (voiced) silent += sec;
      else while (parts.length > 1 && (n - parts[0].length) / rate >= lead) n -= parts.shift().length; // only a short lead-in is kept
      return voiced && (silent >= gap || n / rate >= max) ? take() : null;
    },
    flush: () => (voiced ? take() : ((parts = []), (n = 0), null)),
    get heard() { return voiced > 0; },
  };
}
// Whisper wants 16,000 samples a second; microphones give 44,100 or 48,000.
export function resample(input, from, to = 16000) {
  if (from === to) return input;
  const out = new Float32Array(Math.floor((input.length * to) / from)), k = from / to;
  for (let i = 0; i < out.length; i++) { const x = i * k, j = Math.floor(x), f = x - j; out[i] = input[j] * (1 - f) + (input[j + 1] ?? input[j]) * f; }
  return out;
}
// Whisper sometimes "hears" a label in silence or noise: "[BLANK_AUDIO]", "(music)", "Thank you." on its own. Never words.
export const cleanText = (t) => {
  const s = String(t ?? "").replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, " ").replace(/\s+/g, " ").trim();
  return /^(thank you|thanks for watching|you)[.!]?$/i.test(s) || !/[a-z0-9]/i.test(s) ? "" : s;
};
// A UK English voice made on this device (localService), so the words read aloud stay here too. null: the browser picks.
export const pickUkVoice = (voices = []) => voices.find((v) => /^en[-_]GB$/i.test(v.lang) && v.localService) ?? null;
export const ukUtterance = (text, rate = 0.95) => {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB"; u.rate = rate;
  const v = pickUkVoice(g.speechSynthesis?.getVoices?.() ?? []);
  if (v) u.voice = v;
  return u;
};
g.speechSynthesis?.getVoices?.(); // some browsers fill the voice list only after the first ask

// ---- The status line: getting ready (the first time), working out the words, or what went wrong ----
let pill = null, hideAt = 0, lastPct = -1;
const WORKING = "Working out the words…";
export function sttStatus(text, { ms = 0 } = {}) {
  if (!g.document) return;
  if (!pill?.isConnected) {
    pill = Object.assign(document.createElement("p"), { className: "stt-pill", id: "stt-status" });
    pill.setAttribute("role", "status");
    document.body.append(pill);
  }
  clearTimeout(hideAt);
  pill.textContent = text;
  pill.hidden = !text;
  if (ms) hideAt = setTimeout(() => sttStatus(""), ms);
}
const mb = (b) => Math.max(1, Math.round(b / 1e6));
export const readyText = (loaded, total) => `Getting the voice tool ready: ${mb(loaded)} of ${mb(total)} MB. Only the first time.`;
const FAILED = "The voice tool couldn't get ready. Check the internet, then try again. Typing always works.";

// ---- The worker: one for the page, loaded the first time someone taps a microphone ----
let worker = null, ready = null, nextId = 0, slowTimer = 0;
const jobs = new Map(), listeners = new Set();
const send = (msg) => new Promise((ok, no) => { const id = ++nextId; jobs.set(id, { ok, no }); worker.postMessage({ ...msg, id }); });
function boot() {
  if (worker) return ready;
  worker = new Worker("/stt-worker.js", { type: "module" }); lastPct = -1;
  worker.onmessage = ({ data }) => {
    if (data.type === "progress") {
      const pct = Math.floor((data.loaded / data.total) * 10); // a change every 10%, so screen readers aren't flooded
      if (pct !== lastPct && slowTimer === -1) { lastPct = pct; sttStatus(readyText(data.loaded, data.total)); }
      return listeners.forEach((f) => f(data));
    }
    const job = jobs.get(data.id);
    if (!job) return;
    jobs.delete(data.id);
    data.type === "error" ? job.no(new Error(data.message)) : job.ok(data);
  };
  worker.onerror = (e) => { for (const j of jobs.values()) j.no(new Error(e.message || "worker")); jobs.clear(); worker = ready = null; };
  slowTimer = setTimeout(() => { slowTimer = -1; sttStatus("Getting the voice tool ready…"); }, 800); // from the browser's copy it is quick: no message
  ready = send({ type: "load" }).then((r) => { clearTimeout(slowTimer); if (slowTimer === -1) sttStatus("The voice tool is ready. It stays on this device.", { ms: 4000 }); slowTimer = 0; return r; },
    (e) => { clearTimeout(slowTimer); slowTimer = 0; worker?.terminate(); worker = ready = null; sttStatus(FAILED, { ms: 10000 }); throw e; });
  return ready;
}
// Settings: "Get the voice tool ready now". onProgress({ loaded, total }).
export async function prepare(onProgress) {
  if (onProgress) listeners.add(onProgress);
  try { return await boot(); } finally { listeners.delete(onProgress); }
}
// Is the voice tool already kept in this browser? (transformers.js keeps its files in the "transformers-cache".)
export async function isKept() {
  try { return (await (await caches.open("transformers-cache")).keys()).some((r) => /whisper/i.test(r.url)); } catch { return false; }
}

// ---- Looks like SpeechRecognition ----
// Words come per phrase (after a short pause), not word by word. stop() finishes the words already heard; abort() drops them.
export class OnDeviceRecognition {
  constructor() {
    Object.assign(this, { lang: "en-GB", continuous: false, interimResults: false, maxAlternatives: 1, onstart: null, onresult: null, onerror: null, onend: null });
    this.slow = true; // the last words can take a few seconds after Stop (recap.js waits longer)
    this._s = null;
  }
  start() {
    if (this._s) throw Object.assign(new Error("Already listening"), { name: "InvalidStateError" });
    const s = (this._s = { results: [], pending: 0, stopping: false, over: false, close: null });
    boot()?.catch(() => {});
    this._open(s).catch((e) => this._fail(s, e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "not-allowed" : "audio-capture"));
  }
  async _open(s) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (s.stopping) { stream.getTracks().forEach((t) => t.stop()); return this._maybeEnd(s); }
    const ctx = new AudioContext();
    let cut = null;
    // keep: work out the last words (Stop) or drop them (abort, a problem)
    s.close = (keep = true) => { s.close = null; stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); const last = cut?.flush(); if (keep && last) this._phrase(s, last, ctx.sampleRate); };
    await ctx.audioWorklet.addModule("/stt-worklet.js");
    if (!s.close) return this._maybeEnd(s); // stopped while the microphone was starting
    const node = new AudioWorkletNode(ctx, "stt-tap");
    cut = segmenter({ rate: ctx.sampleRate });
    node.port.onmessage = ({ data }) => {
      if (!s.close) return;
      const p = cut.push(data);
      if (cut.heard) clearTimeout(s.quiet);
      if (p) { this._phrase(s, p, ctx.sampleRate); if (!this.continuous) this.stop(); } // one phrase, like a question or a command
    };
    ctx.createMediaStreamSource(stream).connect(node);
    node.connect(ctx.destination); // silent: the tap writes nothing out
    if (!this.continuous) s.quiet = setTimeout(() => this._fail(s, "no-speech"), 8000);
    this.onstart?.();
  }
  _phrase(s, audio, rate) {
    s.pending++;
    const busy = setTimeout(() => !s.over && sttStatus(WORKING), 1500);
    (async () => { await boot(); return send({ type: "text", audio: resample(audio, rate) }); })()
      .then(({ text }) => {
        const t = cleanText(text);
        if (s.over || !t) return;
        s.results.push(Object.assign([{ transcript: (s.results.length ? " " : "") + t, confidence: 1 }], { isFinal: true }));
        this.onresult?.({ results: s.results, resultIndex: s.results.length - 1 });
      })
      .catch(() => this._fail(s, "network"))
      .finally(() => { clearTimeout(busy); s.pending--; if (!s.pending && pill?.textContent === WORKING) sttStatus(""); this._maybeEnd(s); });
  }
  _maybeEnd(s) {
    if (s.over || !s.stopping || s.pending || s.close) return;
    this._drop(s);
    this.onend?.();
  }
  _drop(s) { s.over = s.stopping = true; clearTimeout(s.quiet); s.close?.(false); if (this._s === s) this._s = null; }
  _fail(s, error) { if (s.over) return; this._drop(s); this.onerror?.({ error }); this.onend?.(); }
  stop() { const s = this._s; if (!s || s.stopping) return; s.stopping = true; clearTimeout(s.quiet); s.close?.(); this._maybeEnd(s); }
  abort() { const s = this._s; if (s) this._fail(s, "aborted"); }
}
