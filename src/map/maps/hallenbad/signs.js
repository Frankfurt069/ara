// Signs from the picture public/maps/hallenbad/signs.webp (tools/maps/hallenbad/signs.py). signs(ctx) collects plates, .mesh() makes one draw call of them.
import * as THREE from 'three';
import atlas from './surface/signs.json';
const [W, H] = atlas.size, FACE = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };
let material = null, owner = null;
export function signs(ctx) {
  const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    size: (name, scale = 1) => { const [, , w, h, metres] = atlas.cells[name]; return [metres * scale, metres * scale * h / w]; },
    /** middle of the sign, the way it looks; roll turns it a little when a screw is missing */
    put(name, x, y, z, face, { scale = 1, roll = 0, pitch = 0 } = {}) {
      const [px, py, w, h] = atlas.cells[name], [sw, sh] = this.size(name, scale), u0 = (px + 1) / W, u1 = (px + w - 1) / W, v1 = 1 - (py + 1) / H, v0 = 1 - (py + h - 1) / H; m.makeRotationFromEuler(e.set(pitch, FACE[face] ?? face, roll, 'YXZ')).setPosition(x, y, z); n.set(0, 0, 1).transformDirection(m);
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((i - 0.5) * sw, (j - 0.5) * sh, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(i ? u1 : u0, j ? v1 : v0); }
      return this;
    },
    mesh(name) {
      if (owner !== ctx.map.materials) { owner = ctx.map.materials; material = new THREE.MeshStandardMaterial({ map: ctx.assets.texture('maps/hallenbad/signs.webp', { srgb: true, repeat: 1 }), roughness: 0.42, metalness: 0, transparent: false, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); material.name = 'hallenbad signs'; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(g, material); mesh.name = `hallenbad signs ${name}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; return mesh;
    },
  };
}
