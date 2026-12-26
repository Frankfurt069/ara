import * as THREE from 'three';
import { rnd } from '../core/random.js';
// Bullet hits per material and hits on soldiers. A hit = jet of dust straight out of the hole, a slow cloud, chips with weight, and the mark (sheet base_decals).
//            dust colour (linear), jet, cloud, chips colour, chips, solid pieces
const LOOK = {
  concrete: { dust: [0.47, 0.44, 0.395], jet: 1, cloud: 1, chip: [0.27, 0.25, 0.225], chips: 22, body: ['frag-stone', 2, [0.42, 0.39, 0.35]] },
  salt: { dust: [0.82, 0.80, 0.76], jet: 1.2, cloud: 1.3, chip: [0.66, 0.65, 0.62], chips: 18, body: ['frag-stone', 2, [0.86, 0.85, 0.82]] },
  dirt: { dust: [0.20, 0.145, 0.10], jet: 1.5, cloud: 1.1, chip: [0.075, 0.052, 0.035], chips: 26, body: ['frag-stone', 3, [0.15, 0.105, 0.07]] },
  wood: { dust: [0.40, 0.30, 0.205], jet: 0.8, cloud: 0.6, chip: [0.33, 0.23, 0.14], chips: 12, long: 2.5, body: ['frag-wood', 3] },
  metal: { dust: [0.23, 0.225, 0.22], jet: 0.5, cloud: 0.45, sparks: 20 },
  glass: { dust: [0.72, 0.77, 0.77], jet: 0.5, cloud: 0.4, chip: [0.95, 1.05, 1.05], chips: 22, glint: true },
  fabric: { dust: [0.33, 0.29, 0.245], jet: 0.6, cloud: 0.7, chip: [0.16, 0.14, 0.12], chips: 5 },
  water: { dust: [0.72, 0.77, 0.79], water: true },
};
const V = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), C = new THREE.Color();

export async function create(fx, ctx) {
  const speck = { sheet: 'glow', shade: 1, layer: 'sharp', lit: 0, additive: 0, turned: false, wind: 0, fadeIn: 0.002, fadeOut: 0.2, gravity: 9.8, floor: true }, kinds = {};
  for (const [name, l] of Object.entries(LOOK)) {
    const k = (kinds[name] = { look: l }), color = l.dust;
    if (l.water) {
      k.jet = fx.recipe({ sheet: 'dust', color, count: [10, 13], life: [0.35, 0.8], speed: [1.4, 5.6], cone: 0.10, size0: [0.05, 0.08], size1: [0.12, 0.26], alpha: [0.3, 0.55], stretch: 0.06, drag: 0.8, gravity: 9.8, wind: 0.1, fadeIn: 0.02, fadeOut: 0.55 });
      k.cloud = fx.recipe({ sheet: 'dust', color, count: [7, 9], life: [0.35, 0.8], speed: [0.6, 2.0], cone: 1.35, size0: [0.10, 0.14], size1: [0.3, 0.5], alpha: [0.15, 0.3], drag: 3, gravity: 2.5, wind: 0.1 });
      k.chips = fx.recipe({ ...speck, color: [0.75, 0.82, 0.86], count: [44, 56], life: [0.35, 0.95], speed: [1.5, 5.8], cone: 0.5, size0: [0.004, 0.012], size1: 0.004, alpha: [0.5, 0.9], drag: 0.5, stretch: 0.012 }); continue;
    }
    k.jet = fx.recipe({ sheet: 'dust', color, count: [9, 12], life: [0.25, 0.75], speed: [2.5 * l.jet, 15 * l.jet], cone: 0.24, along: [0, 0.10], size0: [0.045, 0.08], size1: [0.28 * l.jet + 0.08, 0.58 * l.jet + 0.08], grow: 4, alpha: [0.55, 0.95], stretch: 0.03, drag: [9, 15], gravity: 0.8, wind: 0.3, fadeIn: 0.01, fadeOut: 0.8 });
    k.cloud = fx.recipe({ sheet: 'dust', color, count: [5 * l.cloud, 7 * l.cloud], life: [0.9, 2.4], speed: [0.5, 2.4], cone: 0.8, along: [0.03, 0.12], size0: [0.14, 0.2], size1: [0.5, 0.95], grow: 3.5, alpha: [0.2 * l.cloud + 0.06, 0.46 * l.cloud + 0.06], drag: [3, 5], gravity: 0.25, turbulence: 0.06, wind: 0.6, fadeIn: 0.03, fadeOut: 0.9 });
    if (l.chips) k.chips = fx.recipe({ ...speck, color: l.chip, tint: 0.35, count: l.chips, life: [0.3, 0.95], speed: [1.8, 8.5], cone: 0.85, along: [0, 0.03], size0: [0.004, l.glint ? 0.008 : 0.013], size1: 0.003, alpha: [0.8, 1], drag: [0.8, 2.2], stretch: 0.006 * (l.long ?? 1) });
    if (l.sparks) {
      k.sparks = fx.recipe({ ...speck, shade: 0, additive: 1, color: [17, 8, 2.1], tint: 0.35, count: l.sparks, life: [0.08, 0.5], speed: [4, 19], cone: 1.05, size0: [0.003, 0.0065], size1: 0.0015, drag: [1.5, 3.5], stretch: 0.012, fadeOut: 0.6 });
      k.flash = fx.recipe({ sheet: 'muzzle', layer: 'sharp', still: [0, 8], lit: 0, additive: 1, count: 1, color: [7, 5.4, 3.6], alpha: 1, life: [0.03, 0.045], speed: 0.1, cone: 0.1, along: 0.015, size0: [0.10, 0.17], size1: [0.13, 0.2], drag: 1, wind: 0, fadeIn: 0.001 });
    }
  }
  const red = { sheet: 'dust', color: [0.085, 0.0045, 0.0035], wind: 0.2, fadeIn: 0.02, fadeOut: 0.85, grow: 3 }, sprayIn = fx.recipe({ ...red, count: [2, 3], life: [0.18, 0.4], speed: [1, 3.5], cone: 0.55, size0: [0.03, 0.05], size1: [0.14, 0.24], alpha: [0.35, 0.55], drag: [7, 10], gravity: 1 });
  const sprayOut = fx.recipe({ ...red, stretch: 0.02, count: [8, 10], life: [0.25, 0.7], speed: [1.5, 8.5], cone: 0.33, along: [0.05, 0.2], size0: [0.03, 0.06], size1: [0.18, 0.36], alpha: [0.4, 0.7], drag: [7, 11], gravity: 1.6 }), drops = fx.recipe({ ...speck, color: [0.085, 0.004, 0.003], count: [12, 18], life: [0.35, 0.8], speed: [1.5, 6.5], cone: 0.5, size0: [0.003, 0.009], size1: 0.004, alpha: [0.85, 1], drag: 0.7, stretch: 0.011 });
  let load = 0;

  /** Few solid pieces with real weight; their shapes belong to the frag grenade. */
  function pieces([kind, n, tone], point, normal, near) {
    if (near > 18 || !fx.bodies.has(kind)) return; const mesh = fx.bodies.kinds.get(kind).mesh;
    for (let i = Math.floor(n * fx.engine.countScale + rnd()); i > 0; i--) { if (tone && mesh.instanceColor) { const t = 0.75 + rnd() * 0.5; mesh.setColorAt(fx.bodies.kinds.get(kind).head, C.setRGB(tone[0] * t, tone[1] * t, tone[2] * t)); mesh.instanceColor.needsUpdate = true; } V.copy(point).addScaledVector(normal, 0.03); D.set(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).multiplyScalar(1.6).add(normal).multiplyScalar(1 + rnd() * 2.4); fx.bodies.spawn(kind, V, D, { life: 4 + rnd() * 4, size: 0.18 + rnd() * rnd() * 0.45, turn: 30 }); }
  }
  function impact(point, normal, surface = 'concrete') {
    if (surface === 'flesh') return fx.blood(point, normal);
    const k = kinds[surface] ?? kinds.concrete, near = point.distanceTo(ctx.camera.position); N.copy(normal); if (Math.abs(N.y) < 0.5) { N.y += 0.12; N.normalize(); } V.copy(point).addScaledVector(normal, 0.01);
    const part = (near > 45 ? 0.5 : 1) * (load > 3 ? 0.4 : 1); load++; // pellets that land together share their dust
    k.cloud.burst(V, N, 1, part); k.jet.burst(V, N, 1, part); if (near < 45) { k.chips?.burst(V, N, 1, part); k.sparks?.burst(V, N, 1, part); } k.flash?.burst(V, N, 1, 1 / fx.engine.countScale);
    if (k.look.body && part === 1) pieces(k.look.body, point, N, near);
    if (surface !== 'water') { let kind = `bullet_${surface}`; if (!fx.decals.has(kind)) kind = 'bullet_concrete'; fx.decal(point, normal, kind, surface === 'metal' ? HOT : surface === 'wood' ? GRAIN[Math.abs(normal.y) < 0.6 ? 0 : 1] : undefined); }
  }
  const HOT = { heat: 0.8 }, GRAIN = [{ rotation: 0 }, {}];
  function blood(point, normal) {
    N.copy(normal); if (N.lengthSq() < 1e-4) N.set(0, 0, 1);
    if (!fx.bloodEnabled) { kinds.fabric.jet.burst(point, N, 0.8, 0.7); kinds.fabric.cloud.burst(point, N, 0.6, 0.5); return; }
    sprayIn.burst(point, N); D.copy(N).negate(); D.y -= 0.12; D.normalize(); sprayOut.burst(point, D); drops.burst(point, D); drops.burst(point, N, 0.7, 0.35);
    // what flies on lands on the wall behind or on the ground
    if (load < 3) { load++; const h = ctx.world?.raycast?.(V.copy(point).addScaledVector(D, 0.35), D, 2.6); if (h && h.surface !== 'water') fx.decal(h.point, h.normal, 'blood', { size: 0.35 + h.distance * 0.22 + rnd() * 0.25, life: 60 }); else if (rnd() < 0.45) { const g = ctx.world?.raycast?.(V.copy(point).addScaledVector(D, 0.5 + rnd() * 0.7), DOWN, 2.4); if (g && g.surface !== 'water') fx.decal(g.point, g.normal, 'blood', { size: 0.3 + rnd() * 0.4, life: 60 }); } }
  }
  return { impact, blood, update(dt) { load = Math.max(0, load - dt * 60); } };
}
