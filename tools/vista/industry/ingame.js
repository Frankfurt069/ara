// Puts the far industry into the running game while vista/index.js does not exist yet:
//   node tools/test/shot.mjs <out> --js "import('/tools/vista/industry/ingame.js').then((m) => m.show(__ARA))" --view bridge:...
import * as THREE from 'three'; import * as air from '/src/map/vista/air.js'; import * as industry from '/src/map/vista/industry.js';
export async function show(ctx, land = '/__land.bin') {
  ctx.camera.far = 9000; ctx.camera.updateProjectionMatrix(); const c = Object.create(ctx, { map: { value: { env: { sun: ctx.world.sun, sunDir: ctx.world.sunDir }, layout: ctx.world.layout } } }), root = new THREE.Group(); root.name = 'vista'; ctx.scene.add(root);
  const a = air.build(c), t = performance.now(), i = await industry.build(c); root.add(...a.objects, ...i.objects); a.finish(root); const old = ctx.world.update; ctx.world.update = (dt, t) => { old(dt, t); a.update(dt, t); i.update(dt, t); }; await ctx.assets.settled(30000); return { ms: Math.round(performance.now() - t), meshes: i.objects.length };
}
