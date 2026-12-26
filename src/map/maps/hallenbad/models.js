// Scanned things (Poly Haven, CC0) that stand in the Hallenbad more than once: one instanced mesh per material. put(id, matrix), then await objects().
import * as THREE from 'three';
import { softAlpha } from '../../softAlpha.js';
const SKIP = new Set(['fern_a', 'fern_b', 'grass', 'weed_a', 'weed_b', 'nettle', 'wheelchair_01', 'desk_lamp_arm_01', 'portable_welding_cart', 'bleach_bottle', 'plastic_broom', 'metal_toolbox', 'bench_vice_01', 'medical_box', 'television_02', 'branches', 'hand_truck', 'wooden_bucket_01']); // left out on phones
const FLAT = new Set(['fern_a', 'fern_b', 'grass', 'weed_a', 'weed_b', 'nettle', 'branches', 'bleach_bottle', 'medical_box', 'plastic_crate_02', 'industrial_pastic_container', 'television_02', 'desk_lamp_arm_01', 'bench_vice_01', 'metal_toolbox', 'wooden_bucket_01', 'cement_bag', 'trashbag', 'korean_fire_extinguisher_01', 'lifebuoy', 'plastic_broom', 'cardboard_box_01', 'wooden_ladder', 'portable_welding_cart', 'hand_truck', 'Barrel_01', 'wheelchair_01', 'SchoolChair_01', 'plastic_monobloc_chair_01']); // too small for a shadow of their own
function smaller(t, edge = 512) {
  const i = t?.image; if (!(i?.width > edge)) return; const c = document.createElement('canvas'); c.width = edge; c.height = Math.round(edge * i.height / i.width); const g = c.getContext('2d'); if (!g) return; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true;
}
export function models(ctx) {
  const wanted = new Map(), M = (x, y, z, turn = 0, s = 1, rx = 0, rz = 0) => ctx.map.pose(x, y, z, rx, turn, rz, s);
  return {
    put(id, matrix, parent) { if (ctx.mobile && SKIP.has(id)) return; if (!wanted.has(id)) wanted.set(id, []); wanted.get(id).push(parent ? parent.clone().multiply(matrix) : matrix); }, at: M,
    async objects({ cast = true } = {}) {
      const out = await Promise.all([...wanted].map(async ([id, list]) => {
        const scene = await ctx.map.model(`maps/hallenbad/models/${id}.glb`); if (!scene) return []; scene.updateMatrixWorld(true); const made = [];
        scene.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.name = `hallenbad ${id}`; if (ctx.mobile) for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { m[k]?.dispose(); m[k] = null; if (k === 'metalnessMap') m.metalness = 0; } // phones: colour only and small, that saves 30 MB of graphics memory
        if (ctx.mobile) smaller(m.map);
          if (m.alphaTest > 0 || m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; softAlpha(m, ctx); } const mesh = ctx.map.instanced(o.geometry, m, list.map((x) => x.clone().multiply(o.matrixWorld)), { cast: cast && !ctx.mobile && !FLAT.has(id) }); mesh.name = `hallenbad ${id}`; made.push(mesh); }); return made;
      })); return out.flat();
    },
  };
}
