# Pathway logo

Options drawn by hand in `build.mjs` on a 32x32 grid. The app uses **B5 · Full P, 8 stones** (round 4: B refined into a complete P; B4 is the 7-stone version; round 3 variations B1-B3).

| Option | Idea |
|---|---|
| A · Journey (used before D) | A winding path, like the journey map, that rises to a lit doorway. |
| B · Stepping stones (original; refined as B1-B3, then B4 and B5 (in use)) | Six stones laid out as a P; the last one amber. |
| C · Open door | A house outline whose amber door opens onto a path. |
| D · Doorway P (used before B2) | A bold solid P whose counter is an arched doorway, lit warm. Heavy tight word. |
| E · Threshold (round 2) | A solid arched doorway with a path cut out of it, rising to a warm light. Lower-case word. |
| F · Onward (round 2) | One line: up the wall, over the roof, out onto the road ahead; warm door. Lighter word. |

Round 2 palette: teal `#1f8a70`, deep teal `#0e4a3e` (word on light), mint `#5fd0ad` (mark on dark), apricot `#f29e4c` (the one warm accent).

Files per option (`a` to `f`): `-on-light.svg`, `-on-dark.svg` (symbol + word), `-one-colour.svg` (single teal ink; recolour freely), `-symbol.svg` (the tile on its own, for small sizes). Round 2 lockups use the mark without a tile; the tile is for app icons. The word uses Plus Jakarta Sans when installed, otherwise Segoe UI.

## See them side by side

```
node docs/logo/serve.mjs
```
then open http://localhost:3110 (Ctrl+C to stop).

## Swap the app's logo

1. In `build.mjs`, change `CHOSEN = "a"` to `"b"` or `"c"`, then run `node docs/logo/build.mjs`. This rewrites `public/icon.svg`, which the header, rail and sign-in page all show. The header and sign-in page draw the B5 mark inline (`public/index.html`, `public/login.js`) with its colours and word style in `public/styles.css` (`--logo`, `--logo-word`, `--logo-accent`, `.brand`, `.login-brand`): change those too when swapping.
2. For the PNG icons (browser tab fallback, phone home screen): run `node docs/logo/serve.mjs`, open http://localhost:3110/png.html, wait for "Done.", then stop the server. It saves `icon-32.png`, `apple-touch-icon.png`, `icon-192.png` and `icon-512.png` into `public/`.
