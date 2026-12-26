// Natter 57: finished model, built by tools/weapons/natter57. Nodes and sockets come from the GLB.
// The magazine is clear: it shows how many rounds are left. Rounds vanish from the front, the follower moves back and the two springs stretch.
import * as THREE from 'three';
const FULL = 40, HALF = 0.0043, FIRST = 0.033, WIRE = 0.0005; // rounds; distance between neighbours; middle of the next round, measured forward from the pivot of the magazine; radius of the spring wire (metres)
let smoke = null; // clear plastic, lightly smoked. Same shader as the lens of the sights
const shell = () => (smoke ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x2a2018, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.28, envMapIntensity: 2.6, depthWrite: false }), { name: 'natter57 magazine' }));
const cache = new WeakMap();

/** Copy of the rounds geometry whose triangles are sorted by round, and the end of each round in the index. */
function sorted(mesh) {
  if (cache.has(mesh.geometry)) return cache.get(mesh.geometry);
  const g = mesh.geometry, idx = g.index.array, pos = g.attributes.position, n = pos.count, up = new Uint32Array(n).map((_, i) => i), at = new Map(), v = new THREE.Vector3(), z = new Float32Array(n);
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); const key = `${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)}`; z[i] = -v.applyMatrix4(mesh.matrix).z; const j = at.get(key); if (j === undefined) at.set(key, i); else up[top(i)] = top(j); }
  for (let i = 0; i < idx.length; i += 3) { const a = top(idx[i]); up[top(idx[i + 1])] = a; up[top(idx[i + 2])] = a; }
  const lo = new Map(), hi = new Map(); for (let i = 0; i < n; i++) { const a = top(i); lo.set(a, Math.min(lo.get(a) ?? 9, z[i])); hi.set(a, Math.max(hi.get(a) ?? -9, z[i])); }
  const lists = Array.from({ length: FULL }, () => []); for (let i = 0; i < idx.length; i += 3) { const a = top(idx[i]), k = Math.round(((lo.get(a) + hi.get(a)) / 2 - FIRST) / HALF); lists[Math.min(FULL - 1, Math.max(0, k))].push(idx[i], idx[i + 1], idx[i + 2]); }
  const geometry = new THREE.BufferGeometry(); for (const k in g.attributes) geometry.setAttribute(k, g.attributes[k]); geometry.setIndex(new THREE.BufferAttribute(new idx.constructor(lists.flat()), 1)); geometry.boundingBox = g.boundingBox; geometry.boundingSphere = g.boundingSphere;
  let end = 0; const out = { geometry, ends: [0, ...lists.map((l) => (end += l.length))] }; cache.set(g, out); return out;
}

function create(weapon, ctx) {
  const by = weapon.by, rounds = by.rounds?.children[0], follower = by.follower, spring = by.mag_spring?.children[0], glass = by.std_magazine_glass; if (!rounds?.isMesh || !follower) return {};
  if (glass) { glass.userData.material = 'natter57 magazine'; glass.material = shell(); glass.renderOrder = 1; }
  if (weapon.view !== 'first') return {};
  rounds.updateMatrix(); const s = sorted(rounds); rounds.geometry = s.geometry.clone(); const rest = follower.position.z; let coil = null, shown = -1;
  if (spring?.isMesh) {
    spring.updateMatrix(); const g = spring.geometry.clone(), p = g.attributes.position, m = g.attributes.normal, a = new Float32Array(p.count * 3), v = new THREE.Vector3(), base = new Float32Array(p.count), wire = new Float32Array(p.count); let len = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(spring.matrix).toArray(a, i * 3); wire[i] = m.getZ(i) * WIRE; base[i] = v.z - wire[i]; len = Math.max(len, base[i]); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.boundingBox = g.boundingSphere = null; spring.geometry = g; spring.position.set(0, 0, 0); spring.quaternion.identity(); spring.scale.set(1, 1, 1); coil = { g, a, base, wire, len };
  }
  function show(n) {
    shown = n; rounds.geometry.setDrawRange(0, s.ends[n]); const back = (FULL - n) * HALF; follower.position.z = rest + back; if (!coil) return;
    const k = 1 + back / coil.len; for (let i = 0; i < coil.base.length; i++) coil.a[i * 3 + 2] = coil.base[i] * k + coil.wire[i]; coil.g.attributes.position.needsUpdate = true;
  }
  return {
    update() { const slots = ctx.weapons?.slots; let n = FULL; if (slots) for (let i = 0; i < slots.length; i++) if (slots[i].id === weapon.id) n = slots[i].ammo; n = Math.max(0, Math.min(FULL, n)); if (n !== shown) show(n); },
    dispose() { rounds.geometry.dispose(); coil?.g.dispose(); },
  };
}
export default { model: true, third: true, sets: { main: 4096 },
  view: { hip: [0.118, -0.186, -0.385] }, // a little further away than the default: the turret of the magazine stays in the picture
  create };
