import * as THREE from 'three';
import { rnd } from '../core/random.js';
// Muzzle flames, powder smoke, tracers and ejected cases. Flames come from the sheet `muzzle` (tools/bake_muzzle.py): stars, puffs, side jets,
// plumes seen from the side and a soft glow. The flames of the own gun stay on the muzzle while the weapon kicks. Cases have the real measures of their cartridge.
const V = new THREE.Vector3(), D = new THREE.Vector3(), SIDE = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
//          flame size of soldiers' guns (m), smoke, sparks, light (cd): kept low, the sun of a level is only 5 to 7, and more floods a whole room at every shot
const KIND = { rifle: [0.56, 1, 4, 4.5], smg: [0.42, 0.7, 2, 3.2], pistol: [0.38, 0.7, 2, 3.2], shotgun: [0.78, 2.2, 14, 8], sniper: [0.80, 2.2, 5, 8], lmg: [0.66, 1.3, 5, 5.5] };
// The own gun: flames from the muzzle outwards, [cells, size (m), distance in front of the muzzle, strength], and the heat one shot leaves in the barrel.
const STAR = [0, 5], BALL = [5, 3], WIDE = [8, 2], JETS = [10, 2], PLUME = [12, 3], GLOW = [15, 1];
const OWN = {
  rifle: { heat: 0.05, parts: [[STAR, 0.50, 0.015, 1], [BALL, 0.15, 0.10, 0.6]] },
  keiler762: { heat: 0.06, parts: [[STAR, 0.52, 0.015, 1], [BALL, 0.19, 0.10, 0.7]] },
  marder308: { heat: 0.07, parts: [[JETS, 0.44, 0.0, 0.8], [STAR, 0.36, 0.02, 0.9], [BALL, 0.16, 0.12, 0.6]] },
  smg: { heat: 0.035, parts: [[BALL, 0.25, 0.01, 0.9], [STAR, 0.33, 0.02, 0.85]] },
  natter57: { heat: 0.03, parts: [[STAR, 0.36, 0.01, 0.9], [BALL, 0.22, 0.02, 0.8]] },
  pistol: { heat: 0.03, parts: [[BALL, 0.21, 0.01, 0.9], [STAR, 0.17, 0.03, 0.6]] },
  hammer44: { heat: 0.05, parts: [[BALL, 0.27, 0.01, 0.9], [STAR, 0.30, 0.05, 0.8], [JETS, 0.15, -0.15, 0.6]] },
  shotgun: { heat: 0.07, parts: [[WIDE, 0.52, 0.02, 0.9], [BALL, 0.22, 0.16, 0.6]] },
  sniper: { heat: 0.12, parts: [[JETS, 0.76, 0.0, 0.8], [JETS, 0.42, 0.02, 0.5], [BALL, 0.22, 0.05, 0.8]] },
  lmg: { heat: 0.03, parts: [[STAR, 0.56, 0.015, 1], [STAR, 0.36, 0.16, 0.9], [BALL, 0.20, 0.34, 0.6]] },
};
const FROM = { falk7: 'rifle', keiler762: 'rifle', marder308: 'rifle', wespe9: 'smg', natter57: 'smg', brecher12: 'shotgun', lanze338: 'sniper', amboss6: 'lmg', dorn45: 'pistol', hammer44: 'pistol' };
// Outline of a case from the base to the mouth: [radius, distance from the base], metres.
const neck = (r, l, n, a, b) => [[0, 0], [r * 0.92, 0], [r, 0.0006], [r, 0.0014], [r * 0.86, 0.0018], [r * 0.86, 0.0028], [r * 0.985, 0.0036], [r * 0.95, a], [n, b], [n, l], [n * 0.88, l], [n * 0.88, l * 0.6], [0, l * 0.6]];
const CASE = { rifle: neck(0.0048, 0.0447, 0.0032, 0.0362, 0.0390), big: neck(0.0060, 0.0510, 0.0042, 0.0400, 0.0435), sniper: neck(0.0074, 0.0690, 0.0047, 0.0540, 0.0590), pistol: neck(0.0049, 0.0192, 0.0047, 0.0150, 0.0160) };
const SHELL = { rifle: 'rifle', smg: 'pistol', pistol: 'pistol', shotgun: 'hull', sniper: 'sniper', lmg: 'big' };

export async function create(fx, ctx) {
  const hot = { sheet: 'muzzle', lit: 0, additive: 0.1, color: [8.6, 7.4, 6.2], alpha: 1, tint: 0.12, drag: 1, wind: 0, instant: true, fadeIn: 0, fadeOut: 1.5, grow: 2, count: 1, speed: 0, spin: 0, life: [0.066, 0.078], size0: 1, size1: 1.22 }, more = 1.0001 / fx.engine.countScale;
  const cells = (o) => (still) => fx.recipe({ ...hot, still, ...o }), own = cells({ layer: 'view' }), far = cells({ layer: 'sharp', color: [11, 9.2, 7.4], life: [0.06, 0.075] }), soft = { color: [1.35, 1.12, 0.55], additive: 1, turned: false, still: GLOW };
  const mine = new Map([STAR, BALL, WIDE, JETS].map((c) => [c, own(c)])), glow = fx.recipe({ ...hot, ...soft, layer: 'view', life: 0.06 }), ember = fx.recipe({ ...hot, ...soft, layer: 'view', color: [3.4, 1.05, 0.10], life: 1.3, size1: 0.8 });
  const front = { rifle: far(STAR), smg: far(BALL), pistol: far(BALL), shotgun: far(WIDE), sniper: far(BALL), lmg: far(STAR) }, jets = far(JETS), halo2 = fx.recipe({ ...hot, ...soft, layer: 'sharp', life: 0.06 });
  const plume = fx.recipe({ ...hot, layer: 'sharp', still: PLUME, turned: false, speed: 0.6, cone: 0.02, stretch: 1e-5, color: [11, 9.2, 7.4], life: [0.06, 0.075] });
  const smoke = (layer) => fx.recipe({ sheet: 'smoke', layer, color: [0.55, 0.55, 0.57], count: layer === 'view' ? [1, 2] : [2, 3], life: layer === 'view' ? [0.35, 0.8] : [0.6, 1.3], speed: [0.5, 2.2], cone: 0.3, along: [0.02, 0.12], size0: [0.04, 0.07], size1: layer === 'view' ? [0.16, 0.28] : [0.35, 0.6], alpha: layer === 'view' ? [0.05, 0.10] : [0.10, 0.18], drag: [3, 5], gravity: -0.35, turbulence: 0.04, fadeIn: 0.12, fadeOut: 0.85 });
  const wisp = { view: smoke('view'), soft: smoke('soft') }, thread = { sheet: 'smoke', color: [0.62, 0.62, 0.64], count: 1, speed: [0.05, 0.12], cone: 0.5, drag: 1.5, gravity: -0.30, turbulence: 0.05, wind: 0.05, fadeIn: 0.15, fadeOut: 0.8 };
  const curl = fx.recipe({ ...thread, layer: 'view', life: [0.7, 1.1], size0: [0.014, 0.022], size1: [0.08, 0.13], alpha: [0.18, 0.28] }), port = fx.recipe({ ...thread, layer: 'view', life: [0.25, 0.5], speed: [0.5, 1.1], drag: 5, size0: [0.015, 0.03], size1: [0.08, 0.13], alpha: [0.10, 0.18] });
  const trail = fx.recipe({ ...thread, layer: 'soft', life: [0.3, 0.6], speed: 0, inherit: 0.35, drag: 3, size0: [0.015, 0.03], size1: [0.08, 0.14], alpha: [0.14, 0.24] });
  const shimmer = fx.recipe({ layer: 'distort', count: 1, life: [0.5, 0.8], speed: [0.1, 0.3], cone: 0.6, size0: [0.10, 0.14], size1: [0.24, 0.34], alpha: [0.35, 0.5], drag: 2, gravity: -0.8, wind: 0.2, lit: 0, fadeIn: 0.25 });
  const powder = fx.recipe({ sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, color: [14, 7, 2.2], tint: 0.3, alpha: 1, turned: false, wind: 0, fadeIn: 0.001, count: 1, life: [0.04, 0.13], speed: [9, 28], cone: 0.30, along: [0.05, 0.3], size0: [0.004, 0.008], size1: 0.002, drag: [4, 9], gravity: 5, stretch: 0.010 });
  const line = (o) => fx.recipe({ sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, tint: 0.08, alpha: 1, turned: false, wind: 0, fadeIn: 0.001, fadeOut: 0.01, count: 1, life: 1, speed: 1, cone: 0, drag: 0, ...o });
  const core = line({ color: [26, 15, 6], size0: 0.013, size1: 0.013, stretch: 0.0075 }), halo = line({ color: [2.2, 0.75, 0.18], size0: 0.075, size1: 0.06, stretch: 0.0095 });

  const brass = new THREE.MeshStandardMaterial({ name: 'fx-case-brass', color: 0xc79a45, metalness: 1, roughness: 0.27 }), plastic = new THREE.MeshStandardMaterial({ name: 'fx-case-hull', color: 0x5e120e, metalness: 0, roughness: 0.42 });
  const turn = (points, n = ctx.mobile ? 7 : 14) => { const l = Math.max(...points.map((p) => p[1])), g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z - l / 2)), n); g.rotateX(Math.PI / 2); return g; };
  const few = (n) => Math.max(8, Math.round(n * Math.min(1, fx.tier.bodies / 64)));
  for (const [k, p] of Object.entries(CASE)) fx.bodies.register(`case-${k}`, turn(p), brass, { count: few(40), radius: p[3][0], bounce: 0.36, friction: 0.55 });
  { const a = turn([[0, 0], [0.0111, 0], [0.0111, 0.0016], [0.0103, 0.0020], [0.0103, 0.016], [0.0101, 0.016]], 16), b = turn([[0.0101, 0], [0.0100, 0.045], [0.0088, 0.0455], [0.0088, 0.012], [0, 0.012]], 16); a.translate(0, 0, -0.0245); b.translate(0, 0, 0.006);
    const g = new THREE.BufferGeometry(), na = a.attributes.position.count; for (const n of ['position', 'normal', 'uv']) { const x = a.attributes[n], y = b.attributes[n], all = new Float32Array(x.array.length + y.array.length); all.set(x.array); all.set(y.array, x.array.length); g.setAttribute(n, new THREE.BufferAttribute(all, x.itemSize)); }
    g.setIndex([...a.index.array, ...Array.from(b.index.array, (i) => i + na)]); g.addGroup(0, a.index.count, 0); g.addGroup(a.index.count, b.index.count, 1); fx.bodies.register('case-hull', g, [brass, plastic], { count: few(20), radius: 0.0103, bounce: 0.3, friction: 0.5 }); }

  // What burns at the own muzzle is put back onto it right before every picture: the weapon has moved since the shot.
  const view = fx.engine.system('muzzle', 'view'), held = Array.from({ length: 16 }, () => ({ o: 0, ahead: 0, until: -1 })), AT = new THREE.Vector3(), OUT = new THREE.Vector3(), Q = new THREE.Quaternion(); let next = 0, gun = null, warmth = 0, heat = 0, quietFor = 9, due = 0, tail = 0, puff = 0, glowing = -1;
  const place = (o) => { o.muzzle.getWorldPosition(AT); if (o.barrel) OUT.set(0, 0, -1).applyQuaternion(o.barrel.getWorldQuaternion(Q)); };
  const hold = (recipe, scale, ahead, strength, turn = null) => { recipe.burst(AT, OUT, scale, more); const h = held[next = (next + 1) % held.length], o = (h.o = view.last), d = view.data; h.ahead = ahead; h.until = fx.engine.time + d[o + 7] + 0.05; d[o + 15] *= strength; if (turn !== null) d[o + 10] = turn; if (rnd() < 0.5 && turn !== null) d[o + 10] += Math.PI; };
  fx.engine.beforeDraw.push((time) => {
    fx.uniforms.uAim.value = ctx.weapons?.machine?.ads ?? 0; let any = false; for (const h of held) if (h.until > time) { any = true; break; } if (!any || !gun) return;
    place(gun); const d = view.data; for (const h of held) if (h.until > time) { d[h.o] = AT.x + OUT.x * h.ahead; d[h.o + 1] = AT.y + OUT.y * h.ahead; d[h.o + 2] = AT.z + OUT.z * h.ahead; } view.touch();
  });
  ctx.events?.on('weapon:switch', () => { gun = null; heat = warmth = tail = 0; for (const h of held) h.until = -1; });
  function ownShot(pos, dir, kind, opts, quiet) {
    const spec = OWN[opts.id] ?? OWN[FROM[opts.id]] ?? OWN[FROM[kind] ?? kind] ?? OWN.rifle, base = KIND[FROM[opts.id] ?? FROM[kind] ?? kind] ?? KIND.rifle, aimed = opts.ads ?? 0; gun = opts.muzzle ? opts : null;
    const cam = ctx.weapons?.viewmodelCamera; if (cam) cam.getWorldDirection(OUT); else OUT.set(0, 0, -1); if (gun) place(gun); else AT.copy(pos); D.copy(OUT); V.copy(AT);
    warmth = Math.min(1, warmth + 0.12); heat = Math.min(1, heat + spec.heat * (quiet ? 0.6 : 1)); quietFor = 0; tail = quiet || spec.heat > 0.045 ? 1 : Math.max(tail, Math.min(1, warmth * 1.6)); wisp.view.burst(V, D, 1, (quiet ? 1.1 : 0.7 + warmth) * more);
    if (heat > 0.5 && opts.world && ++puff % 3 === 0) shimmer.burst(opts.world, UP);
    if (heat > 0.42 && fx.engine.time > glowing) { glowing = fx.engine.time + 0.35; hold(ember, 0.075, -0.02, (heat - 0.42) * 1.2, 0); }
    if (quiet) { hold(glow, 0.10, 0.01, 0.30, 0); return; }
    const size = (0.86 + rnd() * 0.3) * (1 + (spec === OWN.rifle ? 0.25 : 0) * aimed), power = 1 - 0.18 * aimed;
    hold(glow, spec.parts[0][1] * 1.6 * size, -0.01, 0.21 * (1 - 0.45 * aimed), 0);
    for (const [cell, s, ahead, strength] of spec.parts) hold(mine.get(cell), s * size * (0.9 + rnd() * 0.2), ahead, strength * power, cell === JETS ? (rnd() - 0.5) * 0.22 : null);
    fx.light(pos, 0xffc48a, base[3] * 0.18, 0.05, 6, true); if (opts.world) powder.burst(opts.world, dir, 1, base[2]);
  }
  return {
    update(dt) {
      warmth = Math.max(0, warmth - dt * 0.9); heat = Math.max(0, heat - dt * 0.22); quietFor += dt;
      if (tail > 0.12 && quietFor > 0.10 && gun && (due -= dt) <= 0) { due = 0.055; tail = quietFor > 1.3 ? 0 : tail * 0.93; place(gun); V.copy(AT).addScaledVector(OUT, 0.01); curl.burst(V, UP, 1, more * tail); if (heat > 0.5 && ++puff % 4 === 0 && ctx.weapons?.rig?.toWorld) shimmer.burst(ctx.weapons.rig.toWorld(gun.muzzle, V), UP); } // the barrel smokes on after the last shot
    },
    muzzle(pos, dir, kind, opts) {
      const quiet = kind === 'suppressed'; if (opts?.view) { ownShot(pos, dir, kind, opts, quiet); return; }
      const type = KIND[FROM[kind] ?? kind] ? FROM[kind] ?? kind : 'rifle', [size, puffs, sparks, candela] = KIND[type];
      SIDE.copy(ctx.camera.position).sub(pos); const away = SIDE.length(); if (away > 0.01) SIDE.divideScalar(away); const across = Math.sqrt(Math.max(0, 1 - SIDE.dot(dir) ** 2));
      if (!quiet) { const big = size * (0.85 + rnd() * 0.35) * (1 + Math.min(2.6, away / 24)); // far away a flame would be smaller than a pixel or two
        halo2.burst(V.copy(pos).addScaledVector(dir, 0.04), dir, big * 2.1, more); if (across > 0.3) { const long = big * 1.7 * Math.max(0.55, across); V.copy(pos).addScaledVector(dir, big * 1.7 * 0.43); plume.burst(V, dir, long, more); }
        front[type].burst(V.copy(pos).addScaledVector(dir, 0.04), dir, big * (across > 0.5 ? 0.72 : 1.05), more);
        if (type === 'sniper' && across < 0.6) { jets.burst(V, dir, big * 1.7, more); const s = jets.system; s.data[s.last + 10] = (rnd() - 0.5) * 0.2; }
        if (away < 35) powder.burst(pos, dir, 1, sparks); fx.light(pos, 0xffc48a, candela, 0.06, 9); }
      if (away < 60) wisp.soft.burst(pos, dir, 1, puffs);
    },
    tracer(a, b, speed = 420) {
      SIDE.subVectors(b, a); const d = SIDE.length(); if (d < 3) return; SIDE.divideScalar(d); V.copy(a).addScaledVector(SIDE, 1.2); // the light starts a little in front of the muzzle
      for (const r of [halo, core]) { r.life[0] = r.life[1] = Math.max(0.018, (d - 1.2) / speed); r.speed[0] = r.speed[1] = speed; r.burst(V, SIDE, 1, more); }
    },
    shell(pos, vel, kind, opts) {
      const name = `case-${SHELL[FROM[kind] ?? kind] ?? 'rifle'}`, away = pos.distanceToSquared(ctx.camera.position); if (away > 900) return; fx.bodies.spawn(name, pos, vel, { life: 14, size: 1, turn: 34 });
      if (opts?.port) { opts.port.getWorldPosition(V); SIDE.copy(vel).normalize(); port.burst(V, SIDE, 1, more); } else if (away < 150) trail.burst(pos, UP, 1, more, vel); // powder gas leaves with the case
    },
  };
}
