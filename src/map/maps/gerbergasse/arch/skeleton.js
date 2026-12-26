// The solid form of the map comes from the plain boxes of base/: what stops a body or a bullet does not change when the picture does, and the tests of the layout stay true.
// This context builds a base part without its picture, only its collision.
import * as THREE from 'three';
import { Builder } from '../../../builder.js';
class Bones extends Builder {
  add(mat, geo, { collide = true, matrix, surface, only } = {}) { if (collide) this.collider(geo.clone(), surface ?? this.materials.surface(mat), { only, matrix }); return { setAttribute() {}, attributes: { position: { count: 0 } } }; }
  box(mat, x, y, z, w, h, d, { rotY = 0, rotX = 0, rotZ = 0, matrix, collide = true, surface, only } = {}) { if (!collide) return; const g = new THREE.BoxGeometry(w, h, d); g.rotateZ(rotZ).rotateX(rotX).rotateY(rotY).translate(x, y + h / 2, z); if (matrix) g.applyMatrix4(matrix); this.collider(g, surface ?? this.materials.surface(mat), { only }); }
}
export async function bones(ctx, L, build) { const map = Object.create(ctx.map, { builder: { value: () => new Bones(ctx.map.materials) } }), r = await build(Object.create(ctx, { map: { value: map } }), L); return r.colliders; }
