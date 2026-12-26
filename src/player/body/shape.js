// Meshes of the player's own body: the soldier without arms, head and shoulders for the eye, a thin whole soldier for the sun only.
import * as THREE from 'three';
const ABOVE = /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|neck|head)/;

/** The small copies for phones store positions as whole numbers and hide the scale in the bind matrices. This brings a part back to metres in the rest pose. */
export function metres(m, rootBone) {
  const root = rootBone.clone(true); let bone = null; root.updateMatrixWorld(true); root.traverse((o) => { if (o.name === m.bones[0]) bone = o; }); if (!bone) return m;
  const fix = new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, m.inverses[0]), back = fix.clone().invert(); if (fix.elements.every((x, i) => Math.abs(x - (i % 5 ? 0 : 1)) < 1e-3)) return m;
  const g = new THREE.BufferGeometry(), P = m.geometry.attributes.position, at = new Float32Array(P.count * 3), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(fix).toArray(at, i * 3);
  for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(m.geometry.index); return { ...m, geometry: g, inverses: m.inverses.map((x) => x.clone().multiply(back)) };
}
/** The part of a skinned geometry below `top` (rest pose, metres) that does not hang on arms or head, cut straight. lid: closes the cut with one plain face. */
export function lower(geometry, bones, top, lid = false) {
  const names = Object.keys(geometry.attributes), src = names.map((n) => geometry.attributes[n]), size = src.map((a) => a.itemSize), out = names.map(() => []), P = geometry.attributes.position, J = geometry.attributes.skinIndex, W = geometry.attributes.skinWeight, I = geometry.index;
  const iN = names.indexOf('normal'), stiff = (n) => n === 'skinIndex' || n === 'skinWeight', off = bones.map((n) => ABOVE.test(n)), arm = new Uint8Array(P.count), made = new Map(), index = [], rim = []; let count = 0;
  for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (off[J.getComponent(i, k)]) w += W.getComponent(i, k); arm[i] = w > 0.35 ? 1 : 0; }
  const vertex = (i) => { let k = made.get(i); if (k === undefined) { made.set(i, (k = count++)); src.forEach((a, n) => { for (let c = 0; c < size[n]; c++) out[n].push(a.getComponent(i, c)); }); } return k; };
  const between = (i, j) => { // new vertex where the edge crosses the height of the cut
    if (i > j) [i, j] = [j, i]; const key = `${i}/${j}`; let k = made.get(key); if (k !== undefined) return k; made.set(key, (k = count++)); rim.push(k); const t = (top - P.getY(i)) / (P.getY(j) - P.getY(i)), near = t < 0.5 ? i : j;
    src.forEach((a, n) => { for (let c = 0; c < size[n]; c++) out[n].push(stiff(names[n]) ? a.getComponent(near, c) : a.getComponent(i, c) * (1 - t) + a.getComponent(j, c) * t); });
    if (iN >= 0) { const o = out[iN], l = Math.max(1e-6, Math.hypot(o[k * 3], o[k * 3 + 1], o[k * 3 + 2])); for (let c = 0; c < 3; c++) o[k * 3 + c] /= l; } return k;
  };
  for (let t = 0; t < I.count; t += 3) {
    const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (arm[v[0]] || arm[v[1]] || arm[v[2]]) continue; const under = v.map((i) => P.getY(i) < top), n = under.filter(Boolean).length; if (!n) continue;
    if (n === 3) { index.push(...v.map(vertex)); continue; } const lone = under.findIndex((u) => u === (n === 1)), a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3], ab = between(a, b), ca = between(c, a);
    if (n === 1) index.push(vertex(a), ab, ca); else index.push(ab, vertex(b), vertex(c), ab, vertex(c), ca);
  }
  if (lid && rim.length > 8) { // outermost points of the cut all around, joined to the middle
    const at = (n, k, c) => out[n][k * size[n] + c], iP = names.indexOf('position'), mid = [0, 0]; for (const k of rim) { mid[0] += at(iP, k, 0) / rim.length; mid[1] += at(iP, k, 2) / rim.length; }
    const ring = []; for (const k of rim) { const x = at(iP, k, 0) - mid[0], z = at(iP, k, 2) - mid[1], b = Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * 36) % 36, d = x * x + z * z; if (!ring[b] || ring[b].d < d) ring[b] = { d, k }; }
    const put = (from, x, z) => { names.forEach((name, n) => { for (let c = 0; c < size[n]; c++) out[n].push(name === 'position' ? [x, top - 0.012, z][c] : name === 'normal' ? [0, 1, 0][c] : at(n, name === 'uv' ? rim[0] : from, c)); }); return count++; };
    const list = ring.filter(Boolean).map(({ k }) => put(k, at(iP, k, 0), at(iP, k, 2))), centre = put(ring.find(Boolean).k, ...mid); list.forEach((k, i) => index.push(k, list[(i + 1) % list.length], centre));
  }
  const g = new THREE.BufferGeometry(); names.forEach((n, i) => { const joint = n === 'skinIndex'; g.setAttribute(n, new THREE.BufferAttribute(joint ? new Uint16Array(out[i]) : new Float32Array(out[i]), size[i])); });
  g.setIndex(index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5); return g;
}

// The camera pass gets an empty range of triangles, the shadow pass the whole mesh (it does not call these two).
const hide = (r, s, c, g) => { g.drawRange.count = -1; }, show = (r, s, c, g) => { g.drawRange.count = Infinity; };
const plain = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); plain.name = 'self shadow';
/** Makes a mesh visible to the sun only. */
export function sunOnly(mesh) { mesh.material = plain; mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.onBeforeRender = hide; mesh.onAfterRender = show; return mesh; }

/** public/models/player/shadow.glb on the bones of the body. */
export async function shadowBody(ctx, bones, model) {
  let src = null; (await ctx.assets.gltf('models/player/shadow.glb')).scene.traverse((o) => { if (o.isSkinnedMesh) src = o; }); if (!src) throw new Error('shadow.glb: no skinned mesh');
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(src.geometry.attributes)) g.setAttribute(k, a); g.setIndex(src.geometry.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2);
  const mesh = new THREE.SkinnedMesh(g, plain); mesh.name = 'self shadow'; model.add(mesh); mesh.bind(new THREE.Skeleton(src.skeleton.bones.map((b) => bones[b.name] ?? bones.pelvis), src.skeleton.boneInverses), new THREE.Matrix4()); return sunOnly(mesh);
}
