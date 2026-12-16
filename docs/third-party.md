# Third-party code

Packages Pathway ships or serves to the browser. No GPL or AGPL code. One section per package, so branches merge cleanly.

## pdfjs-dist (Mozilla pdf.js)

- Licence: Apache-2.0
- Repo: https://github.com/mozilla/pdf.js
- Used for: drawing PDFs in the file viewer (`public/viewer.js`). `server.js` serves `build/pdf.min.mjs` and `build/pdf.worker.min.mjs` from `node_modules` at `/pdfjs/`, never from a CDN, and `public/sw.js` keeps them for offline use.
- Brings in, optional and not served: `@napi-rs/canvas` (MIT, for Node only).
