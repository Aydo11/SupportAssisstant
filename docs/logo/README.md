# Pathway logo

Three options, each drawn by hand in `build.mjs` on a 32x32 grid. The app uses **A · Journey**.

| Option | Idea |
|---|---|
| A · Journey (in use) | A winding path, like the journey map, that rises to a lit doorway. |
| B · Stepping stones | Six stones laid out as a P; the last one amber. |
| C · Open door | A house outline whose amber door opens onto a path. |

Files per option (`a`, `b`, `c`): `-on-light.svg`, `-on-dark.svg` (symbol + word), `-one-colour.svg` (single teal ink; recolour freely), `-symbol.svg` (the tile on its own, for small sizes). The word uses Plus Jakarta Sans when installed, otherwise Segoe UI.

## See them side by side

```
node docs/logo/serve.mjs
```
then open http://localhost:3110 (Ctrl+C to stop).

## Swap the app's logo

1. In `build.mjs`, change `CHOSEN = "a"` to `"b"` or `"c"`, then run `node docs/logo/build.mjs`. This rewrites `public/icon.svg`, which the header, rail and sign-in page all show.
2. For the PNG icons (browser tab fallback, phone home screen): run `node docs/logo/serve.mjs`, open http://localhost:3110/png.html, wait for "Done.", then stop the server. It saves `icon-32.png`, `apple-touch-icon.png`, `icon-192.png` and `icon-512.png` into `public/`.
