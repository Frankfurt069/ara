// node tools/mobile/build.mjs [only]     Small copies of the game's files for phones, in public/mobile/ under the same names, plus the list files.json.
// Run it through tools/test/heavy.sh whenever a listed source changed; finished files are skipped (source time and rule are remembered in tools/mobile/state.json).
// only = start of a path, e.g. "models/weapons". How the game finds the copies: src/mobile/files.js. Sounds get an AAC twin for iPhones that cannot read Ogg.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, meshopt, dedup, prune } from '@gltf-transform/functions'; import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const run = promisify(execFile), ROOT = path.resolve(import.meta.dirname, '../..'), PUB = path.join(ROOT, 'public'), OUT = path.join(PUB, 'mobile'), STATE = path.join(import.meta.dirname, 'state.json'), only = process.argv[2] ?? '';
sharp.concurrency(2);
const pic = (edge, quality = 78) => ({ kind: 'pic', edge, quality }), glb = (tris, error = 0.02) => ({ kind: 'glb', tris, error, names: true });
// First rule that fits wins. null = no copy, the phone takes the normal file.
const RULES = [
  [/^textures\/.*\/(4k|8k)\//, null], [/^textures\/[^/]+\/(color)\.webp$/, pic(512, 80)], [/^textures\/[^/]+\/(normal|orm)\.webp$/, pic(512, 76)],
  [/^models\/weapons\/[^/]+\/tex\/[^/]+\/1k\/orm[^/]*\.webp$/, pic(512)], [/^models\/weapons\/[^/]+\/tex\/[^/]+\/1k\/[^/]+\.webp$/, null],
  [/^models\/(equipment|attachments|arms)\/.*\/(1k|2k)\/[^/]+\.webp$/, pic(512)], [/^models\/arms\/.*orm\.webp$/, pic(512)], [/^models\/arms\/.*\.webp$/, pic(1024)],
  [/^models\/characters\/(man|kit_\w+)\.glb$/, null], [/^models\/characters\/textures\/2k\/(base|kit)_\w\/color\.webp$/, pic(1024)], // soldiers: small files with levels of detail, phones start at the second level
  [/^models\/characters\/textures\/(2k|shared)\/.*\.webp$/, pic(512)],
  [/^models\/weapons\/([^/]+)\/\1\.glb$/, glb(16000)], [/^models\/weapons\/.*\.tp\.glb$/, { ...glb(1900, 0.04), seams: 0.05 }], [/^models\/characters\/gear_\w+\.glb$/, glb(3600, 0.04)], [/^models\/characters\/[^/]+\.glb$/, glb(2000, 0.04)],
  [/^models\/arms\/.*\.glb$/, null], [/^models\/(equipment|attachments)\/.*\.glb$/, glb(5000, 0.03)], // the arms bring their own light model
  [/^hdri\/.*puresky.*\.hdr$/, { kind: 'hdr', edge: 1024 }], [/^hdri\/.*\.hdr$/, { kind: 'hdr', edge: 512 }],
  [/^fx\/explosion\/(blast)\.[^/]*2k\.webp$/, pic(1024)], [/^fx\/explosion\/marks\.[^/]*2k\.webp$/, pic(512)],
  [/^maps\/gerbergasse\/textures\/(linen|jute|leather|silt)\/.*\.webp$/, pic(256, 82)],
  [/^maps\/[^/]+\/textures\/.*\/color\.webp$/, pic(512, 80)], [/^maps\/[^/]+\/textures\/.*\.webp$/, pic(512, 76)], [/^maps\/[^/]+\/(models|props)\/.*\.webp$/, pic(512, 78)],
  [/^maps\/gerbergasse\/(posters|foliage|signs)\.webp$/, pic(512, 82)], [/^maps\/gerbergasse\/props\/props\.lo\.glb$/, glb(14000, 0.03)], // without closing the seams: the barrels would lose their staves
  [/^maps\/gerbergasse\/props\/props(\.lo)?\.glb$/, { ...glb(10000, 0.03), seams: 0.16 }],
  [/^fx\/.*\.ktx2$/, null],
  [/^vista\/[^/]+\/[^/]*\.webp$/, pic(1024)],
  [/^audio\/.*\.ogg$/, { kind: 'sound' }],
];
const extra = [[path.join(ROOT, 'src/weapons/look/maps'), 'assets', /\.webp$/, pic(512)], [path.join(ROOT, 'src/fx/assets'), 'assets', /^(base_smoke|muzzle)\.[^/]*webp$/, pic(1024)], [path.join(ROOT, 'src/fx/assets'), 'assets', /\.webp$/, pic(512)]]; // Vite moves these to assets/<name>-<hash>.webp
const walk = (d, base = d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name)).split(path.sep).join('/')]) : [];
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {}, files = {}, jobs = [], live = new Set();
const plan = (src, name, rule) => { const to = rule.kind === 'sound' ? name.slice(0, -4) + '.m4a' : name, s = fs.statSync(src), sign = `${s.size}|${Math.round(s.mtimeMs)}|${JSON.stringify(rule)}`; live.add(name); if (rule.kind !== 'sound') files[name] = to; if (only && !name.startsWith(only)) return; if (state[name]?.sign === sign && (state[name].skip || fs.existsSync(path.join(OUT, to)))) return; jobs.push({ src, name, to, rule, sign }); };
for (const name of walk(PUB)) { if (name.startsWith('mobile/')) continue; const r = RULES.find(([x]) => x.test(name)); if (r?.[1]) plan(path.join(PUB, name), name, r[1]); }
for (const [dir, as, test, rule] of extra) for (const f of walk(dir)) if (test.test(f) && !live.has(`${as}/${f}`)) plan(path.join(dir, f), `${as}/${f}`, rule);

let io; const reader = async () => { await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]); return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }); };
const count = (doc) => { const seen = new Set(); let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { if (seen.has(p)) continue; seen.add(p); n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; } return n; };
const MAKE = {
  async pic({ src, out, rule }) { const i = sharp(src, { limitInputPixels: false }), m = await i.metadata(); if (Math.max(m.width, m.height) <= rule.edge) return 'skip'; await i.resize({ width: m.width >= m.height ? rule.edge : null, height: m.height > m.width ? rule.edge : null, kernel: 'lanczos3' }).webp({ quality: rule.quality, alphaQuality: 90, effort: 5, smartSubsample: true }).toFile(out); },
  async hdr({ src, out, rule }) { await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `scale=${rule.edge}:${rule.edge / 2}:flags=area`, '-f', 'image2', '-c:v', 'hdr', out]); },
  async sound({ src, out }) { await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vn', '-c:a', 'aac', '-b:a', '72k', '-movflags', '+faststart', out]); },
  async glb({ src, out, rule }) {
    io ??= await reader(); const doc = await io.read(src), before = count(doc); await doc.transform(dedup({ keepUniqueNames: true }), weld());
    // Simplified in steps, because the small parts reach their limit long before the large ones.
    for (let i = 0, error = rule.error / 4; i < 4 && count(doc) > rule.tris * 1.08; i++, error *= 1.8) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: rule.tris / count(doc), error, lockBorder: false }));
    // Scans with a thousand texture islands do not get smaller that way. Here edges may close over the seams: a little blur in the picture, far fewer triangles.
    if (rule.seams && count(doc) > rule.tris * 1.08) { const k = rule.tris / count(doc), seen = new Set(); for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const x = p.getIndices(), at = p.getAttribute('POSITION'); if (!x || seen.has(x)) continue; seen.add(x);
      const v = new Float32Array(at.getCount() * 3), e = []; for (let i = 0; i < at.getCount(); i++) v.set(at.getElement(i, e), i * 3); const want = Math.max(24, Math.round(x.getCount() * k / 3)) * 3; if (want < x.getCount()) x.setArray(MeshoptSimplifier.simplify(new Uint32Array(x.getArray()), v, 3, want, rule.seams, ['Permissive', 'Prune'])[0]); } }
    await doc.transform(prune({ keepLeaves: true, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(out, doc); return `${Math.round(before)} -> ${Math.round(count(doc))} triangles`;
  },
};
const save = () => { for (const n of Object.keys(state)) if (!live.has(n)) { fs.rmSync(path.join(OUT, state[n].to), { force: true }); delete state[n]; } for (const n of Object.keys(files)) if (!state[n] || state[n].skip) delete files[n];
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))), sounds = Object.keys(state).filter((n) => state[n].to.endsWith('.m4a')).sort(); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'files.json'), JSON.stringify({ files: sorted })); fs.writeFileSync(path.join(OUT, 'sounds.json'), JSON.stringify(sounds)); fs.writeFileSync(STATE, JSON.stringify(state)); };
const until = Date.now() + (+process.env.SECONDS_MAX || 85) * 1000; let done = 0, bad = 0;
const worker = async () => { while (jobs.length && Date.now() < until) { const j = jobs.shift(); j.out = path.join(OUT, j.to); fs.mkdirSync(path.dirname(j.out), { recursive: true }); try { const r = await MAKE[j.rule.kind](j); state[j.name] = { sign: j.sign, to: j.to, ...(r === 'skip' && { skip: 1 }) }; if (j.rule.kind === 'glb') console.log(j.name, r); done++; } catch (e) { bad++; console.log('FAILED', j.name, e.message.slice(0, 200)); } } };
await Promise.all([worker(), worker(), worker()]); save(); console.log(`${done} made, ${bad} failed, ${jobs.length} left${jobs.length ? ', run again' : ''}`); process.exit(bad ? 1 : 0);
