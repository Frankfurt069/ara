// node tools/animations/preview.mjs <out.png> <strip> [strip ...]   Pictures of the real graph on the real soldier, without a browser (small software rasteriser, light and shape only). KIT=stoss LOD=0 SIZE=300 change the figure.
// strip = name:key=value,...  keys: speed strafe crouch aimPitch aimYaw ready firing play die(x/z) turn(rad/s) from to n(pictures) go halt(seconds: starts and stops moving) view(degrees, 0 = from the front) follow
import * as THREE from 'three';
import sharp from 'sharp';
import { loadGlb } from './source.mjs';
import { soldier, advance, graph } from './stage.mjs';
const [out, ...strips] = process.argv.slice(2), S = +(process.env.SIZE ?? 260), H = Math.round(S * 1.25), V = THREE.Vector3;
const parts = [], LOD = process.env.LOD ?? 1; for (const [f, color] of [['man', [150, 142, 112]], [`kit_${process.env.KIT ?? 'posten'}`, [86, 96, 74]]]) { const g = await loadGlb(`public/models/characters/${f}.glb`); g.scene.traverse((o) => { if (o.isSkinnedMesh && o.name.endsWith(`_lod${LOD}`)) parts.push({ g: o.geometry, inv: o.skeleton.boneInverses, names: o.skeleton.bones.map((b) => b.name), color }); }); }
const gun = [[0.044, 0.07, 0.22, 0, 0.045, -0.06], [0.05, 0.052, 0.25, 0, 0.05, -0.29], [0.034, 0.1, 0.042, 0, -0.045, 0.02], [0.034, 0.04, 0.13, 0, 0.045, 0.11], [0.04, 0.115, 0.05, 0, 0.02, 0.215], [0.036, 0.05, 0.075, 0, 0.102, -0.07], [0.022, 0.022, 0.3, 0, 0.055, -0.54]].map(([x, y, z, a, b, c]) => new THREE.BoxGeometry(x, y, z).translate(a, b, c)), magBox = new THREE.BoxGeometry(0.026, 0.17, 0.058).translate(0, -0.07, 0.01);
const images = [], L = new V(-0.45, 0.75, 0.5).normalize();

function draw(c, view, follow) {
  const rgb = Buffer.alloc(S * H * 3, 205), z = new Float32Array(S * H).fill(1e9), a = (view * Math.PI) / 180, cx = follow ? c.root.position.x : c.dead ? c.rig.pos('spine_01', new V()).x : 0, cz = follow ? c.root.position.z : c.dead ? c.rig.pos('spine_01', new V()).z : 0, ca = Math.cos(a), sa = Math.sin(a), k = H / 2.15;
  // Camera looks along the turned -Z axis at a figure that faces -Z; view 0 shows its front.
  const P = (p, o) => { const x = p.x - cx, w = p.z - cz, px = -(x * ca - w * sa), d = x * sa + w * ca; o[0] = S / 2 + px * k; o[1] = H * 0.93 - (p.y + d * -0.12) * k; o[2] = d; };
  const tri = (A, B, C, n, col) => { const l = Math.max(0, n.dot(L)) * 0.75 + 0.3, x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(S - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1]))), D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-9) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / D, v = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / D; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const d = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v, i = y * S + x; if (d < z[i]) { z[i] = d; rgb[i * 3] = Math.min(255, col[0] * l); rgb[i * 3 + 1] = Math.min(255, col[1] * l); rgb[i * 3 + 2] = Math.min(255, col[2] * l); } } };
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], p = [new V(), new V(), new V()], n = new V(), e = new V();
  for (let i = -10; i <= 10; i++) for (const f of [0, 1]) { const s = 0.5, o = [Math.round(cx / s) * s, Math.round(cz / s) * s]; for (let j = -400; j < 400; j++) { const g = new V(f ? o[0] + i * s : o[0] + j * 0.01, 0, f ? o[1] + j * 0.01 : o[1] + i * s); P(g, A); const x = Math.round(A[0]), y = Math.round(A[1]); if (x >= 0 && x < S && y >= 0 && y < H) { const q = (y * S + x) * 3; rgb[q] = rgb[q + 1] = rgb[q + 2] = 165; } } }
  const mesh = (pos, idx, col) => { for (let i = 0; i < idx.count; i += 3) { for (let j = 0; j < 3; j++) p[j].fromBufferAttribute(pos, idx.getX(i + j)); P(p[0], A); P(p[1], B); P(p[2], C); n.subVectors(p[1], p[0]).cross(e.subVectors(p[2], p[0])).normalize(); tri(A, B, C, n, col); } };
  for (const m of parts) { const M = m.names.map((b, i) => new THREE.Matrix4().multiplyMatrices((c.bones[b] ?? c.bones.pelvis).matrixWorld, m.inv[i])), src = m.g.attributes.position, si = m.g.attributes.skinIndex, sw = m.g.attributes.skinWeight, dst = new THREE.BufferAttribute(new Float32Array(src.count * 3), 3), a = new V(), b = new V(); for (let i = 0; i < src.count; i++) { a.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w) a.addScaledVector(b.fromBufferAttribute(src, i).applyMatrix4(M[si.getComponent(i, j)]), w); } dst.setXYZ(i, a.x, a.y, a.z); } mesh(dst, m.g.index, m.color); }
  const solid = (g, o) => { const q = g.clone().applyMatrix4(o.matrixWorld); mesh(q.attributes.position, q.index, [52, 54, 60]); }; c.root.updateMatrixWorld(true); for (const g of gun) solid(g, c.socket); if (c.weapon.children[0].visible) solid(magBox, c.weapon.children[0]);
  return rgb;
}
let row = 0, wide = 0;
for (const strip of strips) {
  const [name, list = ''] = strip.split(':'), o = { from: 1.5, to: 2.3, n: 8, view: 35, follow: 1 }; for (const x of list.split(',').filter(Boolean)) { const [k, v] = x.split('='); o[k] = k === 'play' || k === 'die' ? v : +v; }
  const c = soldier(), dt = 1 / 60; let t = 0; const run = (to) => { while (t < to - 1e-6) { if (o.turn && t > 1) c.root.rotation.y += o.turn * dt; if (c.dead) { graph.death(c, dt); } else advance(c, t < (o.go ?? 0) || t > (o.halt ?? 1e9) ? { ...o, speed: 0, strafe: 0 } : o, dt); t += dt; } c.root.updateMatrixWorld(true); };
  run(1.0); if (o.play) { const [what, arg] = o.play.split('/'); graph.play(c, what, /hit|stagger/.test(what) ? { zone: arg, dir: new V(0, 0, 1) } : arg); } if (o.die) { [c.death.x, c.death.z] = o.die.split('/').map(Number); if (o.pick !== undefined) Math.random = () => o.pick; graph.die(c); c.dead = true; }
  for (let i = 0; i < o.n; i++) { run(o.from + ((o.to - o.from) * i) / Math.max(1, o.n - 1)); images.push({ input: draw(c, o.view, o.follow && !c.dead), raw: { width: S, height: H, channels: 3 }, left: i * (S + 2), top: row * (H + 2) }); } wide = Math.max(wide, o.n); row++;
}
await sharp({ create: { width: wide * (S + 2), height: row * (H + 2), channels: 3, background: '#fff' } }).composite(images).png().toFile(out); console.log(out, wide * (S + 2), row * (H + 2));
