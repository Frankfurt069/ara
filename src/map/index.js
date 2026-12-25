import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { layout } from './layout.js';
import { createKit } from './kit.js';
import { createEnvironment } from './environment.js';
import { createCollision } from './collision.js';
import { createNav } from './nav.js';
import { STAGES, buildPart } from './registry.js';

export async function create(ctx) {
  const root = new THREE.Group(); root.name = 'map'; ctx.scene.add(root);
  const env = await createEnvironment(ctx), kit = createKit(ctx, layout), parts = {}, updates = [];
  // Parts get the game context plus ctx.map: the kit, the sky and sun, and raycast/surface tests from stage 2 on.
  const map = { ...kit, layout, env, root, parts, raycast: () => null, nav: null }, mapCtx = Object.create(ctx, { map: { value: map, enumerable: true } });
  const collect = (results) => { for (const r of results) { parts[r.name] = r; if (r.objects?.length) { const g = new THREE.Group(); g.name = r.name; g.add(...r.objects.filter(Boolean)); root.add(g); } if (typeof r.update === 'function') updates.push(r); } mergeBatches(results, kit, root); };

  const solid = await Promise.all(STAGES[0].map((name) => buildPart(name, mapCtx, layout))); collect(solid);
  const clips = layout.clips.map(([x, y, z, w, h, d]) => ({ geometry: new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), surface: 'concrete', only: 'move' }));
  // Whatever fails above, there is always something to stand on.
  const floor = { geometry: new THREE.BoxGeometry(89, 1, 70).translate(0, -0.72, 0), surface: 'concrete' };
  const collision = createCollision([floor, ...clips, ...solid.flatMap((r) => r.colliders ?? [])]); map.raycast = collision.raycast;
  for (const r of solid) { const n = (r.colliders ?? []).reduce((s, c) => s + (c.geometry.index?.count ?? c.geometry.attributes.position.count) / 3, 0); if (n > 40000) console.warn(`[map part ${r.name}] ${n} collision triangles, please use simpler colliders`); }

  const spawn = (list) => list.map(([x, z, yaw = 0]) => ({ pos: new THREE.Vector3(x, layout.groundY(x, z) + 0.05, z), yaw })), spawns = { player: spawn(layout.spawns.player), enemy: spawn(layout.spawns.enemy) };
  const t0 = performance.now(), nav = (map.nav = createNav(collision, layout.bounds, spawns.player[0].pos)); nav.buildMs = Math.round(performance.now() - t0);
  for (const stage of STAGES.slice(1)) collect(await Promise.all(stage.map((name) => buildPart(name, mapCtx, layout))));

  return {
    root, layout, parts, spawns, nav, sun: env.sun, sunDir: env.sunDir, zones: layout.zones, collisionTriangles: collision.triangles,
    raycast: collision.raycast, capsuleMove: collision.capsuleMove, zoneAt: (p) => layout.zoneAt(p.x, p.z),
    update(dt, t) { for (const u of updates) if (!u.dead) try { u.update(dt, t); } catch (e) { u.dead = true; console.error(`[map update ${u.name}]`, e); ctx.errors?.push({ name: `map/${u.name}`, message: String(e?.stack || e) }); } },
  };
}

// One mesh per material and 30 m cell, over all parts of a stage.
function mergeBatches(results, kit, root) {
  const all = new Map(); for (const r of results) for (const [key, list] of r.batches ?? []) { if (!all.has(key)) all.set(key, []); all.get(key).push(...list); }
  for (const [key, list] of all) {
    const [mat, , , cast] = key.split('|'), m = new THREE.Mesh(mergeGeometries(list), kit.material(mat)); m.name = `static ${key}`; m.castShadow = cast === '1'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.static = true; root.add(m);
  }
}
