// Industrial props of the Salzwerk: scanned steel drums and paper sacks (Poly Haven, CC0, files of the Hallenbad) in place of the plain ones, everything else and the collision from base.
import * as THREE from 'three';
import { build as base } from '../base/props_industrial.js';
const SCANNED = ['barrels', 'sacks'];
export async function build(ctx, L) {
  const { map } = ctx, load = (id) => map.model(`maps/hallenbad/models/${id}.glb`), [drum, bag] = ctx.mobile ? [] : await Promise.all([load('Barrel_01'), load('cement_bag')]); if (!drum || !bag) return base(ctx, L);
  const part = 'props_industrial', rnd = map.random('industrial scans');
  const r = base(ctx, { ...L, propsOf: (p, kind) => kind === 'pallets' ? [...L.propsOf(p, 'pallets'), ...L.propsOf(p, 'sacks')] : SCANNED.includes(kind) ? [] : L.propsOf(p, kind) }), objects = [...(r.objects ?? [])], colliders = [...(r.colliders ?? [])];
  const drums = [], tints = [], bags = [], COLOURS = [0xffffff, 0xd8b48a, 0x9fc3bd, 0xe2c08c, 0xb9b4aa];
  for (const p of L.propsOf(part, 'barrels')) for (let i = 0; i < 4; i++) {
    const x = p.x + ((i % 2) - 0.5) * 0.66 + rnd(-0.05, 0.05), z = p.z + ((i >> 1) - 0.5) * 0.66 + rnd(-0.04, 0.04), y = L.groundY(p.x, p.z); drums.push(map.pose(x, y, z, 0, rnd(0, 6.28), 0, 1)); tints.push(new THREE.Color(COLOURS[Math.floor(rnd(0, COLOURS.length - 0.01))]));
    colliders.push({ geometry: new THREE.CylinderGeometry(0.29, 0.29, 0.88, 12).translate(x, y + 0.44, z), surface: 'metal' });
  }
  for (const p of L.propsOf(part, 'sacks')) { const at = map.place(p), y = p.n * 0.14; for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) if (k < 3 || i % 5) bags.push(at.clone().multiply(map.pose(((i % 3) - 1) * 0.385 + rnd(-0.015, 0.015), y + k * 0.142, ((i / 3 | 0) - 0.5) * 0.57 + rnd(-0.02, 0.02), rnd(-0.03, 0.03), rnd(-0.05, 0.05) + (k % 2) * Math.PI, rnd(-0.03, 0.03), 0.84))); }
  // Four bounds instead of one, so that what is behind the player is left out.
  const lay = (scene, list, colours, name) => { scene.updateMatrixWorld(true); const half = [0, 1].map((h) => list.map((m, i) => [m, colours?.[i]]).filter(([m]) => (m.elements[12] > 0) === !!h)); scene.traverse((o) => { if (o.isMesh) for (const some of half) if (some.length) { o.material.name = `salzwerk ${name}`; const mesh = map.instanced(o.geometry, o.material, some.map(([m]) => m.clone().multiply(o.matrixWorld))); if (colours) some.forEach(([, c], i) => mesh.setColorAt(i, c)); mesh.name = `salzwerk ${name}`; objects.push(mesh); } }); };
  lay(drum, drums, tints, 'drum'); lay(bag, bags, null, 'sack');
  return { ...r, objects, colliders };
}
