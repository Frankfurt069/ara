// Weeds and things left standing at the walls of the Salzwerk. Weeds grow along walls, at the feet of containers and in the joints of the yard slabs. The scanned plants are the ones of the Hallenbad (Poly Haven, CC0).
import * as THREE from 'three';
import { scan } from '../salzwerk/scans.js';
const KINDS = [['grass', 0.34, 1.5, 2.6], ['weed_a', 0.24, 1.1, 2], ['nettle', 0.16, 1.6, 3.2], ['weed_b', 0.16, 1.6, 2.8], ['fern_a', 0.1, 0.7, 1.15]]; // file, share, scale from, to
const AREA = [[-22, 0], [22, 0]], SLAB = 4; // two halves of the map, each with its own bounds, so that one of them can be left out of the picture
// Things against a wall, without collision, so only small or flat ones: file, number, distance from the wall, lean
const THINGS = [['cardboard_box_01', 9, 0.34, 0], ['trashbag', 8, 0.36, 0], ['wooden_bucket_01', 5, 0.32, 0], ['plastic_crate_02', 8, 0.36, 0], ['branches', 7, 0.45, 0], ['metal_toolbox', 3, 0.32, 0], ['wooden_ladder', 4, 0.3, -0.24]];
// The plants of the pack share one picture and one material, a little yellower than they were scanned
const FADE = new WeakMap(), faded = (from) => { let m = FADE.get(from); if (!m) { m = from.clone(); m.name = 'weeds'; m.color.setRGB(0.95, 0.9, 0.68); FADE.set(from, m); } return m; };
export async function build(ctx, L) {
  const { mobile } = ctx; if (mobile) return { objects: [] }; // phones: every megabyte is counted there
  const wanted = mobile ? 30 : { low: 150, medium: 260 }[ctx.settings?.quality] ?? 380, rnd = ctx.map.random('weeds'), { x0, x1, z0, z1 } = L.bounds, { raycast } = ctx.map;
  const ring = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.785), 0, Math.sin(i * 0.785))), down = new THREE.Vector3(0, -1, 0), p = new THREE.Vector3(), low = new THREE.Vector3(), places = KINDS.map(() => AREA.map(() => []));
  const kind = () => { let r = rnd(), i = 0; while (i < KINDS.length - 1 && (r -= KINDS[i][1]) > 0) i++; return i; };
  let n = 0;
  for (let tries = 0; n < wanted && tries < 9000; tries++) {
    const x = rnd(x0 + 0.4, Math.min(x1, L.kai.edgeX) - 0.6), z = rnd(z0 + 0.4, z1 - 0.4), g = L.groundY(x, z), indoors = Object.values(L.buildings).some(({ footprint: f }) => x > f[0] && x < f[1] && z > f[2] && z < f[3]); if (indoors && rnd() < 0.9) continue;
    p.set(x, g + 0.75, z); const hit = raycast(p, down, 1.2); if (!hit || Math.abs(hit.point.y - g) > 0.05) continue; low.set(x, g + 0.2, z); let near = 9; for (const d of ring) near = Math.min(near, raycast(low, d, 0.7)?.distance ?? 9);
    const joint = Math.min(Math.abs(((x / SLAB + 1000.5) % 1) - 0), Math.abs(((z / SLAB + 1000.5) % 1) - 0)) * SLAB, inJoint = z < 11 && !indoors && joint < 0.08; if (near > 0.45 && !(inJoint && rnd() < 0.55)) continue; if (near < 0.05) continue;
    const group = near < 0.45 ? Math.round(rnd(2, 5)) : 1; // weeds stand in groups
    for (let k = 0; k < group && n < wanted; k++, n++) { const i = kind(), [, , a, b] = KINDS[i], s = rnd(a, b) * (near < 0.45 ? 1 : 0.6), px = k ? x + rnd(-0.35, 0.35) : x, pz = k ? z + rnd(-0.35, 0.35) : z; places[i][px < 0 ? 0 : 1].push(ctx.map.pose(px, g - 0.01, pz, rnd(-0.12, 0.12), rnd(0, 6.28), rnd(-0.12, 0.12), s)); }
  }
  const things = new Map(); if (!mobile) for (const [id, count, off, lean] of THINGS) for (let k = 0, tries = 0; k < count && tries < 900; tries++) {
    const x = rnd(x0 + 0.5, x1 - 2), z = rnd(z0 + 0.5, z1 - 0.5), g = L.groundY(x, z); p.set(x, g + 1.4, z); const floor = raycast(p, down, 1.7); if (!floor || Math.abs(floor.point.y - g) > 0.05) continue; let hit = null; for (let i = 0; i < 8; i += 2) { const h = raycast(p, ring[i], 0.9); if (h && Math.abs(h.normal.y) < 0.1 && (!hit || h.distance < hit.distance)) hit = h; } if (!hit) continue;
    const n = hit.normal, px = hit.point.x + n.x * off * Math.sign(n.x * (x - hit.point.x) + n.z * (z - hit.point.z)), pz = hit.point.z + n.z * off * Math.sign(n.x * (x - hit.point.x) + n.z * (z - hit.point.z)), face = Math.atan2(px - hit.point.x, pz - hit.point.z); low.set(px, g + 0.25, pz); if (!raycast(low, down, 0.4)) continue;
    if (!things.has(id)) things.set(id, []); things.get(id).push(ctx.map.pose(px, id === 'plastic_crate_02' ? g + 0.007 : g, pz, 0, face, 0, 1).multiply(ctx.map.pose(0, 0, 0, lean, lean ? 0 : rnd(-0.6, 0.6), 0, 1))); k++;
  }
  const stand = await Promise.all([...things].map(async ([id, list]) => { const file = `maps/hallenbad/models/${id}.glb`, out = [], put = (geometry, m, at) => { const mesh = ctx.map.instanced(geometry, m, list.map((x) => (at ? x.clone().multiply(at) : x))); mesh.name = `salzwerk ${id}`; out.push(mesh); }, packed = await scan(ctx, file); if (packed) { for (const p of packed) put(p.geometry, p.material); return out; } const scene = await ctx.map.model(file); scene?.updateMatrixWorld(true); scene?.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.name = `salzwerk ${id}`; if (m.alphaTest > 0 || m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; } put(o.geometry, m, o.matrixWorld); }); return out; }));
  const made = await Promise.all(KINDS.map(async ([id], i) => {
    const file = `maps/hallenbad/models/${id}.glb`, out = [], put = (geometry, m, at) => { for (const list of places[i]) if (list.length) { const mesh = ctx.map.instanced(geometry, m, list.map((x) => (at ? x.clone().multiply(at) : x)), { cast: false }); mesh.name = `weeds ${id}`; out.push(mesh); } }, packed = await scan(ctx, file);
    if (packed) { for (const p of packed) put(p.geometry, faded(p.material)); return out; }
    const scene = await ctx.map.model(file); if (!scene) return []; scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.name = `weeds ${id}`; m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; if (m.color) m.color.setRGB(0.95, 0.9, 0.68); if (mobile) for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { m[k]?.dispose(); m[k] = null; }
      put(o.geometry, m, o.matrixWorld); });
    return out;
  }));
  return { objects: [...made, ...stand].flat() };
}
