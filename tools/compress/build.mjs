// Compresses the texture sets of the game to KTX2.   node tools/compress/build.mjs [filter ...] [--all] [--force] [--dry] [--no4k] [--seconds 90]
//   First time: npm install --prefix tools/compress
//   Default: sets whose folder name occurs in src/ (unused sets are skipped, --all takes them too). filter = part of the path, e.g. Metal063
//   Only new or changed pictures are encoded (tools/compress/state.json remembers source and recipe); outputs without a source are deleted.
//   --seconds stops after that time; call it again to go on. A 2K map takes 10 to 60 s on one core.
// Output: public/textures-gpu/<path>/<map>.<1k|2k|4k>.ktx2 and public/textures-gpu/manifest.json, read by src/core/compressed.js.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
import { basis, encode, transcode } from './basis.mjs'; import { MAX_EDGE, ROOTS, TYPES, kindOf } from './recipes.mjs'; import { keyOf } from '../../src/core/assets/textureManifest.js';
sharp.concurrency(1); sharp.cache(false);
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), pub = path.join(root, 'public'), out = path.join(pub, 'textures-gpu'), stateFile = path.join(here, 'state.json');
const args = process.argv.slice(2), has = (f) => args.includes(f), at = args.indexOf('--seconds'), limit = at < 0 ? Infinity : +args[at + 1] * 1000, filters = args.filter((a, i) => !a.startsWith('--') && i !== at + 1 + (at < 0 ? args.length : 0));
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }, write = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(v, null, 1)); fs.renameSync(f + '.tmp', f); };
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).map((f) => String(f).split(path.sep).join('/')).sort() : []);
const code = walk(path.join(root, 'src')).filter((f) => /\.(js|json)$/.test(f)).map((f) => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
// A set counts as used as a whole, unless the code only names single files of it such as 'textures/Rock058/normal.webp'.
const used = (set, map) => new RegExp(`\\b${set}\\b(?!/\\w+\\.)|\\b${set}/${map}\\.`).test(code);
const label = (n) => (n >= 1024 ? Math.round(n / 1024) + 'k' : String(n)), state = read(stateFile, {}), started = Date.now();

/** Every picture by key: the largest source and the sizes to make. */
async function jobs() {
  const byKey = new Map();
  for (const r of ROOTS) for (const f of walk(path.join(pub, r.dir))) {
    if (!/\.(webp|png|jpe?g|avif)$/i.test(f)) continue; const rel = `${r.dir}/${f}`, key = keyOf(rel), set = key.split('/').at(-2);
    if (!has('--all') && r.dir === 'textures' && !used(set, key.split('/').at(-1))) continue;
    const m = await sharp(path.join(pub, rel)).metadata(), e = byKey.get(key) ?? { key, flip: r.flip, sources: [] }; e.sources.push({ rel, size: Math.max(m.width, m.height), width: m.width, height: m.height }); byKey.set(key, e);
  }
  const list = [];
  for (const { key, flip, sources } of byKey.values()) {
    sources.sort((a, b) => a.size - b.size); const big = sources.at(-1), sizes = new Set(sources.map((s) => s.size)); if (big.size > 2048) sizes.add(2048);
    for (const size of sizes) {
      if (size > MAX_EDGE || (size > 2048 && has('--no4k'))) continue; const s = sources.find((x) => x.size >= size), k = size / s.size, w = Math.round(s.width * k), h = Math.round(s.height * k);
      if (w % 4 || h % 4) { console.warn('skipped, edges must be multiples of 4:', s.rel, w, h); continue; }
      list.push({ key, flip, src: s.rel, size, width: w, height: h, kind: kindOf(path.posix.basename(key)), file: `textures-gpu/${key.replace(/^textures\//, '')}.${label(size)}.ktx2` });
    }
  }
  return list;
}
const hash = (j) => createHash('sha1').update(fs.readFileSync(path.join(pub, j.src))).update(JSON.stringify([TYPES[j.kind], j.flip, j.width, j.height, 1])).digest('hex');
function quality(a, b, mean) { const e = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) e[c] += (a[i + c] - b[i + c]) ** 2; const db = (v) => 10 * Math.log10(65025 / (v / (a.length / 4) || 1e-9)); return mean ? db((e[0] + e[1] + e[2]) / 3) : Math.min(...e.map(db)); }
async function make(j) {
  const { steps, target, mean, ...flags } = TYPES[j.kind], pic = (p) => p.ensureAlpha().toColourspace('srgb').raw().toBuffer(); let img = sharp(path.join(pub, j.src)); if (j.flip) img = img.flip(); img = img.resize(j.width, j.height, { fit: 'fill', kernel: 'lanczos3' });
  const data = await pic(img), n = Math.min(768, j.width, j.height), crop = await pic(sharp(data, { raw: { width: j.width, height: j.height, channels: 4 } }).extract({ left: ((j.width - n) >> 3) * 4, top: ((j.height - n) >> 3) * 4, width: n, height: n }));
  let step, db; for (step of steps) { db = quality(crop, (await transcode(await encode({ data: crop, width: n, height: n }, { ...flags, ...step, mips: false, wrap: false }), 0, 'cTFRGBA32')).data, mean); if (db >= (step.target ?? target)) break; }
  const file = await encode({ data, width: j.width, height: j.height }, { ...flags, ...step }), check = await transcode(file, 0, 'cTFRGBA32'); if (check.width !== j.width || check.levels !== Math.floor(Math.log2(Math.max(j.width, j.height))) + 1) throw new Error(`bad result for ${j.src}: ${check.width}, ${check.levels} levels`);
  const f = path.join(pub, j.file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', file); fs.renameSync(f + '.tmp', f);
  return { step: `${step.mode}:${step.quality}`, db: +quality(data, check.data, mean).toFixed(1), bytes: file.length };
}

const list = await jobs(), wanted = new Set(list.map((j) => j.file)), fresh = (j) => !has('--force') && state[j.file]?.hash === hash(j) && fs.existsSync(path.join(pub, j.file));
const todo = list.filter((j) => (!filters.length || filters.some((f) => j.src.includes(f))) && !fresh(j)); console.log(`${list.length} files wanted, ${todo.length} to do`);
if (has('--dry')) { for (const j of todo) console.log(j.src, '->', j.file); process.exit(); }
if (todo.length) await basis(); let stopped = false;
for (const [i, j] of todo.entries()) {
  if (Date.now() - started > limit) { stopped = true; console.log('time is up,', todo.length - i, 'left'); break; }
  const t = Date.now(), h = hash(j); try { state[j.file] = { hash: h, ...(await make(j)) }; } catch (e) { console.error('FAILED', j.src, e.message ?? e); process.exitCode = 1; continue; }
  write(stateFile, state); publish(); const s = state[j.file]; console.log(j.file, s.step, s.db + ' dB', (s.bytes / 1048576).toFixed(2) + ' MB', ((Date.now() - t) / 1000 | 0) + ' s');
}
if (!stopped) for (const f of Object.keys(state)) if (!wanted.has(f) && !(has('--no4k') && f.includes('.4k.'))) { delete state[f]; fs.rmSync(path.join(pub, f), { force: true }); console.log('removed', f); }
write(stateFile, state);
function publish() {
  const files = {}; let bytes = 0; for (const j of list) if (state[j.file] && fs.existsSync(path.join(pub, j.file))) { (files[j.key] ??= []).push([j.file, j.size, j.flip ? 1 : 0]); bytes += state[j.file].bytes; }
  write(path.join(out, 'manifest.json'), { files }); return [files, bytes];
}
const [files, bytes] = publish(); console.log(Object.keys(files).length, 'textures,', Object.values(files).flat().length, 'files,', (bytes / 1048576).toFixed(1), 'MB');
