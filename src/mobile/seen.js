// Takes the triangles out of the level that nobody can ever see on foot: backs of beams, undersides, buried ends. The lists are made by tools/mobile/seen.mjs.
// A mesh that changed since then has another sign and simply stays whole. Runs after the shadow of the level was drawn, because hidden parts still cast shadow.
import * as THREE from 'three';
/** Only plain, closed surfaces. Glass, leaves and nets are never cut and never hide anything. */
export const cuttable = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.userData.static && !Array.isArray(o.material) && !o.material.transparent && !o.material.alphaTest && !o.material.alphaMap && !o.children.length;
export const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** Places of 4 x 4 m, 2.5 m high. */
export const cellOf = (x, y, z) => `${Math.floor(x / 4)},${Math.floor(y / 2.5)},${Math.floor(z / 4)}`;
export function sign(o) { const p = o.geometry.attributes.position.array, n = triangles(o.geometry); let h = n; for (let i = 0; i < p.length; i += 7) h = (Math.imul(h, 31) + Math.round(p[i] * 200)) | 0; return `${o.name}#${n}#${h >>> 0}`; }
export async function cut(root, map) {
  const r = await fetch(`${import.meta.env.BASE_URL}mobile/seen/${map}.json`); if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) return null; const { meshes, order = [], cells = {} } = await r.json(), list = [], byName = new Map(), sum = { before: 0, after: 0, unknown: 0 };
  root.traverse((o) => { if (cuttable(o)) list.push(o); });
  for (const o of list) {
    const g = o.geometry, n = triangles(g), name = sign(o), code = meshes[name]; if (code) byName.set(name, o); sum.before += n; if (code === undefined) { sum.after += n; sum.unknown += n; continue; } if (code === '') { o.visible = false; g.dispose(); continue; }
    const bits = Uint8Array.from(atob(code), (c) => c.charCodeAt(0)), keep = []; for (let i = 0; i < n; i++) if (bits[i >> 3] & (1 << (i & 7))) keep.push(i); sum.after += keep.length; if (keep.length > n * 0.97) continue;
    const next = new THREE.BufferGeometry(); // the corners that are left, in their old order
    if (g.index) { const x = g.index.array, y = new x.constructor(keep.length * 3); keep.forEach((t, k) => { for (let c = 0; c < 3; c++) y[k * 3 + c] = x[t * 3 + c]; }); const to = new Map(); for (let i = 0; i < y.length; i++) { let v = to.get(y[i]); if (v === undefined) to.set(y[i], (v = to.size)); y[i] = v; } next.setIndex(new THREE.BufferAttribute(y, 1)); take(next, g, [...to.keys()]); }
    else take(next, g, keep.flatMap((t) => [t * 3, t * 3 + 1, t * 3 + 2]));
    g.dispose(); next.computeBoundingSphere(); o.geometry = next;
  }
  // Whole meshes behind walls: hidden by place. Layers instead of visible, because the maps use visible themselves.
  const known = order.map((n) => byName.get(n)), bits = new Map(); let last = null;
  sum.update = ({ x, y, z }) => { const key = cellOf(x, y, z); if (key === last) return; last = key; let b = bits.get(key); if (b === undefined) { b = cells[key] ? Uint8Array.from(atob(cells[key]), (c) => c.charCodeAt(0)) : null; bits.set(key, b); } known.forEach((o, i) => { if (o) o.layers.mask = !b || b[i >> 3] & (1 << (i & 7)) ? 1 : 0; }); };
  return sum;
}
function take(to, from, at) { for (const [name, a] of Object.entries(from.attributes)) { if (a.isInterleavedBufferAttribute) { const b = new Float32Array(at.length * a.itemSize); at.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) b[i * a.itemSize + c] = a.getComponent(v, c); }); to.setAttribute(name, new THREE.BufferAttribute(b, a.itemSize)); continue; } const s = a.itemSize, b = new a.array.constructor(at.length * s); for (let i = 0; i < at.length; i++) for (let c = 0; c < s; c++) b[i * s + c] = a.array[at[i] * s + c]; to.setAttribute(name, new THREE.BufferAttribute(b, s, a.normalized)); } }
