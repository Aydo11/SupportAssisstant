// Shows this folder at http://localhost:3110 (the preview needs a server so the fonts and SVGs load).
// png.html draws the app's PNG icons in the browser and saves them into public/ through this server.
// Run: node docs/logo/serve.mjs   (no dependencies). Local only; stop with Ctrl+C.
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const here = new URL("./", import.meta.url), pub = new URL("../../public/", import.meta.url);
const SAVE = ["icon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
const TYPE = { svg: "image/svg+xml", png: "image/png", html: "text/html", mjs: "text/javascript" };

createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname.slice(1)) || "preview.html";
  if (req.method === "PUT" && SAVE.includes(name)) {
    const parts = [];
    req.on("data", (c) => parts.push(c)).on("end", () => { writeFileSync(new URL(name, pub), Buffer.concat(parts)); res.end("saved"); });
    return;
  }
  const file = new URL(name, name === "icon.svg" ? pub : here); // the app's own icon, for png.html
  if (!/^[\w.-]+$/.test(name) || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPE[name.split(".").pop()] ?? "text/plain" });
  res.end(readFileSync(file));
}).listen(3110, "127.0.0.1", () => console.log("Logo preview: http://localhost:3110"));
