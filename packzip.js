// A zip written straight to a stream, one file at a time, so a pack of hundreds of tenants never sits in memory whole.
// Stored, not compressed (PDFs and photos are already compressed); the same layout as public/zipwrite.js.
// shortcut: no Zip64, so one pack must stay under 4 GB and 65,535 files; split very large batches if that is ever reached.
import { crc32 } from "node:zlib";

export function zipStream(out) {
  const dir = [];
  let off = 0;
  const put = (buf) => new Promise((ok, no) => out.write(buf, (e) => (e ? no(e) : ok()))); // waits until written: memory stays flat
  return {
    async add(path, bytes) {
      const name = Buffer.from(path, "utf8"), data = Buffer.from(bytes), crc = crc32(data);
      if (off + data.length > 0xffffffff || dir.length >= 0xffff) throw new Error("This pack is too big for one zip. Split the batch.");
      const h = Buffer.alloc(30);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
      dir.push(c, name);
      await put(Buffer.concat([h, name]));
      await put(data);
      off += 30 + name.length + data.length;
    },
    async end() {
      const central = Buffer.concat(dir), e = Buffer.alloc(22), n = dir.length / 2;
      e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(central.length, 12); e.writeUInt32LE(off, 16);
      await put(Buffer.concat([central, e]));
    },
  };
}
