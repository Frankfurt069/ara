// node --test src/weapons/hands/clips.test.mjs   All clips of all weapons without a picture: right times for sounds and rounds, no jumps, back to rest, nothing left behind.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
const any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(4) : any()), set: () => true, apply: any }); globalThis.document ??= { createElement: any }; globalThis.ImageData ??= class {};
const { Machine } = await import('../machine.js'), { WEAPONS } = await import('../data.js'), { create, CLIPS } = await import('../reload.js');
const PARTS = ['body', 'magazine', 'bolt', 'trigger', 'sight', 'muzzle', 'ejection', 'hand_r', 'hand_l', 'aim', 'butt', 'charge', 'pump', 'cylinder', 'crane', 'hammer', 'cover', 'belt', 'safety', 'catch', 'release', 'dustcover'];
function game(id) {
  const view = new THREE.Group(), layers = {}, ev = {}; let up = view; for (const n of ['ads', 'sway', 'recoil', 'action']) { layers[n] = new THREE.Group(); up.add(layers[n]); up = layers[n]; } const mount = new THREE.Group(); up.add(mount);
  const at = WEAPONS[id].nodes, parts = {}, local = {}, root = new THREE.Group(); mount.add(root); for (const n of PARTS) { const o = (parts[n] = new THREE.Object3D()); o.name = n; o.position.set(...(at[n] ?? [0, 0, 0])); root.add(o); o.userData.rest = { pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() }; local[n] = { pos: o.position.clone(), quat: o.quaternion.clone() }; }
  const hands = { l: new THREE.Object3D(), r: new THREE.Object3D() }; mount.add(hands.l, hands.r); const log = []; let hooks = null;
  const m = new Machine({ shot() {}, empty() {}, phase: (a, b) => { log.push(a); hooks?.on('phase', a, b); }, switched: () => hooks?.on('switch'), melee: () => hooks?.on('melee', 'concrete'), thrown() {}, phases: (i, k) => hooks?.phases(i, k), first: (i, st) => hooks?.first(i, st) }); m.setLoadout([id, id === 'dorn45' ? 'falk7' : 'dorn45']);
  const ctx = { settings: { quality: 'low', cameraShake: 1 }, camera: new THREE.PerspectiveCamera(), events: { on: (k, f) => (ev[k] ??= []).push(f) }, player: { alive: true, vitals: { plating: 0 } }, state: 'playing' };
  const w = { machine: m, get current() { return m.current; }, rig: { view, layers, mount, hands, camera: new THREE.PerspectiveCamera(), parts, model: { parts, by: parts, local, equipped: [] } }, hooks: {}, motion: {} }; hooks = create(w, ctx);
  const I = { fire: false, firePressed: false, ads: false, slot: -1, cycle: 0 }, step = (dt, i = {}) => { m.tick(dt, { ...I, ...i }, { sprinting: false }); ctx.camera.quaternion.identity(); view.quaternion.identity(); for (const n in layers) { layers[n].position.set(0, 0, 0); layers[n].quaternion.identity(); } layers.ads.position.set(...m.current.stats.view.hip); for (const n of PARTS) { const o = parts[n], r = o.userData.rest; o.position.copy(r.pos); o.quaternion.copy(r.quat); } for (const s of ['l', 'r']) { hands[s].position.copy(local['hand_' + s].pos); hands[s].quaternion.copy(local['hand_' + s].quat); hands[s].userData = { pose: 'grip' }; } hooks.update(dt); };
  return { w, m, ctx, hooks, log, step, layers, hands, parts, ev };
}
const order = (c) => c.marks.every((e, i) => e[1] > 0 && e[1] < 1 && (!i || e[1] >= c.marks[i - 1][1]));
for (const id in WEAPONS) {
  test(`${id}: marks fit the rules of the game`, () => {
    const st = WEAPONS[id], c = CLIPS[id]; assert.ok(c, 'clips'); for (const k in c) assert.ok(order(c[k]), `${k} in order`);
    for (const k of st.reload.shells ? ['shell'] : ['tactical', 'empty']) { const inn = c[k].marks.find((e) => /^(mag_in|shell)$/.test(e[0])); assert.ok(inn && inn[1] <= st.reload.commit + 1e-6, `${k}: in ${inn?.[1]} before commit ${st.reload.commit}`); }
    if (st.cycle) for (const n of ['eject', 'forward']) assert.ok(c[st.action ?? 'bolt'].marks.some((e) => e[0] === n), n);
  });
  test(`${id}: every movement is smooth and ends at rest`, () => {
    const g = game(id), dt = 1 / 240, kinds = [['tactical', { reload: true }, (c) => (c.ammo = 1)], ['empty', { reload: true }, (c) => (c.ammo = 0)], ['melee', { melee: true }], ['melee', { melee: true }], ['inspect', { inspect: true }], ['shot', { fire: true, firePressed: true }]]; for (let i = 0; i < 300; i++) g.step(dt);
    const p = new THREE.Vector3(), was = { gun: new THREE.Vector3(), l: new THREE.Vector3(), r: new THREE.Vector3() }, q = new THREE.Quaternion();
    for (const [name, input, prepare] of kinds) {
      prepare?.(g.m.current); g.step(dt, input); for (const k in was) (k === 'gun' ? g.layers.action : g.hands[k]).getWorldPosition(was[k]); q.copy(g.layers.action.quaternion); let worst = 0, what = '', spin = 0;
      for (let i = 0; i < 240 * 9 && (g.m.action !== 'idle' || i < 60); i++) { g.step(dt); for (const k in was) { (k === 'gun' ? g.layers.action : g.hands[k]).getWorldPosition(p); assert.ok(Number.isFinite(p.x + p.y + p.z), `${name} ${k} finite`); const v = p.distanceTo(was[k]) / dt; if (v > worst) { worst = v; what = `${k} at ${g.m.action} ${g.m.stage ?? ''} ${g.m.progress.toFixed(3)}`; } was[k].copy(p); } spin = Math.max(spin, q.angleTo(g.layers.action.quaternion) / dt); q.copy(g.layers.action.quaternion); }
      assert.ok(worst < (name === 'melee' ? 17 : 6.5), `${name}: ${worst.toFixed(1)} m/s, ${what}`); assert.ok(spin < 40, `${name}: ${spin.toFixed(0)} rad/s`); for (let i = 0; i < 60; i++) g.step(dt);
      assert.ok(g.layers.action.position.length() < 1e-4 && g.hands.l.position.distanceTo(g.w.rig.model.local.hand_l.pos) < 1e-3 && g.hands.r.position.distanceTo(g.w.rig.model.local.hand_r.pos) < 1e-3, `${name}: rest`); for (const n of PARTS) assert.ok(g.parts[n].visible, `${name}: ${n} visible`); for (const [n, o] of g.hooks.player.things) assert.ok(!o.visible, `${name}: ${n} hidden`);
    }
  });
}
test('a cancelled reload, a change of weapon and plates one after the other leave nothing behind', () => {
  const g = game('falk7'), dt = 1 / 120, run = (s, i) => { g.step(dt, i); for (let t = dt; t < s; t += dt) g.step(dt); }; run(1); g.m.current.ammo = 0; run(0.5, { reload: true }); assert.ok(!g.parts.magazine.visible, 'old magazine is gone'); run(0.02, { melee: true }); assert.ok(g.parts.magazine.visible, 'back at once');
  run(1.5); g.m.current.ammo = 0; run(0.7, { reload: true }); run(2.4, { slot: 1 }); assert.ok(g.parts.magazine.visible);
  const v = g.ctx.player.vitals; let far = 0, when = 0; const last = new THREE.Vector3(), p = new THREE.Vector3(); g.hands.l.getWorldPosition(last); for (let i = 1; i < 260; i++) { v.plating = ((i / 120) % 1.1) / 1.1 + 1e-3; g.step(dt); g.hands.l.getWorldPosition(p); if (p.distanceTo(last) / dt > far) { far = p.distanceTo(last) / dt; when = v.plating; } last.copy(p); } assert.ok(far < 6, `hand ${far} at ${when}`); v.plating = 0; run(0.5); assert.ok(!g.hooks.acts.plate.visible && g.layers.action.position.length() < 1e-4);
  for (const f of g.ev['mode:supply']) f({ share: 1 }); run(0.4); assert.ok(g.hands.l.position.distanceTo(g.w.rig.model.local.hand_l.pos) > 0.1); run(1); assert.ok(g.hands.l.position.distanceTo(g.w.rig.model.local.hand_l.pos) < 1e-3);
});
test('fresh: from the new magazine in the hand until it is counted', () => {
  for (const id in WEAPONS) { if (WEAPONS[id].reload.shells) continue; const g = game(id), seen = []; for (let i = 0; i < 200; i++) g.step(1 / 120); g.m.current.ammo = 0; assert.ok(!g.hooks.fresh); g.step(1 / 120, { reload: true }); for (let i = 0; i < 1200 && g.m.action === 'reload'; i++) { if (g.hooks.fresh) { seen.push(g.m.progress); assert.equal(g.m.current.ammo, 0); } g.step(1 / 120); } if (id === 'hammer44') assert.equal(seen.length, 0); else assert.ok(seen.length > 5, `${id} ${seen.length}`); assert.ok(!g.hooks.fresh && g.m.current.ammo > 0); }
});
test('the head comes back and never adds up', () => { const g = game('falk7'); for (let i = 0; i < 60; i++) g.step(1 / 60); g.m.current.ammo = 1; g.step(1 / 60, { reload: true }); for (let i = 0; i < 400; i++) g.step(1 / 60); assert.ok(g.ctx.camera.quaternion.angleTo(new THREE.Quaternion()) < 1e-3); });
test('first draw: every weapon is made ready once, any order ends it, the second draw is short', () => {
  for (const id in WEAPONS) {
    const g = game(id), dt = 1 / 120, p = new THREE.Vector3(), was = new THREE.Vector3(); g.m.refill(); g.hooks.on('reset'); assert.equal(g.m.kind, 'first', id); g.log.length = 0; g.step(dt); g.hands.l.getWorldPosition(was); let t = 0, far = 0;
    while (g.m.action === 'raise' && t < 4) { g.step(dt); t += dt; g.hands.l.getWorldPosition(p); far = Math.max(far, p.distanceTo(was) / dt); was.copy(p); } assert.ok(t < 2.2 && t > g.m.current.stats.raise, `${id} ${t}`); assert.ok(far < 7.5, `${id}: hand ${far.toFixed(1)} m/s`); assert.ok(g.log.some((n) => /bolt|forward|close/.test(n)), `${id} is heard`); assert.ok(!g.log.some((n) => /mag|shell/.test(n)), id); assert.equal(g.m.current.ammo, g.m.current.stats.mag);
    for (let i = 0; i < 60; i++) g.step(dt); for (const n of PARTS) assert.ok(g.parts[n].visible && g.parts[n].position.distanceTo(g.parts[n].userData.rest.pos) < 1e-6, `${id} ${n}`); for (const [n, o] of g.hooks.player.things) assert.ok(!o.visible, n);
    g.m.reset(); assert.equal(g.m.kind, null); g.m.refill(); for (let i = 0; i < 120 * g.m.current.stats.raise + 2; i++) g.step(dt); if (g.m.action === 'raise') { g.step(dt, { fire: true, firePressed: true }); assert.notEqual(g.m.action, 'raise', id); }
  }
});
