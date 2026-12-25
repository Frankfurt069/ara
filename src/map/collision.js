import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
// Static collision from all parts. Two trees: `shot` for bullets and sight, `move` for bodies.
function tree(colliders) {
  const parts = colliders.map(({ geometry, matrix, surface }) => { const g = geometry.index ? geometry.toNonIndexed() : geometry, a = g.attributes.position; return { a: matrix ? a.clone().applyMatrix4(matrix) : a, surface }; });
  const array = new Float32Array(parts.reduce((n, p) => n + p.a.count * 3, 0)), ends = [], names = []; let o = 0;
  for (const { a, surface } of parts) { for (let i = 0; i < a.count; i++) { array[o++] = a.getX(i); array[o++] = a.getY(i); array[o++] = a.getZ(i); } ends.push(o / 9); names.push(surface); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(array, 3));
  const surfaceOf = (tri) => { let lo = 0, hi = ends.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (ends[m] > tri) hi = m; else lo = m + 1; } return names[lo]; };
  return { bvh: new MeshBVH(geometry, { indirect: true }), surfaceOf, triangles: o / 9 };
}

export function createCollision(colliders, { killY = -8, safe = new THREE.Vector3(0, 1, 14) } = {}) {
  const shot = tree(colliders.filter((c) => c.only !== 'move')), move = tree(colliders.filter((c) => c.only !== 'shot')), ray = new THREE.Ray();
  const seg = new THREE.Line3(), box = new THREE.Box3(), start = new THREE.Vector3(), onTri = new THREE.Vector3(), onSeg = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
  let radius = 0.35, grounded = false, touched = false;

  function cast(t, origin, dir, max) {
    ray.origin.copy(origin); ray.direction.copy(dir); const h = t.bvh.raycastFirst(ray, THREE.DoubleSide, 0, max); if (!h) return null;
    const normal = h.face.normal.clone(), back = normal.dot(dir) > 0; if (back) normal.negate();
    return { point: h.point.clone(), normal, distance: h.distance, surface: t.surfaceOf(h.faceIndex), back };
  }
  const resolve = {
    intersectsBounds: (b) => b.intersectsBox(box),
    intersectsTriangle(tri) {
      const dist = tri.closestPointToSegment(seg, onTri, onSeg); if (dist >= radius) return;
      d.subVectors(onSeg, onTri); if (d.lengthSq() < 1e-10) tri.getNormal(d); d.normalize();
      seg.start.addScaledVector(d, radius - dist); seg.end.addScaledVector(d, radius - dist); if (d.y > 0.6) { grounded = true; up.copy(d); }
    },
  };
  const touch = { intersectsBounds: (b) => !touched && b.intersectsBox(box), intersectsTriangle(tri) { if (tri.closestPointToSegment(seg, onTri, onSeg) < radius) touched = true; return touched; } };
  const place = (pos, height) => { seg.start.set(pos.x, pos.y + radius, pos.z); seg.end.set(pos.x, pos.y + Math.max(height - radius, radius), pos.z); box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(radius); };

  return {
    triangles: { shot: shot.triangles, move: move.triangles },
    raycast: (origin, dir, max = 200) => cast(shot, origin, dir, max),
    // Ground a body can stand on, clips and stair ramps included. `back` is true when the hit is the underside of something solid.
    floor: (point, max = 4) => cast(move, point, down, max),
    // Inside a closed solid the next face above is seen from behind.
    buried: (point) => !!cast(move, point, UP, 2.7)?.back,
    // True when a body of this size fits at the feet position.
    fits(pos, { radius: r = 0.35, height = 1.8 } = {}) { radius = r; touched = false; place(pos, height); move.bvh.shapecast(touch); return !touched; },
    // Moves a capsule through the level. pos is the feet position; pos and vel change in place.
    capsuleMove(pos, vel, dt, { radius: r = 0.35, height = 1.8 } = {}) {
      radius = r; grounded = false; up.set(0, 1, 0); const steps = Math.max(1, Math.ceil(vel.length() * dt / (radius * 0.45)));
      for (let s = 0; s < steps; s++) {
        pos.addScaledVector(vel, dt / steps); place(pos, height); start.copy(seg.start); move.bvh.shapecast(resolve); d.subVectors(seg.start, start);
        if (d.lengthSq() < 1e-10) continue; pos.add(d); d.normalize(); const into = vel.dot(d); if (into >= 0) continue;
        if (grounded && d.y > 0.6) vel.y = Math.max(vel.y, 0); else vel.addScaledVector(d, -into);
      }
      if (pos.y < killY) { pos.copy(safe); vel.set(0, 0, 0); }
      return { pos, vel, grounded, normal: up.clone(), surface: grounded ? cast(move, start.set(pos.x, pos.y + 0.3, pos.z), down, 0.8)?.surface : undefined };
    },
  };
}
