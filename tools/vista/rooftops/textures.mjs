// Packs the scans for src/map/vista/rooftops.js into two KTX2 texture arrays (colour 768, normal+roughness 512).
// node tools/vista/rooftops/textures.mjs <polyhavenRepo> <folder holding node_modules/ktx2-encoder>   (one process, about a minute)
// 768 because the encoder takes at most 12.5 million texels at once; at 40 m a screen shows about 20 texels per metre, a scope 120.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), sharp = createRequire(ROOT + '/')('sharp'); sharp.concurrency(1);
const [, , REPO, ENC] = process.argv, OUT = ROOT + '/public/vista/rooftops', T = REPO + '/textures/', M = REPO + '/models/', C = 768, N = 512;
const tex = (id) => ({ c: `${T}${id}/color.jpg`, n: `${T}${id}/normal.jpg`, a: `${T}${id}/arm.jpg` });
const own = (id) => ({ c: `${ROOT}/public/textures/${id}/color.webp`, n: `${ROOT}/public/textures/${id}/normal.webp`, a: `${ROOT}/public/textures/${id}/orm.webp` });
const mod = (id, part) => { const d = `${M}${id}/textures/`, f = fs.readdirSync(d), g = (k) => { const x = f.find((n) => n.startsWith(part + '_' + k)); if (!x) throw new Error(part + ' ' + k); return d + x; }; return { c: g('diff'), n: g('nor_gl'), a: f.some((n) => n.startsWith(part + '_arm')) ? g('arm') : null, r: 0.7 }; };
// Colour fixes work on 0..1 display values. neutral() removes the paint colour, so the build can tint a copy.
const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11, sat = (k, g = 1, t = [1, 1, 1]) => (p) => { const l = lum(p); return p.map((v, i) => (l + (v - l) * k) * g * t[i]); };
const neutral = (mean, contrast = 1, chroma = 0.25) => (p, m) => { const l = lum(p), ml = lum(m); return p.map((v, i) => mean + (l - ml) * contrast + (v - l - (m[i] - ml)) * chroma * 3); };
const rustPaint = (p) => { const r = Math.min(1, Math.max(0, (p[0] - p[2] - 0.44) * 3.2)); return [0.8, 0.8, 0.79].map((v, i) => v * (0.94 + lum(p) * 0.08) * (1 - r) + p[i] * [0.62, 0.55, 0.75][i] * r); };
const cell = (draw) => ({ draw });
const cloth = (kind) => cell((x, y) => { const w = 0.965 + 0.035 * Math.sin(x * 900) * Math.sin(y * 900), s = (v, n, k) => ((v * n) % 1) < k; let c = [0.9, 0.89, 0.86];
  if (kind === 'stripe') c = s(x, 7, 0.45) ? [0.24, 0.36, 0.5] : c; if (kind === 'check') { const a = s(x, 9, 0.5), b = s(y, 9, 0.5); c = a && b ? [0.62, 0.2, 0.17] : a || b ? [0.8, 0.55, 0.51] : c; } if (kind === 'towel' && (y > 0.84 && y < 0.93 || y > 0.07 && y < 0.12)) c = [0.55, 0.55, 0.55]; return [c.map((v) => v * w), [0.5, 0.5], 0.95]; });
const solar = cell((x, y) => { const fx = (x * 6) % 1, fy = (y * 6) % 1, line = fx < 0.04 || fy < 0.04, bus = Math.abs(fx - 0.35) < 0.012 || Math.abs(fx - 0.69) < 0.012, corner = Math.min(fx, 1 - fx) + Math.min(fy, 1 - fy) < 0.12; return [line || corner ? [0.55, 0.57, 0.6] : bus ? [0.45, 0.48, 0.52] : [0.05, 0.075 + 0.02 * Math.sin(fy * 60), 0.15], [0.5, 0.5], 0.18]; });
// A window seen from outside: dark room, a curtain at the sides, reflection of the sky at the top.
const pane = cell((x, y) => { const e = 0.24 + 0.05 * Math.sin(y * 7), cur = x < e || x > 1 - e * 0.8, fold = 0.75 + 0.25 * Math.sin((x < e ? x : 1 - x) * 130 + Math.sin(y * 5)), sky = Math.max(0, 0.55 - y) * 0.25; const b = cur ? [0.5, 0.48, 0.43].map((v) => v * fold * 0.75) : [0.045, 0.05, 0.055]; return [b.map((v, i) => v + sky * [0.8, 0.95, 1.1][i]), [0.5, 0.5], 0.1]; });
export const LAYERS = [
  { ...tex('clay_roof_tiles_02'), f: sat(0.62, 1, [1, 1, 0.98]) }, { ...tex('roof_09'), f: sat(0.95, 1.05) }, { ...tex('asbestos_sheet_02'), f: sat(1, 1.2, [1, 1, 0.97]) }, { ...tex('worn_corrugated_iron'), f: sat(0.8, 1.02) },
  { ...tex('box_profile_metal_sheet'), f: neutral(0.8, 1.6, 0.1) }, { ...tex('tarred_gravel'), f: neutral(0.56, 1.1, 0.4) }, { ...tex('yellow_plaster'), f: neutral(0.78, 1, 0.3) }, { ...tex('damaged_plaster'), f: sat(0.9, 1.05) },
  { ...tex('white_rough_plaster'), f: sat(0.9, 0.92) }, { ...tex('brick_wall_10'), f: (p) => sat(1.05, 1.75, [1.12, 0.98, 0.9])(p) }, { ...tex('concrete_wall_008'), f: sat(0.55, 1.1) }, { ...tex('rusty_metal_02'), f: rustPaint },
  { ...own('Wood092'), f: sat(0.42, 0.85) },
  { atlas: [cloth('stripe'), cloth('plain'), cloth('check'), cloth('towel')] },
  { atlas: [mod('exterior_aircon_unit', 'exterior_aircon_unit_01'), mod('exterior_aircon_unit', 'exterior_aircon_unit_rusted_01'), mod('modular_airduct_rectangular_01', 'modular_airduct_rectangular_01_parts01'), mod('modular_airduct_rectangular_01', 'modular_airduct_rectangular_01_parts02')] },
  { atlas: [mod('modular_airduct_circular_01', 'modular_airduct_circular_01'), mod('utility_box_01', 'utility_box_01'), mod('modular_industrial_pipes_01', 'modular_industrial_pipes_01_group01'), mod('modular_industrial_pipes_01', 'modular_industrial_pipes_01_group02')] },
  { atlas: [mod('rollershutter_window_01', 'rollershutter_window_01'), mod('rollershutter_window_02', 'rollershutter_window_02'), mod('rollershutter_door', 'rollershutter_door'), mod('plastic_monobloc_chair_01', 'plastic_monobloc_chair_01')] },
  { atlas: [mod('planter_box_02', 'planter_box_02'), mod('plastic_crate_02', 'plastic_crate_02'), pane, solar] },
];
const raw = (f, s) => sharp(f).resize(s, s, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
// One tile of the wanted sizes: colour with a little of the scan's occlusion, and nx, ny, roughness.
async function tile(L, c, n) {
  const col = Buffer.alloc(c * c * 4, 255), nr = Buffer.alloc(n * n * 4, 255), put = (b, i, v) => { b[i] = Math.max(0, Math.min(255, Math.round(v * 255))); };
  if (L.draw) { for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) { const [p] = L.draw((x + 0.5) / c, (y + 0.5) / c); for (let k = 0; k < 3; k++) put(col, (y * c + x) * 4 + k, p[k]); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [, d, r] = L.draw((x + 0.5) / n, (y + 0.5) / n), i = (y * n + x) * 4; put(nr, i, d[0]); put(nr, i + 1, d[1]); put(nr, i + 2, r); } return { col, nr }; }
  const a = await raw(L.c, c), ao = L.a ? await raw(L.a, c) : null, b = await raw(L.n, n), r = L.a ? await raw(L.a, n) : null, mean = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < a.length; i += 3) s += a[i]; return s / (a.length / 3) / 255; });
  for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { let p = [a[i] / 255, a[i + 1] / 255, a[i + 2] / 255]; if (L.f) p = L.f(p, mean); const o = ao ? 0.45 + 0.55 * ao[i] / 255 : 1; for (let k = 0; k < 3; k++) put(col, j + k, p[k] * o); }
  for (let i = 0, j = 0; i < b.length; i += 3, j += 4) { nr[j] = b[i]; nr[j + 1] = b[i + 1]; put(nr, j + 2, r ? r[i + 1] / 255 : L.r ?? 0.8); } return { col, nr };
}
async function layer(L) {
  if (!L.atlas) return tile(L, C, N); const col = Buffer.alloc(C * C * 4, 255), nr = Buffer.alloc(N * N * 4, 255), blit = (d, D, s, S, q) => { const ox = (q % 2) * S, oy = (q >> 1) * S; for (let y = 0; y < S; y++) s.copy(d, ((y + oy) * D + ox) * 4, y * S * 4, (y + 1) * S * 4); };
  for (let q = 0; q < 4; q++) { const t = await tile(L.atlas[q], C / 2, N / 2); blit(col, C, t.col, C / 2, q); blit(nr, N, t.nr, N / 2, q); } return { col, nr };
}
const d = path.resolve(ENC, 'node_modules/ktx2-encoder/dist/basis') + '/', B = await (await import(pathToFileURL(d + 'basis_encoder.js').href)).default({ wasmBinary: fs.readFileSync(d + 'basis_encoder.wasm'), print: (s) => process.env.VERBOSE && console.log(s), printErr: (s) => process.env.VERBOSE && console.log(s) }); B.initializeBasis();
function encode(list, size, srgb, file) {
  const e = new B.BasisEncoder(), t = Date.now(); if (process.env.VERBOSE) e.setDebug(true); e.setCreateKTX2File(true); e.setTexType((B.basis_texture_type?.cBASISTexType2DArray?.value) ?? 1); e.setFormatMode(srgb ? B.basis_tex_format.cETC1S.value : B.basis_tex_format.cUASTC_LDR_4x4.value);
  list.forEach((b, i) => e.setSliceSourceImage(i, new Uint8Array(b), size, size, B.ldr_image_type?.cRGBA32?.value ?? 0));
  if (srgb) { e.setQualityLevel(200); e.setETC1SCompressionLevel(1); } else { e.setPackUASTCFlags(1); e.setRDOUASTC(true); e.setRDOUASTCQualityScalar(2.5); e.setKTX2UASTCSupercompression(true); }
  e.setPerceptual(srgb); e.setMipSRGB(srgb); e.setKTX2AndBasisSRGBTransferFunc(srgb); e.setMipGen(true); const out = new Uint8Array(40 << 20), n = e.encode(out); e.delete(); if (!n) throw new Error('encode failed'); fs.writeFileSync(`${OUT}/${file}`, out.slice(0, n)); console.log(file, (n / 1e6).toFixed(2) + ' MB', Date.now() - t + ' ms');
}
fs.mkdirSync(OUT, { recursive: true }); const all = []; for (const L of LAYERS) all.push(await layer(L));
if (process.env.SHEET) await sharp({ create: { width: 6 * 512, height: 3 * 512, channels: 3, background: '#000' } }).composite(await Promise.all(all.map(async (l, i) => ({ input: await sharp(l.col, { raw: { width: C, height: C, channels: 4 } }).resize(512, 512).png().toBuffer(), left: (i % 6) * 512, top: Math.floor(i / 6) * 512 })))).jpeg({ quality: 85 }).toFile(process.env.SHEET);
if (process.env.ONLY !== 'color') encode(all.map((l) => l.nr), N, false, 'normal.ktx2');
if (process.env.ONLY !== 'normal') encode(all.map((l) => l.col), C, true, 'color.ktx2');
