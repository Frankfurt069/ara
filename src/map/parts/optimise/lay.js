// Lays pieces together: corners that are the same become one, the largest pieces come first, so that a shorter draw range leaves out what is too small to be seen from afar.
import * as THREE from 'three';
/** Colours of paint go up to 4 (dark pictures below them): 16 bits hold a quarter of the value, the material multiplies by it. */
export const RANGE = 4;
const F = new Float32Array(1), I = new Int32Array(F.buffer), bits = (v) => { F[0] = v; return I[0]; };
/** Where a mesh's geometry falls into pieces: corners that belong together lie one after the other. list of [from, to] in corners (or indices) */
export function piecesOf(g) {
  const own = g.userData.pieces, n = g.index ? g.index.count : g.attributes.position.count; if (own) { const out = []; let at = 0; for (const k of own) { out.push([at, at + k]); at += k; } if (at === n) return out; } if (g.index) return [[0, n]];
  const p = g.attributes.position.array, out = []; let from = 0; const near = (i, a) => { const s = Math.max(from, i - 24); for (let j = s; j < i; j++) if (p[j * 3] === p[a * 3] && p[j * 3 + 1] === p[a * 3 + 1] && p[j * 3 + 2] === p[a * 3 + 2]) return true; return false; };
  for (let i = 3; i < n; i += 3) if (!near(i, i) && !near(i, i + 1) && !near(i, i + 2)) { out.push([from, i]); from = i; } out.push([from, n]); return out;
}
const box = new Float64Array(6), v = new THREE.Vector3(), M3 = new THREE.Matrix3();
/** middle and size of a piece, matrix applied. The size of a bolt is its width, that of a wire a tenth of its length: about what one sees of it. */
export function measure(g, from, to, matrix) {
  const p = g.attributes.position, x = g.index?.array; box.fill(1e9); box[3] = box[4] = box[5] = -1e9;
  for (let i = from; i < to; i++) { v.fromBufferAttribute(p, x ? x[i] : i); if (matrix) v.applyMatrix4(matrix); if (v.x < box[0]) box[0] = v.x; if (v.y < box[1]) box[1] = v.y; if (v.z < box[2]) box[2] = v.z; if (v.x > box[3]) box[3] = v.x; if (v.y > box[4]) box[4] = v.y; if (v.z > box[5]) box[5] = v.z; }
  const e = [box[3] - box[0], box[4] - box[1], box[5] - box[2]].sort((a, b) => b - a); return { x: (box[0] + box[3]) / 2, y: (box[1] + box[4]) / 2, z: (box[2] + box[5]) / 2, size: Math.hypot(e[1], e[0] * 0.1), low: box[1] };
}
/**
 * pieces: [{ g, from, to, matrix, size, look, tint, extra }], all of one family. Returns a geometry with userData.steps = { size, end }: how many indices belong to pieces of at least that size.
 * folded: colour and pack go into the vertices; uv: false for materials without pictures. extra: further attributes, name -> [items, what to make of the piece's own ones]
 */
export function lay(pieces, { folded = false, uv = true, colored = false, forge = false, bare = false } = {}) {
  const part = folded ? 65535 / RANGE : 65535, half = (x) => Math.max(0, Math.min(65535, Math.round(x * part))), one = (x) => Math.max(0, Math.min(65535, Math.round(x * 65535))); // bare: places only, for shadows
  pieces.sort((a, b) => b.size - a.size); let most = 0; for (const p of pieces) most += p.to - p.from; let n = 0, k = 0; const index = new Uint32Array(most);
  let pos = new Float32Array(most * 3), nor = new Int8Array(most * 4), tex = uv ? new Float32Array(most * 2) : null, col = folded || colored ? new Uint16Array(most * 4) : null, pack = folded ? new Uint8Array(most * 4) : null, paint = forge ? new Uint8Array(most * 8) : null, own = forge ? new Float32Array(most * 7) : null, face = forge ? new Int8Array(most * 4) : null;
  const sizes = [], ends = []; let slots = new Int32Array(1 << 12), stamps = new Int32Array(1 << 12), stamp = 0; const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (const p of pieces) {
    const { g, from, to, matrix, look, tint } = p, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = col ? g.attributes.color : null, A = forge ? g.attributes.aPaint : null, S = g.attributes.aSurf, x = g.index?.array, m = matrix?.elements, flip = m && matrix.determinant() < 0; if (m) M3.getNormalMatrix(matrix); const q = M3.elements;
    let wide = 1 << 12; while (wide < (to - from) * 2) wide <<= 1; if (wide > slots.length) { slots = new Int32Array(wide); stamps = new Int32Array(wide); } stamp++; const mask = wide - 1, base = look?.color, last = look?.pack, strip = look?.strip;
    let cr = 1, cg = 1, cb = 1; if (base) [cr, cg, cb] = base; if (tint) { cr *= tint[0]; cg *= tint[1]; cb *= tint[2]; } const c0 = half(cr), c1 = half(cg), c2 = half(cb), c3 = one(look?.alpha ?? 1);
    for (let i = from; i < to; i++) {
      const s = x ? x[flip ? i - (i % 3) + [0, 2, 1][i % 3] : i] : i; let px = P.getX(s), py = P.getY(s), pz = P.getZ(s), a = N.getX(s), b = N.getY(s), c = N.getZ(s); const ox = px, oy = py, oz = pz, oa = a, ob = b, oc = c;
      if (m) { px = m[0] * ox + m[4] * oy + m[8] * oz + m[12]; py = m[1] * ox + m[5] * oy + m[9] * oz + m[13]; pz = m[2] * ox + m[6] * oy + m[10] * oz + m[14]; a = q[0] * oa + q[3] * ob + q[6] * oc; b = q[1] * oa + q[4] * ob + q[7] * oc; c = q[2] * oa + q[5] * ob + q[8] * oc; }
      const l = Math.hypot(a, b, c); if (l > 1e-6) { a = Math.round((a / l) * 127); b = Math.round((b / l) * 127); c = Math.round((c / l) * 127); } else { a = c = 0; b = 127; } if (bare) { a = c = 0; b = 127; }
      const tu = tex && U ? U.getX(s) : 0, tv = tex && U ? U.getY(s) : 0; let h = Math.imul(bits(px), 0x9e3779b1) ^ Math.imul(bits(py), 0x85ebca6b) ^ Math.imul(bits(pz), 0xc2b2ae35) ^ Math.imul(bits(tu), 0x27d4eb2f) ^ Math.imul(bits(tv), 0x165667b1) ^ Math.imul(a * 65536 + b * 256 + c, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
      let t = h & mask, hit = -1; for (; stamps[t] === stamp; t = (t + 1) & mask) { const j = slots[t]; if (pos[j * 3] === Math.fround(px) && pos[j * 3 + 1] === Math.fround(py) && pos[j * 3 + 2] === Math.fround(pz) && nor[j * 4] === a && nor[j * 4 + 1] === b && nor[j * 4 + 2] === c && (!tex || (tex[j * 2] === Math.fround(tu) && tex[j * 2 + 1] === Math.fround(tv))) && (!C || (col && col[j * 4] === half(cr * C.getX(s)) && col[j * 4 + 1] === half(cg * C.getY(s)))) && (!A || (paint[j * 8] === A.array[s * 4] && paint[j * 8 + 3] === A.array[s * 4 + 3]))) { hit = j; break; } }
      if (hit < 0) {
        hit = n++; stamps[t] = stamp; slots[t] = hit; pos[hit * 3] = px; pos[hit * 3 + 1] = py; pos[hit * 3 + 2] = pz; nor[hit * 4] = a; nor[hit * 4 + 1] = b; nor[hit * 4 + 2] = c; if (tex) { tex[hit * 2] = tu; tex[hit * 2 + 1] = tv; }
        if (strip) { const e = Math.min(strip.n - 1, Math.floor(U.getX(s) * strip.n)) * 4, lin = (k) => { const w = strip.color[e + k] / 255; return w <= 0.04045 ? w / 12.92 : ((w + 0.055) / 1.055) ** 2.4; }; for (let k = 0; k < 3; k++) col[hit * 4 + k] = half(lin(k)); col[hit * 4 + 3] = c3; pack[hit * 4] = strip.orm[e + 1]; pack[hit * 4 + 1] = strip.orm[e + 2]; }
        else { if (col) { if (C) { col[hit * 4] = half(cr * C.getX(s)); col[hit * 4 + 1] = half(cg * C.getY(s)); col[hit * 4 + 2] = half(cb * C.getZ(s)); col[hit * 4 + 3] = one(C.itemSize > 3 ? C.getW(s) : look?.alpha ?? 1); } else { col[hit * 4] = c0; col[hit * 4 + 1] = c1; col[hit * 4 + 2] = c2; col[hit * 4 + 3] = c3; } } if (pack) for (let k = 0; k < 4; k++) pack[hit * 4 + k] = byte(last[k]); }
        if (forge) { for (let k = 0; k < 4; k++) { paint[hit * 8 + k] = A.array[s * 4 + k]; paint[hit * 8 + 4 + k] = S.array[s * 4 + k]; own[hit * 7 + 3 + k] = p.own[k]; } own[hit * 7] = ox; own[hit * 7 + 1] = oy; own[hit * 7 + 2] = oz; face[hit * 4] = Math.round(oa * 127); face[hit * 4 + 1] = Math.round(ob * 127); face[hit * 4 + 2] = Math.round(oc * 127); }
      }
      index[k++] = hit;
    }
    p.start = k - (to - from); p.count = to - from; sizes.push(p.size); ends.push(k);
  }
  const g = new THREE.BufferGeometry(), put = (name, array, items, normal) => g.setAttribute(name, new THREE.BufferAttribute(array.slice(0, n * items), items, normal)); put('position', pos, 3); if (!bare) put('normal', nor, 4, true); if (tex) put('uv', tex, 2);
  if (col) put('color', col, 4, true); if (pack) put('aPack', pack, 4, true);
  if (forge) { const data = new THREE.InterleavedBuffer(paint.slice(0, n * 8), 8), more = new THREE.InterleavedBuffer(own.slice(0, n * 7), 7); g.setAttribute('aPaint', new THREE.InterleavedBufferAttribute(data, 4, 0, true)); g.setAttribute('aSurf', new THREE.InterleavedBufferAttribute(data, 4, 4, true)); g.setAttribute('aO', new THREE.InterleavedBufferAttribute(more, 3, 0)); g.setAttribute('aTint', new THREE.InterleavedBufferAttribute(more, 4, 3)); put('aON', face, 4, true); }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? index : new Uint16Array(index), 1)); g.userData.steps = { sizes: Float32Array.from(sizes), ends: Uint32Array.from(ends) }; g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** The same geometry with shared corners and byte normals; per-instance attributes stay as they are. */
export function weld(g) {
  if (g.index) { if (!g.boundingSphere) g.computeBoundingSphere(); return g; } const list = Object.entries(g.attributes).filter(([, a]) => !a.isInstancedBufferAttribute), n = g.attributes.position.count, words = [], out = {};
  for (const [name, a] of list) { let array = a.array, items = a.itemSize, normal = a.normalized; if (name === 'normal' && array instanceof Float32Array) { const b = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) b[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, array[i * 3 + k])) * 127); array = b; items = 4; normal = true; } out[name] = [array, items, normal]; words.push([new Int32Array(array.buffer, array.byteOffset, array.byteLength >> 2), (items * array.BYTES_PER_ELEMENT) >> 2]); }
  let wide = 1024; while (wide < n * 2) wide <<= 1; const mask = wide - 1, slots = new Int32Array(wide).fill(-1), first = [], index = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let h = 7; for (const [w, k] of words) for (let j = 0; j < k; j++) h = Math.imul(h ^ w[i * k + j], 0x9e3779b1) ^ (h >>> 15); let t = (h ^ (h >>> 13)) & mask; for (; ; t = (t + 1) & mask) { const s = slots[t]; if (s < 0) { slots[t] = first.length; index[i] = first.length; first.push(i); break; } const q = first[s]; if (words.every(([w, k]) => { for (let j = 0; j < k; j++) if (w[i * k + j] !== w[q * k + j]) return false; return true; })) { index[i] = s; break; } } }
  const r = new THREE.BufferGeometry(); for (const [name, [array, items, normal]] of Object.entries(out)) { const b = new array.constructor(first.length * items); first.forEach((q, i) => { for (let k = 0; k < items; k++) b[i * items + k] = array[q * items + k]; }); r.setAttribute(name, new THREE.BufferAttribute(b, items, normal)); } for (const [name, a] of Object.entries(g.attributes)) if (a.isInstancedBufferAttribute) r.setAttribute(name, a);
  r.setIndex(new THREE.BufferAttribute(first.length > 65535 ? index : new Uint16Array(index), 1)); r.computeBoundingBox(); r.computeBoundingSphere(); return r;
}
/** Once a buffer lies on the graphics card its copy in main memory goes. */
export function release(g) { const drop = function () { this.array = null; }; if (g.index) g.index.onUploadCallback = drop; for (const a of Object.values(g.attributes)) if (!a.isInstancedBufferAttribute) (a.isInterleavedBufferAttribute ? a.data : a).onUploadCallback = drop; return g; }
