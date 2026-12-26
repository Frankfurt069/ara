// Every object of the quarter at final quality. What is solid comes from base/props.js (one box or cylinder each), the picture from dress/: scanned models, timber and leather pieces, the van.
import * as THREE from 'three';
import { materials } from '../blockout/materials.js';
import { build as base, RECIPES as SIMPLE, simple, line } from '../base/props.js';
import { bones } from '../arch/skeleton.js';
import { models } from '../dress/models.js';
import { kit, RECIPES } from '../dress/recipes.js';
import { ROOM_RECIPES } from '../dress/rooms.js';
import { posterMaterial } from '../dress/posters.js';
import { washing } from '../dress/cloth.js';
import { van } from '../dress/van.js';
import { dressing } from '../dress/dressing.js';
import { foliageMaterial, linden } from '../dress/foliage.js';
import { seen } from '../dress/seen.js';

const EXTRA = { // plain materials of single trades: colour, roughness, metalness
  hoop: [0x4a4038, 0.62, 0.75, 'metal'], castiron: [0x2b2a29, 0.55, 0.6, 'metal'], brass: [0xb08a45, 0.32, 0.95, 'metal'], copper: [0xb5663c, 0.34, 0.95, 'metal'], rubber: [0x141414, 0.82, 0, 'fabric'], bottle: [0x16261a, 0.1, 0.1, 'glass'], brew: [0x2a160a, 0.12, 0, 'dirt'], lime: [0x7d7762, 0.6, 0, 'dirt'], suds: [0x9fa9a6, 0.15, 0, 'dirt'],
  cheese: [0xd9a53c, 0.55, 0, 'dirt'], sausage: [0x5e1f14, 0.45, 0, 'fabric'], lampRed: [0x7a0d0a, 0.18, 0.1, 'glass'], lampAmber: [0xb5590f, 0.2, 0.1, 'glass'], enamel: [0x20382c, 0.28, 0, 'metal'], enamelin: [0xc4bba4, 0.4, 0, 'metal'], lampglass: [0x9aa39a, 0.2, 0, 'glass'], plate: [0xaaa594, 0.45, 0, 'metal'],
};
export async function build(ctx, L) {
  materials(ctx); const mats = ctx.map.materials, plain = !!ctx.mobile; for (const [name, [color, roughness, metalness, hit]] of Object.entries(EXTRA)) { const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); m.name = name; if (name === 'enamelin') m.side = THREE.DoubleSide; mats.set(name, m, hit); }
  { const m = new THREE.MeshStandardMaterial({ color: 0x1a0a05, emissive: 0xff5a18, emissiveIntensity: 2.2, roughness: 1 }); m.name = 'ember'; mats.set('ember', m, 'dirt'); const w = ctx.map.material('timber').clone(); w.name = 'boatwood'; w.side = THREE.DoubleSide; w.color.setRGB(0.62, 0.5, 0.4); mats.set('boatwood', w, 'wood'); }
  posterMaterial(ctx); foliageMaterial(ctx);
  const M = await models(ctx), colliders = await bones(ctx, L, base), b = ctx.map.builder(), look = { ...RECIPES, ...ROOM_RECIPES }, PAINT = ['paintWhite', 'paintOchre', 'paintGrey']; let vans = 0;
  if (!M.has('barrel')) throw new Error('the models of the Gerbergasse are missing');
  for (const [i, p] of L.props.entries()) {
    const [w, h, d, mat] = L.kinds[p.kind], m = ctx.map.place(p, p.size ?? 1), K = kit(b, m, M, plain, i + 1), at = { p, w, h, d, mat };
    try { if (p.kind === 'linden') linden(b, m, plain); else if (p.kind === 'van') van(K, PAINT[vans % 3], vans++); else if (look[p.kind]) look[p.kind](K, at); else (SIMPLE[p.kind] ?? SIMPLE.plain)(simple(ctx, b, p, L)); } catch (e) { console.warn(`[gerbergasse ${p.kind}]`, e); }
  }
  for (const [i, l] of (L.lines ?? []).entries()) if (l.kind === 'pennants') line(b, l); else washing(kit(b, new THREE.Matrix4(), M, plain, i + 71), l); dressing(ctx, L, b, M, plain);
  const r = b.result({ colliders, update: seen(ctx, L, plain) }); M.flush(r.batches); return r;
}
