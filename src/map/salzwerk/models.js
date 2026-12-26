// Scanned things (Poly Haven, CC0) for the Salzwerk, one instanced mesh per material and 30 m cell. const m = models(ctx); m.put('desk', m.at(x, y, z, turn)); ... return b.done({ objects: await m.objects() }).
// The list with sizes is models.json: origin 'floor' stands on y around its middle, 'wall' has its back in the wall and looks to +z before turning, 'hang' hangs down from y, 'own' as the scan came (see `from`).
import * as THREE from 'three';
import INFO from './models.json';
export { INFO };
const PHONE = new Set(['desk', 'steel_shelf', 'table', 'drum', 'barrel_plastic', 'tyre', 'barrier', 'barrier_low', 'crate_long', 'crate_flat', 'cabinet_electric', 'cabinet_electric_wide', 'sack', 'carton', 'lamp_hall', 'gas_bottle', 'compressor', 'chair_school']); // everything else is left out there
function smaller(t, edge = 256) { const i = t?.image; if (!(i?.width > edge)) return; const c = document.createElement('canvas'); c.width = edge; c.height = Math.round((edge * i.height) / i.width); const g = c.getContext('2d'); if (!g) return; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }
export function models(ctx) {
  const wanted = new Map();
  return {
    /** size of a model in metres: [x, y, z] before turning */
    size: (id) => INFO[id].size, at: (x, y, z, turn = 0, scale = 1, tiltX = 0, tiltZ = 0) => ctx.map.pose(x, y, z, tiltX, turn, tiltZ, scale),
    /** tint: colour that is multiplied in; parent: matrix of a frame (b.at(...).matrix) */
    put(id, matrix, { tint, parent } = {}) { if (!INFO[id]) throw new Error(`no model ${id}`); if (ctx.mobile && !PHONE.has(id)) return this; if (!wanted.has(id)) wanted.set(id, []); wanted.get(id).push([parent ? parent.clone().multiply(matrix) : matrix, tint]); return this; },
    async objects() {
      const out = await Promise.all([...wanted].map(async ([id, list]) => {
        const scene = await ctx.map.model(INFO[id].file); if (!scene) return []; scene.updateMatrixWorld(true); const made = [], [w, h, d] = INFO[id].size, cast = !ctx.mobile && w * h * d > 0.004, cells = new Map();
        for (const e of list) { const p = e[0].elements, k = `${Math.floor(p[12] / 30)}|${Math.floor(p[14] / 30)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }
        scene.traverse((o) => {
          if (!o.isMesh) return; const m = o.material; m.name = `salzwerk ${id}`;
          if (ctx.mobile) { for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { m[k]?.dispose(); m[k] = null; } m.metalness = 0; smaller(m.map); }
          if (m.alphaTest > 0 || (m.transparent && !/glass/i.test(o.name))) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; }
          for (const some of ctx.mobile ? [list] : cells.values()) { const mesh = ctx.map.instanced(o.geometry, m, some.map(([x]) => x.clone().multiply(o.matrixWorld)), { cast }); if (some.some(([, t]) => t !== undefined)) some.forEach(([, t], i) => mesh.setColorAt(i, new THREE.Color(t ?? 0xffffff))); mesh.name = `salzwerk ${id}`; made.push(mesh); }
        }); return made;
      })); return out.flat();
    },
  };
}
