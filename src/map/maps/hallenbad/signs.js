// Signs and prints from one picture (tools/maps/hallenbad/signs.py, signs.mjs): KTX2 on computers, a small WebP on phones. signs(ctx) collects plates, `await .mesh()` makes one draw call of the plates and one of the prints (soft edges).
import * as THREE from 'three';
import { ktx2Loader } from '../../../core/compressed.js';
import atlas from './surface/signs.json';
const [W, H] = atlas.size, FACE = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };
let material = null, owner = null; const INK = /^(tilebox|bagprint|foam)/; // only ink, no plate
export function signs(ctx) {
  const plates = [[], [], []], prints = [[], [], []], v = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    size: (name, scale = 1) => { const [, , w, h, metres] = atlas.cells[name]; return [metres * scale, metres * scale * h / w]; },
    /** middle of the sign, the way it looks; roll turns it a little when a screw is missing */
    put(name, x, y, z, face, { scale = 1, roll = 0, pitch = 0 } = {}) {
      const [pos, nor, uv] = INK.test(name) ? prints : plates, [px, py, w, h] = atlas.cells[name], [sw, sh] = this.size(name, scale), u0 = (px + 1) / W, u1 = (px + w - 1) / W, v1 = 1 - (py + 1) / H, v0 = 1 - (py + h - 1) / H; m.makeRotationFromEuler(e.set(pitch, FACE[face] ?? face, roll, 'YXZ')).setPosition(x, y, z); n.set(0, 0, 1).transformDirection(m);
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - 0.5) * sw, (j - 0.5) * sh, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(i ? u1 : u0, j ? v1 : v0); }
      return this;
    },
    /** Print on something that is not flat: at(u, v) gives the place of a point of the picture, u to the right and v up, 0 to 1 */
    drape(name, at, nu = 8, nv = 4) {
      const [pos, nor, uv] = INK.test(name) ? prints : plates, [px, py, w, h] = atlas.cells[name], a = new THREE.Vector3(), c = new THREE.Vector3(), e = 0.02, t = [px / W, 1 - (py + h) / H, w / W, h / H];
      const point = (i, j) => { const u = i / nu, q = j / nv; v.set(...at(u, q)); a.set(...at(u + e, q)).sub(v); c.set(...at(u, q + e)).sub(v); a.cross(c).divideScalar(Math.max(a.length(), 1e-9)); pos.push(v.x, v.y, v.z); nor.push(a.x, a.y, a.z); uv.push(t[0] + u * t[2], t[1] + q * t[3]); };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [k, l] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) point(i + k, j + l);
      return this;
    },
    async mesh(name) {
      if (owner !== ctx.map.materials) { owner = ctx.map.materials; material = load(ctx); }
      const [solid, ink] = await material;
      return [[plates, solid, 'signs'], [prints, ink, 'prints']].filter(([l]) => l[0].length).map(([[pos, nor, uv], m, what]) => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const mesh = new THREE.Mesh(g, m); mesh.name = `hallenbad ${what} ${name}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; return mesh;
      });
    },
  };
}
async function load(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0, transparent: false, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), small = () => ctx.assets.texture('maps/hallenbad/signs.webp', { srgb: true, repeat: 1 }); m.name = 'hallenbad signs';
  if (ctx.mobile || !ctx.renderer) m.map = small(); else try { const t = await ktx2Loader(ctx.renderer).loadAsync(`${import.meta.env?.BASE_URL ?? '/'}maps/hallenbad/signs.2k.ktx2`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.name = 'hallenbad signs'; m.map = t; } catch (e) { console.warn('[hallenbad signs]', e?.message ?? e); m.map = small(); }
  const ink = m.clone(); ink.name = 'hallenbad prints'; Object.assign(ink, { transparent: true, alphaTest: 0, depthWrite: false, opacity: 0.86, roughness: 0.8 }); return [m, ink];
}
