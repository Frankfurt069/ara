// Scanned things (Poly Haven, CC0) for the Salzwerk, one instanced mesh per material and 30 m cell. const m = models(ctx); m.put('desk', m.at(x, y, z, turn)); ... return b.done({ objects: await m.objects() }).
// The list with sizes is models.json: origin 'floor' stands on y around its middle, 'wall' has its back in the wall and looks to +z before turning, 'hang' hangs down from y, 'own' as the scan came (see `from`).
import * as THREE from 'three';
import INFO from './models.json';
import { scan } from './scans.js';
// The open crates have a bottom as thin as paper: 7 mm of air keep it from flickering with the floor.
const THIN = /^crate_plastic$/, raised = (id, m) => (THIN.test(id) ? new THREE.Matrix4().makeTranslation(0, 0.007, 0).multiply(m) : m);
export { INFO };
const PHONE = new Set(['desk', 'steel_shelf', 'table', 'drum', 'barrel_plastic', 'tyre', 'barrier', 'barrier_low', 'crate_long', 'crate_flat', 'cabinet_electric', 'cabinet_electric_wide', 'sack', 'carton', 'lamp_hall', 'gas_bottle', 'compressor', 'chair_school']); // everything else is left out there
const CLOSED = new Set(['metal_rack', 'steel_shelf', 'tool_cart', 'toolbox', 'compressor', 'hand_truck', 'spade', 'crate_army', 'clipboard', 'ladder']); // thin sheets with both faces drawn: seen from one side each, else the back shines through
function smaller(t, edge = 256) { const i = t?.image; if (!(i?.width > edge)) return; const c = document.createElement('canvas'); c.width = edge; c.height = Math.round((edge * i.height) / i.width); const g = c.getContext('2d'); if (!g) return; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }
export function models(ctx) {
  const wanted = new Map();
  return {
    /** size of a model in metres: [x, y, z] before turning */
    size: (id) => INFO[id].size, at: (x, y, z, turn = 0, scale = 1, tiltX = 0, tiltZ = 0) => ctx.map.pose(x, y, z, tiltX, turn, tiltZ, scale),
    /** tint: colour that is multiplied in; parent: matrix of a frame (b.at(...).matrix) */
    put(id, matrix, { tint, parent } = {}) { if (!INFO[id]) throw new Error(`no model ${id}`); if (ctx.mobile && !PHONE.has(id)) return this; if (!wanted.has(id)) wanted.set(id, []); wanted.get(id).push([raised(id, parent ? parent.clone().multiply(matrix) : matrix), tint]); return this; },
    async objects() {
      const out = await Promise.all([...wanted].map(async ([id, list]) => {
        const packed = await scan(ctx, INFO[id].file), scene = packed ? null : await ctx.map.model(INFO[id].file); if (!packed && !scene) return []; const made = [], [w, h, d] = INFO[id].size, cast = !ctx.mobile && w * h * d > 0.004, cells = new Map();
        for (const e of list) { const p = e[0].elements, k = `${Math.floor(p[12] / 30)}|${Math.floor(p[14] / 30)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }
        const lay = (geometry, m, matrix, shadow) => { for (const some of ctx.mobile ? [list] : cells.values()) { const mesh = ctx.map.instanced(geometry, m, some.map(([x]) => (matrix ? x.clone().multiply(matrix) : x)), { cast: shadow }); if (some.some(([, t]) => t !== undefined)) some.forEach(([, t], i) => mesh.setColorAt(i, new THREE.Color(t ?? 0xffffff))); mesh.name = `salzwerk ${id}`; made.push(mesh); } };
        if (packed) { for (const p of packed) lay(p.geometry, p.material, null, cast && p.kind !== 'glass'); return made; } // out of the pack: shared materials, see scans.js
        scene.updateMatrixWorld(true); scene.traverse((o) => {
          if (!o.isMesh) return; const m = o.material; m.name = `salzwerk ${id}`; if (CLOSED.has(id)) m.side = THREE.FrontSide;
          if (ctx.mobile) { for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { m[k]?.dispose(); m[k] = null; } m.metalness = 0; smaller(m.map); }
          if (m.alphaTest > 0 || (m.transparent && !/glass/i.test(o.name))) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; }
          lay(o.geometry, m, o.matrixWorld, cast);
        }); return made;
      })); return out.flat();
    },
  };
}
