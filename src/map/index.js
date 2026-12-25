import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Builder } from './builder.js';
import { buildLevel, SPAWNS } from './level.js';
import { createNav } from './nav.js';
const ZONES = [['Siedehalle', -40, -12, -32, -8], ['Kontor', 14, 38, -32, -14], ['Pumpenhaus', -40, -24, 16, 30], ['Kai', 38, 45, -35, 35], ['Verladestraße', -45, 38, 11, 35]];
export async function create(ctx) {
  const { scene, assets, renderer } = ctx, b = new Builder(assets); buildLevel(b); const boxes = b.boxes, { col, surf } = b.finish(scene), bvh = new MeshBVH(col, { indirect: true });
  const hdr = await assets.hdri('kloppenheim_06_puresky_2k'); hdr.mapping = THREE.EquirectangularReflectionMapping; scene.background = hdr; scene.backgroundIntensity = 0.9; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; pm.dispose(); scene.environmentIntensity = 0.55; scene.fog = new THREE.FogExp2(0xc9b9a4, 0.0045);
  const sun = new THREE.DirectionalLight(0xffd3a0, 4.6), dir = new THREE.Vector3(0.62, 0.52, 0.42).normalize(); sun.position.copy(dir).multiplyScalar(90); sun.castShadow = true; sun.shadow.mapSize.set(ctx.settings.quality === 'low' ? 1024 : 4096, ctx.settings.quality === 'low' ? 1024 : 4096); Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 48, bottom: -48, near: 1, far: 190 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  for (const [x, y, z, c, i] of [[-26, 7, -20, 0xffc890, 60], [24, 2.7, -24, 0xffd9a8, 16], [-32, 3.6, 23, 0xd8f0e4, 24], [24, 6.4, -24, 0xffd9a8, 14]]) { const l = new THREE.PointLight(c, i, 26, 2); l.position.set(x, y, z); scene.add(l); }
  const seaN = assets.texture('textures/Rock058/normal.webp').clone(); seaN.repeat.set(40, 40); const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 700), new THREE.MeshStandardMaterial({ color: 0x1c3a40, roughness: 0.12, metalness: 0.1, normalMap: seaN, normalScale: new THREE.Vector2(0.35, 0.35) })); sea.rotation.x = -Math.PI / 2; sea.position.set(295, -1.6, 0); scene.add(sea);
  const surfaceOf = (tri) => { let lo = 0, hi = surf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; surf[m][0] > tri ? (hi = m) : (lo = m + 1); } return surf[lo][1]; };
  const ray = new THREE.Ray(), T = { seg: new THREE.Line3(), box: new THREE.Box3(), a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), start: new THREE.Vector3() };
  const world = { sun, sunDir: dir, spawns: { player: SPAWNS.player.map(([x, z, yaw]) => ({ pos: new THREE.Vector3(x, 0.05, z), yaw })), enemy: SPAWNS.enemy.map(([x, z]) => ({ pos: new THREE.Vector3(x, 0.05, z), yaw: 0 })) },
    raycast(o, d, max = 200) { ray.origin.copy(o); ray.direction.copy(d); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, max); if (!h) return null; const n = h.face.normal.clone(); if (n.dot(d) > 0) n.negate(); return { point: h.point.clone(), normal: n, distance: h.distance, surface: surfaceOf(h.faceIndex) }; },
    // Capsule against the BVH; pos is the feet position and is changed in place.
    capsuleMove(pos, vel, dt, { radius = 0.35, height = 1.8 } = {}) {
      let grounded = false; const normal = new THREE.Vector3(0, 1, 0), steps = Math.max(1, Math.ceil((vel.length() * dt) / (radius * 0.45)));
      for (let s = 0; s < steps; s++) {
        pos.addScaledVector(vel, dt / steps); T.seg.start.set(pos.x, pos.y + radius, pos.z); T.seg.end.set(pos.x, pos.y + height - radius, pos.z); T.start.copy(T.seg.start); T.box.makeEmpty().expandByPoint(T.seg.start).expandByPoint(T.seg.end).expandByScalar(radius);
        bvh.shapecast({ intersectsBounds: (bx) => bx.intersectsBox(T.box), intersectsTriangle: (tri) => { const dist = tri.closestPointToSegment(T.seg, T.a, T.b); if (dist < radius) { T.d.subVectors(T.b, T.a); if (T.d.lengthSq() < 1e-10) tri.getNormal(T.d); T.d.normalize(); const push = radius - dist; T.seg.start.addScaledVector(T.d, push); T.seg.end.addScaledVector(T.d, push); if (T.d.y > 0.6) { grounded = true; normal.copy(T.d); } } } });
        T.d.subVectors(T.seg.start, T.start); if (T.d.lengthSq() > 1e-10) { pos.add(T.d); T.d.normalize(); const into = vel.dot(T.d); if (into < 0) { if (grounded && T.d.y > 0.6) vel.y = Math.max(vel.y, 0); else vel.addScaledVector(T.d, -into); } }
      }
      if (pos.y < -8) { pos.set(0, 1, 14); vel.set(0, 0, 0); } return { pos, vel, grounded, normal };
    },
    zoneAt(p) { return ZONES.find(([, a, c, d, e]) => p.x > a && p.x < c && p.z > d && p.z < e)?.[0] ?? 'Kristallhof'; }, zones: ZONES,
    update(dt) { seaN.offset.x += dt * 0.006; seaN.offset.y += dt * 0.01; } };
  world.nav = createNav(boxes, world); return world;
}
