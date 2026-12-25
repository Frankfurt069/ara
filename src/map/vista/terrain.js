import * as THREE from 'three';
import { AIR_GLSL, airUniforms } from './air.js';
// Land around SALZWERK: refinery terrace, bay, capes, salt terraces, foothills and the mountain range. 28 x 28 km in true metres.
//
//   build(ctx) -> { objects, update }        nothing collidable, casts no shadow
//   await loadGround(ctx?)                   heights without the picture, for parts that stand on the land
//   heightAt(x, z)                           metres (after loadGround), the water is at WATER; accurate to about 0.5 m near by, 10 m in the range
//   cover(x, z, out)                         { forest, scrub, field, garden } 0..1, for trees.js
//   classAt(x, z)                            GROUND.rock, .grass, .forest ... what grows or lies there
//   SITES                                    places kept level or clear for the other parts
//
// The player never leaves the refinery, so mesh and pictures are made for that eye (tools/vista/terrain): triangles are small where they look
// large, land nobody can see is missing, and the maps are laid out by azimuth x distance and height (near ring) or azimuth x elevation (far ring).
// Seen from the air (above y = 14) there are holes. Sun shadows are baked for the azimuth of environment.js; the sun may rise or sink freely.
const BASE = import.meta.env?.BASE_URL ?? '/', DIR = 'vista/terrain/', NEAR = [-1200, -1700, 3840, 961], FAR = [-14000, -14000, 28000, 513];
export const WATER = -1.6, GROUND = { water: 0, rock: 1, grass: 2, forest: 3, salt: 4, road: 5, shore: 6, scrub: 7, field: 8 };
export const SITES = {
  refinery: { x: [-78, 43], z: [-78, 78], y: -0.45 },                   // level ground around the map, below its floors
  town: { x: [860, 1330], z: [-600, -270], front: -285, slope: 0.27 },  // quay side on y = 1.1 along z = -285, hillside rising to the north, faces the bay
  salt: { x: [350, 1210], z: [1000, 1480] }, saltNear: { x: [-400, 30], z: [180, 660] },
  northCape: { x: 2150, z: 60 }, southCape: { x: 1900, z: 1450 }, roadHeight: 17,
};
let ground = null;
export async function loadGround() {
  ground ??= fetch(BASE + DIR + 'heights.bin').then((r) => { if (!r.ok) throw new Error('heights.bin ' + r.status); return r.arrayBuffer(); }).then((b) => {
    let at = 0; const grid = ([x, z, size, n]) => { const h = new Uint16Array(b, at, n * n); at += n * n * 2; const c = new Uint8Array(b, at, n * n); at += n * n + ((n * n) & 1); return { x, z, n, cell: size / (n - 1), h, c }; };
    return (loadGround.data = [grid(NEAR), grid(FAR)]);
  });
  return ground;
}
const gridAt = (x, z) => { const g = loadGround.data; if (!g) throw new Error('call loadGround() first'); const [a, b] = g, u = (x - a.x) / a.cell, v = (z - a.z) / a.cell; return u >= 0 && v >= 0 && u <= a.n - 1 && v <= a.n - 1 ? a : b; };
export function heightAt(x, z) {
  const g = gridAt(x, z), n = g.n, u = Math.min(n - 1.001, Math.max(0, (x - g.x) / g.cell)), v = Math.min(n - 1.001, Math.max(0, (z - g.z) / g.cell)), i = u | 0, j = v | 0, a = u - i, b = v - j, h = g.h, k = j * n + i;
  return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b) / 16 - 64;
}
export function classAt(x, z) { const g = gridAt(x, z), n = g.n, c = (v) => Math.min(n - 1, Math.max(0, Math.round(v / g.cell))); return g.c[c(z - g.z) * n + c(x - g.x)]; }

/** How much of each plant cover may stand here, 0..1: { forest, scrub, field, garden } (for trees.js). */
export function cover(x, z, out = {}) {
  const g = gridAt(x, z), n = g.n, u = Math.min(n - 1.001, Math.max(0, (x - g.x) / g.cell)), v = Math.min(n - 1.001, Math.max(0, (z - g.z) / g.cell)), i = u | 0, j = v | 0, a = u - i, b = v - j; out.forest = out.scrub = out.field = out.garden = 0;
  for (let k = 0; k < 4; k++) { const w = (k & 1 ? a : 1 - a) * (k & 2 ? b : 1 - b), c = g.c[(j + (k >> 1)) * n + i + (k & 1)]; if (c === GROUND.forest) out.forest += w; else if (c === GROUND.scrub) out.scrub += w; else if (c === GROUND.field) out.field += w; else if (c === GROUND.grass) out.scrub += w * 0.15; }
  const t = SITES.town; if (x > t.x[0] && x < t.x[1] && z > t.z[0] && z < t.z[1]) out.garden = 0.6; return out;
}

// Layout of the maps, keep in step with tools/vista/terrain/bake.py
const R0 = 50, R1 = 3450, KN = 1, EYE = 5, EL0 = (-0.5 * Math.PI) / 180, EL1 = (22 * Math.PI) / 180, TAU = Math.PI * 2;
function geometry(p, buffer) {
  const src = new Uint16Array(buffer, p.at, p.vertices * 3), pos = new Float32Array(p.vertices * 3), uv = new Float32Array(p.vertices), start = p.at + Math.ceil((p.vertices * 6) / 4) * 4;
  for (let i = 0; i < p.vertices; i++) {
    const x = p.x0 + src[i * 3] * p.cell, y = p.lo + (src[i * 3 + 2] / 65535) * (p.hi - p.lo), z = p.z0 + src[i * 3 + 1] * p.cell; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const a = Math.atan2(z, x); uv[i] = (a + Math.round((p.azimuth - a) / TAU) * TAU) / TAU; // turn around the map without a jump inside a sector
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aTurn', new THREE.BufferAttribute(uv, 1));
  g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(buffer, start, p.indices) : new Uint16Array(buffer, start, p.indices), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

const VERTEX = /* glsl */`
attribute float aTurn; varying float vTurn; varying vec3 vWorld;
void main() {
  vTurn = aTurn; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAGMENT = /* glsl */`
${AIR_GLSL}
varying float vTurn; varying vec3 vWorld; uniform sampler2D uColor, uData, uDetail, uAirRelief; uniform float uAirReliefSize; uniform vec3 uSun, uSunDir, uSkyLight, uBounce; uniform float uWet;
// Place in the maps, exact in every pixel. vTurn only says which turn it is, so nothing jumps where the angle wraps.
vec2 mapAt(vec3 p) {
  float r = max(length(p.xz), 1.), u = vTurn + fract(atan(p.z, p.x) * .15915494 - vTurn + .5) - .5;
  #ifdef FAR_RING
  return vec2(u, (atan(p.y - ${EYE.toFixed(1)}, r) - (${EL0.toFixed(6)})) / ${(EL1 - EL0).toFixed(6)});
  #else
  return vec2(u, (log(r / ${R0.toFixed(1)}) + 3.0 * (max(p.y, ${WATER.toFixed(1)}) - (${WATER.toFixed(1)})) / r) / ${(Math.log(R1 / R0) + KN).toFixed(6)});
  #endif
}
void main() {
  vec2 vMap = mapAt(vWorld); vec4 a = texture2D(uColor, vMap), b = texture2D(uData, vMap); vec3 n; n.xz = b.xy * 2. - 1.; n.y = sqrt(max(1. - dot(n.xz, n.xz), .0025)); n = normalize(n); float rock = b.a;
  vec3 ray = vWorld - cameraPosition; float d = length(ray), near = 1. - smoothstep(1400., 5200., d);
  // Scanned relief on top of the baked maps: from the side on cliffs, from above on flat ground. It is what the sniper scope sees.
  vec3 q = vWorld / 17.; float side = smoothstep(.55, .85, 1. - n.y * n.y), pick = smoothstep(-.12, .12, abs(n.x) - abs(n.z));
  vec4 top = texture2D(uDetail, q.xz), wall = mix(texture2D(uDetail, q.xy), texture2D(uDetail, q.zy), pick), wide = texture2D(uDetail, q.xz * .23 + q.yy * vec2(.17, .29)); vec4 det = mix(top, wall, side);
  float grain = mix(det.a, det.b, rock) - .5, broad = mix(wide.a, wide.b, rock) - .5; vec3 col = a.rgb * (1. + near * (grain * 1.05 + broad * .7));
  vec2 t = (det.xy - .5) * near * (.35 + 1.0 * rock); n = normalize(n + (side > .5 ? mix(vec3(t.x, t.y, 0.), vec3(0., t.y, t.x), pick) : vec3(t.x, 0., -t.y)));
  // Sun with the baked horizon, sky light with baked visibility, a little light through leaves, wet sheen on rock after the rain.
  float horizon = b.z * b.z * 1.5, up = uSunDir.y / max(length(uSunDir.xz), .05), lit = smoothstep(-.03, .03, up - horizon) * airSun(vWorld), nl = dot(n, uSunDir); vec3 v = -ray / d, h = normalize(uSunDir + v);
  float direct = mix(max(nl, 0.), max(nl * .8 + .2, 0.), (1. - rock) * .5); vec3 light = uSun * direct * lit + mix(uBounce, uSkyLight, n.y * .5 + .5) * a.a;
  float gloss = pow(max(dot(n, h), 0.), 36.) * uWet * rock * lit * step(0., nl);
  vec4 g = texture2D(uAirRelief, vWorld.xz / uAirReliefSize + .5); float mist = exp(-max(vWorld.y - g.g, 0.) / uAirMist.y) * g.b;
  gl_FragColor = vec4(airApply(col * light + uSun * gloss, ray, mist), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Mean radiance of the upper half of the sky, from the panorama still in memory. The sun disc is cut off: it is the directional light.
function skyLight(env) {
  const out = new THREE.Color(0.42, 0.55, 0.78), d = env?.image?.data; if (!d || d.length < env.image.width * env.image.height * 4) return out;
  const { width: w, height: h } = env.image, read = env.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat : (v) => v; let r = 0, g = 0, b = 0, s = 0;
  for (let y = 0; y < h; y += 16) { const el = (env.flipY ? 0.5 - (y + 0.5) / h : (y + 0.5) / h - 0.5) * Math.PI; if (el <= 0) continue; const k = Math.sin(el) * Math.cos(el); for (let x = 0; x < w; x += 16) { const i = (y * w + x) * 4; r += Math.min(read(d[i]), 4) * k; g += Math.min(read(d[i + 1]), 4) * k; b += Math.min(read(d[i + 2]), 4) * k; s += k; } }
  return s ? out.setRGB(r / s, g / s, b / s) : out;
}

export async function build(ctx) {
  const { assets, scene, renderer } = ctx, get = (f) => fetch(BASE + DIR + f).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r; }), tier = ctx.tier?.name ?? ctx.settings?.quality ?? 'high';
  const edge = { low: 2048, medium: 4096 }[tier] ?? 8192, aniso = Math.min({ low: 2, medium: 4 }[tier] ?? 8, renderer.capabilities.getMaxAnisotropy());
  const texture = async (name, srgb, max) => {
    const t = await assets.library.ktx2.loadAsync(`${BASE}${DIR}${name}.ktx2`); max = Math.min(max, renderer.capabilities.maxTextureSize); while (t.mipmaps.length > 1 && t.mipmaps[0].width > max) t.mipmaps.shift(); t.image = { width: t.mipmaps[0].width, height: t.mipmaps[0].height };
    t.name = `vista terrain ${name}`; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = name === 'detail' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
  };
  const [meta, mesh, nearColor, nearData, farColor, farData, detail] = await Promise.all([get('mesh.json').then((r) => r.json()), get('mesh.bin').then((r) => r.arrayBuffer()), texture('near_color', true, edge), texture('near_data', false, edge), texture('far_color', true, edge), texture('far_data', false, edge), texture('detail', false, tier === 'low' ? 512 : 1024), loadGround()]);
  const shared = { uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.62, 0.52, 0.42).normalize() }, uSkyLight: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() }, uWet: { value: 0.05 }, uDetail: { value: detail } };
  const material = (name, color, data) => { const m = new THREE.ShaderMaterial({ name: `vista terrain ${name}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: name === 'far' ? { FAR_RING: 1 } : {}, uniforms: { ...airUniforms, ...shared, uColor: { value: color }, uData: { value: data } } }); m.userData.air = 'own'; return m; };
  const rings = { near: material('near', nearColor, nearData), far: material('far', farColor, farData) }, group = new THREE.Group(); group.name = 'vista terrain';
  for (const p of meta.parts) { const m = new THREE.Mesh(geometry(p, mesh), rings[p.ring]); m.name = `vista terrain ${p.ring} ${Math.round((p.azimuth * 360) / TAU)}`; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.renderOrder = p.ring === 'near' ? 5 : 6; group.add(m); }
  // The range stands up to 19 km away. Depth precision near the player hardly depends on `far`.
  const camera = ctx.camera; if (camera && camera.far < 24000) { camera.far = 24000; camera.updateProjectionMatrix(); }
  const sun = ctx.map?.env?.sun ?? ctx.world?.sun, dir = new THREE.Vector3(), mean = new THREE.Color(); let sky = null;
  const update = () => {
    const env = scene.background?.isTexture ? scene.background : ctx.map?.env?.sky; if (env && env !== sky) { sky = env; mean.copy(skyLight(env)); }
    if (sun) { dir.copy(sun.position).sub(sun.target.position); if (dir.lengthSq() > 0) shared.uSunDir.value.copy(dir).normalize(); shared.uSun.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); }
    const s = shared.uSkyLight.value.copy(mean).multiplyScalar(Math.max(scene.environmentIntensity ?? 1, 0.5)), k = shared.uSunDir.value.y * 0.16; shared.uBounce.value.setRGB(s.r * 0.3 + shared.uSun.value.r * k, s.g * 0.3 + shared.uSun.value.g * k * 0.95, s.b * 0.28 + shared.uSun.value.b * k * 0.85);
  };
  update(); return { objects: [group], update, heightAt, classAt, cover, land: { height: heightAt, cover }, group };
}
