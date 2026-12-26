import * as THREE from 'three';
// Stand-in cover: corrugated containers, barriers, sandbags, stacked bricks.
const L0 = 6, W0 = 2.44, H0 = 2.6;
function corrugation(length, height, depth = 0.045, waves = 22) { // Faces +z, one sheet with soft folds.
  const xs = [], w = length / waves; for (let i = 0; i < waves; i++) for (const [t, d] of [[0, 0], [0.16, 0], [0.2, 0.1], [0.34, 0.9], [0.38, 1], [0.66, 1], [0.7, 0.9], [0.84, 0.1], [0.88, 0]]) xs.push([-length / 2 + (i + t) * w, d * depth]); xs.push([length / 2, 0]);
  const pos = [], idx = []; xs.forEach(([x, z]) => pos.push(x, 0, z, x, height, z)); for (let i = 0; i < xs.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A side that is turned away from the sun gets no sun on the slopes of its folds: they are narrower than a point of the shadow map, which let thin broken lines of light through.
function shade(sheet, matrix, sun) {
  const g = sheet.clone().applyMatrix4(matrix); if (!sun) return g; const n = g.attributes.normal, v = new THREE.Vector3(), all = new THREE.Vector3(); for (let i = 0; i < n.count; i++) all.add(v.fromBufferAttribute(n, i));
  if (all.dot(sun) < 0) for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); const d = v.dot(sun); if (d > -0.05) { v.addScaledVector(sun, -d - 0.05); n.setXYZ(i, ...v.divideScalar(Math.max(v.length(), 1e-6)).toArray()); } } return g;
}
export function build(ctx, L) {
  const b = ctx.map.builder(), rnd = ctx.map.random('cover'), put = (kind, f) => L.propsOf('props_cover', kind).forEach((p) => f(p, ctx.map.place(p)));
  const side = corrugation(L0 - 0.26, H0 - 0.14).translate(0, 0.07, W0 / 2 - 0.07), end = corrugation(W0 - 0.26, H0 - 0.14, 0.04, 9).translate(0, 0.07, L0 / 2 - 0.06), half = Math.PI / 2;
  put('container', (p, matrix) => {
    const o = { matrix, collide: false }, mat = p.mat, plain = { collide: false }, sun = ctx.map.env?.sunDir; for (const r of [0, Math.PI]) b.add(mat, shade(side.clone().rotateY(r), matrix, sun), plain); b.add(mat, shade(end.clone().rotateY(-half), matrix, sun), plain);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(mat, x * (L0 / 2 - 0.08), 0.02, z * (W0 / 2 - 0.08), 0.16, H0 - 0.04, 0.16, { ...o, bevel: 0.015 }); for (const y of [0, H0 - 0.12]) b.box('steel', x * (L0 / 2 - 0.085), y, z * (W0 / 2 - 0.085), 0.18, 0.125, 0.18, { ...o, bevel: 0.012 }); }
    for (const y of [0.01, H0 - 0.14]) { for (const z of [-1, 1]) b.box(mat, 0, y, z * (W0 / 2 - 0.06), L0 - 0.2, 0.13, 0.1, { ...o, bevel: 0.012 }); for (const x of [-1, 1]) b.box(mat, x * (L0 / 2 - 0.06), y, 0, 0.1, 0.13, W0 - 0.2, { ...o, bevel: 0.012 }); }
    b.box(mat, 0, H0 - 0.06, 0, L0 - 0.1, 0.04, W0 - 0.1, { ...o, bevel: 0.01 }); b.box(mat, 0, 0.08, 0, L0 - 0.1, 0.05, W0 - 0.1, { ...o, bevel: 0.01 });
    for (const z of [-1, 1]) { b.box(mat, L0 / 2 - 0.09, 0.14, z * 0.54, 0.05, H0 - 0.28, 1.04, { ...o, bevel: 0.015 }); for (const q of [0.25, 0.75]) { b.cyl('steel', [L0 / 2 - 0.03, 0.12, z * q], [L0 / 2 - 0.03, H0 - 0.12, z * q], 0.02, { ...o, seg: 12 }); b.box('steel', L0 / 2 - 0.03, 1.05, z * (q - 0.12), 0.02, 0.035, 0.3, { ...o, bevel: 0.006 }); } }
    b.colliderBox(p.x, L.groundY(p.x, p.z) + p.y, p.z, L0, H0, W0, 'metal', { rotY: p.rot });
  });
  const s = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.16, 0.38], [0.1, 0.95], [-0.1, 0.95], [-0.16, 0.38], [-0.3, 0.12]].map(([x, y]) => new THREE.Vector2(x, y))), jersey = new THREE.ExtrudeGeometry(s, { depth: 2.34, bevelSize: 0.03, bevelOffset: -0.03, bevelThickness: 0.03, bevelSegments: 3 }).translate(0, 0, -1.17).rotateY(half);
  put('barrier', (p, matrix) => b.add('concrete', jersey, { matrix }));
  put('sandbags', (p, matrix) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - (r % 2); i++) for (const z of r < 3 ? [-0.17, 0.17] : [0]) b.box('sandbag', (i - 2 + (r % 2) * 0.5) * 0.52, r * 0.2, z, 0.545, 0.215, 0.34, { matrix, bevel: 0.075, rotY: rnd(-0.08, 0.08), rotZ: rnd(-0.03, 0.03), collide: false }); b.colliderBox(p.x, L.groundY(p.x, p.z), p.z, 2.6, 1.02, 0.6, 'fabric', { rotY: p.rot }); });
  put('bricks', (p, matrix) => { b.box('woodDark', 0, 0, 0, 1.2, 0.13, 1, { matrix, bevel: 0.01, collide: false }); b.box('brick', 0, 0.13, 0, 1.12, 0.95, 0.92, { matrix, bevel: 0.012, collide: false }); b.colliderBox(p.x, L.groundY(p.x, p.z), p.z, 1.2, 1.08, 1, 'concrete', { rotY: p.rot }); });
  return b.result();
}
