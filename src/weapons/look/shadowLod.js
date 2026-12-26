// Lighter shapes for the shadow maps of the first-person picture: weapon and arms are drawn three times (sun, sky, picture), the two shadow draws do not
// need every screw. A simplified list of triangles is put behind the full one in the same index; onBeforeShadow and onAfterShadow switch the drawn range.
import { BufferAttribute } from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
const LEAST = 2500, SHARE = 0.16, ERROR = 0.0025; // triangles from which it pays, share that stays, largest deviation as a part of the size
const done = new WeakMap(), wired = new WeakSet(), queue = [];
let ready = false; MeshoptSimplifier.ready.then(() => { ready = true; }).catch(() => {});
function shorten(g) {
  const { index } = g, p = g.attributes.position, n = index.count, pos = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { pos[i * 3] = p.getX(i); pos[i * 3 + 1] = p.getY(i); pos[i * 3 + 2] = p.getZ(i); }
  const [few] = MeshoptSimplifier.simplify(new Uint32Array(index.array), pos, 3, Math.floor((n / 3) * SHARE) * 3, ERROR, ['Prune']); if (!few.length || few.length > n * 0.7) return null;
  const all = new index.array.constructor(n + few.length); all.set(index.array); all.set(few, n); g.setIndex(new BufferAttribute(all, 1)); if (g.drawRange.count === Infinity) g.setDrawRange(0, n); return { from: n, count: few.length, start: 0, shown: n };
}
function before(r, o, c, sc, g) { const l = done.get(g); if (l) { l.start = g.drawRange.start; l.shown = g.drawRange.count; g.setDrawRange(l.from, l.count); } }
function after(r, o, c, sc, g) { const l = done.get(g); if (l) g.setDrawRange(l.start, l.shown); }
/** Called for every mesh that throws a shadow in the first-person picture. The work is done later, one shape per call of step(). */
export function lighten(mesh) {
  const g = mesh.geometry; if (wired.has(mesh) || !g?.index || g.groups.length || g.index.count < LEAST * 3 || g.drawRange.count !== Infinity && !done.has(g)) return;
  wired.add(mesh); mesh.onBeforeShadow = before; mesh.onAfterShadow = after; if (!done.has(g)) { done.set(g, null); queue.push(g); }
}
export function step() { if (!ready || !queue.length) return; const g = queue.shift(); try { done.set(g, shorten(g)); } catch (e) { console.warn('[shadow shape]', e); } }
