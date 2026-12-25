import * as THREE from 'three';
import { applyAir, AIR_GLSL, airUniforms } from './air.js';
// Industry around the bay: power and evaporation plant with steam, container mole, loading jetty with tanks, coast bridge with
// traffic, power lines over the hills, ships at anchor and boats on their way. Models: tools/vista/industry (own work).
//
//   build(ctx) -> { objects, update(dt), dispose }    everything stands in world space, nothing collides
//   PADS                                              level ground the sites want: { x, z, w, d, rot, y } in metres, for the terrain
//
// 17 draw calls, about 225,000 triangles. Solids share one shader (weathering from one 1K texture, baked occlusion in the vertices), one small sun shadow
// per site is drawn a single time while loading. Rods, rails and cables are flat strips that turn to the camera and never get thinner
// than a pixel: they fade instead, so lattice masts stay calm at any distance.
const SEA = -1.6, PORT_ROT = -0.2426;
const SITES = {
  plant: { x: -35, y: 13, z: -200, rot: 0 }, port: { x: 305, y: 1.9, z: -350, rot: PORT_ROT }, tankfarm: { x: -14, y: 1.6, z: 150, rot: 0 }, jetty: { x: 38, y: 3.1, z: 168, rot: -0.06 }, bridge: { x: 1890, y: SEA, z: 668, rot: -Math.PI / 2 }, loader: { x: 450, y: SEA, z: -20, rot: -Math.PI / 2 },
};
export const PADS = [{ x: -51, z: -206, w: 192, d: 112, rot: 0, y: 12.9 }, { x: -18, z: 160, w: 84, d: 120, rot: 0, y: 1.5 }, { x: 108, z: -400, w: 40, d: 26, rot: PORT_ROT, y: 1.8 }];
// Ships: model, x, z, heading (0 = bow to the east, turning left), sinking below the painted waterline.
const SHIPS = [['bulker', 472.5, 14, -Math.PI / 2, 1.2], ['tanker', 252, 181, Math.PI / 2 - 0.06, 0], ['feeder', 327, -291, PORT_ROT + Math.PI, 0.3], ['feeder', 1330, 470, 0.5, 0], ['tanker', 1180, 760, 2.9, 1.5], ['bulker', 3300, 1500, 2.8, 0], ['tanker', 4300, 900, 0.35, 0], ['feeder', 905, 262, 2.62, 0.6], ['ferry', 990, -262, 0.2, 0], ['trawler', 70, -150, 1.2, 0], ['trawler', 82, -163, 1.35, 0]];
const BUOYS = [[210, 30], [330, -120], [385, 100], [690, -170], [1120, 300], [150, 96]];
// Power lines: [model, x, z, ground, y-turn]. Heights are used until the terrain answers.
const LINES = [
  [['pylonBig', 74, -300, 15], ['pylonBig', 640, -640, 38], ['pylon', 790, -700, 74], ['pylon', 960, -775, 92], ['pylon', 1130, -790, 170], ['pylon', 1320, -770, 290]],
  [['pylon', -140, -262, 32], ['pylon', -205, -120, 16], ['pylon', -222, 45, 25], ['pylon', -190, 205, 21], ['pylon', -88, 300, 11], ['pylon', 4, 262, 5]],
  [['pylon', -150, -258, 33], ['pylon', -300, -330, 65], ['pylon', -430, -390, 110], ['pylon', -600, -420, 209], ['pylon', -760, -520, 150]],
];
const CARS = [0xc9c9c4, 0x23272b, 0x7a1f1b, 0x24405e, 0x9aa1a4, 0xe4e1d8, 0x3f4a3c, 0xb98a3c], CABS = [0xd8d4c8, 0x8f3526, 0x2d5674, 0x3f6b58, 0xc98d35, 0x3b4042];

// ---- shaders
const BONES = 20, uTime = { value: 0 }, uPixel = { value: 0.0015 }, uBone = { value: Array.from({ length: BONES }, () => new THREE.Vector4(0, 0, 0, 0)) }, uWeather = { value: null };
const MOVE = `
#ifdef MOVER
attribute float aBone; uniform vec4 uBone[${BONES}]; vec4 bone() { return uBone[int(aBone + .5)]; } vec3 turn(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
#endif
`;
// Passing cloud shadows dim the industry less than the hills, otherwise the whole port can lie flat and grey for minutes.
const KEEP = '{ float cloud = airSun(cameraPosition + vAirRay), keep = mix(cloud, 1., .65) / max(cloud, .1); reflectedLight.directDiffuse *= keep; reflectedLight.directSpecular *= keep; }';
function solid(name, { shadow, mover, vehicle } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, color: 0xffffff }); m.name = `vista industry ${name}`; m.defines = { ...m.defines, ...(shadow && { SITE_SHADOW: '' }), ...(mover && { MOVER: '' }), ...(vehicle && { VEHICLE: '' }) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWeather, uBone, uTime, ...(shadow && { uSiteMap: { value: shadow.texture }, uSiteMatrix: { value: shadow.matrix } }) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aTint, aMat; attribute vec2 aUv; varying vec4 vTint, vMat; varying vec2 vMetre; varying vec3 vPlace, vFace;
#ifdef VEHICLE
attribute vec3 aPaint;
#endif${MOVE}`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal;
#ifdef MOVER
objectNormal = turn(objectNormal, bone().w);
#endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
#ifdef MOVER
transformed = turn(transformed, bone().w) + bone().xyz;
#endif
vTint = vec4(aTint.rgb * aTint.rgb, aTint.a); vMat = aMat; vMetre = aUv; vFace = objectNormal; vPlace = transformed;
#ifdef VEHICLE
vTint.rgb = mix(vTint.rgb, aPaint, step(.97, min(aTint.r, min(aTint.g, aTint.b))));
vPlace = (instanceMatrix * vec4(transformed, 1.)).xyz; vFace = mat3(instanceMatrix) * objectNormal;
#endif`)
      // Panes, lettering and cars are pulled towards the eye along the view ray: same picture, but no flicker at the depth precision a far wall has.
      .replace('#include <project_vertex>', `#include <project_vertex>
{ float far = -mvPosition.z, pull = min(far * 5e-6, .02);
#ifndef VEHICLE
pull *= max(step(abs(aMat.z * 8. - 3.), .3), step(6.7, aMat.z * 8.));
#endif
if (far > 1.) { mvPosition.xyz *= 1. - pull; gl_Position = projectionMatrix * mvPosition; } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uWeather; uniform float uTime; varying vec4 vTint, vMat; varying vec2 vMetre; varying vec3 vPlace, vFace; float gRibs = 0., gRust = 0., gWet = 0.;
#ifdef SITE_SHADOW
uniform sampler2DShadow uSiteMap; uniform mat4 uSiteMatrix;
float siteSun() { vec4 p = uSiteMatrix * vec4(vPlace + normalize(vFace) * .45, 1.); float e = .7 / 1024., inside = step(max(abs(p.x - .5), abs(p.y - .5)), .498); float lit = (texture(uSiteMap, vec3(p.xy + vec2(e, e * .4), p.z)) + texture(uSiteMap, vec3(p.xy + vec2(-e * .4, e), p.z)) + texture(uSiteMap, vec3(p.xy + vec2(-e, -e * .4), p.z)) + texture(uSiteMap, vec3(p.xy + vec2(e * .4, -e), p.z))) * .25; return mix(1., lit, inside); }
#endif
float cellHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// A dark joint of width w around every whole number, faded out when it gets thinner than a pixel.
float joint(float x, float w) { float f = fwidth(x) + 1e-5, d = abs(fract(x + .5) - .5); return clamp((w + f * .5 - d) / f, 0., 1.) * min(1., w * 2. / f); }`)
      .replace('#include <map_fragment>', `float kind = floor(vMat.z * 8. + .5); vec2 mt = vMetre; vec3 paint = vTint.rgb; float weak = (1. - step(2.5, kind) * step(kind, 3.5)) * step(kind, 5.5), wall = step(1.5, kind) * step(kind, 2.5), hullSide = step(4.5, kind) * step(kind, 5.5);
vec3 w1 = texture2D(uWeather, mt * vec2(.071, .063) + vPlace.zx * .0021).rgb, w2 = texture2D(uWeather, vec2(mt.x * .083 + vPlace.z * .003, -mt.y * .029)).rgb, w3 = texture2D(uWeather, mt * .31).rgb; float upright = 1. - smoothstep(.5, .8, abs(vFace.y));
vec2 size = kind < 1.5 ? vec2(6., 3.2) : kind < 2.5 ? vec2(4.5, 3.)   : kind < 4.5 ? vec2(7.5, 2.4) : vec2(11., 2.7), cell = mt / size; cell.x += step(3.5, kind) * step(.5, fract(floor(cell.y) * .5)) * .5;
float seams = kind < .5 ? 0. : max(joint(cell.x, .035 / size.x), joint(cell.y, .035 / size.y)) * weak, plate = (cellHash(floor(cell) + floor(vTint.g * 31.)) - .5) * (kind < .5 ? 0. : weak);
paint *= 1. + plate * (kind > 1.5 && kind < 2.5 ? .07 : .12); paint *= mix(.8, 1.12, w1.b * .4 + w3.b * .35 + w1.r * .25); paint *= 1. - seams * .38;
// Large walls: broad dark curtains of old rain, so towers and silos do not look freshly cast
vec3 broad = texture2D(uWeather, vec2(mt.x * .017 + vPlace.y * .0007, mt.y * .0045 + .37)).rgb, streak = texture2D(uWeather, vec2(mt.x * .11, mt.y * .006)).rgb; paint *= 1. - wall * upright * (.34 * smoothstep(.35, .85, broad.r) * (.45 + .55 * streak.r) + .16 * smoothstep(.5, .9, streak.b));
float fade = w2.r * .5 + w1.b * .5; paint = mix(paint, vec3(dot(paint, vec3(.3, .5, .2))) * 1.12 + .015, fade * .2 * weak); // sun and salt have bleached the coat
float level = vMat.y * weak * (kind > 4.5 ? .62 + .5 * smoothstep(.45, .75, w1.r) : 1.), runs = w2.g * upright; float field = w1.r * .62 + w3.r * .2 + runs * .75 + seams * .22, edge = 1.12 - level * .72; gRust = smoothstep(edge - .12, edge + .16, field + (w3.b - .5) * .12);
float stain = smoothstep(edge - .42, edge, field) * level;
vec3 rust = mix(vec3(.07, .03, .017), vec3(.215, .092, .042), w3.b * .6 + w1.b * .4);
if (kind > 1.5 && kind < 2.5) { paint *= mix(1., .52, clamp(runs * 1.3 + stain * .3, 0., 1.) * .75); gRust *= .25; }
paint = mix(paint, paint * vec3(.66, .47, .34), stain * .62); paint = mix(paint, rust, gRust);
if (kind > 4.5) paint = mix(paint, vec3(.3, .29, .25), (1. - smoothstep(.1, 1.1, mt.y)) * smoothstep(-.4, .1, mt.y) * .55 * w3.b); // salt line above the water
// Ship sides: plating pressed in between the frames, brown runs under the scuppers
float dentFade = clamp(1.3 - fwidth(mt.x / 2.4) * 2.2, 0., 1.) * hullSide, dentX = sin(mt.x / 2.4 * 6.2832), dentY = sin(mt.y / 2.7 * 6.2832); paint *= 1. + dentFade * .018 * dentX * dentY;
{ float s = abs(fract(mt.x / 9.7 + .3) - .5) * 9.7, n = cellHash(vec2(floor(mt.x / 9.7 + .3), 7.)); float run = (1. - smoothstep(.12, .5 + .5 * w2.r, s)) * smoothstep(.2, .55, w3.b * .5 + w2.b * .5) * step(.35, n) * hullSide; paint = mix(paint, vec3(.16, .075, .035), run * .55 * (.4 + .6 * n)); }
// Everything that stands in the sea is dark and glossy just above it, piles grow weed
float above = vPlace.y + 1.6 + (w1.b - .5) * .8, dry = step(2.5, kind) * step(kind, 3.5) + step(5.5, kind); gWet = (1. - smoothstep(.2, 1.1, above)) * (1. - min(dry, 1.)) * upright; paint = mix(paint, vec3(.045, .055, .03), (1. - smoothstep(.7, 1.9, above)) * .75 * (1. - hullSide) * (1. - min(dry, 1.)) * upright); paint *= 1. - .5 * gWet;
if (kind > .5 && kind < 1.5) { float f = fwidth(mt.x / .28), k = clamp(1.4 - f * 2.2, 0., 1.); gRibs = k * sin(mt.x / .28 * 6.2832); paint *= 1. - k * .22 * (.5 + .5 * cos(mt.x / .28 * 6.2832)); }
paint = mix(paint, vec3(dot(paint, vec3(.33))) * 1.25 + .04, smoothstep(.6, .95, vFace.y) * .3 * w1.b); diffuseColor.rgb = paint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(mix(vMat.x * mix(.82, 1.2, w1.b), .9, gRust), .22, gWet), .08, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.w * (1. - gRust);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 t = cross(vec3(0., 1., 0.), vFace); float l = length(t); if (l > .3) { vec3 side = normalize(mat3(viewMatrix) * t); float wave = (w1.r - .5) * .05 * step(3.5, kind) * step(kind, 5.5) + dentFade * .045 * cos(mt.x / 2.4 * 6.2832); normal = normalize(normal + side * (gRibs * .55 + wave) + mat3(viewMatrix)[1] * dentFade * .03 * cos(mt.y / 2.7 * 6.2832)); } }`)
      // Lamps burn, some panes are lit from inside. Kind 6 keeps its flash phase where others keep their rust.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float lamp = step(5.5, kind) * step(kind, 6.5), flash = mix(1., .12 + .88 * smoothstep(.0, .12, fract(uTime * .5 + vMat.y)) * (1. - smoothstep(.45, .7, fract(uTime * .5 + vMat.y))), step(.05, vMat.y)); totalEmissiveRadiance += vTint.rgb * lamp * flash * 5.; totalEmissiveRadiance += vec3(1., .62, .3) * vMat.y * step(2.5, kind) * step(kind, 3.5) * (.55 + .45 * w3.b) * 1.1; diffuseColor.rgb *= 1. - .8 * lamp; }`)
      .replace('#include <aomap_fragment>', '{ float open = mix(.2, 1., vTint.a); reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open * open; reflectedLight.directDiffuse *= mix(.72, 1., vTint.a); }')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${KEEP}
#ifdef SITE_SHADOW
{ float sunny = siteSun(); reflectedLight.directDiffuse *= sunny; reflectedLight.directSpecular *= sunny; }
#endif`);
  };
  m.customProgramCacheKey = () => 'vista industry solid 2'; return applyAir(m);
}
const STRIP = `attribute vec3 aAxis; attribute vec4 aTint, aStrut;`;
function rods(name, { mover } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0.25, color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); m.name = `vista rods ${name}`; if (mover) m.defines = { ...m.defines, MOVER: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPixel, uBone });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${STRIP} uniform float uPixel; varying vec3 vCol, vSide, vTo; varying vec4 vRod;${MOVE}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `vec3 transformed = position, axis = normalize(aAxis);
#ifdef MOVER
transformed = turn(transformed, bone().w) + bone().xyz; axis = turn(axis, bone().w);
#endif
vec3 to = cameraPosition - transformed, across = cross(axis, to); across /= max(length(across), 1e-4); float px = max(1e-4, -(viewMatrix * vec4(transformed, 1.)).z * uPixel), r = aStrut.y * .6375, s = aStrut.x * 2. - 1., wide = max(r, px * .5) + px * .75;
transformed += across * s * wide; vRod = vec4(s * wide, r, px, aStrut.z); vCol = aTint.rgb * aTint.rgb; vSide = mat3(viewMatrix) * across; vTo = mat3(viewMatrix) * normalize(cross(across, axis));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol, vSide, vTo; varying vec4 vRod;')
      .replace('#include <map_fragment>', 'float rodW = max(vRod.y, vRod.z * .5); diffuseColor = vec4(vCol, clamp((rodW - abs(vRod.x)) / vRod.z + .5, 0., 1.) * min(1., vRod.y * 2. / vRod.z)); if (diffuseColor.a < .012) discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRod.w;').replace('#include <normal_fragment_begin>', 'float across = clamp(vRod.x / rodW, -.92, .92) * step(vRod.z * .6, vRod.y); vec3 facing = dot(vTo, vViewPosition) < 0. ? -vTo : vTo; vec3 normal = normalize(vSide * across + normalize(facing) * sqrt(1. - across * across)); vec3 nonPerturbedNormal = normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${KEEP}`);
  };
  m.customProgramCacheKey = () => 'vista industry rods 2'; return applyAir(m);
}

// ---- geometry: packed models are unpacked, moved to their place and joined, so one site is one draw
function reader(gltf) {
  const nodes = {}; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh) nodes[o.name] = o; }); const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), M = new THREE.Matrix4();
  const raw = (a, i, k) => (a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + k] : a.array[i * a.itemSize + k]);
  const join = (list, rod) => {
    const parts = list.map((p) => ({ ...p, mesh: nodes[p.name + (rod ? '_s' : '')] })).filter((p) => p.mesh); let V = 0, I = 0; for (const p of parts) { V += p.mesh.geometry.attributes.position.count; I += p.mesh.geometry.index.count; } if (!V) return null;
    const pos = new Float32Array(V * 3), dir = new Int8Array(V * 4), tint = new Uint8Array(V * 4), ext = new Uint8Array(V * 4), uv = rod ? null : new Float32Array(V * 2), bone = parts.some((p) => p.bone !== undefined) ? new Uint8Array(V * 4) : null, idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let at = 0, it = 0;
    for (const { mesh, matrix, bone: b } of parts) {
      const g = mesh.geometry, a = g.attributes, d = rod ? a._axis : a.normal, e = rod ? a._strut : a._mat; M.multiplyMatrices(matrix, mesh.matrixWorld); nm.setFromMatrix4(matrix);
      for (let i = 0; i < a.position.count; i++) { const k = at + i; v.fromBufferAttribute(a.position, i).applyMatrix4(M).toArray(pos, k * 3); n.fromBufferAttribute(d, i).applyMatrix3(nm).normalize(); dir[k * 4] = n.x * 127; dir[k * 4 + 1] = n.y * 127; dir[k * 4 + 2] = n.z * 127; for (let c = 0; c < 4; c++) { tint[k * 4 + c] = raw(a._tint, i, c); ext[k * 4 + c] = raw(e, i, c); } if (uv) { uv[k * 2] = raw(a._uvm, i, 0) / 40; uv[k * 2 + 1] = raw(a._uvm, i, 1) / 40; } if (bone) bone[k * 4] = b ?? 0; }
      for (let i = 0; i < g.index.count; i++) idx[it + i] = g.index.getX(i) + at; at += a.position.count; it += g.index.count;
    }
    return geometry({ pos, dir, tint, ext, uv, bone, idx }, rod);
  };
  /** The shapes for the water, all in one piece. */
  join.mirror = (list) => {
    const pos = [], tint = [], bone = [], idx = []; for (const { name, matrix, bone: b = BONES - 1 } of list) { const mesh = nodes[name + '_m']; if (!mesh) continue; const g = mesh.geometry, a = g.attributes, k = pos.length / 3; M.multiplyMatrices(matrix, mesh.matrixWorld); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); for (let c = 0; c < 4; c++) tint.push(raw(a._tint, i, c)); bone.push(b); } for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(tint), 4, true)); g.setAttribute('aBone', new THREE.Float32BufferAttribute(bone, 1)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); return g;
  };
  return join;
}
const pad = (a, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, norm);
function geometry({ pos, dir, tint, ext, uv, bone, idx }, rod) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute(rod ? 'aAxis' : 'normal', pad(dir, true)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute(rod ? 'aStrut' : 'aMat', new THREE.BufferAttribute(ext, 4, true));
  if (uv) g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); if (bone) g.setAttribute('aBone', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(bone, 4), 1, 0, false)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
}
/** Hanging cables as strips: [from, to, sag, radius]. */
function cables(list, steps = 18) {
  const V = list.length * (steps + 1) * 2, pos = new Float32Array(V * 3), dir = new Int8Array(V * 4), tint = new Uint8Array(V * 4), ext = new Uint8Array(V * 4), idx = V > 65535 ? new Uint32Array(list.length * steps * 6) : new Uint16Array(list.length * steps * 6), d = new THREE.Vector3(); let k = 0, q = 0;
  for (const [a, b, sag, r] of list) for (let i = 0; i <= steps; i++) {
    const t = i / steps; d.subVectors(b, a); d.y += sag * 4 * (2 * t - 1); d.normalize(); for (let s = 0; s < 2; s++, k++) { pos[k * 3] = a.x + (b.x - a.x) * t; pos[k * 3 + 1] = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t); pos[k * 3 + 2] = a.z + (b.z - a.z) * t; dir.set([d.x * 127, d.y * 127, d.z * 127, 0], k * 4); tint.set([92, 94, 96, 255], k * 4); ext.set([s * 255, r * 400, 120, 0], k * 4); }
    if (i < steps) { const e = k - 2; idx.set([e, e + 1, e + 3, e, e + 3, e + 2], q); q += 6; }
  } return geometry({ pos, dir, tint, ext, idx }, true);
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), at = (x, y, z, rot = 0) => new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z);

// ---- one sun shadow per site, drawn once
function siteShadow(renderer, sun, solidGeometry, rodGeometry, size) {
  const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, generateMipmaps: false }), depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); depth.name = 'vista site shadow'; depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; target.depthTexture = depth;
  solidGeometry.computeBoundingBox(); const box = solidGeometry.boundingBox, c = box.getCenter(V3()), cam = new THREE.OrthographicCamera(), p = V3(); cam.position.copy(c).addScaledVector(sun, 700); cam.lookAt(c); cam.updateMatrixWorld(true); const lo = V3(1e9, 1e9, 1e9), hi = V3(-1e9, -1e9, -1e9);
  const a = solidGeometry.attributes.position; for (let i = 0; i < a.count; i += 3) { p.fromBufferAttribute(a, i).applyMatrix4(cam.matrixWorldInverse); lo.min(p); hi.max(p); } Object.assign(cam, { left: lo.x - 2, right: hi.x + 2, bottom: lo.y - 2, top: hi.y + 2, near: Math.max(1, -hi.z - 5), far: -lo.z + 5 }); cam.updateProjectionMatrix();
  const cast = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 }); cast.name = 'vista site shadow solid';
  const thin = new THREE.ShaderMaterial({ name: 'vista site shadow rods', side: THREE.DoubleSide, colorWrite: false, uniforms: { uSun: { value: sun }, uTexel: { value: Math.max(cam.right - cam.left, cam.top - cam.bottom) / size } }, vertexShader: `${STRIP} uniform vec3 uSun; uniform float uTexel; void main() { vec3 a = cross(normalize(aAxis), uSun); a /= max(length(a), 1e-4); float r = aStrut.y * .6375; r = r < .09 ? 0. : max(r, uTexel * .75); gl_Position = projectionMatrix * viewMatrix * vec4(position + a * (aStrut.x * 2. - 1.) * r, 1.); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
  const scene = new THREE.Scene(), meshes = [new THREE.Mesh(solidGeometry, cast)]; if (rodGeometry) meshes.push(new THREE.Mesh(rodGeometry, thin)); for (const m of meshes) { m.frustumCulled = false; scene.add(m); }
  const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; cast.dispose(); thin.dispose();
  return { target, texture: depth, matrix: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse) };
}

// ---- steam: a fixed number of lit puffs, all motion in the vertex shader
function steam(plumes, sun, sunColor, texture) {
  const N = plumes.reduce((s, p) => s + p.n, 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4); let k = 0; const h = (i) => { const s = Math.sin(i * 91.17) * 43758.5453; return s - Math.floor(s); };
  for (const p of plumes) for (let i = 0; i < p.n; i++, k++) { A.set([p.x, p.y, p.z, p.r], k * 4); B.set([(i + h(k) * 0.6) / p.n, p.life, p.rise, p.grow], k * 4); C.set([h(k + 7), h(k + 19), p.dense, p.white], k * 4); }
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aLife', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(C, 4)); g.boundingSphere = new THREE.Sphere(V3(-60, 120, -230), 420);
  const m = new THREE.ShaderMaterial({ name: 'vista steam', transparent: true, depthWrite: false, uniforms: { ...airUniforms, uTime, uPuffs: { value: texture }, uWeather, uSun: { value: sun }, uSunLight: { value: sunColor } },
    vertexShader: `attribute vec4 aFrom, aLife, aLook; uniform float uTime; uniform vec3 uSun; varying vec2 vUv, vGrain; varying vec3 vRay, vLight; varying vec4 vLook;
void main() { float age = fract(aLife.x + uTime / aLife.y), t = age * aLife.y, a = aLook.x * 6.2832, grown = 1. - exp(-t * .09);
vec3 p = aFrom.xyz; p.y += aLife.z * (1. - exp(-t * .075)) * (.9 + .2 * aLook.y); vec2 wind = vec2(-.86, .5) * (1.6 * t + 3.4 * t * grown); p.xz += wind;
float size = (aFrom.w * 1.15 + aLife.w * pow(t + .01, .78)) * mix(1., .68 + .62 * aLook.x, smoothstep(0., .12, age)); vec3 off = vec3(sin(a * 3. + t * .11), sin(a * 5.) * .7, cos(a * 2. - t * .13)); p += off * (size - aFrom.w) * .42;
float spin = a + (aLook.y - .5) * t * .05, c = cos(spin), s = sin(spin); vec4 mv = viewMatrix * vec4(p, 1.); vec2 q = position.xy; mv.xy += mat2(c, s, -s, c) * q * size * 1.25;
vec3 L = mat3(viewMatrix) * uSun; vLight = vec3(mat2(c, -s, s, c) * L.xy, L.z); vUv = (q * .5 + .5) * .5 + .5 * vec2(step(.5, fract(aLook.x * 7.)), step(.5, fract(aLook.y * 9.)));
vRay = mv.xyz * mat3(viewMatrix); vGrain = q * .17 + aLook.xy * 7. + vec2(0., t * .004); vLook = vec4(smoothstep(0., .035, age) * pow(max(1. - age, 0.), 1.2) * aLook.z, aLook.w, dot(off, uSun), age); gl_Position = projectionMatrix * mv; }`,
    // The puff picture gives the small shape, uSun against the place in the plume (vLook.z) the large one: bright crown, blue underside. Noise eats the
    // rim, more with age, so no round cards show and the end frays into wisps.
    fragmentShader: `uniform sampler2D uPuffs, uWeather; uniform vec3 uSunLight; varying vec2 vUv, vGrain; varying vec3 vRay, vLight; varying vec4 vLook; ${AIR_GLSL}
void main() { vec4 t = texture2D(uPuffs, vUv); float n = texture2D(uWeather, vGrain).b * .6 + texture2D(uWeather, vGrain * 2.7 + .4).b * .4, body = t.a - (1. - t.a) * .5 + (n - .55) * mix(.35, .95, vLook.w); float a = smoothstep(.08 + .3 * vLook.w, 1.05, body) * vLook.x; if (a < .004) discard; vec3 l = vLight;
float sun = max(l.x, 0.) * t.r + max(-l.x, 0.) * t.b + max(l.y, 0.) * t.g + max(-l.y, 0.) * (1. - t.g) * .35 + max(l.z, 0.) * (.45 + .4 * (t.r + t.b) * .5) + max(-l.z, 0.) * (1.1 - t.a) * .9, large = smoothstep(-1., .75, vLook.z + (n - .5) * .5);
vec3 white = mix(uSunLight, vec3(dot(uSunLight, vec3(.3, .55, .15))), .45); vec3 col = (white * sun * sun * mix(.3, 1.75, large) + vec3(.36, .48, .68) * (.3 + .32 * t.g) * mix(.7, 1.05, large)) * vLook.y; gl_FragColor = vec4(airApply(col, vRay, 0.), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'vista steam'; mesh.renderOrder = -3; return mesh;
}

// ---- foam behind the boats that are under way
function wakes(list, skirts) {
  const pos = [], uv = [], bone = [], idx = []; for (const [b, L, W] of list) { const n = 12, k = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n; for (const s of [-1, 0, 1]) { pos.push(L * 0.46 - t * L * 4.2, 0.25, s * (W * 0.42 + t * L * 0.62)); uv.push(s, t); bone.push(b); } if (i < n) for (const o of [0, 1]) { const e = k + i * 3 + o; idx.push(e, e + 1, e + 4, e, e + 4, e + 3); } } }
  // A narrow band of broken foam and disturbed water where hulls and the mole meet the sea; uv.y above 2 marks it and counts metres along the edge
  for (const { bone: b, ring, width, matrix } of skirts) { const p = V3(), k = pos.length / 3, n = ring.length; let run = 3; ring.forEach(([x, z], i) => { const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; if (i) run += Math.hypot(x - a[0], z - a[1]); for (const o of [-0.4, width]) { p.set(x + (dz / l) * o, 0, z - (dx / l) * o); if (matrix) p.applyMatrix4(matrix); pos.push(p.x, 0.22, p.z); uv.push(o > 0 ? 1 : 0, run); bone.push(b); } if (i < n - 1) idx.push(k + i * 2, k + i * 2 + 1, k + i * 2 + 3, k + i * 2, k + i * 2 + 3, k + i * 2 + 2); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aBone', new THREE.Float32BufferAttribute(bone, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ name: 'vista wakes', transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: { MOVER: '' }, uniforms: { ...airUniforms, uBone, uWeather, uTime, uSpeed: { value: new Float32Array(BONES) } },
    vertexShader: `${MOVE} attribute vec2 aUv; uniform float uSpeed[${BONES}]; varying vec2 vUv; varying vec3 vRay; varying float vRun; void main() { vec4 b = bone(); vec3 p = turn(position, b.w) + vec3(b.x, ${SEA.toFixed(2)}, b.z); vUv = aUv; vRun = uSpeed[int(aBone + .5)]; vec4 mv = viewMatrix * vec4(p, 1.); mv.xyz *= 1. - min(-mv.z * 6e-6, .02); vRay = p - cameraPosition; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uWeather; uniform float uTime; varying vec2 vUv; varying vec3 vRay; varying float vRun; ${AIR_GLSL}
void main() { float x = abs(vUv.x), t = vUv.y; vec2 q = vec2(vUv.x * (1. + t * 5.), t * 5. - uTime * .12); float n = texture2D(uWeather, q * .21).b * .6 + texture2D(uWeather, q * .57 + .3).r * .4;
float arm = smoothstep(.62, .9, x) * (1. - smoothstep(.93, 1., x)) * (1. - t) * .8, core = (1. - smoothstep(0., .5 / (1. + max(t, 0.) * 4.), x)) * pow(clamp(1. - t, 0., 1.), 1.4) * 1.1; float a = clamp(arm + core, 0., 1.) * smoothstep(.25, .75, n + core * .35) * vRun;
float edge = step(2., t), m = texture2D(uWeather, vec2(t * .021 - uTime * .004, x * .11 + uTime * .006)).b * .55 + texture2D(uWeather, vec2(t * .09, x * .2 - uTime * .011)).r * .45; a = mix(a, (1. - x) * smoothstep(.42 + .3 * x, .85, m) * .6, edge); if (a < .01) discard; gl_FragColor = vec4(airApply(vec3(.78, .84, .88), vRay, 0.), a * .85);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'vista wakes'; mesh.frustumCulled = false; mesh.renderOrder = -1; return mesh;
}

// ---- pictures of ships, moles and piers in the water
// Few-triangle shapes, upside down below the sea level, then every corner is slid along its line of sight onto the sea itself: right place on the screen,
// right depth for whatever stands in front, no second render of the scene. The smaller of sea and shape is kept, so overlaps need no sorting.
function mirrors(geometry) {
  const m = new THREE.ShaderMaterial({ name: 'vista mirrors', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, defines: { MOVER: '' }, uniforms: { ...airUniforms, uBone, uWeather, uTime },
    vertexShader: `${MOVE} attribute vec4 aTint; varying vec3 vCol, vRay; varying vec2 vLow; void main() { vec4 b = bone(); vec3 p = turn(position, b.w) + b.xyz; float up = max(p.y - (${SEA.toFixed(1)}), 0.), eye = max(cameraPosition.y - (${SEA.toFixed(1)}), .4); vec3 to = vec3(p.x, ${SEA.toFixed(1)} - up, p.z) - cameraPosition;
vCol = aTint.rgb * aTint.rgb; vLow = vec2(up, length(to.xz)); vRay = to * (eye / (eye + up)) * .97; vec4 mv = viewMatrix * vec4(cameraPosition + vRay, 1.); gl_Position = projectionMatrix * mv; }`,
    // Ripples: slices across the line of sight, longer the farther the water; tall things break up first. Weaker looking down.
    fragmentShader: `uniform sampler2D uWeather; uniform float uTime; varying vec3 vCol, vRay; varying vec2 vLow; ${AIR_GLSL}
void main() { float d = length(vRay), low = asin(clamp(-vRay.y / max(d, .01), 0., 1.)); vec2 q = vec2(atan(vRay.x, vRay.z + 1e-4) * 9., low * 46.); float n = texture2D(uWeather, q * vec2(.6, 1.) + vec2(uTime * .006, uTime * .021)).b * .55 + texture2D(uWeather, q * vec2(1.7, 3.1) - vec2(uTime * .009, uTime * .034)).b * .45;
float a = (1. - smoothstep(.28, .75, n * (.75 + vLow.x * .012))) * .85 + .1; a *= exp(-vLow.x * .02) * (1. - smoothstep(.05, .3, low)) * smoothstep(12., 45., d) * .8;
vec3 col = airApply(vCol * vec3(.52, .56, .6) + vec3(.02, .03, .035), vRay * (vLow.y / max(length(vRay.xz), 1.)), 0.); gl_FragColor = vec4(col + (1. - a) * (1. - a) * 1.6 * (1. - step(.999, a)), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(geometry, m); mesh.name = 'vista mirrors'; mesh.frustumCulled = false; mesh.renderOrder = -6; return mesh;
}

// ---- glow of lamps, beacons and position lights: one small card each, never below two pixels and then only fainter
function glows(list) {
  const N = list.length, g = new THREE.InstancedBufferGeometry(), A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  list.forEach(([x, y, z, size, r, gr, b, blink, bone], i) => { A.set([x, y, z, size], i * 4); B.set([r, gr, b, blink], i * 4); C[i] = bone; }); g.setAttribute('aPlace', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aGlow', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('aBone', new THREE.InstancedBufferAttribute(C, 1));
  const m = new THREE.ShaderMaterial({ name: 'vista lamps', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { MOVER: '' }, uniforms: { uBone, uTime, uPixel },
    vertexShader: `${MOVE} attribute vec4 aPlace, aGlow; uniform float uTime, uPixel; varying vec2 vUv; varying vec3 vCol; void main() { vec4 b = bone(); vec4 mv = viewMatrix * vec4(turn(aPlace.xyz, b.w) + b.xyz, 1.); float d = max(-mv.z, 1.), size = aPlace.w * 1.5, wide = max(size, d * uPixel * 3.2), f = fract(uTime * .5 + aGlow.w);
vCol = aGlow.rgb * mix(1., smoothstep(0., .12, f) * (1. - smoothstep(.45, .7, f)), step(.05, aGlow.w)) * mix(.35, 1., min(size / wide, 1.)) * exp(-d / 2600.); vUv = position.xy; mv.xyz *= 1. - min(1.5 / d, .05); mv.xy += position.xy * wide; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main() { float r = clamp(1. - dot(vUv, vUv), 0., 1.); gl_FragColor = vec4(vCol * (r * r * r * .5 + pow(r, 14.) * 3.), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'vista lamps'; mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}

export async function build(ctx) {
  const { assets, renderer } = ctx, low = ctx.settings?.quality === 'low', ground = ctx.vista?.heightAt ?? (await import('./terrain.js').then(async (t) => { await t.loadGround(ctx); return t.heightAt; }).catch((e) => { console.warn('[vista industry] no heights from the terrain, stored ones are used', e?.message ?? e); return null; })), heightAt = (x, z, y) => { const h = ground?.(x, z); return Number.isFinite(h) ? h : y; };
  const gltf = await assets.gltf('vista/industry/industry.glb'), info = gltf.scene.userData, join = reader(gltf), objects = [], own = []; uWeather.value = assets.texture('vista/industry/weather.webp');
  const env = ctx.map?.env ?? {}, sun = (env.sunDir ?? V3(0.62, 0.52, 0.42)).clone().normalize(), light = env.sun ? env.sun.color.clone().multiplyScalar(Math.min(env.sun.intensity, 8) / Math.PI) : new THREE.Color(1.4, 1.15, 0.9);
  const add = (geometry, material, name, order = 0) => { if (!geometry) return null; const m = new THREE.Mesh(geometry, material); m.name = `vista ${name}`; m.renderOrder = order; m.matrixAutoUpdate = false; m.userData.vista = true; objects.push(m); own.push(geometry, material); return m; };
  const site = (name) => { const s = SITES[name]; return { name, matrix: at(s.x, s.y, s.z, s.rot) }; }, ship = (i) => { const [name, x, z, rot, sink] = SHIPS[i]; return { name, matrix: at(x, SEA - sink, z, rot) }; };

  // Three sites with a shadow of their own, then everything far away in one piece
  for (const [name, list] of [['plant', [site('plant')]], ['port', [site('port'), ship(2)]], ['south', [site('tankfarm'), site('jetty'), ship(1)]]]) { const body = join(list), thin = join(list, true), shadow = siteShadow(renderer, sun, body, thin, low ? 512 : 1024); own.push(shadow.target); add(body, solid(name, { shadow }), name); add(thin, rods(name), `${name} rods`, -2); }
  const pylons = [], wires = [], P = V3(); for (const line of LINES) { let last = null; line.forEach(([name, x, z, y0], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], rot = -Math.atan2(b[2] - a[2], b[1] - a[1]) + Math.PI / 2, m = at(x, heightAt(x, z, y0) - 0.3, z, rot), ends = info.wires[name].map((w) => P.fromArray(w).applyMatrix4(m).clone()); pylons.push({ name, matrix: m }); if (last) { const span = last[0].distanceTo(ends[0]); ends.forEach((e, k) => wires.push([last[k], e, span * (k === 6 ? 0.022 : 0.034) * (span > 400 ? 1.5 : 1), k === 6 ? 0.03 : 0.055])); } last = ends; }); }
  // Mooring lines: ship (metres along and across), then the bollard in the frame of its berth
  const moor = (s, berth, list) => { for (const [x, z, y, bx, by, bz] of list) wires.push([V3(x, y, z).applyMatrix4(s.matrix), V3(bx, by, bz).applyMatrix4(berth), 0.7, 0.06]); }, berthOf = (s, berth) => { const m = berth.clone().invert().multiply(s.matrix); return (x, z) => V3(x, 0, z).applyMatrix4(m); };
  { const s = ship(2), m = site('port').matrix, to = berthOf(s, m), list = []; for (const [x, along] of [[62, 24], [59, 9], [50, -26], [-62, -22], [-64, -8], [-54, 24]]) { const z = Math.sign(to(0, 10).z - to(0, -10).z) * -1, p = to(x, 0); list.push([x, z * (x > 55 ? 6 : 10), 8.6, p.x + along * Math.sign(to(10, 0).x - to(0, 0).x), 1, 41.4]); } moor(s, m, list); }
  { const s = ship(0), m = site('loader').matrix, to = berthOf(s, m); moor(s, m, [[80, 9], [76, 12], [-84, 9], [-80, 12]].map(([x, w]) => { const z = Math.sign(to(0, 10).z - to(0, -10).z), p = to(x, 0); return [x, w * z, 10.6, Math.sign(p.x) * 92, 6, -1]; })); }
  { const s = ship(1), m = site('jetty').matrix, to = berthOf(s, m); moor(s, m, [[62, 7], [56, 9], [-68, 8], [-62, 10]].map(([x, w]) => { const z = Math.sign(to(0, -10).x - to(0, 10).x), p = to(x, 0); return [x, w * z, 7.8, 190, 0.6, Math.sign(p.z) * 34]; })); }
  const far = [site('bridge'), site('loader'), { name: 'radiomast', matrix: at(-395, heightAt(-395, 190, 60) - 0.5, 190, 0.5) }, ...SHIPS.map((_, i) => i).filter((i) => i !== 1 && i !== 2).map(ship), ...pylons, ...BUOYS.map(([x, z], i) => ({ name: 'buoy', matrix: at(x, SEA, z, i) }))];
  add(join(far), solid('far'), 'far'); add(join(far, true), rods('far'), 'far rods', -2); add(cables(wires), rods('cables'), 'cables', -2);

  // Moving parts: one matrix-free "bone" (x, y, z, turn) each
  const port = site('port').matrix, plant = SITES.plant, tower = info.plant.crane, movers = [], bones = uBone.value, mover = (name) => { const bone = movers.length; movers.push({ name, matrix: new THREE.Matrix4(), bone }); return bone; };
  const cranes = info.port.cranes.map(([x, up], i) => ({ bone: up ? -1 : mover(['trolleyA', 'trolleyB', 'trolleyA', 'trolleyC'][i]), x, i })).filter((c) => c.bone >= 0), towerTop = mover('towerTop'), harbour = mover('harbourTop'), ferry = mover('ferry'), boats = Array.from({ length: 5 }, (_, i) => ({ bone: mover('trawler'), ...[{ x: 175, z: 52, a: 74, b: 34, v: 3.1, p: 0.4 }, { x: 290, z: -90, a: 72, b: 60, v: 4.2, p: 2 }, { x: 430, z: 210, a: 120, b: 70, v: 4.6, p: 4 }, { x: 420, z: 420, a: 150, b: 120, v: -4, p: 1 }, { x: 860, z: -90, a: 210, b: 60, v: 5, p: 5 }][i] }));
  const body = add(join(movers), solid('movers', { mover: true }), 'movers'), thin = add(join(movers, true), rods('movers', { mover: true }), 'movers rods', -2); for (const m of [body, thin]) if (m) m.frustumCulled = false;
  bones[towerTop].set(plant.x + tower[0], plant.y + tower[2], plant.z + tower[1], 0.6); P.set(-112, 16.2, 31).applyMatrix4(port); bones[harbour].set(P.x, P.y, P.z, 0);
  // Foam, mirror pictures and lamps
  const STILL = BONES - 1, afloat = SHIPS.map((_, i) => ship(i)), ringOf = (name) => { const w = info.water[name]; return [...w, ...w.map(([x, z]) => [x, -z]).reverse(), w[0]]; }, { L: PL, W: PW } = info.port, standing = [site('port'), site('jetty'), site('loader'), site('bridge'), ...afloat, ...far.filter((f) => f.name === 'buoy')];
  const foam = wakes([[ferry, 74, 15], ...boats.map((b) => [b.bone, 21, 6.2])], [...afloat.map((s) => ({ bone: STILL, ring: ringOf(s.name), width: 3.4, matrix: s.matrix })), { bone: STILL, matrix: port, width: 3, ring: [[-PL / 2, PW / 2], [PL / 2, PW / 2], [PL / 2, -PW / 2], [-PL / 2, -PW / 2], [-PL / 2, PW / 2]].flatMap((a, i, l) => (i < 4 ? Array.from({ length: 12 }, (_, k) => a.map((v, c) => v + ((l[i + 1][c] - v) * k) / 12)) : [a])) }, { bone: ferry, ring: ringOf('ferry'), width: 2.6 }, ...boats.map((b) => ({ bone: b.bone, ring: ringOf('trawler'), width: 1.6 }))]); foam.userData.vista = true; objects.push(foam); own.push(foam.geometry, foam.material);
  if (!ctx.vista?.seaMirrors) { const m = mirrors(join.mirror([...standing, ...movers])); m.userData.vista = true; objects.push(m); own.push(m.geometry, m.material); } // a sea that mirrors the real thing sets ctx.vista.seaMirrors
  const lamps = [site('plant'), site('tankfarm'), ...standing, ...far.filter((f) => f.name === 'radiomast' || f.name.startsWith('pylon')), ...movers].flatMap(({ name, matrix, bone = STILL }) => (info.lamps[name] ?? []).map(([x, y, z, ...rest]) => { P.set(x, y, z).applyMatrix4(matrix); return [P.x, P.y, P.z, ...rest, bone]; }));
  const glow = glows(lamps); glow.userData.vista = true; objects.push(glow); own.push(glow.geometry, glow.material);
  const speed = foam.material.uniforms.uSpeed.value; for (const b of boats) speed[b.bone] = 0.7;

  // Traffic: straight lanes on the coast bridge and on the mole
  const lane = (s, z, y, half, hump = 0) => { const m = at(s.x, s.y, s.z, s.rot), a = V3(-half, y, z).applyMatrix4(m), b = V3(half, y, z).applyMatrix4(m); return { a, d: b.clone().sub(a).normalize(), rot: s.rot, L: half * 2, hump }; }, B = SITES.bridge, Q = SITES.port, lanes = [lane(B, 1.9, info.bridge.deck, info.bridge.L / 2 - 2, info.bridge.crown), lane(B, 5.4, info.bridge.deck, info.bridge.L / 2 - 2, info.bridge.crown), lane(B, -1.9, info.bridge.deck, info.bridge.L / 2 - 2, info.bridge.crown), lane(B, -5.4, info.bridge.deck, info.bridge.L / 2 - 2, info.bridge.crown), lane(Q, 26.5, 0.2, 150), lane(Q, -24.6, 0.2, 150)];
  const rand = ctx.map?.random?.('vista traffic') ?? Math.random, fleet = [['truck', 22], ['car', 34]].map(([name, count]) => {
    const g = join([{ name, matrix: new THREE.Matrix4() }]), paint = new Float32Array(count * 3), c = new THREE.Color(), cars = [], mesh = new THREE.InstancedMesh(g, solid(name, { vehicle: true }), count); for (let i = 0; i < count; i++) { const k = name === 'car' ? i % 4 : i < 14 ? 1 + (i % 2) * 2 : 4 + (i % 2), l = lanes[k], back = l.d.z * (k % 2 ? 1 : 1) && (k === 2 || k === 3 || k === 5); c.set((name === 'car' ? CARS : CABS)[i % (name === 'car' ? 8 : 6)]).toArray(paint, i * 3); cars.push({ l, s: ((i + rand(0, 0.7)) / count) * l.L, v: (k > 3 ? 6 : name === 'car' ? 22 + (i % 4 < 1 || k === 2 ? 5 : 0) : 19.5) * (back ? -1 : 1), rot: l.rot + (back ? Math.PI : 0) }); }
    g.setAttribute('aPaint', new THREE.InstancedBufferAttribute(paint, 3)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.name = `vista ${name}s`; mesh.userData.vista = true; const e = mesh.instanceMatrix.array; cars.forEach((v, i) => at(0, 0, 0, v.rot).toArray(e, i * 16)); objects.push(mesh); own.push(g, mesh.material, mesh); return { mesh, cars, e };
  });
  const chim = info.plant.chimneys, cool = info.plant.cooling, W = (x, y, z) => ({ x: plant.x + x, y: plant.y + y, z: plant.z + z }), k = low ? 0.6 : 1;
  const cloud = steam([{ ...W(cool[0], cool[3] - 3, cool[1]), r: 13, n: Math.round(58 * k), life: 48, rise: 66, grow: 1.4, dense: 0.62, white: 1 }, { ...W(chim[0][0], chim[0][2] + 1, chim[0][1]), r: 2.7, n: Math.round(64 * k), life: 30, rise: 34, grow: 1.05, dense: 0.42, white: 0.94 }, { ...W(chim[1][0], chim[1][2] + 5, chim[1][1]), r: 1.9, n: Math.round(22 * k), life: 20, rise: 22, grow: 0.8, dense: 0.3, white: 0.8 }], sun, light, assets.texture('vista/industry/puffs.webp')); objects.push(cloud); own.push(cloud.geometry, cloud.material);

  const size = new THREE.Vector2(), A = V3(975, 0, -228), Z = V3(700, 0, 905), S = V3(), smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }; let time = 40; const trip = 190, heading = Math.atan2(-(Z.z - A.z), Z.x - A.x);
  function update(dt) {
    time += dt; uTime.value = time; renderer.getDrawingBufferSize(size); uPixel.value = 2 / (ctx.camera.projectionMatrix.elements[5] * Math.max(1, size.y));
    for (const c of cranes) { const t = (time * 0.021 + c.i * 0.31) % 1, r = t < 0.5 ? smooth(t / 0.4) : 1 - smooth((t - 0.5) / 0.4); S.set(c.x, 39.35, 38.6 + (c.bone === 0 ? 8 : -12) + r * 26).applyMatrix4(port); bones[c.bone].set(S.x, S.y, S.z, PORT_ROT); }
    bones[towerTop].w = 2.5 + Math.sin(time * 0.026) * 1.3 + Math.sin(time * 0.011) * 0.7; bones[harbour].w = PORT_ROT - 0.8 + Math.sin(time * 0.045) * 1.1;
    { const t = (time / trip) % 2, back = t >= 1, u = back ? t - 1 : t, r = smooth(u / 0.86), q = back ? 1 - r : r, turn = smooth((u - 0.87) / 0.12); bones[ferry].set(A.x + (Z.x - A.x) * q, SEA + Math.sin(time * 0.6) * 0.08, A.z + (Z.z - A.z) * q, heading + (back ? Math.PI : 0) + turn * Math.PI); speed[ferry] = Math.min(1, 4 * r * (1 - r)); }
    for (const b of boats) { const a = b.p + (time * b.v) / Math.max(b.a, b.b), c = Math.cos(a), s = Math.sin(a), f = Math.sign(b.v); bones[b.bone].set(b.x + c * b.a, SEA + Math.sin(time * 1.3 + b.p) * 0.14, b.z + s * b.b, Math.atan2(-c * b.b * f, -s * b.a * f)); }
    for (const { mesh, cars, e } of fleet) { for (let i = 0; i < cars.length; i++) { const v = cars[i], l = v.l; v.s += v.v * dt; if (v.s > l.L) v.s -= l.L; else if (v.s < 0) v.s += l.L; const o = i * 16 + 12; e[o] = l.a.x + l.d.x * v.s; { const h = (v.s / l.L) * 2 - 1; e[o + 1] = l.a.y + l.hump * (1 - h * h); } e[o + 2] = l.a.z + l.d.z * v.s; } mesh.instanceMatrix.needsUpdate = true; }
  }
  update(0); return { objects, update, dispose() { for (const o of own) o.dispose(); } };
}
