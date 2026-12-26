import * as THREE from 'three';
// Soft dark spots under soldiers instead of a moving shadow map: one draw call for all of them.
const SMALL = /^(kimme|punkt|schraeg|laser|licht)(:|$)/, MAX = 16, M = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0), FROM = new THREE.Vector3();
export function createBlobs(ctx) {
  const n = 64, data = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2), a = Math.max(0, 1 - r); data[(y * n + x) * 4 + 3] = 255 * a * a * (3 - 2 * a) * 0.72; }
  const map = new THREE.DataTexture(data, n, n); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name: 'phone soldier shadow', map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }), MAX);
  mesh.name = 'phone soldier shadows'; mesh.frustumCulled = false; mesh.count = 0; ctx.scene.add(mesh); const ground = new WeakMap(); let turn = 0; const slim = new WeakMap(); // the sights on a soldier's weapon are a few pixels large but cost as much as the weapon
  return { mesh, update() {
    const list = ctx.characters?.active ?? []; let c = 0; turn++;
    for (let i = 0; i < list.length && c < MAX; i++) { const p = list[i].root.position; if ((turn + i * 7) % 40 === 0 || !slim.has(list[i])) { slim.set(list[i], true); list[i].root.traverse((o) => { if (SMALL.test(o.name)) o.visible = false; }); } let y = ground.get(list[i]); if (y === undefined || (turn + i) % 6 === 0) { const h = ctx.world?.raycast?.(FROM.set(p.x, p.y + 0.6, p.z), DOWN, 4); y = h ? h.point.y : p.y; ground.set(list[i], y); } M.makeTranslation(p.x, y + 0.025, p.z); mesh.setMatrixAt(c++, M); }
    mesh.count = c; mesh.visible = c > 0; if (c) mesh.instanceMatrix.needsUpdate = true;
  } };
}
