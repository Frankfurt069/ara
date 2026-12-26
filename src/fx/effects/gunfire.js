import * as THREE from 'three';
import { rnd } from '../core/random.js';
// Muzzle flames, powder smoke, tracers and ejected cases. Flames come from the sheet `muzzle` (tools/bake_impacts.py): burning gas in 16 shapes,
// front view for the own gun, side view for others. Cases have the real measures of their cartridge.
const V = new THREE.Vector3(), D = new THREE.Vector3(), SIDE = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
//          flame size (m), smoke, sparks, light (cd): kept low, the sun of a level is only 5 to 7, and more floods a whole room at every shot
const KIND = { rifle: [0.30, 1, 3, 4.5], smg: [0.22, 0.7, 1, 3.2], pistol: [0.22, 0.7, 2, 3.2], shotgun: [0.46, 2.2, 9, 8], sniper: [0.52, 2.2, 4, 8], lmg: [0.36, 1.3, 4, 5.5] };
const FROM = { falk7: 'rifle', keiler762: 'rifle', marder308: 'rifle', wespe9: 'smg', natter57: 'smg', brecher12: 'shotgun', lanze338: 'sniper', amboss6: 'lmg', dorn45: 'pistol', hammer44: 'pistol' };
// Outline of a case from the base to the mouth: [radius, distance from the base], metres.
const neck = (r, l, n, a, b) => [[0, 0], [r * 0.92, 0], [r, 0.0006], [r, 0.0014], [r * 0.86, 0.0018], [r * 0.86, 0.0028], [r * 0.985, 0.0036], [r * 0.95, a], [n, b], [n, l], [n * 0.88, l], [n * 0.88, l * 0.6], [0, l * 0.6]];
const CASE = { rifle: neck(0.0048, 0.0447, 0.0032, 0.0362, 0.0390), big: neck(0.0060, 0.0510, 0.0042, 0.0400, 0.0435), sniper: neck(0.0074, 0.0690, 0.0047, 0.0540, 0.0590), pistol: neck(0.0049, 0.0192, 0.0047, 0.0150, 0.0160) };
const SHELL = { rifle: 'rifle', smg: 'pistol', pistol: 'pistol', shotgun: 'hull', sniper: 'sniper', lmg: 'big' };

export async function create(fx, ctx) {
  const hot = { sheet: 'muzzle', lit: 0, additive: 1, alpha: 1, tint: 0.12, drag: 1, wind: 0, fadeIn: 0.001, fadeOut: 0.7, grow: 1.5, count: 1, speed: 0.6, cone: 0.02, spin: 0 }, more = 1 / fx.engine.countScale;
  const front = (layer) => fx.recipe({ ...hot, layer, still: [0, 8], color: [3.3, 3.7, 2.4], life: [0.036, 0.052], size0: [0.75, 1.0], size1: [0.95, 1.3] });
  const flame = { view: front('view'), sharp: front('sharp') }, plume = fx.recipe({ ...hot, layer: 'sharp', still: [8, 8], turned: false, stretch: 1e-5, color: [3.3, 3.7, 2.4], life: [0.036, 0.052], size0: [1.3, 1.7], size1: [1.7, 2.2] });
  const smoke = (layer) => fx.recipe({ sheet: 'smoke', layer, color: [0.55, 0.55, 0.57], count: layer === 'view' ? [1, 2] : [2, 3], life: layer === 'view' ? [0.35, 0.8] : [0.6, 1.3], speed: [0.5, 2.2], cone: 0.3, along: [0.02, 0.12], size0: [0.04, 0.07], size1: layer === 'view' ? [0.16, 0.28] : [0.35, 0.6], alpha: layer === 'view' ? [0.035, 0.075] : [0.10, 0.18], drag: [3, 5], gravity: -0.35, turbulence: 0.04, fadeIn: 0.12, fadeOut: 0.85 });
  const wisp = { view: smoke('view'), soft: smoke('soft') };
  const powder = fx.recipe({ sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, color: [14, 7, 2.2], tint: 0.3, alpha: 1, turned: false, wind: 0, fadeIn: 0.001, count: 1, life: [0.04, 0.13], speed: [9, 28], cone: 0.24, along: [0.05, 0.3], size0: [0.003, 0.006], size1: 0.002, drag: [4, 9], gravity: 5, stretch: 0.010 });
  const line = (o) => fx.recipe({ sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, tint: 0.08, alpha: 1, turned: false, wind: 0, fadeIn: 0.001, fadeOut: 0.01, count: 1, life: 1, speed: 1, cone: 0, drag: 0, ...o });
  const core = line({ color: [26, 15, 6], size0: 0.013, size1: 0.013, stretch: 0.0075 }), halo = line({ color: [2.2, 0.75, 0.18], size0: 0.075, size1: 0.06, stretch: 0.0095 });

  const brass = new THREE.MeshStandardMaterial({ name: 'fx-case-brass', color: 0xc79a45, metalness: 1, roughness: 0.27 }), plastic = new THREE.MeshStandardMaterial({ name: 'fx-case-hull', color: 0x5e120e, metalness: 0, roughness: 0.42 });
  const turn = (points, n = ctx.mobile ? 7 : 14) => { const l = Math.max(...points.map((p) => p[1])), g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z - l / 2)), n); g.rotateX(Math.PI / 2); return g; };
  const few = (n) => Math.max(8, Math.round(n * Math.min(1, fx.tier.bodies / 64)));
  for (const [k, p] of Object.entries(CASE)) fx.bodies.register(`case-${k}`, turn(p), brass, { count: few(40), radius: p[3][0], bounce: 0.36, friction: 0.55 });
  { const a = turn([[0, 0], [0.0111, 0], [0.0111, 0.0016], [0.0103, 0.0020], [0.0103, 0.016], [0.0101, 0.016]], 16), b = turn([[0.0101, 0], [0.0100, 0.045], [0.0088, 0.0455], [0.0088, 0.012], [0, 0.012]], 16); a.translate(0, 0, -0.0245); b.translate(0, 0, 0.006);
    const g = new THREE.BufferGeometry(), na = a.attributes.position.count; for (const n of ['position', 'normal', 'uv']) { const x = a.attributes[n], y = b.attributes[n], all = new Float32Array(x.array.length + y.array.length); all.set(x.array); all.set(y.array, x.array.length); g.setAttribute(n, new THREE.BufferAttribute(all, x.itemSize)); }
    g.setIndex([...a.index.array, ...Array.from(b.index.array, (i) => i + na)]); g.addGroup(0, a.index.count, 0); g.addGroup(a.index.count, b.index.count, 1); fx.bodies.register('case-hull', g, [brass, plastic], { count: few(20), radius: 0.0103, bounce: 0.3, friction: 0.5 }); }

  let warmth = 0;
  return {
    update(dt) { warmth = Math.max(0, warmth - dt * 0.9); },
    muzzle(pos, dir, kind, opts) {
      const quiet = kind === 'suppressed', [size, puffs, sparks, candela] = KIND[FROM[kind] ?? kind] ?? KIND.rifle;
      if (opts?.view) { // own gun: pos is in viewmodel space, the barrel points away from the viewer
        const cam = ctx.weapons?.viewmodelCamera; if (cam) cam.getWorldDirection(D); else D.set(0, 0, -1); warmth = Math.min(1, warmth + 0.12); wisp.view.burst(pos, D, 1, (quiet ? 1.1 : 0.6 + warmth) * more);
        if (quiet) return; const big = size * (rnd() < 0.3 ? 0.55 : 0.8 + rnd() * 0.35); V.copy(pos).addScaledVector(D, 0.03); flame.view.burst(V, D, big, more); fx.light(pos, 0xffc48a, candela * 0.18, 0.05, 6, true); if (opts.world) powder.burst(opts.world, dir, 1, sparks * 0.7); return;
      }
      SIDE.copy(ctx.camera.position).sub(pos); const away = SIDE.length(); if (away > 0.01) SIDE.divideScalar(away); const across = Math.sqrt(Math.max(0, 1 - SIDE.dot(dir) ** 2));
      if (!quiet) { const big = size * (0.8 + rnd() * 0.45) * (1 + Math.min(1, away / 60)); if (across > 0.4) { V.copy(pos).addScaledVector(dir, big * 0.62); plume.burst(V, dir, big * across, more); } flame.sharp.burst(V.copy(pos).addScaledVector(dir, 0.05), dir, big * (across > 0.4 ? 0.62 : 1.05), more); if (away < 30) powder.burst(pos, dir, 1, sparks); fx.light(pos, 0xffc48a, candela, 0.06, 9); }
      if (away < 60) wisp.soft.burst(pos, dir, 1, puffs);
    },
    tracer(a, b, speed = 420) {
      SIDE.subVectors(b, a); const d = SIDE.length(); if (d < 3) return; SIDE.divideScalar(d); V.copy(a).addScaledVector(SIDE, 1.2); // the light starts a little in front of the muzzle
      for (const r of [halo, core]) { r.life[0] = r.life[1] = Math.max(0.018, (d - 1.2) / speed); r.speed[0] = r.speed[1] = speed; r.burst(V, SIDE, 1, more); }
    },
    shell(pos, vel, kind) { const name = `case-${SHELL[FROM[kind] ?? kind] ?? 'rifle'}`; if (pos.distanceToSquared(ctx.camera.position) < 900) fx.bodies.spawn(name, pos, vel, { life: 14, size: 1, turn: 34 }); },
  };
}
