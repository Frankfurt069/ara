// Natter 57: finished model, built by tools/weapons/natter57. Nodes and sockets come from the GLB.
// The magazines are clear: they show how many rounds are left. Rounds vanish from the front, the follower moves back and the two springs stretch. The large magazine (parts/gross.glb) has the same nodes.
import * as THREE from 'three';
const WIRE = 0.0005, REACH = 0.0043; // radius of the spring wire; way of the follower behind the last round (metres)
let smoke = null; // clear plastic, lightly smoked. Same shader as the lens of the sights
const shell = () => (smoke ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x2a2018, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.28, envMapIntensity: 2.6, depthWrite: false }), { name: 'natter57 magazine' }));
const cache = new WeakMap();

/** Copy of the rounds geometry whose triangles are sorted by round, the end of each round in the index and its distance from the rear (metres). Case and bullet are loose parts that lie at the same place. */
function sorted(mesh) {
  if (cache.has(mesh.geometry)) return cache.get(mesh.geometry);
  const g = mesh.geometry, idx = g.index.array, pos = g.attributes.position, n = pos.count, up = new Uint32Array(n).map((_, i) => i), at = new Map(), v = new THREE.Vector3(), z = new Float32Array(n), y = new Float32Array(n);
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); const key = `${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)}`; v.applyMatrix4(mesh.matrix); z[i] = -v.z; y[i] = v.y; const j = at.get(key); if (j === undefined) at.set(key, i); else up[top(i)] = top(j); }
  for (let i = 0; i < idx.length; i += 3) { const a = top(idx[i]); up[top(idx[i + 1])] = a; up[top(idx[i + 2])] = a; }
  const loose = new Map(); for (let i = 0; i < idx.length; i += 3) { const a = top(idx[i]); let p = loose.get(a); if (!p) loose.set(a, (p = { lo: 9, hi: -9, y: -9, idx: [] })); for (let c = 0; c < 3; c++) { const k = idx[i + c]; p.lo = Math.min(p.lo, z[k]); p.hi = Math.max(p.hi, z[k]); p.y = Math.max(p.y, y[k]); p.idx.push(k); } }
  const rounds = []; for (const p of loose.values()) { const m = (p.lo + p.hi) / 2, r = rounds.find((q) => Math.abs(q.z - m) < 0.002 && Math.abs(q.y - p.y) < 0.003); if (r) { r.idx.push(p.idx); r.y = Math.max(r.y, p.y); } else rounds.push({ z: m, y: p.y, idx: [p.idx] }); } rounds.sort((a, b) => a.z - b.z || a.y - b.y);
  const geometry = new THREE.BufferGeometry(); for (const k in g.attributes) geometry.setAttribute(k, g.attributes[k]); geometry.setIndex(new THREE.BufferAttribute(new idx.constructor(rounds.flatMap((r) => r.idx.flat())), 1)); geometry.boundingBox = g.boundingBox; geometry.boundingSphere = g.boundingSphere;
  let end = 0; const out = { geometry, ends: [0, ...rounds.map((r) => (end += r.idx.reduce((s, i) => s + i.length, 0)))], place: [rounds[0].z - REACH, ...rounds.map((r) => r.z)] }; cache.set(g, out); return out;
}

/** A clear magazine: show(n) leaves n rounds in it. */
function feed(by) {
  const rounds = by.rounds?.children[0], follower = by.follower, spring = by.mag_spring?.children[0]; if (!rounds?.isMesh || !follower) return null;
  rounds.updateMatrix(); const s = sorted(rounds), full = s.ends.length - 1; rounds.geometry = s.geometry.clone(); const rest = follower.position.z; let coil = null, shown = -1;
  if (spring?.isMesh) {
    spring.updateMatrix(); const g = spring.geometry.clone(), p = g.attributes.position, m = g.attributes.normal, a = new Float32Array(p.count * 3), v = new THREE.Vector3(), base = new Float32Array(p.count), wire = new Float32Array(p.count); let len = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(spring.matrix).toArray(a, i * 3); wire[i] = m.getZ(i) * WIRE; base[i] = v.z - wire[i]; len = Math.max(len, base[i]); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.boundingBox = g.boundingSphere = null; spring.geometry = g; spring.position.set(0, 0, 0); spring.quaternion.identity(); spring.scale.set(1, 1, 1); coil = { g, a, base, wire, len };
  }
  return {
    show(n) {
      n = Math.max(0, Math.min(full, n)); if (n === shown) return; shown = n; rounds.geometry.setDrawRange(0, s.ends[n]); const back = s.place[full] - s.place[n]; follower.position.z = rest + back; if (!coil) return;
      const k = 1 + back / coil.len; for (let i = 0; i < coil.base.length; i++) coil.a[i * 3 + 2] = coil.base[i] * k + coil.wire[i]; coil.g.attributes.position.needsUpdate = true;
    },
    dispose() { rounds.geometry.dispose(); coil?.g.dispose(); },
  };
}
const clear = (o) => { if (!o) return; o.userData.material = 'natter57 magazine'; o.material = shell(); o.renderOrder = 1; };

function create(weapon, ctx) {
  const by = weapon.by, first = weapon.view === 'first', feeds = []; if (!by.rounds || !by.follower) return {}; clear(by.std_magazine_glass); if (first) feeds.push(feed(by));
  // The large magazine arrives later as a child of the socket.
  weapon.sockets.mag.addEventListener('childadded', ({ child }) => { if (child.name !== 'att_gross') return; const own = {}; child.traverse((o) => { if (o.name) own[o.name] ??= o; }); clear(own.housing_glass); const f = first ? feed(own) : null; if (f) feeds.push(f); });
  if (!first) return {};
  return {
    update() { const slots = ctx.weapons?.slots; let n = 99; if (slots) for (let i = 0; i < slots.length; i++) if (slots[i].id === weapon.id) n = slots[i].ammo; for (let i = 0; i < feeds.length; i++) feeds[i]?.show(n); },
    dispose() { for (const f of feeds) f?.dispose(); },
  };
}
export default { model: true, third: true, sets: { main: 4096 },
  view: { hip: [0.118, -0.186, -0.385] }, // a little further away than the default: the turret of the magazine stays in the picture
  create };
