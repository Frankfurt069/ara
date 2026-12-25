// The terrain inside the running game, before or without vista/index.js. Not part of the game.
//   node tools/test/shot.mjs <out> --js "import('/tools/vista/terrain/preview.js').then((m) => m.show(__ARA))" --view bridge:-12,6.6,-1.4:20,5,-2.2
import * as THREE from 'three';
import * as air from '/src/map/vista/air.js';
import * as terrain from '/src/map/vista/terrain.js';
export async function show(ctx, { parts = [], water = true } = {}) {
  const root = new THREE.Group(); root.name = 'vista'; if (water) ctx.scene.traverse((o) => { if (/^sea$/.test(o.name)) o.visible = false; });
  const c = Object.assign(Object.create(ctx), { map: { env: { sun: ctx.world.sun, sky: ctx.scene.background }, layout: ctx.world.layout } }); ctx.scene.add(root);
  const land = await terrain.build(c); root.add(...land.objects); const list = [land]; c.vista = land;
  if (water) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(48000, 48000).rotateX(-Math.PI / 2).translate(24000 + 43.4, 0, 0), new THREE.MeshStandardMaterial({ color: 0x14343c, roughness: 0.16, metalness: 0 })), w2 = sea.clone(); sea.position.y = w2.position.y = terrain.WATER; w2.position.x = -48000; root.add(sea, w2); w2.visible = false; }
  for (const p of parts) { const m = await import(`/src/map/vista/${p}.js`), r = await m.build(c, p === 'trees' ? { land: land.land } : undefined); root.add(...r.objects); list.push(r); }
  const a = air.build(c); root.add(...a.objects); list.push(a); a.finish(root, { height: terrain.heightAt }); let last = performance.now(); (function tick() { const n = performance.now(); for (const r of list) r.update?.(Math.min(0.05, (n - last) / 1000), n / 1000); last = n; requestAnimationFrame(tick); })();
  await new Promise((ok) => setTimeout(ok, 2500)); return { meshes: land.group.children.length, tris: land.group.children.reduce((s, m) => s + m.geometry.index.count / 3, 0), far: ctx.camera.far, sky: ctx.scene.environmentIntensity };
}
