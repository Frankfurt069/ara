// Leaf card atlas from scanned twigs: node cards.mjs <workdir>. Writes cards.color/.data.png (albedo + coverage; normal xy, occlusion, leaf mask) and cards.json.
import fs from 'node:fs'; import { openStage } from './stage.mjs'; import { raw, shrink, fill, Atlas } from './lib.mjs';
const out = process.argv[2], SIZE = 2048, SS = 3, only = process.argv[3]?.split(',').filter(Boolean); // names to shoot again, 'none' packs only
// rect in the atlas (pixels), scene = plants of the picture, dir/up = view; the picture is fitted round the plants
const CARDS = {
  pineTop: { rect: [0, 0, 704, 704], scene: 'pineCluster', dir: [0, 1, 0.12], up: [0, 0, -1] },
  pineSide: { rect: [704, 0, 896, 448], scene: 'pineFan', dir: [0, 0.1, 1] },
  pineSpray: { rect: [704, 448, 640, 256], scene: 'pineBranch', dir: [0, 0.35, 1] },
  cypressA: { rect: [1600, 0, 448, 1024], scene: 'cypressA', dir: [0, 0, 1] },
  cypressB: { rect: [1344, 448, 256, 576], scene: 'cypressB', dir: [0, 0, 1] },
  oliveTop: { rect: [0, 704, 672, 640], scene: 'olive', dir: [0, 1, 0.1], up: [0, 0, -1] },
  oliveSide: { rect: [672, 704, 672, 512], scene: 'oliveSide', dir: [0, 0.15, 1] },
  masticSide: { rect: [0, 1344, 640, 704], scene: 'masticA', dir: [0, 0.1, 1] },
  masticTop: { rect: [640, 1344, 576, 576], scene: 'masticTop', dir: [0, 1, 0.1], up: [0, 0, -1] },
  masticSmall: { rect: [1216, 1216, 448, 512], scene: 'masticD', dir: [0, 0.1, 1] },
  heathSide: { rect: [1664, 1024, 384, 256], scene: 'heath', dir: [0, 0.15, 1] },
  heathTop: { rect: [1664, 1280, 384, 384], scene: 'heath', dir: [0, 1, 0.1], up: [0, 0, -1] },
  deadSide: { rect: [1216, 1728, 832, 320], scene: 'deadwood', dir: [0, 0.2, 1] },
};
fs.mkdirSync(out + '/cards', { recursive: true });
if (only?.[0] !== 'none') { const s = await openStage({ out }); try {
  await s.page.evaluate(() => {
    const { THREE, plant } = stage; let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), R = (a, b) => a + (b - a) * rnd();
    const pines = ['pine_sapling_small_a', 'pine_sapling_small_b', 'pine_sapling_small_c'], put = async (g, id, name, { pos = [0, 0, 0], yaw = 0, tilt = [0, 0], scale = 1, crop, base = 0 } = {}) => { const o = await plant(id, name, { crop }), h = new THREE.Group(), y = new THREE.Group(); o.position.y = -base; y.rotation.y = yaw; y.add(o); h.add(y); h.position.set(...pos); h.scale.setScalar(scale); h.rotation.set(tilt[0], 0, tilt[1]); g.add(h); };
    // Scale-leaved spray: a stem, plumes all round it, side cords, short cords. Colour comes from a small ramp picture.
    const spray = (H, width, n) => {
      const pos = [], nor = [], uv = [], idx = [], T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), v = new THREE.Vector3(), N = new THREE.Vector3();
      const cord = (a, d, len, r0, r1, c0, c1, bend = 0) => { T.copy(d).normalize(); X.set(T.y, T.z, -T.x).cross(T).normalize(); Y.crossVectors(T, X); const b = pos.length / 3, rings = 3, p = new THREE.Vector3(); for (let k = 0; k < rings; k++) { const t = k / (rings - 1), r = r0 + (r1 - r0) * t; p.copy(a).addScaledVector(T, len * t); p.y += bend * len * t * t; for (let i = 0; i < 4; i++) { const q = (i / 4) * Math.PI * 2; N.copy(X).multiplyScalar(Math.cos(q)).addScaledVector(Y, Math.sin(q)); v.copy(p).addScaledVector(N, r); pos.push(v.x, v.y, v.z); nor.push(N.x, N.y, N.z); uv.push(c0 + (c1 - c0) * t, 0.5); if (k) { const m = b + k * 4 + i, m2 = b + k * 4 + ((i + 1) % 4); idx.push(m, m - 4, m2, m2, m - 4, m2 - 4); } } } return p.copy(a).addScaledVector(T, len); };
      const lean = R(-0.05, 0.05), stem = (t) => new THREE.Vector3(Math.sin(t * 2.2) * lean * H + lean * t * H * 0.4, t * H, Math.cos(t * 3) * lean * 0.5);
      for (let i = 0; i < 24; i++) { const a = stem(i / 24), b = stem((i + 1) / 24).sub(a); cord(a, b, b.length(), 0.009 * (1 - i / 26), 0.009 * (1 - (i + 1) / 26), 0.05, 0.12); }
      for (let i = 0; i < n; i++) { const t = 0.03 + 0.95 * (i / n), prof = Math.pow(1 - t, 0.62) * Math.min(1, 0.35 + t * 4), L = width * prof * R(0.45, 1.2) + 0.05, az = i * 2.4 + R(-1, 1), up = R(0.9, 2.6), d = new THREE.Vector3(Math.cos(az), up, Math.sin(az)).normalize(), a = stem(t), steps = Math.ceil(L / 0.016), shade = R(-0.08, 0.1); cord(a, d, L, 0.0035, 0.0015, 0.12, 0.4, 0.15);
        for (let j = 1; j < steps; j++) { const u = j / steps, q = a.clone().addScaledVector(d, L * u); q.y += 0.15 * L * u * u; const az2 = j * 2.1 + i, d2 = d.clone().multiplyScalar(1.25).add(new THREE.Vector3(Math.cos(az2), 0.35, Math.sin(az2)).multiplyScalar(0.9)).normalize(), l2 = (0.05 * (1 - u * 0.6) + 0.012) * R(0.7, 1.25); cord(q, d2, l2, 0.0026, 0.0014, 0.35 + shade, 0.75 + shade, 0.1);
          const m = Math.ceil(l2 / 0.009); for (let k = 1; k < m; k++) { const w = q.clone().addScaledVector(d2, (l2 * k) / m), az3 = k * 2.4 + j, d3 = d2.clone().multiplyScalar(1.4).add(new THREE.Vector3(Math.cos(az3), 0.2, Math.sin(az3))).normalize(); cord(w, d3, R(0.012, 0.03) * (1.2 - k / m), 0.0022, 0.0011, 0.45 + shade, 0.93 + shade); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const ramp = [[72, 58, 45], [66, 60, 42], [48, 56, 36], [54, 65, 40], [64, 77, 46], [80, 94, 55], [104, 110, 66]], px = new Uint8Array(64 * 4); for (let i = 0; i < 64; i++) { const f = (i / 63) * (ramp.length - 1), k = Math.min(ramp.length - 2, Math.floor(f)); for (let q = 0; q < 3; q++) px[i * 4 + q] = ramp[k][q] + (ramp[k + 1][q] - ramp[k][q]) * (f - k); px[i * 4 + 3] = 255; }
      const map = new THREE.DataTexture(px, 64, 1); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return new THREE.Mesh(g, stage.material({ map }, true));
    };
    stage.scenes = {
      // Tops of young shoots side by side, as on the upper face of a flat crown.
      async pineCluster(g) { const at = [[0, 0, 2.3]]; for (let i = 0; i < 6; i++) { const a = (i * 6.283) / 6 + 0.4, r = R(0.62, 0.78); at.push([Math.cos(a) * r, Math.sin(a) * r, R(1.9, 2.3)]); } for (const [i, [x, z, k]] of at.entries()) await put(g, 'pine_sapling_small', pines[i % 3], { pos: [x, -0.4 * (x * x + z * z), z], yaw: R(0, 6), tilt: [z * 0.4, -x * 0.4], scale: k, crop: [-9, 9, 0.3, 9, -9, 9], base: 0.3 }); },
      // Shoots rising from one limb: the edge of a crown seen from the side.
      async pineFan(g) { for (let i = 0; i < 11; i++) { const x = (i / 10) * 2 - 1, back = i % 2; await put(g, 'pine_sapling_small', pines[i % 3], { pos: [x * 0.7, (back ? 0.25 : 0) + 0.1 * (1 - x * x) - 0.1 * Math.abs(x), back ? -0.4 : R(0, 0.3)], yaw: R(0, 6), tilt: [R(-0.2, 0.2), -x * 1.2], scale: R(1.75, 2.1) * (1 - 0.12 * Math.abs(x)), crop: [-9, 9, 0.24, 9, -9, 9], base: 0.2 }); } },
      async pineBranch(g) { for (const [i, x, z, y, t, k] of [[0, 0, 0, 0.6, -1.42, 2.1], [2, 0.75, 0.1, 2, -1.05, 1.5], [1, 0.6, -0.15, 4, -1.7, 1.5], [0, 1.25, 0.1, 3, -1.3, 1.5]]) await put(g, 'pine_sapling_small', pines[i], { pos: [x, 0, z], yaw: y, tilt: [z * 2, t], scale: k }); },
      async cypressA(g) { g.add(spray(1.88, 0.36, 230)); }, async cypressB(g) { seed = 77; g.add(spray(1.28, 0.3, 150)); },
      async olive(g) { await put(g, 'searsia_burchellii', 'searsia_burchellii_large_LOD0', { pos: [-0.1, 0, 0.2] }); await put(g, 'searsia_burchellii', 'searsia_burchellii_medium_LOD0', { pos: [0.5, -0.1, 0.9], yaw: 2.2 }); },
      async oliveSide(g) { await put(g, 'searsia_burchellii', 'searsia_burchellii_large_LOD0', { yaw: 1.2, pos: [0, -0.1, 0] }); await put(g, 'searsia_burchellii', 'searsia_burchellii_medium_LOD0', { yaw: 0.4, pos: [0.2, 0.25, -0.4] }); },
      async masticA(g) { await put(g, 'searsia_lucida', 'searsia_lucida_a_LOD0', { yaw: 0 }); await put(g, 'searsia_lucida', 'searsia_lucida_b_LOD0', { yaw: 1.7, pos: [0.05, 0.1, -0.4] }); },
      async masticTop(g) { await put(g, 'searsia_lucida', 'searsia_lucida_a_LOD0', { yaw: 0 }); await put(g, 'searsia_lucida', 'searsia_lucida_c_LOD0', { yaw: 2, pos: [0.05, 0.2, 0.2] }); },
      async masticD(g) { await put(g, 'searsia_lucida', 'searsia_lucida_d_LOD0', { yaw: 0.3 }); await put(g, 'searsia_lucida', 'searsia_lucida_e_LOD0', { yaw: 2.6, pos: [0.05, 0, -0.2], scale: 1.15 }); },
      async heath(g) { for (let i = 0; i < 7; i++) { const a = i * 0.9; await put(g, 'wild_rooibos_bush', 'wild_rooibos_bush_' + 'abcabca'[i], { pos: [Math.cos(a) * 0.17 * (i > 0), 0, Math.sin(a) * 0.15 * (i > 0)], yaw: R(0, 6), tilt: [Math.sin(a) * 0.5 * (i > 0), -Math.cos(a) * 0.5 * (i > 0)], scale: 0.95 }); } },
      // Bare lower limbs: the leafless wood of a pine, reused as dead branches under the crown.
      async deadwood(g) { for (const [i, y] of [[0, 0], [2, 0.5]]) { await put(g, 'pine_sapling_small', pines[i], { tilt: [i * 0.2, -1.45], pos: [y, 0, 0], yaw: i, scale: 1.9 }); } g.traverse((o) => { if (o.isMesh && o.material.uniforms.leaf.value > 0.5) o.visible = false; }); },
    };
  });
  for (const [name, c] of Object.entries(CARDS)) { if (only && !only.includes(name)) continue; const [, , w, h] = c.rect;
    const fit = await s.page.evaluate(async ([name, c, px, py]) => { const g = new stage.THREE.Group(); await stage.scenes[c.scene](g); const f = stage.fit(g, c.dir, c.up, px / py); await stage.shoot(g, { ...f, dir: c.dir, up: c.up, px, py }, `cards/${name}`, ['color', 'alpha', 'normal', 'depth', 'leaf']); return f; }, [name, c, w * SS, h * SS]);
    fs.writeFileSync(`${out}/cards/${name}.json`, JSON.stringify(fit)); console.log('shot', name, fit.w.toFixed(2), fit.h.toFixed(2)); }
} finally { await s.close(); } }

// Colour of leaves and wood against the scan (linear gain on the stored value).
const GRADE = { olive: [[0.9, 1.12, 0.95], [0.72, 0.72, 0.74]], heath: [[0.95, 1.5, 1.35], [0.9, 0.9, 0.9]], mastic: [[0.92, 1.02, 0.92], [0.8, 0.8, 0.82]] };
const color = new Atlas(SIZE, SIZE, 4), data = new Atlas(SIZE, SIZE, 4, 128), index = {};
for (const [name, c] of Object.entries(CARDS)) {
  const [x, y, w, h] = c.rect, f = `${out}/cards/${name}`, cover = await raw(`${f}.alpha.png`, 0), col = shrink(await raw(`${f}.color.png`), cover, SS), nor = shrink(await raw(`${f}.normal.png`), cover, SS), dep = shrink(await raw(`${f}.depth.png`, 0), cover, SS), leaf = shrink(await raw(`${f}.leaf.png`, 0), cover, SS);
  // Occlusion: how far a pixel lies behind the foremost foliage around it.
  const n = w * h, near = Float32Array.from(dep.data, (d, i) => (dep.alpha[i] > 60 ? d : 255)), R = Math.round(w * 0.035), a = new Float32Array(n), b = new Float32Array(n);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 255; for (let k = -R; k <= R; k++) m = Math.min(m, near[j * w + Math.max(0, Math.min(w - 1, i + k))]); a[j * w + i] = m; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 255; for (let k = -R; k <= R; k++) m = Math.min(m, a[Math.max(0, Math.min(h - 1, j + k)) * w + i]); b[j * w + i] = m; }
  const ao = Float32Array.from(dep.data, (d, i) => 255 * Math.max(0.12, Math.exp(-Math.max(0, d - b[i]) / 255 * 9)));
  const C = fill(col), N = fill(nor), A = fill({ data: ao, alpha: col.alpha, w, h, c: 1 }), L = fill(leaf);
  const [gl, gw] = Object.entries(GRADE).find(([k]) => name.startsWith(k))?.[1] ?? [[1, 1, 1], [1, 1, 1]], g3 = (i, q) => C[i * 3 + q] * (gw[q] + (gl[q] - gw[q]) * (L[i] / 255)); color.put(x, y, w, h, (i) => [g3(i, 0), g3(i, 1), g3(i, 2), col.alpha[i]]); data.put(x, y, w, h, (i) => [N[i * 3], N[i * 3 + 1], A[i], L[i]]);
  let sum = 0, area = 0, avg = [0, 0, 0]; for (let i = 0; i < n; i++) { area += col.alpha[i] / 255; for (let q = 0; q < 3; q++) avg[q] += (C[i * 3 + q] * col.alpha[i]) / 255; } index[name] = { uv: [(x + 1) / SIZE, (y + 1) / SIZE, (x + w - 1) / SIZE, (y + h - 1) / SIZE], ...(({ w, h, root }) => ({ w, h, root }))(JSON.parse(fs.readFileSync(`${f}.json`))), cover: +(area / n).toFixed(3) }; console.log(name, 'coverage', (area / n).toFixed(2), 'srgb', avg.map((v) => Math.round(v / area)).join(','));
}
await color.png(`${out}/cards.color.png`); await data.png(`${out}/cards.data.png`); fs.writeFileSync(`${out}/cards.json`, JSON.stringify(index));
