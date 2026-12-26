// Hook "shadows": the sun map of the world in two layers. Everything of the map that stands still is drawn once into a kept map. Each frame starts
// with a copy of it and adds only what moves: soldiers, the player's shadow, thrown things, swinging lamps. Before, the whole map was drawn every frame.
// What moves is found by itself: a caster of the map whose place, instances or shape change goes over to the moving ones for good; one that is shown,
// hidden, added or removed only renews the kept map once. While loading (parts are shown and hidden to warm them up) nothing is judged.
import * as THREE from 'three';

const FIRST = [2, 20, 90, 240]; // frames after the start of play in which the kept map is drawn again: cut-out textures may arrive late
export function create(ctx) {
  const { renderer, scene, events } = ctx, sm = renderer.shadowMap, sun = ctx.world?.sun, root = ctx.world?.root; if (!sun?.shadow || !root || ctx.mobile || ctx.safeLevel > 0 || ctx.params?.has('plainshadows')) return {};
  const gl = renderer.getContext(), base = sm.render, movers = new Set(), info = new WeakMap(), node = (children) => ({ visible: true, isMesh: false, layers: { test: () => false }, children });
  let kept = null, live = null, dirty = true, frame = 0, count = 0, seen = 0, light = '';
  const still = node([root]), moving = node([]), renew = () => { dirty = true; };
  const stats = { renewed: 0, movers };

  // One walk over the map per frame: compares every caster with the last frame.
  function scan(o, shown) {
    shown = shown && (o.visible || o.userData.caster === true); // caster: left out of the picture because no eye reaches it, but its shadow stays
    if (o.isMesh && o.castShadow) {
      seen++; let i = info.get(o); const e = o.matrixWorld.elements, place = e[12] * 1.31 + e[13] * 1.77 + e[14] * 2.13 + e[0] * 3.1 + e[5] * 3.7 + e[10] * 4.3 + e[1] * 5.3 + e[2] * 5.9 + e[6] * 6.1, version = (o.instanceMatrix?.version ?? 0) + (o.geometry.attributes.position?.version ?? 0) * 1e4, n = o.count ?? 0;
      if (!i) { info.set(o, (i = { place, version, n, shown, flips: 0 })); dirty = true; if (o.isSkinnedMesh) movers.add(o); }
      else if (!movers.has(o)) {
        if ((Math.abs(i.place - place) > 1e-6 || i.version !== version || i.n !== n)) { if (ctx.ready) movers.add(o); dirty = true; }
        else if (i.shown !== shown) { dirty = true; if (ctx.ready && ++i.flips > 12) movers.add(o); }
      }
      i.place = place; i.version = version; i.n = n; i.shown = shown; if (shown && movers.has(o)) moving.children.push(o);
    }
    for (const c of o.children) scan(c, shown);
  }
  function copy() { // stands in for the clear of the frame's map
    const s = renderer.state, from = renderer.properties.get(kept).__webglFramebuffer, to = renderer.properties.get(live).__webglFramebuffer, { width, height } = kept;
    s.bindFramebuffer(gl.READ_FRAMEBUFFER, from); s.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); s.bindFramebuffer(gl.READ_FRAMEBUFFER, to);
  }
  function drawSun(camera) {
    const { shadow } = sun, { mapSize } = shadow, p = sun.position, now = `${p.x},${p.y},${p.z},${shadow.camera.right},${shadow.camera.top},${mapSize.x}`; if (now !== light) { light = now; dirty = true; }
    if (kept && (kept.width !== mapSize.x || kept.height !== mapSize.y)) { kept.depthTexture?.dispose(); kept.dispose(); kept = null; dirty = true; }
    if (ctx.ready) frame++; if (FIRST.includes(frame)) dirty = true; moving.children.length = 0; seen = 0; scan(root, true); if (seen !== count) { count = seen; dirty = true; }
    for (const c of scene.children) if (c !== root && c.visible) moving.children.push(c);
    live = shadow.map;
    if (dirty || !kept) {
      const off = [...movers].filter((o) => o.castShadow); for (const o of off) o.castShadow = false;
      const back = []; root.traverse((o) => { if (!o.visible && o.userData.caster) { o.visible = true; back.push(o); } });
      try { shadow.map = kept; sm.needsUpdate = true; base.call(sm, [sun], still, camera); kept = shadow.map; } finally { shadow.map = live; for (const o of off) o.castShadow = true; for (const o of back) o.visible = false; }
      dirty = false; stats.renewed++;
    }
    const clear = renderer.clear; if (live) renderer.clear = copy; // the very first map is made by three itself, with a plain clear
    try { sm.needsUpdate = true; base.call(sm, [sun], live ? moving : { ...node([root, ...moving.children]) }, camera); } finally { renderer.clear = clear; live = shadow.map; }
  }
  let broken = false, drawn = false; // one sun map per picture: the shading of corners (N8AO) draws the scene a second time with most of it hidden
  sm.render = function (lights, s, camera) {
    if (broken || s !== scene || !lights.includes(sun) || !sm.enabled || !(sm.autoUpdate || sm.needsUpdate)) return base.call(sm, lights, s, camera);
    if (drawn && !sm.needsUpdate) return; drawn = true;
    try { drawSun(camera); } catch (e) { broken = true; console.error('[shadows]', e); ctx.errors?.push({ name: 'core/shadows', message: String(e?.stack || e) }); sm.needsUpdate = true; return base.call(sm, lights, s, camera); }
    const rest = lights.filter((l) => l !== sun); if (rest.length) { sm.needsUpdate = true; base.call(sm, rest, s, camera); }
  };
  events.on('settings:changed', renew); events.on('state', renew);
  return { renew, stats, setTier: renew, update() { drawn = false; } };
}
