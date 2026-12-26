import * as THREE from 'three';
import { rnd, range } from './core/random.js';
import { Cloud, Shock } from './explosion/cloud.js';
import { ATLAS, MARKS, loadSheets } from './explosion/sheets.js';
import { createDebris } from './explosion/debris.js';
// Frag explosion. ctx.fx.explosion(pos, { radius }) ends up here (radius 7 = the frag grenade; other values scale the picture a little).
//   0 to 0.12 s  flash with real light, white-hot core of about 2.5 m, pressure front, steel sparks
//   to 0.6 s     black-brown smoke bursts out, jets of earth on ballistic paths, burning pieces with smoke trails, shaking camera
//   to 4 s       dust ring of about 6 m and dark smoke that drift off; scorch mark, stones, holes in the walls stay; wood keeps small flames for a few seconds
// Colour, stones and the mark follow the ground. Next to a wall the dust stops at the wall and the wall gets marks as well.
// Wiring: src/fx/effects/explosion.js with `export { create } from '../explosion.js';`
const DUST = { concrete: [0.40, 0.365, 0.325], dirt: [0.225, 0.165, 0.115], wood: [0.34, 0.285, 0.225], metal: [0.25, 0.235, 0.22], salt: [0.74, 0.725, 0.69], glass: [0.52, 0.54, 0.53], water: [0.62, 0.66, 0.68], fabric: [0.33, 0.30, 0.26], flesh: [0.40, 0.365, 0.325] };
const MARK = { concrete: 'blast_concrete', glass: 'blast_concrete', flesh: 'blast_concrete', fabric: 'blast_wood', dirt: 'blast_dirt', salt: 'blast_salt', metal: 'blast_metal', wood: 'blast_wood' };
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), O = new THREE.Vector3(), V = new THREE.Vector3(), HOT = new THREE.Vector3(), RAYS = 12, FRONT = 60; // m/s the splinter marks travel outwards: slow enough to be seen

export async function create(fx, ctx) {
  const engine = fx.engine, { maps, marks } = await loadSheets(ctx.renderer, fx.tier.sheets.includes('4k')), more = engine.countScale, thick = ctx.mobile ? more : Math.max(more, 0.8), count = (n) => Math.max(1, Math.round(n * thick)); // dust and smoke keep most of their pictures on weak cards, only phones save here
  const cloud = new Cloud({ uniforms: fx.uniforms, maps, grid: ATLAS.grid, capacity: Math.round(640 * fx.tier.capacity), shadows: !(ctx.safeLevel > 1) }), shock = fx.tier.distort ? new Shock(fx.uniforms) : null;
  engine.systems.set('frag@soft', cloud); engine.layers.soft.add(cloud.mesh); if (shock) { engine.systems.set('frag@distort', shock); engine.layers.distort.add(shock.mesh); } if (engine.pass) engine.pass.warm = false;
  fx.decals.use({ ...MARKS, textures: marks });
  const debris = createDebris(fx, ctx), spark = { sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, tint: 0.35, alpha: 1, turned: false, wind: 0, fadeIn: 0.001 };
  const splinters = fx.recipe({ ...spark, color: [16, 9.5, 4], count: 70, life: [0.06, 0.26], speed: [26, 95], cone: 1.62, along: [0.3, 1.0], size0: [0.012, 0.026], size1: 0.006, drag: [2, 6], gravity: 9, stretch: 0.011, fadeOut: 0.5 });
  const embers = fx.recipe({ ...spark, color: [10, 3.3, 0.6], count: 44, life: [0.4, 1.5], speed: [5, 21], cone: 1.35, along: [0.2, 0.7], size0: [0.009, 0.019], size1: 0.004, drag: [1.2, 2.6], gravity: 9.8, floor: true, stretch: 0.018, fadeOut: 0.7 });
  const grit = Object.fromEntries(Object.entries(DUST).map(([k, c]) => [k, fx.recipe({ sheet: 'glow', shade: 1, layer: 'sharp', lit: 0, additive: 0, turned: false, wind: 0, tint: 0.5, color: c.map((x) => x * 0.42), count: 120, life: [0.6, 1.6], speed: [4, 17], cone: 1.0, along: [0.2, 0.7], size0: [0.012, 0.055], size1: [0.012, 0.035], alpha: [0.75, 1], drag: [0.8, 2.4], gravity: 9.8, floor: true, stretch: 0.012, fadeIn: 0.02, fadeOut: 0.25 })]));
  const haze = shock && fx.recipe({ layer: 'distort', count: 3, life: [0.5, 0.95], speed: [0.6, 1.6], cone: 0.7, size0: [1.6, 2.4], size1: [3.4, 4.8], alpha: [0.6, 0.9], lit: 0, gravity: -1.6, fadeOut: 0.9 });

  // Small flames that stay on wood and cloth for a few seconds, with a thread of smoke.
  const flame = fx.recipe({ sheet: 'smoke', color: [0.05, 0.04, 0.035], heat: 0.95, count: 1, life: [0.22, 0.45], speed: [0.25, 0.7], cone: 0.35, radius: 0.05, size0: [0.09, 0.15], size1: [0.03, 0.07], grow: 1, alpha: [0.55, 0.8], drag: 1, gravity: -2.4, turbulence: 0.05, wind: 0.2, fadeIn: 0.12, fadeOut: 0.6 });
  const thread = fx.recipe({ sheet: 'smoke', color: [0.075, 0.07, 0.066], count: 1, life: [1.4, 2.4], speed: [0.5, 0.9], cone: 0.2, radius: 0.04, size0: [0.08, 0.14], size1: [0.5, 0.9], alpha: [0.16, 0.28], drag: 0.7, gravity: -0.5, turbulence: 0.12, fadeIn: 0.15, fadeOut: 0.8 });
  const fires = Array.from({ length: 5 }, () => new THREE.Vector3()), BURNS = { wood: 5, fabric: 4 };

  /** One picture of the cloud. o: see `picture` below; the object is reused, so nothing is allocated. */
  const P = { life: 1, vx: 0, vy: 0, vz: 0, size0: 1, size1: 1, spin: 0, alpha: 1, drag: 1, rise: 0, floor: -1e4, swirl: 0, first: 0, film: 0, start: 0, speed: 0, in: 0.05, out: 0.6, grow: 2, soot: 0, upright: 0, delay: 0 };
  function picture(x, y, z, c, lit) {
    const d = cloud.data, now = engine.time + P.delay, i = cloud.next(now + P.life), h = 0.92 + rnd() * 0.16;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = now; d[i + 4] = P.vx; d[i + 5] = P.vy; d[i + 6] = P.vz; d[i + 7] = P.life; d[i + 8] = P.size0; d[i + 9] = P.size1; d[i + 10] = P.upright ? 0 : rnd() * 6.2832; d[i + 11] = P.spin * (rnd() - 0.5) * 2;
    d[i + 12] = c[0] * h; d[i + 13] = c[1] * h; d[i + 14] = c[2] * h; d[i + 15] = P.alpha; d[i + 16] = P.drag; d[i + 17] = P.rise; d[i + 18] = P.floor; d[i + 19] = P.swirl; d[i + 20] = P.first; d[i + 21] = P.film; d[i + 22] = P.start; d[i + 23] = rnd() < 0.5 ? -1 : 1;
    d[i + 24] = P.in; d[i + 25] = P.out; d[i + 26] = P.grow; d[i + 27] = rnd(); d[i + 28] = P.speed; d[i + 29] = P.soot; d[i + 30] = lit; d[i + 31] = P.upright;
  }
  const puff = () => ATLAS.puffs[0] + ((rnd() * ATLAS.puffs[1]) | 0), free = new Float32Array(RAYS), dark = [0.062, 0.051, 0.043], mixed = [0, 0, 0], order = new Uint8Array(RAYS * 4), far = new Float32Array(RAYS * 4);

  const side = new THREE.Vector3(), push = new THREE.Vector3(); // push: away from close walls, so that the cloud stands in front of them
  /** Free way in all directions, so that dust does not come out on the other side of a wall. Also finds the places for splinter marks. */
  function feel(at, s, scorchWalls) {
    let walls = 0; push.set(0, 0, 0);
    for (let i = 0; i < RAYS; i++) {
      const a = (i + rnd() * 0.6) / RAYS * 6.2832; V.set(Math.cos(a), i & 1 ? 0.04 + rnd() * 0.5 : 0.02, Math.sin(a)).normalize(); const h = ctx.world?.raycast?.(at, V, 9 * s); free[i] = h ? h.distance : 20; if (!h) continue; if (h.distance < 1.7 * s) push.addScaledVector(V, (h.distance - 1.7 * s) * 0.3);
      if (scorchWalls && h.distance < 1.3 && (!walls || (walls < 2 && h.normal.dot(side) < 0.7)) && Math.abs(h.normal.y) < 0.4 && MARK[h.surface]) { walls++; side.copy(h.normal); fx.decal(h.point, h.normal, MARK[h.surface], { size: 2.1 - h.distance * 0.7, life: 70 }); } else later(h, h.distance / FRONT);
    }
  }
  // Marks appear when the splinters arrive. A fixed list, no allocation.
  const queue = Array.from({ length: 24 }, () => ({ at: -1, point: new THREE.Vector3(), normal: new THREE.Vector3(), surface: '' })); let slot = 0;
  function later(h, seconds) { if (rnd() > 0.35 + 0.5 * more) return; const q = queue[slot]; slot = (slot + 1) % queue.length; q.at = engine.time + seconds; q.point.copy(h.point); q.normal.copy(h.normal); q.surface = h.surface; }

  function explosion(pos, o) {
    const s = Math.min(1.5, Math.max(0.6, Math.sqrt((o?.radius ?? 7) / 7))), under = ctx.world?.raycast?.(O.copy(pos).addScaledVector(UP, 0.12), DOWN, 1.35), grounded = under ? under.normal.y > 0.5 : !ctx.world && pos.y < 1.2;
    const surface = grounded ? under?.surface ?? 'concrete' : 'concrete', dust = DUST[surface] ?? DUST.concrete, gy = grounded ? under?.point.y ?? 0 : -1e4, floor = grounded ? gy : engine.floorBelow(pos); O.copy(pos); if (grounded) O.y = gy; HOT.copy(O); HOT.y += grounded ? 0.45 * s : 0;
    const lit = Math.max(0.05, engine.openness(HOT)), cam = ctx.camera.position, near = HOT.distanceTo(cam), wet = surface === 'water'; if (near > 140) return;
    if (near < 60) feel(HOT, s, grounded); else { free.fill(20); push.set(0, 0, 0); } push.y = 0; if (push.lengthSq() > 1) push.normalize();
    V.copy(HOT); V.y += 0.75; // light: a hard flash and the short glow of the gas after it
    if (fx.tier.lights > 1) { fx.light(V, 0xffdcae, 620 * s, 0.11, 34 * s); V.y += 0.5; fx.light(V, 0xff8c48, 90 * s, 0.22, 15 * s); } else fx.light(V, 0xffc080, 420 * s, 0.17, 26 * s);

    // dust skirt over the ground: far pictures first, so that near ones cover them
    let n = 0; const heavy = grounded ? count(17) : 0, thin = grounded ? count(18) : 0; const lay = heavy + thin; dir.copy(cam).sub(HOT).setY(0).normalize();
    for (let i = 0; i < lay; i++) { const k = i < heavy ? i / heavy : (i - heavy + 0.5) / thin; angle[i] = (k + (rnd() - 0.5) * 0.07) * 6.2832; far[i] = Math.cos(angle[i]) * dir.x + Math.sin(angle[i]) * dir.z; order[i] = i; }
    for (let i = 1; i < lay; i++) { const j = order[i], f = far[j]; let k = i - 1; while (k >= 0 && far[order[k]] > f) { order[k + 1] = order[k]; k--; } order[k + 1] = j; }
    const wide = Math.min(free[ray(Math.atan2(-dir.x, dir.z))], free[ray(Math.atan2(dir.x, -dir.z))]), tight = Math.min(1, Math.max(0.6, wide / (2.7 * s))); // narrow places make the cloud narrow too
    const film = grounded ? ATLAS.ground : ATLAS.air; let shown = false;
    const main = () => {
      shown = true; const size = film[5] * s * tight * (grounded ? 1.72 : 1.5); Object.assign(P, REST); P.life = film[4] * SLOW; P.size0 = P.size1 = size; P.alpha = 1; P.in = 0; P.out = 0.42; P.first = film[0]; P.film = film[1]; P.start = film[2] * SLOW; P.speed = film[3] / Math.sqrt(SLOW); P.soot = wet ? 0.15 : 1; P.upright = grounded ? 1 : 0; P.floor = grounded ? floor : -1e4; P.vy = 0; P.rise = 0.12;
      picture(O.x + push.x, O.y, O.z + push.z, dust, lit);
    };
    for (let q = 0; q < lay; q++) {
      const i = order[q]; if (!shown && far[i] > 0) main(); const a = angle[i], slow = i < heavy, x = Math.cos(a), z = Math.sin(a), room = Math.max(0.15, free[ray(a)] - 0.45); Object.assign(P, REST);
      const drag = slow ? 3.4 : 5.5, way = Math.min(room, (slow ? (i % 4 ? 1.7 + rnd() * 1.2 : 0.4 + rnd() * 0.7) : 3.0 + rnd() * 1.6) * s), r0 = Math.min(0.35, room * 0.5); P.life = slow ? 3.8 + rnd() * 1.7 : 1.0 + rnd() * 0.7; P.drag = drag; P.vx = x * way * drag; P.vz = z * way * drag; P.vy = slow ? 0.5 + rnd() * 0.9 : 0.15;
      P.size0 = (slow ? 0.35 + rnd() * 0.3 : 0.3) * s; P.size1 = (slow ? 2.1 + rnd() * 1.3 : 1.9 + rnd() * 1.1) * s; P.alpha = (slow ? 1.1 : 0.4) * (0.75 + rnd() * 0.5); P.floor = floor; P.first = puff(); P.in = 0.04; P.out = slow ? 0.66 : 0.85; P.grow = slow ? 5 : 3; P.spin = 0.5; P.swirl = 0.12; P.rise = 0.05;
      const m = slow ? rnd() * 0.45 : rnd() * 0.15; for (let j = 0; j < 3; j++) mixed[j] = dust[j] + ((wet ? dust[j] : dark[j]) - dust[j]) * m; // some of it is mixed with soot
      picture(O.x + x * r0, O.y + 0.12, O.z + z * r0, mixed, lit);
    }
    if (!shown) main();
    if (grounded) jets(dust, s, wet, lit);
    // black-brown smoke rolls out of the core, rises and drifts off
    for (n = count(13); n > 0; n--) {
      Object.assign(P, REST); const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 0.9 * s * tight, old = n % 3 === 0, m = wet ? 1 : old ? 0.4 : rnd() * 0.14; for (let i = 0; i < 3; i++) mixed[i] = dark[i] + (dust[i] - dark[i]) * m;
      P.delay = old ? 0.25 + rnd() * 0.5 : 0.03 + rnd() * 0.1; P.life = 3.0 + rnd() * 2.2; P.vx = Math.cos(a) * 2.2 * tight; P.vz = Math.sin(a) * 2.2 * tight; P.vy = grounded ? 1.8 + rnd() * 3.6 : (rnd() - 0.4) * 3; P.drag = 2.1; P.rise = 0.55; P.size0 = 0.75 * s; P.size1 = (2.0 + rnd() * 1.3) * s; P.alpha = (old ? 0.55 : 0.8) + rnd() * 0.2; P.in = 0.05; P.out = 0.82; P.grow = 4; P.first = puff(); P.floor = floor; P.spin = 0.35; P.swirl = 0.3;
      picture(HOT.x + push.x + Math.cos(a) * r, HOT.y + (grounded ? 0.2 + rnd() * 1.1 : rnd() - 0.5) * s, HOT.z + push.z + Math.sin(a) * r, mixed, lit);
    }

    splinters.burst(HOT, UP, s); embers.burst(HOT, UP, s); burning(s, lit); if (grounded) (grit[surface] ?? grit.concrete).burst(V.copy(O).setY(O.y + 0.1), UP, s); haze?.burst(HOT, UP, s); shock?.start(HOT, engine.time, 12 * s, 0.24, 0.02);
    if (near < 45) debris.throwPieces(V.copy(O).setY(O.y + 0.06), surface, grounded);
    if (grounded && MARK[surface]) fx.decal(under?.point ?? O, under?.normal ?? UP, MARK[surface], { life: 90, size: range(MARKS.sizes[MARK[surface]]) * 1.3 * s });
    if (grounded && BURNS[surface] && near < 50) burn(gy, BURNS[surface], s);
    // The camera is shaken one frame later and only by what is missing, because the thrower of the grenade may shake it as well.
    const force = Math.max(0, 1 - near / (28 * s)); want = Math.max(want, Math.pow(force, 1.5) * 1.15); wait = 2;
  }
  const ray = (a) => Math.min(RAYS - 1, ((a / 6.2832 * RAYS) % RAYS + RAYS) % RAYS | 0);
  /** Earth thrown up: each jet is a row of puffs on one ballistic path, thick at the foot and torn at the tip. */
  function jets(dust, s, wet, lit) {
    for (let j = count(11); j > 0; j--) {
      const a = rnd() * 6.2832, lean = 0.12 + rnd() * 0.62, speed = (6.5 + rnd() * 6.5) * s, way = Math.min(1, free[ray(a)] / 4), c = 0.10 + rnd() * 0.3, sx = Math.cos(a) * Math.sin(lean) * way, sz = Math.sin(a) * Math.sin(lean) * way, up = Math.cos(lean), many = Math.max(3, count(6));
      for (let i = 0; i < 3; i++) mixed[i] = wet ? dust[i] : dark[i] + (dust[i] - dark[i]) * c;
      for (let i = 0; i < many; i++) {
        const k = (i + rnd() * 0.6) / many, v = speed * (0.35 + 0.8 * k); Object.assign(P, REST); P.vx = sx * v + (rnd() - 0.5) * 0.7; P.vz = sz * v + (rnd() - 0.5) * 0.7; P.vy = up * v; P.drag = 0.9; P.rise = -8.5; P.life = 0.9 + rnd() * 0.9; P.size0 = (0.34 - 0.2 * k) * s; P.size1 = (1.5 - 0.95 * k + rnd() * 0.3) * s; P.alpha = 0.95 - 0.25 * k; P.in = 0.02; P.out = 0.7; P.grow = 1.8; P.first = puff(); P.floor = O.y - 0.1; P.spin = 0.6; P.swirl = 0.08;
        picture(O.x + sx * 0.5 + push.x * 0.5, O.y + 0.15, O.z + sz * 0.5 + push.z * 0.5, mixed, lit);
      }
    }
  }
  /** Burning pieces of the grenade: a glowing point that flies in an arc and leaves a thin thread of smoke. */
  function burning(s, lit) {
    for (let j = count(7); j > 0; j--) {
      const a = rnd() * 6.2832, lean = 0.3 + rnd() * 0.9, v = (8 + rnd() * 8) * s, vx = Math.cos(a) * Math.sin(lean) * v, vz = Math.sin(a) * Math.sin(lean) * v, vy = Math.cos(lean) * v, reach = Math.max(0.05, Math.min(1, free[ray(a)] / Math.max(0.1, Math.abs(v * Math.sin(lean))))), many = Math.max(5, count(14)), k = 0.9;
      V.set(vx, vy, vz).multiplyScalar(1 / v); coal.speed[0] = coal.speed[1] = v; coal.life[0] = coal.life[1] = reach; coal.burst(HOT, V, 1, 1 / more);
      for (let i = 0; i < many; i++) { const t = 0.03 + reach * 0.95 * (i / many), e = (1 - Math.exp(-k * t)) / k; Object.assign(P, REST); P.delay = t; P.life = 0.7 + rnd() * 0.8; P.vy = 0.25; P.vx = (rnd() - 0.5) * 0.3; P.vz = (rnd() - 0.5) * 0.3; P.size0 = 0.07 * s; P.size1 = (0.42 + rnd() * 0.25) * s; P.alpha = 0.5 * (1 - 0.6 * i / many); P.in = 0.02; P.out = 0.9; P.first = puff(); P.swirl = 0.1; picture(HOT.x + vx * e, Math.max(O.y + 0.05, HOT.y + vy * e - 9.8 / k * (t - e)), HOT.z + vz * e, ash, lit); }
    }
  }
  const coal = fx.recipe({ ...spark, color: [22, 8.5, 2], count: 1, tint: 0.1, life: 1, speed: 1, cone: 0, size0: 0.045, size1: 0.02, drag: 0.9, gravity: 9.8, floor: true, stretch: 0.016, fadeOut: 0.5 }), ash = [0.10, 0.094, 0.088];
  function burn(y, seconds, s) {
    for (let i = Math.min(fires.length, count(5)); i > 0; i--) { const a = rnd() * 6.2832, r = Math.min((0.35 + rnd() * 1.1) * s, free[ray(a)] - 0.2), at = fires[i - 1].set(O.x + Math.cos(a) * r, y + 0.03, O.z + Math.sin(a) * r), big = 0.7 + rnd() * 0.9, t = seconds * (0.6 + rnd() * 0.7); fx.emitters.start(flame, at, UP, { rate: 15, seconds: t, scale: big }); if (i < 4) fx.emitters.start(thread, at, UP, { rate: 3, seconds: t + 1, scale: big }); }
  }
  const SLOW = 1.8, REST = { ...P }, angle = new Float32Array(RAYS * 4), dir = new THREE.Vector3(); let want = 0, wait = 0;
  return {
    explosion,
    update() {
      debris.tidy(); const t = engine.time; for (let i = 0; i < queue.length; i++) { const q = queue[i]; if (q.at >= 0 && t >= q.at) { q.at = -1; fx.impact(q.point, q.normal, q.surface); } }
      if (want > 0 && --wait <= 0) { const p = ctx.player, missing = want - (p?.view?.shake ?? 0); if (p?.alive !== false && missing > 0.02) p?.shake?.(missing); want = 0; }
    },
    clear() { debris.arm(); cloud.clear(); shock?.clear(); for (const q of queue) q.at = -1; want = 0; },
  };
}
