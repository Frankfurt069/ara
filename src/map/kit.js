import * as THREE from 'three';
import { Builder, pose } from './builder.js';
import { createMaterials } from './materials.js';
// Shared helpers for all parts, reached as ctx.map.
export function createKit(ctx, layout) {
  const quality = ctx.settings?.quality ?? 'high', materials = createMaterials(ctx);
  return {
    quality, materials, pose,
    // ultra loads the 4K sets, high the 2K sets.
    tier: quality === 'ultra' ? '4k' : '2k', tiered: (url2k, url4k) => (quality === 'ultra' && url4k ? url4k : url2k),
    material: (name) => materials.get(name),
    builder: () => new Builder(materials),
    // Repeatable random numbers per part, so every load builds the same place.
    random(seed) { let s = typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) : seed | 0; return (a = 0, b = 1) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (b - a); }; },
    // World matrix of an entry of layout.props: on the ground, turned, raised by its own y.
    place: (item, s = 1) => pose(item.x, layout.groundY(item.x, item.z) + (item.y ?? 0), item.z, 0, item.rot ?? 0, 0, s),
    // A glTF from public/, or null when it is missing, so a part can keep its own fallback.
    async model(url) { try { const g = await ctx.assets.gltf(url); return g?.scene ?? g ?? null; } catch (e) { console.warn(`[map] model ${url}: ${e?.message ?? e}`); return null; } },
    // One draw call for many copies. The bounding sphere is computed so the group can be culled.
    instanced(geometry, material, matrices, { cast = true, receive = true } = {}) { const m = new THREE.InstancedMesh(geometry, material, matrices.length); matrices.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return m; },
  };
}
