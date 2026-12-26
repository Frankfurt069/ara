// Phones: one mesh per material over the whole map keeps the draw calls few, but every bolt at the other end of the yard would be drawn. Here each mesh gets an index that leaves out the pieces
// that are smaller than about two pixels from where the camera stands. It is written anew when the camera has moved, one or two meshes a frame, so no frame has much to do. Any map can use it.
import * as THREE from 'three';
import { measure, piecesOf } from './lay.js';
/** A piece is left out from `REACH` times its size on; things within `NEAR` metres always stay. */
const REACH = 200, NEAR = 4, STEP = 1, JUMP = 6, LEAST = 1500;
export function thrifty(root, ctx) {
  const list = [], at = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0); root.updateMatrixWorld(true);
  root.traverse((o) => {
    const g = o.geometry; if (!o.isMesh || o.isInstancedMesh || !g?.attributes.position || Array.isArray(o.material) || g.groups.length || g.drawRange.count !== Infinity || g.userData.thrifty) return;
    const n = g.index?.count ?? g.attributes.position.count; if (n < LEAST) return; const ranges = piecesOf(g); if (ranges.length < 8) return; g.userData.thrifty = true;
    const k = ranges.length, where = new Float32Array(k * 4), ends = new Uint32Array(k + 1); ranges.forEach(([a, b], i) => { const p = measure(g, a, b, o.matrixWorld); where.set([p.x, p.y, p.z, (p.size * REACH + NEAR) ** 2], i * 4); ends[i + 1] = b; });
    const all = g.index ? g.index.array.slice() : Uint32Array.from({ length: n }, (_, i) => i), index = new THREE.BufferAttribute(g.attributes.position.count > 65535 ? Uint32Array.from(all) : Uint16Array.from(all), 1); index.setUsage(THREE.DynamicDrawUsage); g.setIndex(index); g.setDrawRange(0, n);
    list.push({ g, index, all, where, ends, k, sign: -1, from: new THREE.Vector3(1e9, 0, 0) });
  });
  const write = (e) => {
    e.from.copy(at); const { where: w, ends, all, k } = e, to = e.index.array; let n = 0, sign = 7, open = -1; const keep = (i) => { const x = w[i * 4] - at.x, y = w[i * 4 + 1] - at.y, z = w[i * 4 + 2] - at.z; return x * x + y * y + z * z < w[i * 4 + 3]; };
    for (let i = 0; i < k; i++) if (keep(i)) sign = (Math.imul(sign, 31) + i) | 0; if (sign === e.sign) return; e.sign = sign; // nothing changed: nothing goes to the graphics card
    for (let i = 0; i <= k; i++) { const on = i < k && keep(i); if (on && open < 0) open = i; if (!on && open >= 0) { const a = ends[open], b = ends[i]; for (let j = a; j < b; j++) to[n++] = all[j]; open = -1; } }
    e.g.setDrawRange(0, n); e.index.clearUpdateRanges(); e.index.addUpdateRange(0, Math.max(n, 3)); e.index.needsUpdate = true;
  };
  let next = 0; return () => {
    if (!ctx.camera || !ctx.ready) return; ctx.camera.getWorldPosition(at); if (at.distanceToSquared(last) > JUMP * JUMP) { for (const e of list) write(e); last.copy(at); return; } last.copy(at);
    for (let tries = 0, done = 0; tries < list.length && done < 2; tries++) { next = (next + 1) % list.length; const e = list[next]; if (e.from.distanceToSquared(at) > STEP * STEP) { write(e); done++; } }
  };
}
