import * as THREE from 'three';
import { AIR_GLSL, airUniforms } from './air.js';
// Trees and shrubs of the wide landscape. Nothing here can be reached, so every plant has a fixed distance from the level:
//   near ring   meshes of leaf cards with round wood, instanced, one draw call per kind, wind in the vertex shader
//   middle      the same plants with a tenth of the triangles
//   far         pictures of the near meshes (8 sides each, whole groves beyond 1 km) that keep normals and openness, so sun and sky light
//               them like the meshes. They face the level, stand still and are sorted far to near once, so they blend with soft outlines.
//   shadows     one soft shadow per plant on the ground
// build(ctx, { land, keep }) -> { objects, update, stats }
// Without `land` the heights and plant cover of terrain.js are used.
//   land.height(x, z)               ground height in metres
//   land.cover(x, z, out)           fills out = { forest, scrub, field, garden }, 0..1: how much of each may stand there
//   keep(x, z, radius) -> boolean   where something may stand (default: not on roofs and pads of the other parts)
// Assets come from tools/vista/trees (see README.md there).
const DIR = 'vista/trees/', BASE = import.meta.env?.BASE_URL ?? '/';

/** trees.bin -> { 'stoneA.near': BufferGeometry, ... }. Positions are -1..1 and have to be scaled by userData.size. */
export function readPlants(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n, out = {};
  for (const [name, m] of Object.entries(head.meshes)) {
    const g = new THREE.BufferGeometry(), v = m.vertices, bytes = buffer.slice(base + m.vertexAt, base + m.vertexAt + v * 24);
    const part = (Type, size, offset) => { const src = new Type(bytes), step = 24 / Type.BYTES_PER_ELEMENT, a = new Type(v * size); for (let i = 0; i < v; i++) for (let k = 0; k < size; k++) a[i * size + k] = src[i * step + offset + k]; return new THREE.BufferAttribute(a, size, true); };
    g.setAttribute('position', part(Int16Array, 4, 0)); g.setAttribute('normal', part(Int8Array, 4, 8)); g.setAttribute('uv', part(Uint16Array, 2, 6)); g.setAttribute('aSky', part(Int8Array, 4, 16)); g.setAttribute('aSway', part(Uint8Array, 4, 20));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer.slice(base + m.indexAt, base + m.indexAt + m.indices * 2)), 1)); g.userData = { size: m.size, min: m.min, max: m.max, triangles: m.indices / 3 }; out[name] = g;
  }
  return out;
}

const shared = { uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.78, 0.62, 1) }, uCube: { value: [0.8, 0.8, 1.2, 0.4, 0.8, 0.8].map((k) => new THREE.Vector3(0.45, 0.55, 0.7).multiplyScalar(k)) } };
const LIGHT = /* glsl */`
uniform vec3 uCube[6];
vec3 skyLight(vec3 n) { vec3 q = n * n; return q.x * (n.x > 0. ? uCube[0] : uCube[1]) + q.y * (n.y > 0. ? uCube[2] : uCube[3]) + q.z * (n.z > 0. ? uCube[4] : uCube[5]); }
// v points to the eye. Leaves scatter light round their edges and glow when the sun stands behind them.
vec3 plantLight(vec3 albedo, vec3 n, vec3 v, float leaf, float sun, float sky) {
  float nl = dot(n, uAirSunDir), front = mix(max(nl, 0.), clamp(nl * .74 + .26, 0., 1.), leaf), back = leaf * clamp(.45 - nl * .55, 0., 1.) * (.12 + .75 * pow(max(-dot(v, uAirSunDir), 0.), 5.));
  float sheen = pow(max(dot(n, normalize(v + uAirSunDir)), 0.), 18.) * (.02 + .03 * leaf);
  return albedo * skyLight(n) * sky + uAirSunColor * sun * (albedo * front + albedo * vec3(1.25, 1.4, .55) * back + sheen);
}`;
// The air is linear in the colour: the vertex shader works out both parts once, the many layers of leaves only multiply and add.
const AIR_VERTEX = /* glsl */`uniform sampler2D uAirRelief; uniform float uAirReliefSize; varying vec3 vAirAdd, vAirMul;
void plantAir(vec3 p) { vec4 g = texture2D(uAirRelief, p.xz / uAirReliefSize + .5); float mist = exp(-max(p.y - g.g, 0.) / uAirMist.y) * g.b; vAirAdd = airApply(vec3(0.), p - cameraPosition, mist); vAirMul = airApply(vec3(1.), p - cameraPosition, mist) - vAirAdd; }
float gustAt(vec2 at, vec2 dir, float time) { return .55 + .45 * sin(dot(at, dir) * .045 - time * .8) + .25 * sin(dot(at, dir.yx) * .11 - time * 1.7); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', OPEN = 'float openSun(float c, float d) { return clamp((c + d - .1) * 1.35, 0., 1.); } float openSky(float c, float up) { return clamp(c * 1.75 + up * .25, .05, 1.); }';

// Near and middle plants. aSky: openness as a linear function of the direction; aSway: limb weight, phase, flutter, wood; aLeaf: tint and phase; aWood: tint.
const plantMaterial = (maps) => new THREE.ShaderMaterial({ name: 'vista plants', side: THREE.DoubleSide, uniforms: { ...airUniforms, ...shared, tLeaf: { value: maps.leaf }, tLeafData: { value: maps.leafData }, tBark: { value: maps.bark }, tBarkNormal: { value: maps.barkNormal } },
  vertexShader: /* glsl */`${AIR_GLSL}${AIR_VERTEX}${OPEN}
attribute vec4 aSky, aSway, aLeaf; attribute vec3 aWood; uniform float uTime; uniform vec3 uWind; varying vec2 vUv; varying vec3 vN, vP, vTint, vLight;
void main() {
  mat3 turn = mat3(instanceMatrix); turn /= length(turn[0]); vec3 base = instanceMatrix[3].xyz, p = (instanceMatrix * vec4(position, 1.)).xyz; float wood = step(.5, aSway.w);
  // Gusts run over the land; the trunk leans with them, limbs swing in their own time, leaves flutter.
  float high = max(p.y - base.y, 0.), gust = gustAt(base.xz, uWind.xy, uTime), limb = sin(uTime * (1.1 + aSway.y) + aSway.y * 40. + aLeaf.w * 9.), swing = aSway.x * aSway.x; vec3 blow = vec3(uWind.x, 0., uWind.y) * uWind.z;
  p += blow * gust * (high * high * .0009 + swing * .09 * (1. + limb * .6)); p.y += swing * limb * .045 * uWind.z;
  p += vec3(sin(uTime * 6.1 + p.x * 3.7 + p.y * 2.3), sin(uTime * 7.3 + p.z * 3.1), sin(uTime * 5.3 + p.x * 2.9)) * .012 * aSway.z * uWind.z * (.4 + gust);
  vec3 open = turn * aSky.xyz * 1.5875; float c0 = aSky.w * 1.5875; vLight = vec3(openSun(c0, dot(open, uAirSunDir)) * airSun(p), openSky(c0, open.y), wood);
  vN = turn * normal; vTint = mix(aLeaf.rgb, aWood, wood); vUv = uv * mix(1., 16., wood); vP = p; plantAir(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragmentShader: /* glsl */`${AIR_GLSL}${LIGHT}
uniform sampler2D tLeaf, tLeafData, tBark, tBarkNormal; varying vec2 vUv; varying vec3 vN, vP, vTint, vLight, vAirAdd, vAirMul;
void main() {
  float wood = step(.5, vLight.z); vec2 sx = dFdx(vUv), sy = dFdy(vUv); vec3 px = dFdx(vP), py = dFdy(vP); vec4 leaf = texture2D(tLeaf, vUv, -1.4), info = texture2D(tLeafData, vUv, -1.), bark = texture2D(tBark, vUv), bump = texture2D(tBarkNormal, vUv);
  float lod = .5 * log2(max(max(dot(sx, sx), dot(sy, sy)) * 4194304., 1.)); if (wood < .5 && leaf.a * (1. + .05 * lod) < .36 + .3 * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * min(lod * .5, 1.)) discard; // a little noise keeps needles bristly where the mipmaps have melted them
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), a = cross(py, n), b = cross(n, px), t = a * sx.x + b * sy.x, s = a * sx.y + b * sy.y; float k = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
  vec2 m = mix(info.xy, bump.xy, wood) * 2. - 1.; n = normalize(t * k * m.x - s * k * m.y + n * max(sqrt(max(1. - dot(m, m), 0.)), .35));
  float inner = mix(info.z, 1., wood); vec3 col = plantLight(mix(leaf.rgb, bark.rgb, wood) * vTint, n, v, info.w * (1. - wood), vLight.x * mix(.25, 1., inner), vLight.y * inner);
  gl_FragColor = vec4(col * vAirMul + vAirAdd, 1.); ${OUT}
}` });

// Pictures. aAt: foot and heading; aRect: width, height, offset of the foot; aCell: corner and size in the atlas (negative width = mirrored); aTint: tint, crowding.
const farMaterial = (maps) => new THREE.ShaderMaterial({ name: 'vista far trees', transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: { ...airUniforms, ...shared, tFar: { value: maps.far }, tFarData: { value: maps.farData }, tFarSky: { value: maps.farSky } },
  vertexShader: /* glsl */`${AIR_GLSL}${AIR_VERTEX}
attribute vec4 aAt, aRect, aCell, aTint; uniform float uTime; uniform vec3 uWind; varying vec2 vUv; varying vec3 vP, vX, vZ, vTint; varying vec4 vMore;
void main() {
  vec2 q = position.xy; vX = vec3(cos(aAt.w), 0., -sin(aAt.w)); vZ = vec3(sin(aAt.w), 0., cos(aAt.w)); // picture axes: right and towards the level
  vec3 p = aAt.xyz + vX * (q.x * aRect.x + aRect.z) + vec3(0., q.y * aRect.y + aRect.w, 0.); p += vec3(uWind.x, 0., uWind.y) * uWind.z * gustAt(aAt.xz, uWind.xy, uTime) * q.y * q.y * min(aRect.y, 14.) * .012;
  float flip = sign(aCell.z); vUv = aCell.xy + vec2((q.x * flip + .5) * abs(aCell.z), (1. - q.y) * aCell.w); vMore = vec4(aTint.w, q.y, flip, airSun(p)); vTint = aTint.rgb; vP = p; plantAir(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragmentShader: /* glsl */`${AIR_GLSL}${LIGHT}${OPEN}
uniform sampler2D tFar, tFarData, tFarSky; varying vec2 vUv; varying vec3 vP, vX, vZ, vTint, vAirAdd, vAirMul; varying vec4 vMore;
void main() {
  vec4 c = texture2D(tFar, vUv), d = texture2D(tFarData, vUv); vec3 o = texture2D(tFarSky, vUv).rgb * 2. - 1.; float alpha = clamp((c.a - .1) * 1.6, 0., 1.); if (alpha < .06) discard;
  vec2 m = d.xy * 2. - 1.; m.x *= vMore.z; o.x *= vMore.z; vec3 n = normalize(vX * m.x + vec3(0., m.y, 0.) + vZ * sqrt(max(1. - dot(m, m), .02))), open = (vX * o.x + vec3(0., o.y, 0.) + vZ * o.z) * 1.2;
  float crowd = mix(1., smoothstep(-.05, .85, vMore.y), vMore.x); // neighbours in a wood take the light from the lower part
  vec3 col = plantLight(c.rgb * vTint, n, normalize(cameraPosition - vP), d.w, openSun(d.z, dot(open, uAirSunDir)) * crowd * vMore.w, openSky(d.z, open.y) * mix(1., crowd, .7));
  gl_FragColor = vec4(col * vAirMul + vAirAdd, alpha); ${OUT}
}` });

// Multiplies the ground with the shade of the plant; the air in front of it keeps its light. aLift: ground height at the four corners.
const shadowMaterial = (maps) => new THREE.ShaderMaterial({ name: 'vista tree shadows', transparent: false /* still blends; drawn between the land and the plants */, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: THREE.DoubleSide, uniforms: { ...airUniforms, tFar: { value: maps.far } },
  vertexShader: /* glsl */`${AIR_GLSL}
attribute vec4 aAt, aRect, aCell, aLift; varying vec2 vUv; varying float vShade, vHigh;
void main() {
  vec2 q = position.xy, d = -normalize(uAirSunDir.xz), s = vec2(-d.y, d.x); float far = (q.y * aRect.y + aRect.w) * length(uAirSunDir.xz) / max(uAirSunDir.y, .2);
  vec3 p = vec3(aAt.x, 0., aAt.z); p.xz += s * (q.x * aRect.x + aRect.z) + d * far; p.y = mix(mix(aLift.x, aLift.y, q.x + .5), mix(aLift.z, aLift.w, q.x + .5), q.y) + .15 + .0015 * length(aAt.xz); vHigh = q.y;
  vUv = aCell.xy + vec2((q.x + .5) * abs(aCell.z), (1. - q.y) * aCell.w); vec3 r = p - cameraPosition; vShade = aAt.w * airSun(p) * dot(airApply(vec3(1.), r, 0.) - airApply(vec3(0.), r, 0.), vec3(.333)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragmentShader: /* glsl */`uniform sampler2D tFar; varying vec2 vUv; varying float vShade, vHigh;
void main() { float a = texture2D(tFar, vUv, 1.2 + 2. * vHigh).a * vShade * (1. - .25 * vHigh); gl_FragColor = vec4(mix(vec3(1.), vec3(.3, .34, .42), a), 1.); }` });

// Light of the sky from six sides, read back once from the environment the rest of the scene uses.
function readCube(renderer, scene) {
  if (!scene.environment) return; const pos = [], nor = [], idx = [], N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  N.forEach((n, i) => { for (const [x, y] of [[i, 0], [i + 1, 0], [i, 1], [i + 1, 1]]) { pos.push(x, y, 0); nor.push(...n); } const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const stage = new THREE.Scene(), m = new THREE.MeshStandardMaterial({ name: 'vista sky probe', roughness: 1, metalness: 0, side: THREE.DoubleSide }), cam = new THREE.OrthographicCamera(0, 6, 1, 0, -1, 1), target = new THREE.WebGLRenderTarget(6, 1, { type: THREE.FloatType, depthBuffer: false }), px = new Float32Array(24);
  stage.environment = scene.environment; stage.environmentIntensity = scene.environmentIntensity; stage.environmentRotation.copy(scene.environmentRotation); stage.add(new THREE.Mesh(g, m));
  const old = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate]; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.render(stage, cam); renderer.readRenderTargetPixels(target, 0, 0, 6, 1, px); renderer.setRenderTarget(old[0]); renderer.shadowMap.autoUpdate = old[1]; target.dispose(); m.dispose(); g.dispose();
  for (let i = 0; i < 6; i++) if (Number.isFinite(px[i * 4])) shared.uCube.value[i].set(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
}

// Tint of leaves (rgb, spread) and wood by kind; the scans keep their own colour structure.
const LOOK = {
  stoneA: { leaf: [1.62, 2.1, 1.35], wood: [0.8, 0.82, 0.84], h: 11.5 }, stoneB: { leaf: [1.55, 2.05, 1.4], wood: [0.8, 0.82, 0.84], h: 10.6 }, coast: { leaf: [1.55, 2, 1.45], wood: [0.72, 0.76, 0.8], h: 9.8 },
  cypressA: { leaf: [1.55, 1.7, 1.35], wood: [0.13, 0.2, 0.1], h: 11 }, cypressB: { leaf: [1.65, 1.8, 1.35], wood: [0.13, 0.2, 0.1], h: 7.6 }, olive: { leaf: [1.75, 2, 1.8], wood: [0.75, 0.8, 0.85], h: 5.2 },
  masticA: { leaf: [0.9, 1, 0.78], wood: [1, 1, 1], h: 2.2 }, masticB: { leaf: [1, 1.02, 0.78], wood: [1, 1, 1], h: 1.35 }, heath: { leaf: [1.8, 1.9, 1.7], wood: [1, 1, 1], h: 0.75 }, grove: { leaf: [1.6, 2.05, 1.35], h: 12 }, mixed: { leaf: [1.55, 2, 1.4], h: 11 },
};
const TIER = { low: 0.4, medium: 0.7, high: 1, ultra: 1.2 };
const RING = { mesh: 75, mid: 175, single: 1000, grove: 3600 };

// Slow value noise for stands and clearings.
const hash = (x, z) => { let h = (x * 374761393 + z * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Hand-set plants round the refinery yard, seen over the walls from the bridge and through the gaps between the sheds: [kind, x, z, size].
const YARD = [['stoneA', -57, 50, 1.12], ['stoneB', -66, 43, 1.05], ['stoneA', -71, 57, 1], ['coast', -55, 62, 1.1], ['stoneA', -58, -47, 1.15], ['stoneB', -67, -38, 1.1], ['coast', -73, -52, 1.15], ['cypressA', -53, -58, 1.1], ['cypressA', -51.5, -61, 0.95], ['stoneA', -12, 58, 1.18], ['stoneB', -1, 62, 1.15], ['cypressA', 12, 53, 1.2], ['cypressA', 15, 53.5, 1.05], ['cypressB', 17.6, 53, 1.2], ['stoneB', 30, 58, 1.2],
  ['stoneA', 8, -58, 1.2], ['stoneB', -4, -62, 1.2], ['coast', 24, -57, 1.2], ['cypressA', 36, -52, 1.15], ['cypressA', 38.6, -53, 1], ['olive', -62, 52, 1], ['olive', -64, -45, 1.1], ['olive', 4, 55, 0.95], ['olive', 27, -62, 1], ['stoneB', -76, 12, 1.2], ['stoneA', -80, -6, 1.15], ['coast', -76, -24, 1.1], ['stoneA', -83, 26, 1.1], ['olive', -74, 3, 1],
  ['masticA', -54, 47, 1.1], ['masticB', -56, 45.5, 1.1], ['masticA', -60, 58, 1.3], ['heath', -53, 45, 1.2], ['masticA', -55, -44, 1.2], ['masticB', -53, -46, 1.2], ['heath', -57, -43, 1.3], ['masticA', 6, -54, 1.3], ['masticB', 9, -53, 1.2], ['masticA', 33, -51, 1.2], ['masticA', -8, 54, 1.2], ['masticB', -5, 53, 1.2], ['masticA', 20, 52, 1.2], ['heath', 23, 51, 1.3]];
// Ground taken by the other parts of the landscape: roofs, sheds, pads.
let PARTS = {}; try { PARTS = import.meta.glob(['./rooftops.footprints.json', './industry.js']); } catch { /* outside Vite (tools) */ }
async function takenGround(blocks = []) {
  const boxes = blocks.map((p) => [p.x, p.z, p.w / 2 + 0.6, p.d / 2 + 0.6, 0]);
  for (const [name, load] of Object.entries(PARTS)) try { const m = await load(), list = m.PADS ?? m.default ?? []; for (const p of Array.isArray(list) ? list : Object.values(list)) if (Number.isFinite(p?.x) && Number.isFinite(p.w)) boxes.push([p.x, p.z, p.w / 2 + 0.6, (p.d ?? p.w) / 2 + 0.6, p.rot ?? 0]); } catch (e) { console.warn('[vista trees] no footprints from', name, e.message); }
  return (x, z, r) => boxes.every(([bx, bz, w, d, a]) => { const c = Math.cos(a), s = Math.sin(a), dx = x - bx, dz = z - bz; return Math.abs(dx * c - dz * s) > w + r || Math.abs(dx * s + dz * c) > d + r; });
}

/** Chooses places. Returns [{ kind, x, y, z, s, d, crowd }], d = distance from the level. */
export function plantLand({ land, keep, bounds, random, amount }) {
  const list = [], cover = { forest: 0, scrub: 0, field: 0, garden: 0 }, gap = (x, z) => Math.hypot(Math.max(bounds.x0 - x, 0, x - bounds.x1), Math.max(bounds.z0 - z, 0, z - bounds.z1));
  // What the eye can see from the level at all: highest angle of the land up to each distance, in 720 directions.
  const DIRS = 720, STEP = 14, STEPS = Math.ceil((RING.grove + 200) / STEP), eye = 9, rise = new Float32Array(DIRS * STEPS); for (let a = 0; a < DIRS; a++) { const c = Math.cos((a / DIRS) * 6.28319), s = Math.sin((a / DIRS) * 6.28319); let top = -9; for (let k = 0; k < STEPS; k++) { rise[a * STEPS + k] = top; const r = (k + 0.5) * STEP; if (r > 90) top = Math.max(top, (land.height(c * r, s * r) - eye) / r); } }
  const seen = (x, y, z, h) => { const r = Math.hypot(x, z), a = Math.round((Math.atan2(z, x) / 6.28319 + 1) * DIRS) % DIRS, k = Math.min(STEPS - 1, Math.max(0, Math.floor(r / STEP) - 2)); return (y + h - eye) / r > rise[a * STEPS + k] - 9 / r - 0.004; };
  const put = (kind, x, z, s, d, crowd) => { const h = LOOK[kind].h * s; if (keep && !keep(x, z, Math.min(6, h * 0.35))) return false; const y = land.height(x, z); if (!Number.isFinite(y) || (d > 200 && !seen(x, y, z, h))) return false; list.push({ kind, x, y, z, s, d, crowd }); return true; };
  const each = (cell, from, to, f) => { const R = to + 60, n = Math.ceil(R / cell); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (i + 0.08 + random() * 0.84) * cell, z = (j + 0.08 + random() * 0.84) * cell, d = gap(x, z); if (d < from || d >= to) continue; land.cover(x, z, cover); f(x, z, d); } };
  const wood = (x, z, d) => { // one tree of a wood: Aleppo pines and evergreen oaks, umbrella pines in stands, wind-bent ones towards the edge
    const n = noise(x / 90 + 40, z / 90), open = 1 - smooth(0.25, 0.8, cover.forest), r = random(); const umbrella = 0.08 + 0.34 * smooth(0.55, 0.8, n), kind = r < umbrella ? 'stoneA' : r < umbrella + 0.3 ? 'olive' : r < umbrella + 0.48 + 0.2 * open ? 'coast' : 'stoneB'; put(kind, x, z, (kind === 'olive' ? 1.15 : 0.88) + random() * 0.38, d, 0.75 * (1 - open)); };
  const bush = (x, z, d) => { const r = random(); put(d > RING.mesh ? 'masticA' : r < 0.36 ? 'masticA' : r < 0.68 ? 'masticB' : 'heath', x, z, d > RING.mesh ? 0.55 + 1.35 * random() ** 1.6 : 0.8 + random() * 0.55, d, 0.15); };
  const forestAt = (x, z, k = 1) => random() < k * cover.forest * smooth(0.12, 0.42, noise(x / 34, z / 34) * 0.55 + cover.forest * 0.45), scrubAt = (x, z, k) => random() < k * cover.scrub * smooth(0.3, 0.62, noise(x / 17 + 9, z / 17));
  for (const [kind, x, z, s] of YARD) put(kind, x, z, s, gap(x, z), 0);
  each(6.4, 5, RING.mid, (x, z, d) => { if (forestAt(x, z, 0.95)) wood(x, z, d); else if (cover.garden > 0.1 && random() < cover.garden * 0.3) put(random() < 0.55 ? 'cypressA' : random() < 0.5 ? 'cypressB' : random() < 0.6 ? 'stoneB' : 'olive', x, z, 0.8 + random() * 0.35, d, 0); else if (random() < cover.scrub * 0.035) put(random() < 0.6 ? 'coast' : 'olive', x, z, 0.75 + random() * 0.35, d, 0); });
  each(2.7, 2, RING.mesh, (x, z, d) => { if (scrubAt(x, z, 0.9) || random() < cover.forest * 0.12) bush(x, z, d); }); each(4.6, RING.mesh, RING.mid, (x, z, d) => { if (scrubAt(x, z, 0.8) || random() < cover.forest * 0.1) bush(x, z, d); });
  each(7.2, RING.mid, RING.single, (x, z, d) => { if (forestAt(x, z, 1)) wood(x, z, d); else if (cover.garden > 0.1 && random() < cover.garden * 0.35) put(random() < 0.62 ? 'cypressA' : random() < 0.6 ? 'stoneB' : 'olive', x, z, 0.85 + random() * 0.35, d, 0); else if (random() < cover.scrub * 0.05) put(random() < 0.5 ? 'coast' : 'olive', x, z, 0.75 + random() * 0.4, d, 0); });
  each(6.2, RING.mid, 620, (x, z, d) => { if (scrubAt(x, z, 0.7 * (1 - smooth(350, 620, d)))) bush(x, z, d); });
  // Olive groves stand in rows, with a cypress here and there along their edge.
  const c = Math.cos(0.4), s = Math.sin(0.4), n = Math.ceil(RING.single / 9); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = i * 8.2 + (random() - 0.5) * 1.2, v = j * 9.5 + (random() - 0.5) * 1.2, x = u * c - v * s, z = u * s + v * c, d = gap(x, z); if (d < 8 || d > RING.single) continue; land.cover(x, z, cover); if (cover.field > 0.4 && noise(x / 130 + 77, z / 130) > 0.52 && random() < 0.86) put('olive', x, z, 0.72 + random() * 0.25, d, 0); }
  each(21, RING.single, RING.grove, (x, z, d) => { const r = random(); if (cover.forest > 0.25 && r < cover.forest * 1.15) put(noise(x / 300, z / 300 + 5) > 0.6 ? 'mixed' : 'grove', x, z, 0.85 + random() * 0.4 + d * 0.00005, d, 0.8); else if (cover.garden > 0.2 && r < cover.garden * 0.4) put('cypressA', x, z, 1 + random() * 0.4, d, 0); else if (cover.scrub > 0.3 && r < cover.scrub * 0.12) put('olive', x, z, 1 + random() * 0.5, d, 0); });
  return amount < 1 ? list.filter((p) => p.d < RING.mid ? random() < 0.4 + 0.6 * amount : random() < amount) : list;
}

export async function build(ctx, { land, keep, places: given } = {}) { // `places` replaces the automatic choice, see plantLand
  if (!land) { const t = await import('./terrain.js'); await t.loadGround(ctx); land = { height: t.heightAt, cover: t.cover }; } keep ??= await takenGround(ctx.map?.layout?.outside?.blocks);
  const { assets } = ctx, layout = ctx.map?.layout, bounds = layout?.bounds ?? { x0: -44, x1: 44, z0: -34, z1: 34 }, random = ctx.map?.random?.(4711) ?? (() => { let s = 4711; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })(), amount = TIER[ctx.tier?.name ?? ctx.settings?.quality] ?? 1;
  const file = async (name, kind) => { const r = await fetch(BASE + DIR + name); if (!r.ok) throw new Error('not found: ' + name); return r[kind](); }, [plants, far] = await Promise.all([file('trees.bin', 'arrayBuffer').then(readPlants), file('far.json', 'json')]);
  const map = (name, srgb = false) => assets.texture(`${DIR}${name}.ktx2`, { srgb }), maps = { leaf: map('leaf', true), leafData: map('leaf-data'), bark: map('bark', true), barkNormal: map('bark-normal'), far: map('far', true), farData: map('far-data'), farSky: map('far-sky') };
  const group = new THREE.Group(), places = given ?? plantLand({ land, keep, bounds, random, amount }), stats = { near: 0, mid: 0, far: 0, shadows: 0, triangles: 0, draws: 0 }; group.name = 'vista trees'; group.userData.air = 'own';
  const add = (mesh, name, triangles, order = 0) => { mesh.name = name; mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; mesh.userData.air = 'own'; mesh.raycast = () => {}; group.add(mesh); stats.triangles += triangles; stats.draws++; };
  const tint = (kind, p) => { const t = LOOK[kind].leaf, v = (0.86 + random() * 0.28) * (p.mesh || LOOK[kind].h > 3 ? 1 : 0.8), w = (random() - 0.5) * 0.16; return [t[0] * v * (1 + w), t[1] * v, t[2] * v * (1 - w)]; };

  // Meshes.
  const meshes = new Map(); for (const p of places) if (p.d < RING.mid && !(p.d >= RING.mesh && !plants[p.kind + '.mid'] && LOOK[p.kind].h > 3)) { const lod = p.d < RING.mesh ? 'near' : 'mid', name = plants[`${p.kind}.${lod}`] ? `${p.kind}.${lod}` : `${p.kind}.near`; p.mesh = true; if (!meshes.has(name)) meshes.set(name, []); meshes.get(name).push(p); stats[lod]++; }
  const material = plantMaterial(maps), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Euler();
  for (const [name, list] of meshes) {
    const g = plants[name], kind = name.split('.')[0], mesh = new THREE.InstancedMesh(g, material, list.length), leaf = new Float32Array(list.length * 4), bark = new Float32Array(list.length * 3), k = g.userData.size;
    list.forEach((p, i) => { turn.set((random() - 0.5) * 0.08, kind === 'coast' ? 2.6 + (random() - 0.5) * 1.4 : random() * 6.283, (random() - 0.5) * 0.08); mesh.setMatrixAt(i, m4.compose(at.set(p.x, p.y - 0.06, p.z), q.setFromEuler(turn), size.setScalar(p.s * k))); leaf.set([...tint(kind, p), random()], i * 4); const b = 0.85 + random() * 0.3; bark.set(LOOK[kind].wood.map((c) => c * b), i * 3); });
    g.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(leaf, 4)); g.setAttribute('aWood', new THREE.InstancedBufferAttribute(bark, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.6); mesh.computeBoundingSphere(); add(mesh, `vista ${name}`, g.userData.triangles * list.length, 7);
  }

  // Pictures, in eight sectors round the level so that those behind the eye are skipped.
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), instanced = (data, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (const [n, a] of Object.entries(data)) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count; return g; };
  const sphere = (g, list) => { const box = new THREE.Box3(); for (const p of list) box.expandByPoint(at.set(p.x, p.y, p.z)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 25; return g; };
  const cellOf = (p) => { const kind = far.cells[p.kind] ? p.kind : p.kind === 'heath' || p.kind === 'masticB' ? 'masticA' : 'stoneB', c = far.cells[kind]; return c[Math.floor(random() * c.length)]; };
  const pictures = places.filter((p) => !p.mesh).sort((a, b) => b.d - a.d), farLook = farMaterial(maps); stats.far = pictures.length;
  for (let s = 0; s < 8; s++) {
    const list = pictures.filter((p) => Math.floor(((Math.atan2(p.z, p.x) / 6.28319 + 1) % 1) * 8) === s), n = list.length; if (!n) continue; const d = { aAt: new Float32Array(n * 4), aRect: new Float32Array(n * 4), aCell: new Float32Array(n * 4), aTint: new Float32Array(n * 4) };
    list.forEach((p, i) => { const c = cellOf(p), flip = random() < 0.5 ? -1 : 1; d.aAt.set([p.x, p.y, p.z, Math.atan2(-p.x, -p.z)], i * 4); d.aRect.set([c.w * p.s, c.h * p.s, (0.5 - c.root[0]) * c.w * p.s * flip, (c.root[1] - 1) * c.h * p.s - 0.15 - p.d * 0.0003], i * 4); d.aCell.set([c.uv[0], c.uv[1], (c.uv[2] - c.uv[0]) * flip, c.uv[3] - c.uv[1]], i * 4); d.aTint.set([...tint(p.kind, p), p.crowd], i * 4); });
    add(new THREE.Mesh(sphere(instanced(d, n), list), farLook), `vista far trees ${s}`, n * 2, 2);
  }

  // Shadows. The sun stands still, so the ground under the four corners is looked up once.
  const sun = airUniforms.uAirSunDir.value.clone(), lamp = ctx.map?.env?.sunDir; if (lamp) sun.copy(lamp).normalize(); const dx = -sun.x / Math.hypot(sun.x, sun.z), dz = -sun.z / Math.hypot(sun.x, sun.z), reach = Math.hypot(sun.x, sun.z) / Math.max(sun.y, 0.2);
  const shaded = places.filter((p) => p.d < 650 && LOOK[p.kind].h * p.s > (p.d < 120 ? 0.5 : 3)), n = shaded.length; if (n) {
    const d = { aAt: new Float32Array(n * 4), aRect: new Float32Array(n * 4), aCell: new Float32Array(n * 4), aLift: new Float32Array(n * 4) };
    shaded.forEach((p, i) => { const c = cellOf(p), k = p.s * (LOOK[p.kind].h / (LOOK[far.cells[p.kind] ? p.kind : 'masticA'].h)), w = c.w * k, h = c.h * k, ox = (0.5 - c.root[0]) * w, oy = (c.root[1] - 1) * h, foot = (a, b) => { const x = p.x - dz * (a * w + ox) + dx * (b * h + oy) * reach, z = p.z + dx * (a * w + ox) + dz * (b * h + oy) * reach; return land.height(x, z); };
      d.aAt.set([p.x, p.y, p.z, 1 - smooth(420, 650, p.d)], i * 4); d.aRect.set([w, h, ox, oy], i * 4); d.aCell.set([c.uv[0], c.uv[1], c.uv[2] - c.uv[0], c.uv[3] - c.uv[1]], i * 4); d.aLift.set([foot(-0.5, 0), foot(0.5, 0), foot(-0.5, 1), foot(0.5, 1)], i * 4); });
    add(new THREE.Mesh(sphere(instanced(d, n), shaded), shadowMaterial(maps)), 'vista tree shadows', n * 2, 5.5); stats.shadows = n;
  }

  let seenSky = null, power = 0, reads = 0; const readSky = () => { const { scene } = ctx, e = scene.environment; if (!e || (reads && (ctx.state === 'playing' || reads > 6 || (e === seenSky && Math.abs(scene.environmentIntensity - power) < 0.02)))) return; seenSky = e; power = scene.environmentIntensity; reads++; try { readCube(ctx.renderer, scene); } catch (err) { console.warn('[vista trees] sky light not readable, a plain one is used', err); } };
  return { objects: [group], stats, places, update(dt) { shared.uTime.value = (shared.uTime.value + dt) % 3600; readSky(); } };
}
