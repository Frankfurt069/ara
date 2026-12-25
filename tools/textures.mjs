// Packs raw PBR sets into public/textures/<name>/{color,normal,orm}.webp (orm = AO, roughness, metalness).
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const [out, size, ...dirs] = process.argv.slice(2);
sharp.concurrency(1);
for (const d of dirs) {
  const files = fs.readdirSync(d); const find = (re) => { const f = files.find((x) => re.test(x) && /\.(jpg|png)$/.test(x)); return f && path.join(d, f); };
  const color = find(/_Color\./); if (!color) { console.log('skip', d); continue; }
  const name = path.basename(d).replace(/_2K-JPG$/, ''); const o = path.join(out, name); fs.mkdirSync(o, { recursive: true });
  const n = +size; const ch = async (f, v) => (f ? sharp(f).resize(n, n).toColourspace('b-w').extractChannel(0).raw().toBuffer() : Buffer.alloc(n * n, v));
  const [ao, ro, me] = await Promise.all([ch(find(/_AmbientOcclusion\./), 255), ch(find(/_Roughness\./), 200), ch(find(/_Metalness\./), 0)]);
  const orm = Buffer.alloc(n * n * 3); for (let i = 0; i < n * n; i++) { orm[i * 3] = ao[i]; orm[i * 3 + 1] = ro[i]; orm[i * 3 + 2] = me[i]; }
  await Promise.all([sharp(color).resize(n, n).webp({ quality: 88 }).toFile(o + '/color.webp'), sharp(find(/_NormalGL\./)).resize(n, n).webp({ quality: 92 }).toFile(o + '/normal.webp'),
    sharp(orm, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 88 }).toFile(o + '/orm.webp')]);
  console.log('ok', name);
}
