import test from "node:test";
import assert from "node:assert/strict";
import { checkPhoto, currentPhoto, photoRequest, PHOTO_MAX } from "./public/photo.js";

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const webp = Buffer.from("RIFF\0\0\0\0WEBPVP8 ");

test("checkPhoto: only real JPEG, PNG or WebP, up to 5 MB", () => {
  assert.equal(checkPhoto("image/png", png), "png");
  assert.equal(checkPhoto("image/jpeg", jpg), "jpg");
  assert.equal(checkPhoto("image/webp", webp), "webp");
  assert.throws(() => checkPhoto("image/gif", png), /JPEG, PNG or WebP/);
  assert.throws(() => checkPhoto("application/pdf", png), /JPEG, PNG or WebP/);
  assert.throws(() => checkPhoto("image/png", jpg), /not the photo type/); // the label says PNG, the bytes say JPEG
  assert.throws(() => checkPhoto("image/png", Buffer.from("<svg></svg>")), /not the photo type/);
  const big = Buffer.alloc(PHOTO_MAX + 1); png.copy(big);
  assert.throws(() => checkPhoto("image/png", big), /over 5 MB/);
  assert.throws(() => checkPhoto("image/png", Buffer.alloc(0)), /empty/);
});

test("currentPhoto: replace keeps the old record; remove and withdraw hide it", () => {
  const log = [{ op: "upload", file: "a.jpg" }, { op: "upload", file: "b.jpg" }];
  assert.equal(currentPhoto(log).file, "b.jpg");
  assert.equal(currentPhoto([...log, { op: "remove" }]), null);
  assert.equal(currentPhoto([...log, { op: "withdraw" }]), null);
  assert.equal(currentPhoto([...log, { op: "remove" }, { op: "upload", file: "c.jpg" }]).file, "c.jpg");
});

test("photoRequest: the RSL is refused; only the photo on show is served", () => {
  const log = [{ op: "upload", file: "a.jpg" }, { op: "upload", file: "b.jpg" }];
  assert.equal(photoRequest(log, { file: "b.jpg", as: "rsl" }).status, 403);
  assert.equal(photoRequest(log, { file: "b.jpg" }).status, 403); // no role given
  assert.equal(photoRequest(log, { file: "b.jpg", as: "worker" }).status, 200);
  assert.equal(photoRequest(log, { file: "a.jpg", as: "worker" }).status, 404); // replaced
  assert.equal(photoRequest([...log, { op: "remove" }], { file: "b.jpg", as: "manager" }).status, 404);
});
