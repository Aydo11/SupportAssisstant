// The on-device voice tool's worker (stt.js starts it): Whisper turns a phrase of sound into words, here on this device,
// so the page never freezes. transformers.js and ONNX Runtime are served by Pathway itself (/vendor/, see server.js).
// The model's files come from Hugging Face the first time (or from VOICE_MODEL_HOST: see docs/third-party.md); the
// browser keeps them (Cache API, "transformers-cache"), so it works offline after that. No audio or words are sent anywhere.
import { pipeline, env } from "/vendor/transformers.min.js";

env.allowLocalModels = false;

let asr = null, chain = Promise.resolve();
const say = (msg) => postMessage(msg);
async function load() {
  const cfg = await fetch("/stt-config.json").then((r) => r.json()).catch(() => ({}));
  env.remoteHost = cfg.host || env.remoteHost;
  const model = cfg.model || "onnx-community/whisper-tiny.en";
  const progress_callback = (p) => p.status === "progress_total" && p.total && say({ type: "progress", loaded: p.loaded, total: p.total });
  const gpu = await navigator.gpu?.requestAdapter().catch(() => null);
  // ONNX Runtime from Pathway: the build that can use the graphics chip (27 MB) only where there is one; otherwise 14 MB.
  const ort = `${location.origin}/vendor/ort-wasm-simd-threaded${gpu ? ".asyncify" : ""}`;
  env.backends.onnx.wasm.wasmPaths = { mjs: `${ort}.mjs`, wasm: `${ort}.wasm` };
  const opts = { dtype: "q8", progress_callback }; // the same 44 MB model files on every device
  if (gpu) { // the graphics chip when there is one: quicker. If it can't run the model, the processor does.
    try { return await pipeline("automatic-speech-recognition", model, { ...opts, device: "webgpu" }); } catch {}
  }
  return pipeline("automatic-speech-recognition", model, { ...opts, device: "wasm" });
}
async function handle({ id, type, audio }) {
  try {
    asr ??= load().catch((e) => { asr = null; throw e; });
    const run = await asr;
    if (type === "load") return say({ id, type: "ready" });
    const out = await run(audio);
    say({ id, type: "text", text: String(out?.text ?? "").trim() });
  } catch (e) {
    say({ id, type: "error", message: String(e?.message || e) });
  }
}
// One phrase at a time, in order.
onmessage = ({ data }) => { chain = chain.then(() => handle(data)); };
