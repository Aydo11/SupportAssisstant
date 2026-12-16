# Third-party code and models

Pathway only adds packages under the Apache-2.0, MIT or BSD licences. This page lists what is added, why, and where it
comes from.

## On-device speech to text (the voice tool)

Dictate, Command, the voice recap, the live transcript, the AI box microphone and the assistant's microphone turn speech
into text **on the worker's phone or laptop**. No sound is sent anywhere. Only the words, typed into boxes as usual,
reach Pathway's server. Code: `public/stt.js`, `public/stt-worker.js`, `public/stt-worklet.js`.

| What | Licence | Where from | How Pathway uses it |
|---|---|---|---|
| `@huggingface/transformers` 4.3.2 (transformers.js) | Apache-2.0 | https://github.com/huggingface/transformers.js | Runs Whisper in a Web Worker. Pathway serves `dist/transformers.min.js` itself at `/vendor/transformers.min.js`. |
| `onnxruntime-web` (comes with transformers.js) | MIT | https://github.com/microsoft/onnxruntime | Does the maths. Pathway serves its `.wasm` and `.mjs` files itself at `/vendor/`, so no page loads code from a CDN. |
| `@huggingface/tokenizers` (comes with transformers.js) | Apache-2.0 | https://github.com/huggingface/tokenizers.js | Inside `transformers.min.js`. |
| `@huggingface/jinja` (comes with transformers.js) | MIT | https://github.com/huggingface/huggingface.js | Inside `transformers.min.js` (not used for speech). |
| `onnxruntime-common`, `flatbuffers`, `long`, `protobufjs` and its `@protobufjs/*` parts, `guid-typescript`, `platform` (come with onnxruntime-web) | MIT, Apache-2.0, Apache-2.0, BSD-3-Clause, ISC, MIT | npm | Installed with onnxruntime-web. ISC is the same in effect as MIT. |
| Whisper tiny English model: `onnx-community/whisper-tiny.en` | Apache-2.0 (OpenAI's Whisper, converted for the web) | https://huggingface.co/onnx-community/whisper-tiny.en | The model itself. See "The model" below. |

### Left out on purpose

transformers.js also lists `sharp` and `onnxruntime-node`, which only work in Node.js, not the browser. `sharp`'s
picture library is LGPL-3.0, which is not on our list, and the two together are about 300 MB. Pathway never runs
transformers.js in Node, so `package.json` swaps both for an empty stand-in, `npm-stubs/node-only` (MIT, no code), using
npm `overrides`. The odd `file:../../../npm-stubs/node-only` path is needed because npm reads an override's path from the
package that asked for it (`node_modules/@huggingface/transformers`), not from the project folder.

### The model

- **Which**: Whisper tiny, English only (`onnx-community/whisper-tiny.en`), 8-bit (`q8`). Chosen because it is small
  enough for a phone and a mobile data plan, and good with clear English speech, including UK accents. The bigger
  `whisper-base.en` is more accurate but about 77 MB.
- **Size**: about **44 MB** for the model, plus ONNX Runtime from Pathway's own server: 14 MB, or 27 MB on a device that
  can use its graphics chip (WebGPU). So about 60 to 70 MB in all, **once**.
- **First time**: the model's files come from **Hugging Face** (`huggingface.co`, which hands them over from its download
  service `*.cdn.hf.co`). Only the model files are fetched: no sound, words or user details are sent. The screen says
  "Getting the voice tool ready: 18 of 44 MB. Only the first time." Settings > Voice has "Get the voice tool ready now",
  for doing this on Wi-Fi.
- **After that**: transformers.js keeps the files in the browser (Cache API, `transformers-cache`), and voice works with
  no signal. Pathway's service worker (`public/sw.js`) never deletes that cache when the app updates.
- **Self-hosting later**: copy the model's folder (`config.json`, `generation_config.json`, `preprocessor_config.json`,
  `tokenizer.json`, `tokenizer_config.json`, and `onnx/encoder_model_quantized.onnx`,
  `onnx/decoder_model_merged_quantized.onnx`) to your own web server in the same layout
  (`<host>/onnx-community/whisper-tiny.en/resolve/main/...`), then start Pathway with
  `VOICE_MODEL_HOST=https://your.server/` (and `VOICE_MODEL` to use another model). Pathway gives these to the browser
  at `/stt-config.json`.

### The browser's own voice (only if the worker picks it)

Settings > Voice has "Browser voice (may send audio online)". It uses the browser's `SpeechRecognition`, which in Chrome
and Edge sends the sound to Google or Microsoft. It is never used unless the worker picks it on that device. If the
on-device tool can't run in a browser, the microphones are hidden (typing always works): Pathway never switches to the
online voice by itself.

### Reading aloud ("Hear it")

Uses the browser's `speechSynthesis`, with a UK English voice made on the device (`localService`) when there is one.
Pathway never picks an online voice; if there is no UK voice on the device, it asks for UK English (`lang = "en-GB"`)
and the browser chooses.

### Who said what (speaker labels): not added

`k2-fsa/sherpa-onnx` (Apache-2.0) can label speakers, but not simply in a browser: there is no ready-made npm package
for speaker labelling on the web, so it would need building from source with Emscripten, plus two more models (about
40 MB together). The live transcript keeps its "Who said this?" choice for each line instead.

## pdfjs-dist (Mozilla pdf.js)

- Licence: Apache-2.0
- Repo: https://github.com/mozilla/pdf.js
- Used for: drawing PDFs in the file viewer (`public/viewer.js`). `server.js` serves `build/pdf.min.mjs` and `build/pdf.worker.min.mjs` from `node_modules` at `/pdfjs/`, never from a CDN, and `public/sw.js` keeps them for offline use.
- Brings in, optional and not served: `@napi-rs/canvas` (MIT, for Node only).

## Reader, search and signature

Open-source packages Pathway uses in the browser. Served by the app itself (`vendor.js`), never from a CDN. One per line.

- tesseract.js (Apache-2.0) https://github.com/naptha/tesseract.js - reads the words on a photo of a letter, on the device
- tesseract.js-core (Apache-2.0) https://github.com/naptha/tesseract.js-core - the reading engine tesseract.js runs
- @tesseract.js-data/eng (MIT) https://github.com/naptha/tessdata - English word data for the reader (4.0.0_best_int)
- minisearch (MIT) https://github.com/lucaong/minisearch - fast search on the device, with typos and word starts
- signature_pad (MIT) https://github.com/szimek/signature_pad - the tenant signs their plan or a sheet on the screen

## Already in Pathway before

| What | Licence | Where from |
|---|---|---|
| `@anthropic-ai/sdk` | Apache-2.0 | https://github.com/anthropics/anthropic-sdk-typescript |
| `zod` | MIT | https://github.com/colinhacks/zod |
