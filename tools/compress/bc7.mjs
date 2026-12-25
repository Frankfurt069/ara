// BC7 decoding for tests, so quality is measured on the blocks the graphics card samples and not on the encoder's own preview.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
/** Decodes through Pillow's DDS reader (python3 with pillow). Returns RGBA bytes. */
export function decodeBC7({ data, width, height }) {
  const h = Buffer.alloc(148); h.write('DDS '); [124, 0x81007, height, width, data.length, 0, 1].forEach((v, i) => h.writeUInt32LE(v, 4 + i * 4));
  h.writeUInt32LE(32, 76); h.writeUInt32LE(4, 80); h.write('DX10', 84); h.writeUInt32LE(0x1000, 108); [98, 3, 0, 1, 0].forEach((v, i) => h.writeUInt32LE(v, 128 + i * 4));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc7-')), f = path.join(dir, 'a.dds'); fs.writeFileSync(f, Buffer.concat([h, data]));
  try { const r = spawnSync('python3', ['-I', '-c', 'import sys;from PIL import Image;sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())', f], { maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); return r.stdout; }
  finally { fs.rmSync(dir, { recursive: true }); }
}
