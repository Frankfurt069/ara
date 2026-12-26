import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { chooseMap, loadMap } from './maps/index.js';
import { applySound } from './maps/shared/sound.js';
import { createKit } from './kit.js';
import { createEnvironment } from './environment.js';
import { createCollision } from './collision.js';
import { createNav } from './nav.js';
import { stagesOf, buildPart } from './registry.js';

export async function create(ctx) {
  const failed = (id, e) => { console.error(`[map ${id}]`, e); ctx.errors?.push({ name: `map/${id}`, message: String(e?.stack || e) }); };
  const { id, info, layout, look } = await loadMap(chooseMap(ctx.params, ctx.settings?.map), failed), stages = stagesOf(id, look); applySound(ctx.audio, look.sound);
  const root = new THREE.Group(); root.name = 'map'; ctx.scene.add(root);
  const env = await createEnvironment(ctx, look), kit = createKit(ctx, layout), parts = {}, updates = [];
  // Parts get the game context plus ctx.map: the kit, the sky and sun, and raycast/surface tests from stage 2 on.
  const map = { ...kit, id, info, look, layout, env, root, parts, raycast: () => null, nav: null }, mapCtx = Object.create(ctx, { map: { value: map, enumerable: true } });
  const collect = (results) => { for (const r of results) { parts[r.name] = r; if (r.objects?.length) { const g = new THREE.Group(); g.name = r.name; g.add(...r.objects.filter(Boolean)); root.add(g); } if (typeof r.update === 'function') updates.push(r); } mergeBatches(results, kit, root); };

  const solid = await Promise.all(stages[0].map((name) => buildPart(name, mapCtx, layout, id))); collect(solid);
  const clips = (layout.clips ?? []).map(([x, y, z, w, h, d]) => ({ geometry: new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), surface: 'concrete', only: 'move' }));
  // Whatever fails above, there is always something to stand on.
  const { x0, x1, z0, z1 } = layout.bounds, bottom = layout.bottom ?? -0.12, first = layout.spawns.player[0], safe = new THREE.Vector3(...(layout.safe ?? [first[0], layout.groundY(first[0], first[1]) + 1, first[1]]));
  const floor = { geometry: new THREE.BoxGeometry(x1 - x0 + 1, 1, z1 - z0 + 2).translate((x0 + x1) / 2, bottom - 0.6, (z0 + z1) / 2), surface: 'concrete' };
  const collision = createCollision([floor, ...clips, ...solid.flatMap((r) => r.colliders ?? [])], { killY: bottom - 7.88, safe }); map.raycast = collision.raycast;
  for (const r of solid) { const n = (r.colliders ?? []).reduce((s, c) => s + (c.geometry.index?.count ?? c.geometry.attributes.position.count) / 3, 0); if (n > 40000) console.warn(`[map part ${r.name}] ${n} collision triangles, please use simpler colliders`); }

  const spawn = (list) => list.map(([x, z, yaw = 0, y = layout.groundY(x, z)]) => ({ pos: new THREE.Vector3(x, y + 0.05, z), yaw })), spawns = { player: spawn(layout.spawns.player), enemy: spawn(layout.spawns.enemy) };
  const t0 = performance.now(), nav = (map.nav = createNav(collision, layout.bounds, spawns.player[0].pos, { top: layout.top ?? 8, bottom: Math.min(0, bottom + 0.12) })); nav.buildMs = Math.round(performance.now() - t0);
  for (const stage of stages.slice(1)) collect(await Promise.all(stage.map((name) => buildPart(name, mapCtx, layout, id))));

  return {
    root, id, info, look, layout, parts, spawns, nav, sun: env.sun, sunDir: env.sunDir, zones: layout.zones, collisionTriangles: collision.triangles,
    raycast: collision.raycast, capsuleMove: collision.capsuleMove, zoneAt: (p) => layout.zoneAt(p.x, p.z, p.y),
    update(dt, t) { for (const u of updates) if (!u.dead) try { u.update(dt, t); } catch (e) { u.dead = true; console.error(`[map update ${u.name}]`, e); ctx.errors?.push({ name: `map/${u.name}`, message: String(e?.stack || e) }); } },
  };
}

// One mesh per material and 30 m cell, over all parts of a stage.
function mergeBatches(results, kit, root) {
  const all = new Map(); for (const r of results) for (const [key, list] of r.batches ?? []) { if (!all.has(key)) all.set(key, []); all.get(key).push(...list); }
  for (const r of results) r.batches = null; // the pieces are not kept a second time beside the merged meshes
  for (const [key, list] of all) {
    const [mat, , , cast] = key.split('|'), g = mergeGeometries(list), m = new THREE.Mesh(g, kit.material(mat)); g.userData = { pieces: list.map((x) => x.attributes.position.count) }; m.name = `static ${key}`; m.castShadow = cast === '1'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.static = true; root.add(m); list.length = 0;
  }
}
