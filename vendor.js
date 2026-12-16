// Browser files from npm packages, served by the app itself (never a CDN), so they work with no signal once kept.
// Only the files listed here are served. Each package is listed in docs/third-party.md with its licence.
import { fileURLToPath } from "node:url";

export const VENDOR = {
  "/vendor/minisearch.js": "minisearch/dist/es/index.js", // fast search on the device (public/findlocal.js)
  "/vendor/signature_pad.js": "signature_pad/dist/signature_pad.js", // the tenant signs on the screen (public/agreeview.js)
  // Reading letters and photos on the device (public/readwords.js). The core comes in three builds; the browser picks one.
  "/vendor/tesseract/tesseract.min.js": "tesseract.js/dist/tesseract.min.js",
  "/vendor/tesseract/worker.min.js": "tesseract.js/dist/worker.min.js",
  "/vendor/tesseract-core/tesseract-core-lstm.wasm.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "/vendor/tesseract-core/tesseract-core-simd-lstm.wasm.js": "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "/vendor/tesseract-core/tesseract-core-relaxedsimd-lstm.wasm.js": "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "/vendor/tesseract-lang/eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
};
// Kept by the service worker when it installs (small). The rest is kept the first time it is used.
export const VENDOR_SHELL = ["/vendor/minisearch.js", "/vendor/signature_pad.js"];
export const vendorFile = (path) => (Object.hasOwn(VENDOR, path) ? fileURLToPath(new URL(`./node_modules/${VENDOR[path]}`, import.meta.url)) : null);
