// Vehicles of the Salzwerk: the works lorry with one side let down, the fork-lift that was left beside its load, the covered goods wagon on the quay siding. Built in props/, placed by layout.js; own collision that follows what one sees.
import * as THREE from 'three';
import { twice, yard, marks } from './props/forge.js';
import { truck, PLATES, DOORS } from './props/truck.js';
import { forklift, TEXT } from './props/forklift.js';
import { wagon, BODY, LABEL, NUMBER } from './props/wagon.js';
const NAME = 'props_vehicles', T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export async function build(ctx, L) {
  const kit = ctx.map, b = kit.builder(), y = yard(ctx, NAME), t = marks(ctx, NAME), put = (kind, f) => L.propsOf(NAME, kind).forEach((p) => f(kit.place(p)));
  const solid = (matrix, x0, x1, y0, y1, z0, z1, surface = 'metal') => b.collider(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), surface, { matrix });
  const wheel = (matrix, x, z, r, w) => b.collider(new THREE.CylinderGeometry(r, r, w, 18).rotateX(Math.PI / 2).translate(x, r, z), 'fabric', { matrix });
  put('truck', (at) => {
    const box = (...a) => solid(at, ...a); y.put(twice(ctx, 'truck', truck), [{ matrix: at, tint: 0x2c625d, wear: 0.5 }], { at: 14 });
    for (const [m, s] of PLATES) t.put(s, at.clone().multiply(m), { height: 0.075, style: 'paint', color: 0x111111 }); DOORS.forEach((m) => t.put('SALZWERK', at.clone().multiply(m), { height: 0.09, color: 0xd8d3c4 }));
    box(-3.9, 3.7, 0.5, 0.94, -0.44, 0.44); box(-4.02, 1.74, 0.95, 1.124, -1.2, 1.2, 'wood'); box(-3.95, 1.68, 1.124, 1.57, 1.16, 1.215); box(-4.02, -3.97, 1.124, 1.57, -1.2, 1.2); box(1.68, 1.74, 1.124, 1.74, -1.2, 1.2); box(1.68, 1.74, 1.74, 2.24, -1.2, 1.2); box(-3.95, 1.68, 0.69, 1.09, -1.24, -1.2);
    box(2.0, 4.0, 0.62, 1.66, -1.15, 1.15); box(2.05, 3.88, 2.46, 2.77, -1.06, 1.06); box(2.0, 2.78, 1.66, 2.5, 1.06, 1.14); box(2.0, 2.78, 1.66, 2.5, -1.14, -1.06); for (const s of [-1, 1]) { box(2.0, 2.06, 1.66, 2.5, s > 0 ? 0.52 : -1.1, s > 0 ? 1.1 : -0.52); box(3.66, 3.94, 1.66, 2.5, s > 0 ? 1.0 : -1.1, s > 0 ? 1.1 : -1.0); box(2.78, 3.66, 1.68, 2.46, s > 0 ? 1.085 : -1.1, s > 0 ? 1.1 : -1.085, 'glass'); } box(3.92, 3.94, 1.68, 2.46, -1.0, 1.0, 'glass'); box(2.02, 2.035, 1.68, 2.46, -0.52, 0.52, 'glass'); box(2.4, 2.6, 1.6, 2.0, 0.36, 0.84, 'fabric'); box(2.4, 2.6, 1.6, 2.0, -0.88, -0.24, 'fabric'); // through the panes one can see and shoot, not through the seats
    box(3.8, 4.03, 0.44, 0.77, -1.17, 1.17); box(0.55, 1.53, 0.38, 0.86, -1.07, -0.59); box(0.64, 1.26, 0.46, 0.82, 0.55, 1.05); for (const s of [-1, 1]) { wheel(at, 2.74, s * 1.0, 0.48, 0.27); wheel(at, -1.95, s * 0.9, 0.48, 0.53); }
  });
  put('forklift', (at) => {
    const box = (...a) => solid(at, ...a); y.put(twice(ctx, 'forklift', forklift), [{ matrix: at, tint: 0xa8752c, wear: 0.75 }], { at: 12 });
    for (const [a, c] of TEXT) { t.put('2,5 t', at.clone().multiply(c), { height: 0.07, color: 0x17150f }); t.put('SW 03', at.clone().multiply(a), { height: 0.05, color: 0x17150f }); }
    box(-1.42, -0.62, 0.22, 1.0, -0.54, 0.54); box(-0.73, -0.11, 0.24, 0.95, -0.46, 0.46); box(-0.11, 0.46, 0.24, 0.44, -0.52, 0.52); box(0.35, 0.46, 0.44, 1.05, -0.43, 0.43); box(-0.66, -0.5, 0.95, 1.46, -0.23, 0.23, 'fabric'); box(-1.27, -0.97, 1.0, 1.3, -0.36, 0.36); box(-0.88, 0.14, 2.08, 2.15, -0.46, 0.46);
    for (const s of [-1, 1]) { const z = s * 0.31; box(0.52, 0.7, 0.08, 2.1, z - 0.05, z + 0.05); box(0.73, 1.57, 0.02, 0.06, s * 0.24 - 0.055, s * 0.24 + 0.055); wheel(at, 0.12, s * 0.52, 0.33, 0.21); wheel(at, -0.98, s * 0.47, 0.265, 0.16); } box(0.66, 0.77, 0.1, 0.6, -0.47, 0.47); // the guard above is open: seven bars, nobody hides behind them
  });
  put('wagon', (at) => {
    const box = (...a) => solid(at, ...a), { x: X, z: Z, y0, y1, ajar } = BODY; y.put(twice(ctx, 'wagon', wagon), [{ matrix: at, tint: 0x5b3a2c, wear: 0.8 }], { at: 13 });
    LABEL.forEach((m, i) => { const q = at.clone().multiply(m); t.put('SZW 21 07 448-3', q, { height: 0.06, style: 'paint', color: 0xd9d4c5 }); t.put('LADEGEW. 20,5 t   EIGENGEW. 11,2 t', q.clone().multiply(T(0, -0.1, 0)), { height: 0.026, style: 'paint', color: 0xd9d4c5 }); t.put('NUR FÜR SALZ · TROCKEN HALTEN', q.clone().multiply(T(0, -0.16, 0)), { height: 0.026, style: 'paint', color: 0xd9d4c5 }); t.put('UNTERS. 11.88', q.clone().multiply(T(0, -0.22, 0)), { height: 0.026, style: 'paint', color: 0xc9a04a }); });
    NUMBER.forEach((m) => t.put('448', at.clone().multiply(m), { height: 0.2, color: 0xd2ccbb }));
    box(-X, X, 0.93, 1.21, -1.25, 1.25); box(-X, X, y0, y1 + 0.16, -Z + 0.02, Z - 0.12, 'wood'); for (const [a, c] of [[-X, BODY.door[0]], [BODY.door[0] + ajar, X]]) box(a, c, y0, y1, Z - 0.12, Z - 0.02, 'wood'); box(BODY.door[0] - 0.05 + ajar, BODY.door[1] + 0.05 + ajar, y0, y1, Z - 0.02, Z + 0.06, 'wood'); box(BODY.door[0] - 0.05, BODY.door[1] + 0.05, y0, y1, -Z - 0.06, -Z + 0.02, 'wood'); box(-X - 0.06, X + 0.06, y1 + 0.03, y1 + 0.2, -Z - 0.08, Z + 0.08); box(-X, X, y1 + 0.2, y1 + 0.32, -0.8, 0.8);
    for (const e of [-1, 1]) for (const s of [-1, 1]) { b.collider(new THREE.CylinderGeometry(0.17, 0.12, 0.46, 12).rotateZ(-e * Math.PI / 2).translate(e * (X + 0.25), 1.07, s * 0.875), 'metal', { matrix: at }); wheel(at, e * 2.35, s * 0.72, 0.46, 0.16); box(e * 2.35 - 0.2, e * 2.35 + 0.2, 0.34, 0.8, s > 0 ? 0.92 : -1.12, s > 0 ? 1.12 : -0.92); }
  });
  return { objects: [...y.objects(), t.mesh()].filter(Boolean), colliders: b.result().colliders, update: y.update };
}
