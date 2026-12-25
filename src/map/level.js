import * as THREE from 'three';
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296;
export function buildLevel(b) {
  const R = rng(7), rnd = (a, c) => a + R() * (c - a);
  // Ground
  b.box('yard', 0, -0.5, -12, 90, 0.5, 46, { bevel: 0 }); b.box('asphalt', 0, -0.5, 23, 90, 0.48, 24, { bevel: 0 }); b.box('concrete', 0, -0.4, 11, 90, 0.44, 0.35);
  // Perimeter
  b.wall('brickOld', 'x', -34, -44, 44, 0, 6.5); b.wall('brick', 'x', 34, -44, 44, 0, 5.5); b.wall('brickOld', 'z', -44, -34, 34, 0, 6);
  for (let z = -33; z < 34; z += 4) b.box('concrete', 43.4, 0, z, 0.6, 1.05, 3.6, { bevel: 0.08 });
  b.add('concrete', new THREE.BoxGeometry(0.4, 12, 70), { matrix: new THREE.Matrix4().makeTranslation(44.4, -100, 0) });
  // Siedehalle
  const win = (a, n, step, w, lo, hi) => Array.from({ length: n }, (_, i) => [a + i * step, a + i * step + w, lo, hi]);
  b.wall('brick', 'x', -8, -40, -12, 0, 9, [[-34, -30, 0, 3.6], [-20, -16, 0, 3.6], ...win(-28, 2, 3.5, 2.4, 4.6, 7.6)]);
  b.wall('brick', 'x', -32, -40, -12, 0, 9, win(-38, 6, 4.4, 2.6, 4.8, 7.8)); b.wall('brick', 'z', -40, -32, -8, 0, 9, win(-30, 5, 4.4, 2.6, 4.8, 7.8));
  b.wall('brick', 'z', -12, -32, -8, 0, 9, [[-24, -19, 0, 3.6], ...win(-16, 1, 4, 3, 1.1, 3.4)]);
  b.box('concreteDark', -26, 0, -20, 27.6, 0.03, 23.6, { bevel: 0 });
  for (let x = -37; x <= -13; x += 6) { for (const z of [-26.5, -13.5]) { b.box('rust', x, 0, z, 0.36, 9, 0.12); b.box('rust', x, 0, z - 0.2, 0.42, 9, 0.05); b.box('rust', x, 0, z + 0.2, 0.42, 9, 0.05); b.box('concrete', x, 0, z, 0.8, 0.35, 0.8); }
    b.box('rust', x, 8.8, -20, 0.2, 0.25, 24, { collide: false }); for (let z = -31; z < -9; z += 2.75) { b.cyl('rust', [x, 8.9, z], [x, 10.4, z + 1.37], 0.05, { collide: false, seg: 8 }); b.cyl('rust', [x, 10.4, z + 1.37], [x, 8.9, z + 2.75], 0.05, { collide: false, seg: 8 }); } b.box('rust', x, 10.4, -20, 0.2, 0.2, 24, { collide: false }); }
  for (let i = 0; i < 9; i++) if (![2, 5].includes(i)) b.box('metal', -26, 10.65, -30.6 + i * 2.65, 28.4, 0.08, 2.6, { collide: false, rotX: rnd(-0.02, 0.02) });
  for (const [x, z] of [[-32, -20], [-20, -20]]) { b.box('rust', x, 0.35, z, 8, 0.1, 5); for (const s of [-1, 1]) { b.box('rust', x, 0.35, z + s * 2.5, 8, 0.8, 0.1); b.box('rust', x + s * 4, 0.35, z, 0.1, 0.8, 5); } b.box('salt', x, 0.45, z, 7.8, 0.35, 4.8, { bevel: 0.1 }); for (const dx of [-3, 0, 3]) b.box('brickOld', x + dx, 0, z, 0.6, 0.35, 4.6); }
  b.box('steel', -26, 3.3, -30.2, 27, 0.1, 2.6); b.stairs('steel', -14.5, -24, [0, -1], 1.4, 3.4, 5);
  b.box('steel', -14.5, 3.3, -29.4, 2, 0.1, 1.2); for (let x = -39; x < -15.5; x += 2) b.cyl('steel', [x, 3.4, -28.95], [x, 4.4, -28.95], 0.025, { collide: false, seg: 8 }); for (const y of [3.9, 4.4]) b.cyl('steel', [-39.5, y, -28.95], [-15.6, y, -28.95], 0.025, { collide: false, seg: 8 });
  // Kontor
  const w2 = (a, n) => [...win(a, n, 4, 1.8, 1, 2.6), ...win(a, n, 4, 1.8, 4.4, 6)];
  const stack = (op) => op.sort((p, q) => p[0] - q[0]);
  const two = (axis, at, f, t, lower, upper) => { b.wall('plaster', axis, at, f, t, 0, 3.4, stack(lower)); b.wall('plasterTeal', axis, at, f, t, 3.4, 3.8, stack(upper)); };
  two('x', -14, 14, 38, [[24, 26.4, 0, 2.5], ...win(15.5, 2, 4, 1.8, 1, 2.6), ...win(29, 2, 4, 1.8, 1, 2.6)], win(15.5, 6, 3.7, 1.8, 0.9, 2.6)); two('x', -32, 14, 38, win(16, 5, 4.4, 1.8, 1, 2.6), win(16, 5, 4.4, 1.8, 0.9, 2.6));
  two('z', 14, -32, -14, [[-25, -22.6, 0, 2.5], ...win(-19, 1, 4, 2, 1, 2.6)], [[-20, -17.8, 0, 2.4], ...win(-29, 1, 4, 1.8, 0.9, 2.6)]); two('z', 38, -32, -14, [[-20, -17.6, 0, 2.5]], win(-30, 4, 4, 1.8, 0.9, 2.6));
  b.box('woodDark', 23, 3.25, -23, 17.6, 0.16, 17.6); b.box('woodDark', 35, 3.25, -18.5, 5.8, 0.16, 8.6); b.stairs('wood', 33.6, -30.4, [0, 1], 1.8, 3.4, 7.3); b.box('concrete', 26, 7.2, -23, 25, 0.25, 19); b.box('concrete', 26, 7.4, -32.3, 25, 0.6, 0.3); b.box('concrete', 26, 7.4, -13.7, 25, 0.6, 0.3);
  b.wall('plaster', 'z', 24, -31.8, -22, 0, 3.25, [[-26, -24.6, 0, 2.3]], 0.18, 'wood'); b.wall('plaster', 'x', -22, 14.2, 24, 3.4, 3.8, [[18, 19.5, 0, 2.3]], 0.18, 'wood');
  for (const [x, y, z, r] of [[18, 0, -28, 0], [28, 0, -19, 0.4], [18, 3.4, -28, 1.57], [21, 3.4, -18, 0.2], [29, 3.4, -20, 1.4]]) { b.box('wood', x, y + 0.72, z, 1.8, 0.05, 0.85, { rotY: r }); b.box('woodDark', x, y, z, 1.6, 0.72, 0.7, { rotY: r }); }
  // Foerderbruecke with a rebuilt landing at the office
  b.box('steel', 1, 4.88, -2, 28, 0.12, 2.6); b.box('woodDark', 1, 5.1, -2.5, 28, 0.06, 1, { collide: false }); for (let x = -12.5; x < 15; x += 0.9) b.cyl('steel', [x, 5.06, -3.05], [x, 5.06, -1.95], 0.05, { collide: false, seg: 12 });
  for (const z of [-3.3, -0.7]) { for (let x = -13; x < 15; x += 2) { b.cyl('rust', [x, 5, z], [x, 6.1, z], 0.04, { collide: false, seg: 8 }); if (x < 14) b.cyl('rust', [x, 5, z], [x + 2, 6.1, z], 0.03, { collide: false, seg: 8 }); } b.box('rust', 1, 6.08, z, 28, 0.08, 0.08); b.box('rust', 1, 4.7, z, 28, 0.3, 0.14); }
  for (const x of [-10, 1, 12]) for (const z of [-3.2, -0.8]) { b.box('rust', x, 0, z, 0.3, 4.8, 0.3); b.box('concrete', x, 0, z, 0.9, 0.4, 0.9, { bevel: 0.06 }); }
  b.stairs('steel', -22, -2, [1, 0], 1.6, 5, 9); b.stairs('steel', 24, -2, [-1, 0], 1.6, 5, 9);
  // Pumpenhaus
  b.wall('brickOld', 'x', 16, -40, -24, 0, 4.4, [[-34, -31.6, 0, 2.5], [-29, -26.5, 1.1, 2.7]]); b.wall('brickOld', 'x', 30, -40, -24, 0, 4.4, win(-38, 3, 4.5, 2, 1.4, 2.8)); b.wall('brickOld', 'z', -40, 16, 30, 0, 4.4); b.wall('brickOld', 'z', -24, 16, 30, 0, 4.4, [[22, 24.6, 0, 2.5]]); b.box('concrete', -32, 4.4, 23, 17, 0.3, 15);
  for (const z of [20, 26]) { b.cyl('paintTeal', [-37, 0.9, z], [-34.4, 0.9, z], 0.55, { seg: 32 }); b.cyl('steel', [-34.4, 0.9, z], [-33.2, 0.9, z], 0.3, { seg: 24 }); b.box('concrete', -35.4, 0, z, 4.2, 0.4, 1.5, { bevel: 0.06 }); b.cyl('rust', [-33.6, 0.9, z], [-33.6, 4.4, z], 0.16); b.cyl('paintOchre', [-33.6, 2, z], [-33.6, 2.12, z], 0.3); }
  // Salt heaps
  const heap = (x, z, r, h) => { const g = new THREE.CircleGeometry(r, 96, 0, Math.PI * 2), ring = new THREE.PlaneGeometry(2 * r, 2 * r, 90, 90).rotateX(-Math.PI / 2), p = ring.attributes.position; g.dispose(); for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), a = Math.atan2(pz, px), d = Math.hypot(px, pz) / (r * (0.86 + 0.09 * Math.sin(a * 3 + x) + 0.05 * Math.sin(a * 7))); p.setY(i, d < 1 ? h * Math.pow(1 - d, 0.85) * (1 + 0.1 * Math.sin(px * 2.3 + z) * Math.cos(pz * 2.9)) + 0.05 * Math.sin(px * 9) * Math.sin(pz * 8) * (1 - d) : -0.15); } ring.computeVertexNormals(); b.add('salt', ring, { matrix: new THREE.Matrix4().makeTranslation(x, 0, z) }); };
  heap(-3, -13, 5.2, 3.1); heap(6, 5, 4, 2.3); heap(-15, 4, 3, 1.6); heap(4, -25, 5, 2.8);
  // Container with corrugation, open at one end when wanted
  const container = (mat, x, z, rot, y = 0) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(1, 1, 1)), L = 6, W = 2.44, H = 2.6;
    const s = new THREE.Shape(), n = 22, wv = L / n; s.moveTo(-L / 2, 0); for (let i = 0; i < n; i++) { const a = -L / 2 + i * wv; s.lineTo(a + wv * 0.2, 0.05); s.lineTo(a + wv * 0.5, 0.05); s.lineTo(a + wv * 0.7, 0); s.lineTo(a + wv, 0); } s.lineTo(L / 2, -0.05); s.lineTo(-L / 2, -0.05); s.closePath();
    const side = new THREE.ExtrudeGeometry(s, { depth: H - 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2); for (const k of [0, Math.PI]) b.add(mat, side.clone().rotateY(k).translate(0, 0.1, k ? -W / 2 + 0.06 : W / 2 - 0.06), { matrix: M });
    const bx = (px, py, pz, w, h, d, m = mat) => b.add(m, new THREE.BoxGeometry(w, h, d).translate(px, py + h / 2, pz), { matrix: M }); bx(0, 0, 0, L, 0.12, W); bx(0, H - 0.06, 0, L, 0.06, W); for (const sx of [-1, 1]) { bx(sx * (L / 2 - 0.04), 0.1, 0, 0.08, H - 0.15, W - 0.1); for (const sz of [-1, 1]) { bx(sx * (L / 2 - 0.08), 0, sz * (W / 2 - 0.08), 0.18, H, 0.18); bx(sx * L / 2, 0.2, sz * 0.4, 0.05, H - 0.4, 0.05, 'steel'); } } for (const sz of [-1, 1]) for (const py of [0, H - 0.14]) bx(0, py, sz * (W / 2 - 0.06), L, 0.14, 0.14); };
  container('paintTeal', -12, 19, 0.06); container('paintOchre', -11.4, 24, 1.5); container('rust', 12, 27, 0.02); container('paintTeal', 12.2, 27, 0.05, 2.6); container('paintOchre', 27, 15, 1.62); container('rust', 32, 2, 0.1); container('paintTeal', -34, 1, 1.5);
  // Barriers, barrels, pallets, crates, sacks
  const barrier = (x, z, r) => { const s = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.16, 0.38], [0.1, 0.95], [-0.1, 0.95], [-0.16, 0.38], [-0.3, 0.12]].map(([a, c]) => new THREE.Vector2(a, c))); b.add('concrete', new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -1.2), { matrix: new THREE.Matrix4().makeRotationY(r).setPosition(x, 0, z) }); };
  for (const a of [[-4, 21, 0.1], [-4.1, 23.6, -0.06], [4, 17, 1.5], [20, 21, 0.2], [20.4, 30, 1.3], [-18, 29, 0.3], [36, 9, 1.55], [17, 8, 1.2], [-8, 11.5, 1.45], [38.5, -6, 0.1]]) barrier(...a);
  const barrel = (x, z, m, y = 0) => b.lathe(m, x, y, z, [[0, 0], [0.28, 0], [0.295, 0.02], [0.285, 0.05], [0.285, 0.27], [0.3, 0.29], [0.285, 0.31], [0.285, 0.57], [0.3, 0.59], [0.285, 0.61], [0.285, 0.85], [0.297, 0.88], [0.28, 0.89], [0.27, 0.86], [0, 0.86]], { rotY: rnd(0, 6) });
  for (const [x, z] of [[-10, -10], [22, 6], [-28, 8], [30, 27], [-21, 32], [0, 31], [-37, -11], [40, -26], [9, -12]]) for (let i = 0; i < 4; i++) barrel(x + (i % 2) * 0.66 + rnd(-0.04, 0.04), z + (i >> 1) * 0.66, ['paintTeal', 'rust', 'paintOchre', 'rust'][i]);
  const pallet = (x, y, z, r) => { for (let i = 0; i < 6; i++) b.box('wood', x + Math.sin(r) * (i * 0.21 - 0.525), y + 0.11, z + Math.cos(r) * (i * 0.21 - 0.525), 1.2, 0.025, 0.14, { rotY: r, bevel: 0.006 }); for (const k of [-0.5, 0, 0.5]) b.box('woodDark', x + Math.cos(r) * k, y, z - Math.sin(r) * k, 0.1, 0.11, 1.15, { rotY: r, bevel: 0.006 }); };
  for (const [x, z, n] of [[-6, -3, 1], [16, -6, 3], [-26, -11, 2], [7, 14, 2], [-15, 31, 4], [25, 24, 1], [-38, 10, 3]]) { const r = rnd(-0.4, 0.4); for (let i = 0; i < n; i++) pallet(x, i * 0.14, z, r + rnd(-0.05, 0.05)); if (n < 3) for (let i = 0; i < 9; i++) b.box('salt', x + (i % 3 - 1) * 0.38, n * 0.14 + Math.floor(i / 3) * 0.2, z + rnd(-0.05, 0.05), 0.36, 0.2, 0.85, { bevel: 0.09, rotY: r + rnd(-0.1, 0.1) }); }
  const crate = (x, y, z, s, r) => { b.box('wood', x, y, z, s, s, s, { rotY: r, bevel: 0.015 }); for (const k of [0, s - 0.1]) b.box('woodDark', x, y + k, z, s + 0.05, 0.1, s + 0.05, { rotY: r, bevel: 0.012, collide: false }); };
  for (const a of [[-30, 0, -11.5, 1.1, 0.2], [-17, 0, 14, 1.2, 0.5], [-17.2, 1.2, 14, 0.8, 0.1], [10, 0, -8, 1.2, 0.3], [29, 0, 8, 1.2, 0.1], [30.4, 0, 8.3, 1, 0.6], [39, 0, 18, 1.3, 0.2], [2, 0, 25, 1.2, 0.8], [-28, 0, 24, 1, 0.3], [20, 0, -29, 0.9, 0.2]]) crate(...a);
  // Pipes along the walls, lamp posts, bollards, chimney and skyline
  for (const y of [3.2, 3.6]) b.cyl('rust', [-43.5, y, -33], [-43.5, y, 33], 0.12, { collide: false }); for (const x of [-20, 2, 24, 40]) { b.cyl('steel', [x, 0, 12.2], [x, 6.4, 12.2], 0.08); b.cyl('steel', [x, 6.4, 12.2], [x, 6.6, 14], 0.05, { collide: false }); b.box('steel', x, 6.5, 14.2, 0.3, 0.12, 0.7, { collide: false }); }
  for (let z = -30; z < 33; z += 7) b.lathe('rust', 42.3, 0, z, [[0.26, 0], [0.24, 0.1], [0.17, 0.16], [0.16, 0.5], [0.26, 0.58], [0.26, 0.68], [0.2, 0.75], [0, 0.77]]);
  b.lathe('brickOld', -30, 0, -44, [[2.4, 0], [1.6, 30], [1.8, 30.4], [1.8, 31.4], [1.4, 31.4]], { collide: false }); for (const [x, z, w, h, d, m] of [[-62, -20, 24, 15, 30, 'brickOld'], [-60, 22, 20, 11, 28, 'concrete'], [-10, -52, 40, 13, 18, 'brick'], [30, -56, 34, 18, 20, 'concrete'], [-14, 52, 50, 12, 20, 'brickOld'], [30, 54, 30, 16, 22, 'concrete']]) { b.box(m, x, 0, z, w, h, d, { collide: false }); b.box('concreteDark', x, h, z, w + 0.8, 0.5, d + 0.8, { collide: false }); }
}
export const SPAWNS = { player: [[-6, 28, 0], [36, 30, 0.6], [-30, 11, -1], [26, 1, 1.4]], enemy: [[-36, -28], [-15, -12], [18, -30], [36, -16], [40, -30], [40, 24], [-42, 14], [-28, 28], [4, -31], [-42, -4], [16, 32], [-41, 32]] };
