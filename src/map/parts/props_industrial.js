// Industrial goods of the Salzwerk: drums (scan of Poly Haven, CC0, file of the Hallenbad), pallets, salt in sacks, crates, gas bottles in their rack, cable drums. Built in props/, placed by layout.js.
import * as THREE from 'three';
import { twice, yard, marks } from './props/forge.js';
import * as piece from './props/cover.js';
import { models } from '../salzwerk/models.js';
const NAME = 'props_industrial', M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
const PRINT = [['PUMPE 3', 'NICHT STÜRZEN'], ['ERSATZTEILE', 'SZW 1174'], ['GLAS ↑', 'VORSICHT'], ['VENTILE DN 80', 'SZW 0932'], ['LAGER 2', 'TROCKEN HALTEN']];
export async function build(ctx, L) {
  const kit = ctx.map, b = kit.builder(), y = yard(ctx, NAME), t = marks(ctx, NAME), rnd = kit.random('industrial scans'), list = (kind) => L.propsOf(NAME, kind), make = (seed, f) => twice(ctx, seed, f), solid = (p, h, w = 1.2, d = 1.0) => b.colliderBox(p.x, L.groundY(p.x, p.z) + (p.y ?? 0), p.z, w, h, d, 'wood', { rotY: p.rot });

  // ---- four drums each: scanned ones, now and then a plastic one
  const m = models(ctx), TINT = [0xffffff, 0xd8b48a, 0x9fc3bd, 0xe2c08c, 0xb9b4aa], PLAIN = [0x34566b, 0x7d3a2a, 0x3a7671, 0xa06f2c, 0x77736a], light = [], drums = [];
  for (const [k, p] of list('barrels').entries()) for (let i = 0; i < 4; i++) { const x = p.x + ((i % 2) - 0.5) * 0.66 + rnd(-0.03, 0.03), z = p.z + ((i >> 1) - 0.5) * 0.66 + rnd(-0.03, 0.03), h = L.groundY(p.x, p.z); const turn = rnd(0, 6.28), pick = Math.floor(rnd(0, 4.99)); if (ctx.mobile) light.push({ matrix: M(x, h, z, 0, turn), tint: PLAIN[pick] }); else m.put(i === 3 && k % 3 === 1 ? 'barrel_plastic' : 'drum', m.at(x, h, z, turn), { tint: TINT[pick] }); b.collider(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 12).translate(x, h + 0.44, z), 'metal'); }
  const scans = await m.objects(); drums.push(...scans); if (light.length) y.put(make('light drum', (w) => w.lathe('pPaint', 0, 0, 0, [[0, 0.02], [0.27, 0.02], [0.285, 0], [0.285, 0.28], [0.294, 0.295], [0.285, 0.31], [0.285, 0.57], [0.294, 0.585], [0.285, 0.6], [0.285, 0.88], [0.27, 0.86], [0, 0.86]], { seg: 12 })), light);

  // ---- pallets, empty or with salt
  const pallets = [], sacks = []; for (const kind of ['pallets', 'sacks']) for (const p of list(kind)) { const at = kit.place(p); for (let i = 0; i < p.n; i++) pallets.push(at.clone().multiply(M(rnd(-0.015, 0.015), i * 0.14, rnd(-0.015, 0.015), 0, rnd(-0.02, 0.02) + (i % 2) * Math.PI))); if (kind === 'pallets') solid(p, p.n * 0.14); else { const layers = p.n > 1 ? 4 : 5; sacks.push([at, p.n, layers]); solid(p, p.n * 0.14 + layers * 0.138); } }
  y.put(make('pallet', (w) => piece.pallet(w)), pallets.filter((_, i) => i % 3)); y.put(make('pallet b', (w) => piece.pallet(w, { missing: 1 })), pallets.filter((_, i) => i % 3 === 0));
  const { made: skin, ...sack } = make('sack', (w) => { w.stripe = 'cBlue'; return piece.bag(w, 'cBag', ...piece.SACK, { nu: 12, nv: 10, soft: 0.42, lumps: 0.008 }); }), all = [];
  for (const [at, n, layers] of sacks) { const pile = piece.sackPile(kit.pose, layers, rnd, n * 0.14); if (n === 1) pile.splice(-2, 1); for (const s of pile) { const q = at.clone().multiply(s.m); all.push({ matrix: q, tint: [0xd2ccbe, 0xc6bfae, 0xdad5c8][Math.floor(rnd(0, 2.99))], wear: rnd(0.1, 0.8) }); if (!ctx.mobile) piece.print(t, skin, q, { top: s.last, sides: s.faces }); } } y.put(sack, all, { at: 10 });

  // ---- crates of 1.2 and 0.8 m
  const big = [[], [], []], small = []; list('crate').forEach((p, i) => { const s = p.size ?? 1.2, at = kit.place(p); solid(p, s, s, s); if (s < 1) small.push(at.clone().multiply(new THREE.Matrix4().makeScale(s / 0.8, s / 0.8, s / 0.8))); else big[p.x === 10 || p.x === 30.5 ? 2 : i % 2].push(at); // two of them were opened in the last hour
    if (ctx.mobile) return; const [a, c] = PRINT[i % PRINT.length], h = s / 2, f = s / 1.2; for (const r of [0, 1, 2, 3]) { const q = at.clone().multiply(M(0, 0, 0, 0, (r * Math.PI) / 2, 0)), flat = r % 2 === 0; t.put(a, q.clone().multiply(M(flat ? -0.16 * f : 0, s * (flat ? 0.75 : 0.56), h - 0.022 * f - 0.0005)), { height: 0.075 * f, color: 0x1d1a16 }); t.put(c, q.clone().multiply(M(flat ? 0.14 * f : 0, s * (flat ? 0.29 : 0.4), h - 0.022 * f - 0.0005)), { height: 0.052 * f, color: r === 2 ? 0x7a2219 : 0x1d1a16 }); } });
  y.put(make('crate new', (w) => piece.crate(w, 1.2)), big[0]); y.put(make('crate old', (w) => piece.crate(w, 1.2, { mat: 'swCrateOld' })), big[1]); y.put(make('crate open', (w) => piece.crate(w, 1.2, { open: 0.3 })), big[2]); y.put(make('crate small', (w) => piece.crate(w, 0.8, { mat: 'swCrateOld' })), small);

  // ---- gas bottles and cable drums
  const racks = list('gas').map((p) => { b.colliderBox(p.x, L.groundY(p.x, p.z), p.z, 1.2, 1.5, 0.56, 'metal', { rotY: p.rot }); return kit.place(p); }); y.put(make('gas', (w) => piece.gasRack(w, ['pRed', 'pGrey', 'pRed', 'pGreen', 'pGrey', 'pBlue', null, 'pRed'])), racks);
  const reels = list('drum').map((p) => { const at = kit.place(p); for (const s of [-1, 1]) b.collider(new THREE.CylinderGeometry(0.8, 0.8, 0.07, 20).rotateX(Math.PI / 2).translate(0, 0.8, s * 0.405), 'wood', { matrix: at }); b.collider(new THREE.CylinderGeometry(0.57, 0.57, 0.75, 14).rotateX(Math.PI / 2).translate(0, 0.8, 0), 'wood', { matrix: at }); return at; }); y.put(make('drum', piece.drum), reels);
  return { objects: [...drums, ...y.objects(), t.mesh()].filter(Boolean), colliders: b.result().colliders, update: y.update };
}
