// The linden and the ivy: cards with painted twigs (public/maps/gerbergasse/foliage.webp, tools/maps/gerbergasse/foliage.py), slightly bent, lit as one soft body.
// Every card is there twice, once for each side, both with the normal of the crown: so no leaf turns dark when it is seen from behind, and the shader stays the plain one.
import * as THREE from 'three';
import { softAlpha } from '../../../softAlpha.js';
import { rnd, reseed } from '../arch/shapes.js';
const T = Math.PI * 2, known = new WeakSet();
export function foliageMaterial(ctx) {
  const mats = ctx.map.materials; if (known.has(mats)) return; known.add(mats); const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.55, alphaTest: 0.42, vertexColors: true }); m.name = 'foliage'; if (ctx.mobile) m.color.setRGB(1.7, 1.55, 1.4); else m.color.setRGB(2.3, 2.05, 1.7); softAlpha(m, ctx); mats.set('foliage', m, 'dirt'); if (!ctx.renderer) return;
  const dot = new THREE.DataTexture(new Uint8Array([52, 74, 24, 255]), 1, 1); dot.colorSpace = THREE.SRGBColorSpace; dot.needsUpdate = true; m.map = dot; // until the picture is there
  new THREE.TextureLoader().loadAsync(`${import.meta.env?.BASE_URL ?? '/'}maps/gerbergasse/foliage.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ctx.mobile ? 2 : 8; t.name = 'foliage'; m.map = t; }, (e) => console.warn('[map] foliage', e?.message ?? e));
}
/** Collects cards. side 0 = linden, 1 = ivy. at: matrix of the card (x right, y up along the twig, z out), size, bend in metres, normal(point) -> [x, y, z], tint. */
function cards(b, matrix) {
  const p = [], n = [], u = [], c = [], v = new THREE.Vector3(), N = new THREE.Vector3();
  return {
    add(side, at, size, bend, normal, tint, cut = 2) {
      const pts = [], uv = []; for (let i = 0; i <= cut; i++) for (const s of [0, 1]) { const y = i / cut, k = y * 2 - 1; v.set((s - 0.5) * size, (y - 0.5) * size, bend * (1 - k * k) - bend * 0.5).applyMatrix4(at); pts.push(v.toArray()); uv.push([(side + 0.015 + s * 0.97) / 2, 0.01 + y * 0.98]); }
      const nor = pts.map((q) => { N.set(...normal(q)); const l = N.length(); return l > 1e-4 ? N.multiplyScalar(1 / l).toArray() : [0, 1, 0]; });
      for (let i = 0; i < cut; i++) { const a = i * 2; for (const t of [[a, a + 1, a + 3], [a, a + 3, a + 2], [a, a + 3, a + 1], [a, a + 2, a + 3]]) for (const k of t) { p.push(...pts[k]); n.push(...nor[k]); u.push(...uv[k]); c.push(...tint, 1); } }
    },
    done() { if (!p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.add('foliage', g, { collide: false, uv: false, matrix }).setAttribute('color', new THREE.Uint8BufferAttribute(c.map((x) => Math.round(Math.min(1, x) * 255)), 4, true)); /* add() keeps only position, normal and uv */ },
  };
}
const pose = (x, y, z, dir, roll) => { const Y = new THREE.Vector3(...dir).normalize(), h = Math.abs(Y.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(h, Y).normalize().applyAxisAngle(Y, roll), Z = new THREE.Vector3().crossVectors(X, Y); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x, y, z); };

/** A limb: bent tube that gets thinner, with ribs of bark near the ground. */
function limb(b, matrix, points, r0, r1, seg, ribs = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), steps = points.length * 3, fr = curve.computeFrenetFrames(steps, false), P = [], I = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps, o = curve.getPointAt(t), flare = ribs * Math.exp(-t * 9); for (let j = 0; j <= seg; j++) { const a = j / seg * T, r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * (1 + flare * (0.45 + 0.55 * Math.pow(Math.abs(Math.sin(a * 2.5 + 0.6)), 1.5)) + (ribs ? 0.05 * Math.sin(a * 5 + t * 3) + 0.03 * Math.sin(a * 9 - t * 7) : 0)); const q = o.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r); P.push(q.x, q.y, q.z); } }
  for (let i = 0; i < steps; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, d = a + seg + 1; I.push(a, a + 1, d, d, a + 1, d + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const f = g.toNonIndexed(); b.add('timber', f, { collide: false, matrix, tint: [1.02, 0.98, 0.9] });
}
export function linden(b, matrix, plain) {
  reseed(4711); const seg = plain ? 7 : 14, boughs = []; limb(b, matrix, [[0, -0.12, 0], [0.03, 0.7, 0.02], [-0.03, 1.6, 0], [0.04, 2.5, 0.03], [0.02, 5.2, 0]], 0.29, 0.035, seg, 0.5);
  for (let i = 0; i < 8; i++) { const a = i * 2.4, r = i > 5 ? 0.8 : 1.75, y = 2.2 + (i % 4) * 0.28, e = [Math.cos(a) * r, 4.3 + (i % 3) * 0.5 + (i > 5 ? 0.9 : 0), Math.sin(a) * r]; limb(b, matrix, [[0, y, 0], [Math.cos(a) * r * 0.42, y + 0.75, Math.sin(a) * r * 0.42], [Math.cos(a + 0.12) * r * 0.75, (y + e[1]) / 2 + 0.4, Math.sin(a + 0.12) * r * 0.75], e], 0.1, 0.03, plain ? 5 : 8); boughs.push(e); }
  // The crown: fifteen tufts, each a shell of twigs that point outwards and hang a little at the rim.
  const F = cards(b, matrix), tufts = Array.from({ length: 15 }, (_, i) => { const k = Math.sqrt((i + 0.4) / 15), a = i * 2.4; return [Math.cos(a) * k * 2.15, 4.35 + (1 - k * k) * 2 + rnd(-0.35, 0.35), Math.sin(a) * k * 2.15, rnd(0.8, 1.12)]; }), normal = ([x, y, z]) => [x, (y - 3.9) * 0.9 + 0.5, z];
  for (const [x, y, z, r] of tufts) for (let i = 0, n = plain ? 20 : 46; i < n; i++) {
    const w = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + rnd(-0.3, 0.3), q = Math.sqrt(1 - w * w), R = r * rnd(0.45, 1), d = [Math.cos(a) * q, w * 0.8, Math.sin(a) * q], px = x + d[0] * R, py = y + d[1] * R, pz = z + d[2] * R, deep = Math.min(1, Math.hypot(px, (py - 4.9) * 1.1, pz) / 2.6), s = 0.42 + 0.58 * deep, warm = rnd(0, 1);
    F.add(0, pose(px, Math.max(2.9, py), pz, [d[0] + rnd(-0.5, 0.5), d[1] * 0.7 - 0.25 + rnd(-0.3, 0.4), d[2] + rnd(-0.5, 0.5)], rnd(0, T)), (plain ? 0.98 : 0.8) * rnd(0.85, 1.2), 0.09, normal, [s * (0.82 + 0.18 * warm), s * rnd(0.88, 1), s * 0.75], plain ? 1 : 2); }
  F.done();
}
/** Ivy on a wall: V(u, v, out) gives the point, N the way out of the wall. Tufts sit along the stems, dense below, single shoots above. */
export function ivyCards(b, stems, along, V, h, w, plain) {
  const F = cards(b), O = V(0, 0, 0), n1 = V(0, 0, 1).map((q, i) => q - O[i]), r1 = V(1, 0, 0).map((q, i) => q - O[i]), X = new THREE.Vector3(...r1), Z = new THREE.Vector3(...n1), flip = new THREE.Vector3().crossVectors(X, new THREE.Vector3(0, 1, 0)).dot(Z) < 0; if (flip) X.negate();
  for (const s of stems) for (let v = 0.12; v < s.h; v += plain ? 0.42 : 0.24) {
    const thin = v / s.h, size = (plain ? 0.72 : 0.62) * (1 - 0.35 * thin) * rnd(0.85, 1.2), u = Math.max(-w / 2 + size * 0.4, Math.min(w / 2 - size * 0.4, along(s, v) + rnd(-1, 1) * 0.42 * (1 - thin))), roll = rnd(-0.5, 0.5), lean = rnd(-0.05, 0.3), y = X.clone().multiplyScalar(Math.sin(roll)).add(new THREE.Vector3(0, Math.cos(roll), 0)).addScaledVector(Z, -lean * 0.6).normalize(), x = new THREE.Vector3().crossVectors(y, Z).normalize(), z = new THREE.Vector3().crossVectors(x, y), at = new THREE.Matrix4().makeBasis(x, y, z).setPosition(...V(u, Math.max(size * 0.42, v), 0.06 + rnd(0, 0.09) * (1 - thin))), k = rnd(0.7, 1);
    F.add(1, at, size, 0.07, ([a, c, d]) => [Z.x + 0.35 * Math.sin(c * 5 + a), 0.45 + 0.25 * Math.sin(a * 6 + d * 6), Z.z + 0.35 * Math.sin(c * 5 + d)], [k, k * rnd(0.9, 1), k * 0.85], plain ? 1 : 2); }
  F.done();
}
