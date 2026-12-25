import * as THREE from 'three';
// Plain versions of the contract calls, used until a specialist file in effects/ takes over (and if one fails).
const DUST = { concrete: 0xb5aea3, dirt: 0x6d5846, wood: 0x9a7a58, metal: 0x77787a, salt: 0xf2efe8, glass: 0xd8e2e2, water: 0xc9d4d6, fabric: 0x8b8379, flesh: 0x5a1612 };
const HOT = new THREE.Vector3(), SIDE = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function createDefaults(fx) {
  const spark = { sheet: 'glow', layer: 'sharp', lit: 0, additive: 1, color: [9, 4, 1.1], tint: 0.3, alpha: 1, turned: false, size0: [0.006, 0.012], size1: 0.003, fadeIn: 0.001, wind: 0 };
  const dust = Object.fromEntries(Object.entries(DUST).map(([k, c]) => [k, fx.recipe({ sheet: 'dust', color: c, count: [4, 6], life: [0.7, 1.5], speed: [0.6, 2.6], cone: 0.5, size0: [0.06, 0.1], size1: [0.35, 0.65], alpha: [0.25, 0.45], drag: [3, 5], gravity: 0.5 })]));
  const sparks = fx.recipe({ ...spark, count: [10, 18], life: [0.15, 0.5], speed: [4, 11], cone: 0.9, drag: 1.5, gravity: 9, floor: true, stretch: 0.02 });
  const flash = (layer) => fx.recipe({ ...spark, layer, color: [14, 7.5, 2.6], count: 3, life: [0.03, 0.05], speed: [0.5, 3], cone: 0.25, size0: [0.05, 0.1], size1: 0.12, stretch: 0.05, turned: true });
  const flashes = { sharp: flash('sharp'), view: flash('view') }, wisp = fx.recipe({ sheet: 'smoke', color: [0.6, 0.6, 0.62], count: 2, life: [0.4, 0.9], speed: [0.8, 2], size0: 0.04, size1: [0.25, 0.4], alpha: [0.08, 0.16], drag: 3, gravity: -0.4 });
  const line = fx.recipe({ ...spark, color: [16, 9, 3.4], count: 1, life: 1, speed: 1, cone: 0, size0: 0.02, size1: 0.02, stretch: 0.012, drag: 0, fadeOut: 0.01 });
  const mist = fx.recipe({ sheet: 'mist', color: [0.2, 0.012, 0.01], count: [3, 4], life: [0.25, 0.5], speed: [0.6, 2], size0: 0.05, size1: [0.2, 0.32], alpha: [0.25, 0.4], drag: 4, gravity: 2 });
  const fire = fx.recipe({ sheet: 'explosion', color: [0.09, 0.08, 0.07], count: [14, 18], life: [0.5, 1.1], speed: [2, 9], cone: 1.5, radius: 0.5, size0: [0.8, 1.2], size1: [2.4, 3.4], alpha: [0.8, 1], drag: [3, 4.5], gravity: -1.5, heat: 1.1, fadeIn: 0.01, grow: 3 });
  const smoke = fx.recipe({ sheet: 'smoke', color: [0.13, 0.12, 0.115], count: 1, life: [3, 5], speed: [1, 2.5], cone: 0.5, radius: 0.7, size0: [1, 1.4], size1: [3, 4.5], alpha: [0.45, 0.7], drag: 0.8, gravity: -0.7, turbulence: 0.25, fadeIn: 0.08 });
  const haze = fx.recipe({ layer: 'distort', count: 3, life: [0.5, 1], speed: 1, cone: 1, size0: 2, size1: 5, alpha: 1, lit: 0 });
  return {
    muzzle(pos, dir, kind, opts) { const view = !!opts?.view; flashes[view ? 'view' : 'sharp'].burst(pos, dir); if (!view) wisp.burst(pos, dir); fx.light(pos, 0xffb566, 28, 0.06, 8, view); },
    impact(point, normal, surface = 'concrete') { if (surface === 'flesh') return fx.blood(point, normal); (dust[surface] ?? dust.concrete).burst(point, normal); if (surface === 'metal') sparks.burst(point, normal); if (surface !== 'water') fx.decal(point, normal, `bullet_${surface}`, { heat: surface === 'metal' ? 1 : 0 }); },
    tracer(a, b, speed = 320) { SIDE.subVectors(b, a); const d = SIDE.length(); if (d < 2) return; line.life[0] = line.life[1] = d / speed; line.speed[0] = line.speed[1] = speed; line.burst(a, SIDE.divideScalar(d)); },
    blood(point, normal) { if (fx.bloodEnabled) mist.burst(point, normal); },
    explosion(pos) { HOT.copy(pos).addScaledVector(UP, 0.5); fire.burst(HOT, UP); sparks.burst(HOT, UP, 1.6, 4); haze.burst(HOT, UP); fx.emitters.start(smoke, HOT, UP, { rate: 9, seconds: 3 }); fx.light(HOT, 0xff9a4a, 900, 0.45, 26); fx.decal(pos, UP, 'scorch'); },
    shell() {},
  };
}
