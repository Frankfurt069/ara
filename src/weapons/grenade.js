// Hook "grenade": everything around a thrown grenade that can be seen, heard or felt. The rules of the throw are in equipment/throw.js, times and counts in machine.js.
//   Keys: hold = pull the pin and cook, let go = throw. While holding: fire button throws, aim button changes between overhand and underhand. Taps are remembered while the hands are busy.
//   Models: equipment/models.js
//   Hands: rig.hands.l follows the grenade, userData.pose = 'grenade'; rig.hands.r stays on the weapon and holds the ring for a moment (w.grenadeRing 0..1 is the pull of its finger).
//   Extras: mesh(kind) for thrown grenades of others, thrown = the pool, dangers = grenades that can hurt the player
//   Events: grenade:pin {kind}  grenade:throw {kind, pos (live), fuse, lob}  grenade:bounce {pos, speed, surface, roll}  smoke {pos, radius, seconds, source}  explosion {pos, radius, source, weapon}
import * as THREE from 'three';
import { GRENADES } from './data.js';
import { loadGrenades, createGrenade, createLever } from './equipment/models.js';
import { Steer, body, launch, step, foresee, exposure, falloff, handAt, weaponAt, handShare, G, PIN, LEVER, RELEASE, THROW, RADIUS } from './equipment/throw.js';
const KINDS = ['frag', 'smoke'], POOL = 6, V = () => new THREE.Vector3(), clamp = THREE.MathUtils.clamp;

export async function create(w, ctx) {
  await Promise.race([loadGrenades(ctx), new Promise((r) => setTimeout(r, 15000))]);
  const m = w.machine, rig = w.rig, cast = (o, d, max) => ctx.world?.raycast?.(o, d, max) ?? null, emit = (n, e) => ctx.events.emit(n, e), sound = (id, o) => { if (ctx.audio?.has?.(id)) ctx.audio.play(id, o); };
  const steer = new Steer(m, { pressed: (a) => !!ctx.input?.pressed(a), blocked: () => !!ctx.player?.mantling, none: (kind) => { emit('grenade:none', { kind }); ctx.audio?.play?.('weapon.empty', { volume: 0.5 }); } });
  // ---------------- models: one of each in the hand, a pool in the level
  const hold = new THREE.Group(), view = {}, loose = { pin: new THREE.Group(), lever: new THREE.Group() }, palms = {}, wrists = {}; hold.name = 'grenade'; hold.visible = loose.pin.visible = loose.lever.visible = false; rig.view.add(hold, loose.pin, loose.lever);
  for (const k of KINDS) {
    const g = (view[k] = createGrenade(ctx, k)); hold.add(g.root); hold.updateMatrixWorld(true); const inv = hold.matrixWorld.clone().invert(), h = g.points.hand_l; h.updateWorldMatrix(true, false); palms[k] = new THREE.Vector3(); wrists[k] = new THREE.Quaternion(); inv.multiply(h.matrixWorld).decompose(palms[k], wrists[k], new THREE.Vector3());
    // Pin and lever once more, for the moment they fly on their own.
    for (const n of ['pin', 'lever']) { const c = g.parts[n].clone(true); c.position.set(0, 0, 0); c.quaternion.identity(); loose[n].add(c); g[n + 'Loose'] = c; g[n + 'Home'] = g.parts[n].position.clone(); }
  }
  let warm = false; hold.traverse((o) => { if (o.isMesh) o.onAfterRender = () => { warm = true; }; });
  const pool = Array.from({ length: POOL }, (_, i) => ({ ...body(), kind: i < 4 ? 'frag' : 'smoke', model: null, root: new THREE.Group(), fuse: 0, age: 0, total: 1, shift: V(), popped: false, warned: false, since: 0, inHand: false })), scraps = Array.from({ length: 4 }, (_, i) => ({ ...body(), r: 0.007, kind: i < 2 ? 'frag' : 'smoke', root: null, age: 0 }));
  /** The first picture draws everything once, out of sight, so that nothing is compiled in the middle of a fight. */
  function prepare(root) { root.userData.fresh = true; root.visible = true; root.position.set(0, -60, 0); root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.onAfterRender = () => { o.onAfterRender = () => {}; o.frustumCulled = true; root.userData.fresh = false; }; } }); }
  for (const g of pool) { g.model = {}; for (const k of KINDS) { const o = createGrenade(ctx, k, { view: 'world' }); g.model[k] = o.root; g.root.add(o.root); } g.root.name = 'thrown grenade'; ctx.scene.add(g.root); prepare(g.root); }
  for (const s of scraps) { s.root = new THREE.Group(); s.root.add(createLever(ctx, s.kind)); ctx.scene.add(s.root); prepare(s.root); }

  // ---------------- blast and smoke
  const plume = ctx.fx && !ctx.fx.smoke && ctx.fx.recipe ? ctx.fx.recipe({ sheet: 'smoke', color: [0.62, 0.64, 0.65], count: 1, life: [6, 9], speed: [2.4, 5.2], cone: 1.5, radius: 0.25, size0: [0.5, 0.8], size1: [4.4, 6], grow: 2.6, alpha: [0.75, 0.95], drag: [0.9, 1.3], gravity: -0.12, turbulence: 0.35, wind: 0.12, fadeIn: 0.05, fadeOut: 0.55 }) : null;
  const at = V(), to = V(), push = V(), chest = V(), UP = new THREE.Vector3(0, 1, 0), SMOKE_TIME = 14;
  function smoke(g) {
    const d = GRENADES.smoke, pos = g.pos.clone(); g.popped = true; g.since = 0; let seconds = SMOKE_TIME;
    if (ctx.fx?.smoke) { const made = ctx.fx.smoke(pos, d.radius, { seconds, source: 'player', follow: g.pos }); if (made?.seconds > 0) seconds = made.seconds; } else if (plume) ctx.fx.emitters.start(plume, at.copy(pos).addScaledVector(UP, 0.12), UP, { rate: 9, seconds: seconds - 4, taper: false });
    g.total = seconds; emit('smoke', { pos, radius: d.radius, seconds, source: 'player' });
  }
  function blast(g) {
    const d = GRENADES.frag, pos = g.pos.clone(), ai = ctx.ai; if (g.ground || g.rest) pos.y += 0.1; hide(g);
    ctx.fx?.explosion?.(pos, { radius: d.radius }); 
    if (ai?.damage && ai.enemies?.[Symbol.iterator]) for (const e of [...ai.enemies]) {
      if (e.alive === false) continue; const h = e.height ?? 1.8; chest.set(e.pos.x, e.pos.y + h * 0.6, e.pos.z); const r = Math.min(chest.distanceTo(pos), e.pos.distanceTo(pos)); if (r >= d.radius) continue; const seen = exposure(cast, pos, e.pos, h); if (seen <= 0.02) continue;
      ai.damage(e, d.damage * falloff(r, d.radius) * (0.35 + 0.65 * seen), { weapon: 'frag', part: 'torso', source: 'player', explosive: true, dir: chest.clone().sub(pos).normalize(), point: chest.clone(), fromPos: pos });
    } else ai?.damageRadius?.(pos, d.radius, d.damage, { weapon: 'frag' });
    emit('explosion', { pos, radius: d.radius, source: 'player', weapon: 'frag' }); const p = ctx.player; if (!p?.pos) return;
    chest.set(p.pos.x, p.pos.y + p.height * 0.6, p.pos.z); const r = Math.min(chest.distanceTo(pos), p.pos.distanceTo(pos)); p.shake?.(clamp(1 - r / (d.radius * 3), 0, 1)); if (r >= d.radius || p.alive === false) return;
    const seen = g.inHand ? 1 : exposure(cast, pos, p.pos, p.height); if (seen > 0.02) p.damage?.(d.damage * (g.inHand ? 3 : 0.9) * falloff(r, d.radius) * (0.35 + 0.65 * seen), pos, { weapon: 'frag', kind: 'blast', explosive: true });
  }
  // A blast moves other grenades that lie around.
  ctx.events.on('explosion', (e) => { if (!e?.pos) return; for (const g of pool) { if (!g.live || g.pos.distanceToSquared(e.pos) > 25) continue; push.subVectors(g.pos, e.pos); const r = push.length(); if (r < 0.01) continue; g.vel.addScaledVector(push.divideScalar(r), 9 * (1 - r / 5)); g.vel.y += 3 * (1 - r / 5); g.spin.set(9, 4, 12); g.ground = g.rest = false; } });

  // ---------------- the throw
  const eye = { pos: V(), quat: new THREE.Quaternion() }, start = V(), hide = (g) => { g.live = false; if (g.root.userData.fresh) g.root.position.set(0, -60, 0); else g.root.visible = false; };
  const look = () => { const c = ctx.camera; c.getWorldPosition(eye.pos); c.getWorldQuaternion(eye.quat); return eye; }, force = (kind) => GRENADES[kind].speed;
  function free(kind) { let g = pool.find((x) => !x.live && x.kind === kind) ?? pool.find((x) => !x.live); if (!g) { g = pool[0]; for (const x of pool) if (x.age > g.age) g = x; } g.kind = kind; for (const k of KINDS) g.model[k].visible = k === kind; return g; }
  /** cooked: seconds the fuse has burnt. drop: it only falls out of the hand. */
  function release(kind, cooked, { drop = false } = {}) {
    const g = free(kind), d = GRENADES[kind], lob = steer.lob; launch(g, look(), force(kind), { lob, vel: ctx.player?.vel, cast }); g.rnd = Math.random; if (drop) { g.pos.copy(eye.pos).addScaledVector(UP, -0.25); g.vel.set((Math.random() - 0.5) * 1.2, 0.4, (Math.random() - 0.5) * 1.2); }
    g.age = g.since = 0; g.popped = g.warned = false; g.total = d.fuse; g.fuse = kind === 'smoke' ? d.fuse : Math.max(0, d.fuse - cooked); g.inHand = kind === 'frag' && g.fuse <= 0; g.lob = lob; if (g.inHand) g.pos.copy(eye.pos).addScaledVector(UP, -0.2);
    // It leaves the hand where the hand is seen, and slides onto its real path within a moment.
    g.shift.set(0, 0, 0); if (!drop && hold.visible) { rig.toWorld(hold, start); g.shift.subVectors(start, g.pos); if (g.shift.length() > 0.7) g.shift.set(0, 0, 0); g.rot.copy(rig.view.quaternion).multiply(hold.quaternion); }
    g.root.position.copy(g.pos); g.root.visible = true; if (kind === 'smoke') fling('smoke', g.pos, g.vel); sound('weapon.throw_cloth'); emit('grenade:throw', { kind, pos: g.pos, fuse: g.fuse, lob }); return g;
  }
  /** The lever springs off and lands somewhere. */
  function fling(kind, pos, vel, lift = 1) {
    let s = null; for (const x of scraps) if (x.kind === kind && (!s || !x.live || x.age > s.age)) s = x; const q = look().quat; s.pos.copy(pos); s.vel.set(-0.8 - Math.random(), (1.9 + Math.random() * 0.8) * lift, -0.5).applyQuaternion(q); if (vel) s.vel.addScaledVector(vel, 0.35); s.spin.set(14, 9 * (Math.random() - 0.5), 20); s.rot.copy(q); s.live = true; s.ground = s.rest = false; s.hits = 0; s.age = 0; s.rnd = Math.random; s.root.visible = true;
  }
  const heard = (b, speed, surface, roll = false) => { if (b.pos.distanceToSquared(ctx.camera.position) < 2500) emit('grenade:bounce', { pos: b.pos.clone(), speed, surface, roll }); }, tinkle = (b, speed, surface) => { if (speed > 0.8) sound(surface === 'dirt' || surface === 'salt' ? 'casing.dirt' : 'casing.metal', { pos: b.pos.clone(), volume: Math.min(0.7, speed / 5), rate: 0.8 }); };
  // Grenades bounce off soldiers too.
  const castAll = (o, d, max) => { const wall = cast(o, d, max), foe = ctx.ai?.hitTest?.(o, d, wall ? wall.distance : max); return foe?.point && foe.normal ? { point: foe.point, normal: foe.normal, distance: foe.distance, surface: 'flesh' } : wall; };

  // ---------------- arc preview: one ribbon and a mark on the ground, drawn with the effects (soft against the level, no extra pass)
  const SEG = 80, points = new Float32Array(SEG * 3), way = { count: 0, hit: -1, normal: V(), at: V() }, ghost = body(), arc = ctx.fx?.add && ctx.fx.glsl?.depth ? preview() : null; let shown = 0, drawn = false; // drawn once with no size at the start of a match, so its shader is ready
  function preview() {
    const n = SEG * 2 + 4, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), data = new Float32Array(n * 4), index = []; for (let i = 0; i < SEG - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); const o = SEG * 2; index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], i) => data.set([x, y, 1, 1], (o + i) * 4)); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aData', new THREE.BufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(index);
    const mat = new THREE.ShaderMaterial({ name: 'grenade arc', transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...ctx.fx.uniforms, uTint: { value: new THREE.Color() }, uShow: { value: 0 } },
      vertexShader: 'attribute vec4 aData; varying vec4 vData; varying float vDepth; void main(){ vData = aData; vec4 p = modelViewMatrix * vec4(position, 1.); vDepth = -p.z; gl_Position = projectionMatrix * p; }',
      // vData: across, metres along (or both sides of the mark), 0 ribbon / 1 mark, strength
      fragmentShader: `varying vec4 vData; varying float vDepth; uniform vec3 uTint; uniform float uShow; ${ctx.fx.glsl.depth}
void main(){
  float w = max(fwidth(vData.x), 1e-4), edge = 1. - smoothstep(1. - min(w * 1.5, .9), 1., abs(vData.x)), d = abs(fract(vData.y * 2.2) - .5) * 2., dw = max(fwidth(vData.y) * 4.4, 1e-4);
  float line = edge * mix(.28, 1., smoothstep(.34 - dw, .34 + dw, d));
  float r = length(vData.xy), rw = max(fwidth(r), 1e-4), ring = smoothstep(.8 - rw, .8, r) * (1. - smoothstep(.94, .94 + rw, r)), core = 1. - smoothstep(.13, .13 + rw, r), fill = .13 * (1. - smoothstep(.9, .94, r));
  float a = mix(line, max(max(ring, core), fill), step(.5, vData.z)) * vData.w * uShow * mix(.16, 1., softFade(vDepth - .06, .12));
  gl_FragColor = vec4(uTint * a, a * .82);
}` });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'grenade arc'; mesh.renderOrder = 30; ctx.fx.add('sharp', mesh); mesh.onAfterRender = () => { mesh.onAfterRender = () => {}; drawn = true; }; return mesh;
  }
  const COLOR = { frag: [1.5, 1.42, 1.25], smoke: [0.5, 1.45, 1.35] }, side = V(), along = V(), eyeTo = V(), a1 = V(), b1 = V();
  function drawArc(on, s, dt) {
    if (!arc) return; shown = on ? Math.min(1, shown + dt * 9) : 0; arc.visible = on || !drawn; if (!on) return; const kind = m.kind;
    launch(ghost, look(), force(kind), { lob: steer.lob, vel: ctx.player?.vel, cast }); const left = kind === 'frag' ? Math.max(0.05, GRENADES.frag.fuse - s) : 3; foresee(ghost, Math.min(left, 3), cast, points, way);
    const P = arc.geometry.attributes.position.array, D = arc.geometry.attributes.aData.array, n = way.count; let metres = 0;
    for (let i = 0; i < SEG; i++) {
      const k = Math.min(i, n - 1), p = Math.max(0, k - 1), q = Math.min(n - 1, k + 1); at.fromArray(points, k * 3); along.fromArray(points, q * 3).sub(to.fromArray(points, p * 3)); eyeTo.subVectors(at, eye.pos); const far = eyeTo.length(); side.crossVectors(along, eyeTo).normalize(); if (!(side.lengthSq() > 0.5)) side.set(1, 0, 0);
      if (i && i < n) metres += to.fromArray(points, (i - 1) * 3).distanceTo(at); const wide = 0.005 + far * 0.0026, fade = clamp((metres - 0.35) / 1.4, 0, 1) * (way.hit >= 0 && i > way.hit ? 0.45 : 0.9); // after the first contact it is only a guess
      for (let j = 0; j < 2; j++) { const v = i * 2 + j, x = j ? 1 : -1; P[v * 3] = at.x + side.x * wide * x; P[v * 3 + 1] = at.y + side.y * wide * x; P[v * 3 + 2] = at.z + side.z * wide * x; D[v * 4] = x; D[v * 4 + 1] = metres; D[v * 4 + 2] = 0; D[v * 4 + 3] = fade; }
    }
    const o = SEG * 2, hit = way.hit >= 0, size = hit ? 0.2 + 0.022 * way.at.distanceTo(eye.pos) : 0; if (hit) { at.copy(way.at).addScaledVector(way.normal, 0.012 - RADIUS); a1.set(1, 0, 0); if (Math.abs(way.normal.x) > 0.8) a1.set(0, 0, 1); a1.cross(way.normal).normalize(); b1.crossVectors(way.normal, a1); }
    for (let i = 0; i < 4; i++) { const v = (o + i) * 3, x = D[(o + i) * 4] * size, y = D[(o + i) * 4 + 1] * size; P[v] = at.x + a1.x * x + b1.x * y; P[v + 1] = at.y + a1.y * x + b1.y * y; P[v + 2] = at.z + a1.z * x + b1.z * y; }
    arc.geometry.attributes.position.needsUpdate = arc.geometry.attributes.aData.needsUpdate = true; arc.material.uniforms.uShow.value = shown; arc.material.uniforms.uTint.value.setRGB(...COLOR[kind]);
  }

  // ---------------- danger marker on the HUD
  const foes = []; ctx.events.on('enemy:grenade', (e) => { if (!e?.pos || e.kind === 'smoke') return; const f = foes.find((x) => x.pos === e.pos) ?? foes[foes.push({}) - 1]; f.pos = e.pos; f.fuse = f.total = e.fuse ?? 3; f.radius = 6.5; });
  ctx.events.on('explosion', (e) => { if (e?.source !== 'player' && e?.pos) for (const f of foes) if (Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < 0.5) f.fuse = 0; });
  const dangers = Array.from({ length: 3 }, () => ({ on: false, pos: null, fuse: 0, total: 1, radius: 0, distance: 0 }));
  function near() {
    for (const x of dangers) x.on = false; const p = ctx.player; if (!p?.pos || p.alive === false) return; let n = 0;
    const put = (pos, fuse, total, radius) => { const d = Math.hypot(pos.x - p.pos.x, (pos.y - p.pos.y - 0.6) * 1.2, pos.z - p.pos.z); if (d > radius * 1.25) return; let x = n < 3 ? dangers[n++] : dangers.reduce((a, b) => (b.distance > a.distance ? b : a)); if (x.on && x.distance <= d) return; x.on = true; x.pos = pos; x.fuse = fuse; x.total = total; x.radius = radius; x.distance = d; };
    for (const f of foes) if (f.fuse > 0) put(f.pos, f.fuse, f.total, f.radius); for (const g of pool) if (g.live && g.kind === 'frag' && !g.inHand && (g.hits > 0 || g.age > 0.7)) put(g.pos, g.fuse, GRENADES.frag.fuse, GRENADES.frag.radius);
  }
  let marks = []; ctx.ui?.widget?.('grenade-danger', { slot: 'full', order: 4,
    mount(el) {
      const NS = 'http://www.w3.org/2000/svg', s = (n, a, ...kids) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); x.append(...kids); return x; };
      marks = dangers.map(() => {
        const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:50%;top:50%;width:4.5rem;height:4.5rem;margin:-2.25rem 0 0 -2.25rem;visibility:hidden;will-change:transform;filter:drop-shadow(0 0 .2rem rgb(4 12 13 / .8))';
        const burn = s('circle', { cx: 36, cy: 36, r: 22.5, fill: 'none', stroke: 'var(--rust-lit)', 'stroke-width': 3, pathLength: 100, 'stroke-dasharray': 100, transform: 'rotate(-90 36 36)' }), arrow = s('g', {}, s('path', { d: 'M36 1.5 43.5 11.5 Q36 8.4 28.5 11.5z', fill: 'var(--rust-lit)' })), disc = s('circle', { cx: 36, cy: 36, r: 20, fill: 'rgb(9 22 24 / .82)' });
        const icon = s('g', { transform: 'translate(25.6 22.4) scale(1.24)', fill: 'var(--salt)' }, s('path', { d: 'M5 2.4H8.6V0.6H12C14.4 2.6 16.2 5.2 17 8.2L15 9C14.4 7 13.4 5.4 12 4.2V6C14.4 7.4 15.8 9.8 15.8 13C15.8 18 12.6 22 8.2 22S0.6 18 0.6 13C0.6 9.8 2.2 7.4 5 6z' })); // our own sign from the HUD
        box.append(s('svg', { viewBox: '0 0 72 72', width: '100%', height: '100%', overflow: 'visible' }, s('circle', { cx: 36, cy: 36, r: 22.5, fill: 'none', stroke: 'rgb(234 240 238 / .22)', 'stroke-width': 3 }), disc, burn, icon, arrow)); el.append(box); return { box, burn, arrow, disc, on: false, x: 0, y: 0, a: 0, t: 0, fresh: true };
      });
    },
    update(dt) {
      near(); const cam = ctx.camera, h = innerHeight, wide = innerWidth, calm = !!ctx.settings.ui?.reducedMotion, playing = ctx.state === 'playing' || ctx.state === 'paused';
      for (let i = 0; i < 3; i++) {
        const d = dangers[i], k = marks[i], on = playing && d.on && !w.forceHidden; if (on !== k.on) { k.on = on; k.box.style.visibility = on ? 'visible' : 'hidden'; k.fresh = true; k.t = 0; } if (!on) continue; k.t += dt;
        at.copy(d.pos).applyMatrix4(cam.matrixWorldInverse); const front = at.z < -0.2, f = h / 2 / Math.tan((cam.fov * Math.PI) / 360), px = front ? (at.x / -at.z) * f : 0, py = front ? (-at.y / -at.z) * f : 0, off = h * 0.085; let x, y, angle;
        if (front && Math.abs(px) < wide * 0.4 && Math.abs(py) < h * 0.36) { x = px; y = py - off; angle = Math.PI; } else { angle = Math.atan2(at.x, -at.z); x = Math.sin(angle) * h * 0.33; y = -Math.cos(angle) * h * 0.27; }
        const e = k.fresh ? 1 : 1 - Math.exp(-18 * dt); k.fresh = false; k.x += (x - k.x) * e; k.y += (y - k.y) * e; k.a += Math.atan2(Math.sin(angle - k.a), Math.cos(angle - k.a)) * e;
        const late = clamp(1 - d.fuse / 2.5, 0, 1), beat = calm ? 0 : Math.max(0, Math.sin(k.t * (7 + 16 * late))) ** 2, size = (0.82 + 0.3 * clamp(1.2 - d.distance / d.radius, 0, 1)) * (1 + 0.1 * beat * (0.4 + late)) * Math.min(1, 0.6 + k.t * 5);
        k.box.style.transform = `translate(${k.x.toFixed(1)}px,${k.y.toFixed(1)}px) scale(${size.toFixed(3)})`; k.box.style.opacity = d.distance > d.radius ? 0.6 : 1; k.arrow.setAttribute('transform', `rotate(${((k.a * 180) / Math.PI).toFixed(1)} 36 36)`); k.burn.setAttribute('stroke-dashoffset', (100 * (1 - clamp(d.fuse / d.total, 0, 1))).toFixed(1)); k.disc.setAttribute('fill', beat * late > 0.55 ? 'rgb(150 48 16 / .9)' : 'rgb(9 22 24 / .82)');
      }
    } });

  // ---------------- the hand
  const pos = V(), quat = new THREE.Quaternion(), offset = V(), rot = V(), M = new THREE.Matrix4(), inv = new THREE.Matrix4(), hp = V(), hq = new THREE.Quaternion(), hs = V(), one = new THREE.Vector3(1, 1, 1);
  let lob = 0, clock = 0, popped = false, pinned = false;
  function loosen(o, piece, s, from, mode) { // where pin and lever are, s seconds after they came loose
    const on = s >= 0 && s < 0.5; o.visible = on; if (!on) return; for (const k of KINDS) view[k][mode + 'Loose'].visible = k === m.kind;
    handAt('cook', from, 0, 0, o.position, o.quaternion); o.position.add(hp.copy(piece).applyQuaternion(o.quaternion));
    if (mode === 'pin') { const pull = Math.min(1, s / 0.1), fall = Math.max(0, s - 0.14); o.position.x += 0.045 + 0.03 * pull * (2 - pull) + 0.12 * fall; o.position.y += -0.02 * pull - 0.5 * G * fall * fall; o.rotateZ(-0.5 * pull - 7 * fall); o.rotateX(5 * fall); } // the finger keeps the ring for a moment
    else { o.position.x -= 0.55 * s; o.position.y += 1.25 * s - 0.5 * G * s * s; o.position.z -= 0.35 * s; o.rotateX(-19 * s); o.rotateZ(6 * s); }
  }
  function pose(dt) {
    const act = m.action, cook = act === 'cook', busy = (cook || act === 'throw') && view[m.kind]; clock += dt; hold.visible = false; loose.pin.visible = loose.lever.visible = false; w.grenadeRing = 0; drawArc(cook && m.t > 0.4 && ctx.state === 'playing', m.t, dt); if (!busy) { lob = 0; pinned = popped = false; if (!warm) { hold.visible = true; hold.position.set(0, 0, 3); } return; }
    const kind = m.kind, s = cook ? m.t : m.progress * THROW, whole = cook ? s : (m.cooked ?? 9) + s, a = view[kind], l = rig.layers.action; lob += ((steer.lob ? 1 : 0) - lob) * (1 - Math.exp(-13 * dt));
    weaponAt(act, s, offset, rot); l.position.add(offset); l.rotation.x += rot.x; l.rotation.y += rot.y; l.rotation.z += rot.z;
    handAt(act, s, lob, clock, pos, quat); if (cook && kind === 'frag') { const late = clamp((s - 2) / 1.6, 0, 1); pos.x += Math.sin(clock * 41) * 0.0011 * late; pos.y += Math.sin(clock * 53) * 0.0011 * late; } // the last second shows in the hand
    hold.position.copy(pos); hold.quaternion.copy(quat); hold.visible = cook || s < RELEASE; for (const k of KINDS) view[k].root.visible = k === kind;
    const leverAt = kind === 'smoke' ? Infinity : LEVER; a.pull(clamp((whole - PIN + 0.07) / 0.07, 0, 1)); a.release(clamp((whole - leverAt + 0.05) / 0.05, 0, 1)); w.grenadeRing = cook ? clamp((s - 0.1) / 0.08, 0, 1) * (1 - clamp((s - PIN - 0.1) / 0.1, 0, 1)) : 0; loosen(loose.pin, a.pinHome, whole - PIN, PIN, 'pin'); loosen(loose.lever, a.leverHome, whole - leverAt, LEVER, 'lever');
    if (cook && s >= PIN && !pinned) { pinned = true; emit('grenade:pin', { kind }); }
    if (cook && s >= LEVER && kind === 'frag' && !popped) { popped = true; sound(ctx.audio?.has?.('grenade.lever') ? 'grenade.lever' : 'casing.metal', { volume: 0.45, rate: 1.25 }); }
    if (popped === true && whole > LEVER + 0.4) { popped = 2; if (ctx.state === 'playing') { look(); fling('frag', start.set(-0.75, -0.55, -0.45).applyQuaternion(eye.quat).add(eye.pos), ctx.player?.vel, 0.2); } } // out of the picture of the hand, on into the level
    // Left hand: from the weapon to the grenade and back.
    const share = handShare(act, s), h = rig.hands.l, mount = h.parent; if (share <= 0) return; h.userData.pose = 'grenade'; h.userData.share = share; h.userData.grip = kind; h.userData.open = cook ? 0 : clamp((s - RELEASE + 0.02) / 0.06, 0, 1);
    hp.copy(palms[kind]).applyQuaternion(quat).add(pos); hq.copy(quat).multiply(wrists[kind]); rig.view.updateWorldMatrix(true, false); mount.updateWorldMatrix(true, false); M.compose(hp, hq, one).premultiply(rig.view.matrixWorld).premultiply(inv.copy(mount.matrixWorld).invert()).decompose(hp, hq, hs); h.position.lerp(hp, share); h.quaternion.slerp(hq, share);
  }

  // ---------------- flight
  function fly(dt) {
    for (const g of pool) {
      if (!g.live) { if (g.root.visible && !g.root.userData.fresh) g.root.visible = false; continue; } g.age += dt; g.fuse -= dt;
      if (g.kind === 'frag') {
        if (g.fuse <= 0) { const rest = g.fuse + dt; if (rest > 0) step(g, rest, castAll, heard); blast(g); continue; }
        if (!g.warned && g.fuse < 1.7 && g.hits > 0) { g.warned = true; ctx.ai?.warnDanger?.(g.pos.clone(), GRENADES.frag.radius); }
      } else if (!g.popped) { if (g.fuse <= 0 && (g.ground || g.rest || g.fuse < -0.9)) smoke(g); } else if ((g.since += dt) > g.total + 8) { hide(g); continue; }
      if (!g.rest) { step(g, dt, castAll, heard); if (!g.live) { hide(g); continue; } } g.root.position.copy(g.pos); if (g.age < 0.2) g.root.position.addScaledVector(g.shift, (1 - g.age / 0.2) ** 2); g.root.quaternion.copy(g.rot);
    }
    for (const s of scraps) { if (!s.live) { if (s.root.visible && !s.root.userData.fresh) s.root.visible = false; continue; } if ((s.age += dt) > 25) { hide(s); continue; } if (!s.rest) step(s, dt, cast, tinkle, 60); if (!s.live) { hide(s); continue; } s.root.position.copy(s.pos); s.root.quaternion.copy(s.rot); }
    for (const f of foes) if (f.fuse > 0) f.fuse -= dt;
  }
  const clear = () => { for (const g of pool) hide(g); for (const s of scraps) hide(s); for (const f of foes) f.fuse = 0; steer.clear(); popped = pinned = false; if (arc) arc.visible = !drawn; shown = 0; };
  ctx.events.on('state', ({ state } = {}) => { if (state === 'paused') steer.interrupt(); else if (state === 'menu') clear(); });
  // Whoever falls with a live grenade in the hand drops it.
  ctx.events.on('player:death', () => { const kind = m.kind, open = m.action === 'cook' ? m.t >= PIN : m.action === 'throw' && !m.thrown; if ((m.action === 'cook' || m.action === 'throw') && open && m.grenades[kind] > 0) { m.grenades[kind]--; release(kind, m.action === 'cook' ? m.t : m.cooked + m.t, { drop: true }); } if (m.action === 'cook' || m.action === 'throw') m.idle(); steer.clear(); hold.visible = false; if (arc) arc.visible = !drawn; });

  return {
    steer, thrown: pool, dangers, get lob() { return steer.lob; },
    mesh: (kind = 'frag') => createGrenade(ctx, kind, { view: 'world' }).root,
    on(name, kind, cooked) { if (name === 'reset') clear(); else if (name === 'throw') release(kind, cooked); },
    update(dt) { if (ctx.state === 'playing') fly(dt); pose(dt); },
  };
}
