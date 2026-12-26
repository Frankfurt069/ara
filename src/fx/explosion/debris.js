import * as THREE from 'three';
import { rnd } from '../core/random.js';
// Solid pieces: broken ground, splinters, steel from the grenade body. Built once while loading; flight and bounces are fx.bodies.
const V = new THREE.Vector3(), D = new THREE.Vector3(), C = new THREE.Color();
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k), m = (a, b, t) => a + (b - a) * t; const f = (c) => m(m(hash(i, j, k + c), hash(i + 1, j, k + c), u), m(hash(i, j + 1, k + c), hash(i + 1, j + 1, k + c), u), v); return m(f(0), f(1), w); }

/** A lump cut by random planes, with a rough broken surface. Radius about 1 before scaling. */
function lump(seed, detail, [sx, sy, sz], cuts, rough) {
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, uv = g.attributes.uv, planes = Array.from({ length: cuts }, () => [new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.42 + r() * 0.4]), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    D.fromBufferAttribute(p, i).normalize(); let l = 1; for (const [n, d] of planes) { const c = D.dot(n); if (c > 0.05) l = Math.min(l, d / c); } // distance to the nearest cut
    const f = noise(D.x * 3 + seed, D.y * 3, D.z * 3) - 0.5, h = noise(D.x * 9, D.y * 9 + seed, D.z * 9) - 0.5; l *= 1 + rough * (f * 0.5 + h * 0.3); V.copy(D).multiplyScalar(l); p.setXYZ(i, V.x * sx, V.y * sy, V.z * sz);
    const t = 0.72 + 0.5 * noise(D.x * 6 + 4, D.y * 6, D.z * 6 + seed) * (1 - 0.35 * Math.max(0, -h * 2)); col[i * 3] = t; col[i * 3 + 1] = t * 0.985; col[i * 3 + 2] = t * 0.96; uv.setXY(i, uv.getX(i) * 2, uv.getY(i));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); // the icosahedron has separate corners: join the normals of equal places so that it looks worn, not faceted
  const sum = new Map(), key = (i) => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); for (let q = i; q < i + 3; q++) { const k = key(q), v = sum.get(k) ?? new THREE.Vector3(); v.add(b); sum.set(k, v); } }
  for (let i = 0; i < p.count; i++) { a.copy(sum.get(key(i))).normalize(); a.toArray(n, i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}

const STONE = { concrete: [0.46, 0.43, 0.39], salt: [0.86, 0.85, 0.82], dirt: [0.15, 0.105, 0.07], glass: [0.42, 0.47, 0.46], metal: [0.3, 0.28, 0.26], fabric: [0.2, 0.18, 0.16], flesh: [0.46, 0.43, 0.39] };
export function createDebris(fx, ctx) {
  const many = fx.tier.bodies >= 64 ? 1 : fx.tier.bodies >= 40 ? 0.7 : 0.45, count = (n) => Math.round(n * many), texture = (f) => { try { return ctx.assets?.texture?.(f, { repeat: 1 }) ?? null; } catch { return null; } };
  const stone = new THREE.MeshStandardMaterial({ name: 'frag-stone', vertexColors: true, roughness: 0.95, metalness: 0, normalMap: texture('textures/Concrete048/normal.webp') }), steel = new THREE.MeshStandardMaterial({ name: 'frag-steel', vertexColors: true, color: 0x6e6a66, roughness: 0.42, metalness: 1 }), wood = new THREE.MeshStandardMaterial({ name: 'frag-wood', vertexColors: true, color: 0x8a6a48, roughness: 0.85 });
  stone.normalScale.setScalar(0.8);
  fx.bodies.register('frag-stone', lump(11, ctx.mobile ? 2 : 5, [0.021, 0.015, 0.026], 9, 0.5), stone, { count: count(96), radius: 0.013, bounce: 0.3, friction: 0.62 });
  fx.bodies.register('frag-steel', lump(23, ctx.mobile ? 1 : 4, [0.008, 0.0022, 0.014], 7, 0.9), steel, { count: count(36), radius: 0.003, bounce: 0.42, friction: 0.7 });
  fx.bodies.register('frag-wood', lump(37, ctx.mobile ? 1 : 4, [0.006, 0.004, 0.05], 6, 1.1), wood, { count: count(40), radius: 0.005, bounce: 0.3, friction: 0.6 });
  const kinds = fx.bodies.kinds, rock = kinds.get('frag-stone').mesh; rock.setColorAt(0, C.setRGB(1, 1, 1)); rock.instanceColor.array.fill(0.4); rock.instanceColor.setUsage(THREE.DynamicDrawUsage); // colours exist before the first draw, so the shader never changes
  const fly = (kind, pos, up, lo, hi, lift, life, size, turn) => { const a = rnd() * 6.2832, s = lo + (hi - lo) * rnd() * rnd(), e = lift + (1 - lift) * rnd(); V.set(Math.cos(a) * (1 - e * 0.55), e, Math.sin(a) * (1 - e * 0.55)); if (!up) V.y = (rnd() - 0.4) * 1.2; V.normalize(); D.copy(pos).addScaledVector(V, 0.12 + rnd() * 0.2); D.y += 0.05; V.multiplyScalar(s); fx.bodies.spawn(kind, D, V, { life, size, turn }); };
  // Until the first picture of the world is drawn, one speck of each kind stays in it, so that its shader is built then and not at the first explosion.
  const waiting = new Set(['frag-stone', 'frag-steel', 'frag-wood']), arm = () => { for (const name of waiting) { const k = kinds.get(name), b = k.items[0]; if (b.on) continue; k.live++; k.head = 0; Object.assign(b, { on: true, rest: true, age: 0, life: 1e9, size: 1e-4 }); b.pos.set(0, 0.5, 0); } };
  for (const name of waiting) kinds.get(name).mesh.onAfterRender = function () { kinds.get(name).cold = false; if (waiting.has(name)) { waiting.delete(name); done.push(name); } }; const done = []; arm();
  return {
    arm,
    /** Takes away the specks that have been drawn; one that a real piece has replaced stays. */
    tidy() { while (done.length) { const k = kinds.get(done.pop()), b = k.items[0]; if (b.on && b.life > 1e8) { b.on = false; k.live--; } } },
    throwPieces(pos, surface, grounded) {
      const n = (x) => Math.round(x * many);
      if (grounded && surface === 'wood') for (let i = n(18); i > 0; i--) fly('frag-wood', pos, true, 2.5, 11, 0.25, 5 + rnd() * 4, 0.4 + rnd() * rnd() * 1.8, 30);
      else if (grounded && surface !== 'water') {
        const c = STONE[surface] ?? STONE.concrete, k = kinds.get('frag-stone');
        for (let i = n(surface === 'metal' ? 8 : 34); i > 0; i--) { const t = 0.75 + rnd() * 0.5; rock.setColorAt(k.head, C.setRGB(c[0] * t, c[1] * t, c[2] * t)); fly('frag-stone', pos, true, 2, 12, 0.22, 5 + rnd() * 5, 0.4 + rnd() * rnd() * rnd() * 2.8, 26); } rock.instanceColor.needsUpdate = true;
      }
      for (let i = n(10); i > 0; i--) fly('frag-steel', pos, grounded, 5, 18, 0.05, 5 + rnd() * 3, 0.6 + rnd() * 0.9, 50);
    },
  };
}
