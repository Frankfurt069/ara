// Stand-in land to judge src/map/vista/air.js without the other vista parts. Not part of the game.
//   node tools/test/shot.mjs <out> --js "import('/tools/vista/air/preview.js').then((m) => m.show(__ARA, { air: 1 }))" --view bridge:-12,6.6,-1.4:20,5,-2.2
import * as THREE from 'three';
import * as air from '/src/map/vista/air.js';
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = S(0, 1, x - i), v = S(0, 1, z - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const ridged = (x, z, o) => { let a = 0, f = 1, g = 0.5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x * f + i * 17, z * f - i * 9) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.8); a += n * g; f *= 2.07; g *= 0.5; } return a; };
export function land(x, z) {
  const d = Math.hypot(x, z), coast = x - 60 - 260 * Math.sin(z / 900) * S(200, 1200, d) + 160 * (noise(z / 300, 4) - 0.5) * S(100, 500, d), inland = S(40, -500, coast), headland = S(1500, 2300, d) * S(1500, 200, Math.abs(z + 2200 - x * 0.3));
  const hills = ridged(x / 1300, z / 1300, 6) * 230 * S(150, 1500, d), peaks = ridged(x / 2600 + 3, z / 2600, 8) * 1250 * S(1500, 4200, d - x * 0.25); const h = (hills + peaks) * Math.max(inland, headland * 0.55) + 6 * inland; return d < 110 ? -0.6 : coast > 40 && headland < 0.1 ? -14 : h * S(100, 260, d) - 0.6;
}
// Real relief: a file of 32-bit floats, seven grids one after the other (x, height, z, normal x y z, sunlight), written from the height maps of tools/vista/terrain.
async function realLand(url) {
  const a = new Float32Array(await (await fetch(url)).arrayBuffer()), m = a.length / 7, n = Math.sqrt(m), g = new THREE.BufferGeometry(), pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), col = new Float32Array(m * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
  const grass = [0.055, 0.075, 0.026], dry = [0.17, 0.135, 0.07], rock = [0.25, 0.215, 0.175], pale = [0.36, 0.34, 0.31];
  for (let i = 0; i < m; i++) {
    const x = a[i], h = a[m + i], z = a[2 * m + i], ny = a[4 * m + i], q = noise(x / 70, z / 70) * 0.6 + noise(x / 19, z / 19) * 0.4, steep = S(0.86, 0.66, ny + (q - 0.5) * 0.12), high = S(500, 1500, h + q * 300);
    pos.set([x, h, z], i * 3); nor.set([a[3 * m + i], ny, a[5 * m + i]], i * 3); for (let c = 0; c < 3; c++) { const low = grass[c] + (dry[c] - grass[c]) * S(0.35, 0.7, q + high * 0.3), r = rock[c] + (pale[c] - rock[c]) * high; col[i * 3 + c] = (low + (r - low) * Math.max(steep, high * 0.7)) * (0.35 + 0.65 * a[6 * m + i]); }
  }
  for (let z = 0, k = 0; z < n - 1; z++) for (let x = 0; x < n - 1; x++) { const i = z * n + x; idx[k++] = i; idx[k++] = i + n; idx[k++] = i + 1; idx[k++] = i + 1; idx[k++] = i + n; idx[k++] = i + n + 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
export async function show(ctx, { air: on = 1, far = 9000, time = 0, big = 1, land: url = null } = {}) {
  ctx.scene.traverse((o) => { if (/^sea$/.test(o.name)) o.visible = false; }); ctx.camera.far = far; ctx.camera.updateProjectionMatrix();
  const root = new THREE.Group(); root.name = 'vista'; ctx.scene.add(root); let g;
  if (url) g = await realLand(url); else {
    const n = 420; g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2);
      const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const f = (t) => Math.sign(t) * (Math.abs(t) * 900 + Math.abs(t) ** 3 * 7100), x = f(p.getX(i)), z = f(p.getZ(i)); p.setXYZ(i, x, land(x, z), z); }
    g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < p.count; i++) { const steep = 1 - N.getY(i), h = p.getY(i); c.setRGB(0.09, 0.115, 0.045).lerp(new THREE.Color(0.2, 0.17, 0.1), noise(p.getX(i) / 90, p.getZ(i) / 90)).lerp(new THREE.Color(0.3, 0.27, 0.24), S(0.12, 0.35, steep)).lerp(new THREE.Color(0.32, 0.3, 0.28), S(500, 800, h)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); root.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x17363d, roughness: 0.22 })); sea.position.y = -1.6; root.add(sea);
  let calls = 0; if (on) { const r = air.build(Object.assign(Object.create(ctx), { map: { env: { sun: ctx.world.sun } } })); root.add(...r.objects); await new Promise((ok) => setTimeout(ok, 1500)); r.finish(root); const old = ctx.world.update.bind(ctx.world); ctx.world.update = (dt, t) => { old(dt, t); r.update(dt); }; r.update(time); calls = r.group.children.map((o) => [o.name, (o.geometry.index.count / 3) * (o.count ?? o.geometry.instanceCount ?? 1)]); window.__air = air; window.__airPart = r; if (big > 1) { const w = r.group.children[0].geometry.attributes.aWing; for (let i = 0; i < w.count; i++) w.setX(i, w.getX(i) * big); w.needsUpdate = true; } }
  return { calls, relief: air.airUniforms.uAirReliefSize.value };
}
