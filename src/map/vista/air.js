import * as THREE from 'three';
// Air of the wide landscape: aerial perspective, haze banks in the valleys, drifting cloud shadows, birds.
//
//   applyAir(materialOrObject)   makes any built-in three material use this air instead of scene.fog. Call it when the material is made,
//                                before its first use, so nothing is compiled twice. Safe to call again.
//   AIR_GLSL, airUniforms        the same for hand-written ShaderMaterials: spread airUniforms into `uniforms`, put AIR_GLSL in front of main():
//                                  col *= mix(vec3(1.), vec3(.55, .62, .75), 1. - airSun(worldPos));   // or only the sun part *= airSun(worldPos)
//                                  col = airApply(col, worldPos - cameraPosition, 0.);
//   build(ctx) -> { objects, update, finish(root, { height }) }   call finish(root) once every other vista part stands in `root` (world space), after
//                                terrain.js has loaded. It converts all materials, reads the relief (terrain.js heightAt, or the meshes) and puts mist and
//                                clouds where the map sees gaps between ridges, and peaks. No GPU pass, no read-back.
//                                Without that call the first update does it, which costs a second shader build.
// The haze colour is the sky itself just above the horizon, read from scene.background, so far ridges always melt into the sky that is there.
const SHADE = 'vista/air/shade.webp', CLOUDS = 'vista/air/clouds.webp', RELIEF = 256, SKY_W = 64, SKY_H = 16, SKY_LOW = -0.05, SKY_HIGH = 0.6; // sky strip: elevation range in radians
const flat = (type, data, w = 1, h = 1) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const half = (list) => Uint16Array.from(list, THREE.DataUtils.toHalfFloat);

export const airUniforms = {
  uAirSky: { value: flat(THREE.HalfFloatType, half([0.62, 0.7, 0.8, 1])) }, uAirShade: { value: flat(THREE.UnsignedByteType, new Uint8Array([0, 128, 128, 255])) },
  uAirRelief: { value: flat(THREE.HalfFloatType, half([0, -4000, 0, 1])) }, uAirReliefSize: { value: 8000 },
  uAirSunDir: { value: new THREE.Vector3(0.62, 0.52, 0.42).normalize() }, uAirSunColor: { value: new THREE.Color(1, 0.8, 0.6) },
  uAirBlue: { value: new THREE.Vector3(2.9e-5, 6.2e-5, 11.8e-5) }, // scattering per metre of clear air, a few times the real one because the land is a few times too small
  uAirHaze: { value: new THREE.Vector2(4.2e-5, 150) },             // salt haze per metre at sea level, height in which it thins out
  uAirMist: { value: new THREE.Vector4(1.3e-3, 38, 1 / 1500, 0) }, // valley haze per metre, thickness over the valley floor, 1 / size of a patch, strength
  uAirCloud: { value: new THREE.Vector4(1 / 6000, 0.88, 160, 520) }, // 1 / tile size, darkness, always sunny inside this radius around the map, full effect outside
  uAirDrift: { value: new THREE.Vector4(0.6, 0.44, 0, 0) }, uAirEnd: { value: 6000 },
};
// Shared by all stages. Everything is a fixed, short list of instructions: no loops, no branches that depend on a texture.
const COMMON = /* glsl */`
uniform sampler2D uAirSky, uAirShade; uniform vec3 uAirSunDir, uAirSunColor, uAirBlue; uniform vec2 uAirHaze; uniform vec4 uAirMist, uAirCloud, uAirDrift; uniform float uAirEnd;
float airColumn(float dy, float h) { float a = max(cameraPosition.y, 0.) / h, x = clamp(dy / h, -a, 40.); return exp(-min(a, 40.)) * (abs(x) < 1e-3 ? 1. : (1. - exp(-x)) / x); }
vec3 airSky(vec3 dir) { return texture2D(uAirSky, vec2(atan(dir.z, dir.x + 1e-5) * .15915494 + .5, clamp((asin(clamp(dir.y, -1., 1.)) - (${SKY_LOW.toFixed(3)})) / ${(SKY_HIGH - SKY_LOW).toFixed(3)}, .03, .97))).rgb; }
float airSun(vec3 p) { vec2 q = p.xz - uAirSunDir.xz / max(uAirSunDir.y, .2) * p.y; float c = texture2D(uAirShade, q * uAirCloud.x + uAirDrift.xy).r; return 1. - c * uAirCloud.y * smoothstep(uAirCloud.z, uAirCloud.w, length(p.xz)); }
vec3 airApply(vec3 col, vec3 ray, float mist) {
  float d = max(length(ray), 1e-3); vec3 dir = ray / d, p = cameraPosition + ray;
  float lift = d * airColumn(ray.y, 1600.), low = d * airColumn(ray.y, uAirHaze.y);
  float patches = smoothstep(.42, .92, .8 * texture2D(uAirShade, p.xz * uAirMist.z + uAirDrift.zw).g + .2 * texture2D(uAirShade, p.xz * uAirMist.z * 2.3 - uAirDrift.zw).b);
  float bank = uAirMist.x * uAirMist.w * mist * patches * min(d, 900.) * smoothstep(160., 700., d);
  vec3 sky = airSky(dir), T = exp(-(uAirBlue * lift + uAirHaze.x * low));
  float mu = max(dot(dir, uAirSunDir), 0.), glow = .05 + .5 * mu * mu * mu * mu; // light the haze throws towards the eye when the sun stands behind it
  float lit = .4 * airSun(cameraPosition + ray * .3) + .35 * airSun(cameraPosition + ray * .58) + .25 * airSun(cameraPosition + ray * .85); // the cloud shadows stand in the air as shafts
  vec3 air = sky * mix(.7, 1., lit) + uAirSunColor * glow * .16 * lit;
  col = mix(air, col, T); col = mix(sky * .82 + uAirSunColor * (.09 + glow * .16) * lit, col, exp(-bank));
  return mix(col, sky, smoothstep(.86, .99, d / uAirEnd));
}`;
export const AIR_GLSL = COMMON;
const VERTEX = `varying vec3 vAirRay; varying float vAirMist; uniform sampler2D uAirRelief; uniform float uAirReliefSize; uniform vec4 uAirMist;`;
const VERTEX_MAIN = `{ vAirRay = mvPosition.xyz * mat3(viewMatrix); vec3 airP = cameraPosition + vAirRay; vec4 airG = texture2D(uAirRelief, airP.xz / uAirReliefSize + .5); vAirMist = exp(-max(airP.y - airG.g, 0.) / uAirMist.y) * airG.b; }`;

/** Replaces scene.fog by the air in one material or in every material below an object. */
export function applyAir(target) {
  if (!target) return target;
  if (target.isObject3D) { target.traverse((o) => { for (const m of [o.material ?? []].flat()) applyAir(m); }); return target; }
  if (!target.isMaterial || target.userData.air || target.isShaderMaterial) return target;
  target.userData.air = true; const before = target.onBeforeCompile, key = target.customProgramCacheKey.bind(target), unlit = target.isMeshBasicMaterial || target.isPointsMaterial || target.isSpriteMaterial;
  target.onBeforeCompile = function (s, renderer) {
    before.call(this, s, renderer); Object.assign(s.uniforms, airUniforms);
    s.vertexShader = s.vertexShader.replace('#include <fog_pars_vertex>', VERTEX).replace('#include <fog_vertex>', VERTEX_MAIN);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `varying vec3 vAirRay; varying float vAirMist; ${COMMON}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float airS = airSun(cameraPosition + vAirRay); reflectedLight.directDiffuse *= airS; reflectedLight.directSpecular *= airS; }`)
      .replace('#include <fog_fragment>', `${unlit ? 'gl_FragColor.rgb *= mix(vec3(.5, .58, .72), vec3(1.), airSun(cameraPosition + vAirRay));' : ''} gl_FragColor.rgb = airApply(gl_FragColor.rgb, vAirRay, vAirMist);`);
  };
  target.customProgramCacheKey = () => key() + '|air'; target.needsUpdate = true; return target;
}

// ---- sky strip: the background as it is drawn, blurred, 64 directions x 16 heights. Works for panoramas, cube maps and sky domes.
const FACE = 128;
const skyStrip = (at) => { // at(azimuth, elevation, out) adds one sample
  const data = new Uint16Array(SKY_W * SKY_H * 4), sum = [0, 0, 0], mean = [0, 0, 0];
  for (let y = 0; y < SKY_H; y++) for (let x = 0; x < SKY_W; x++) {
    sum.fill(0); let n = 0; const el = Math.max(0.012, SKY_LOW + ((y + 0.5) / SKY_H) * (SKY_HIGH - SKY_LOW)); // below the horizon the panorama shows its own ground
    for (let j = 0; j < 5; j++) for (let i = -5; i <= 5; i++) { at(((x + 0.5) / SKY_W - 0.5) * Math.PI * 2 + i * 0.045, el + j * 0.012, sum); n++; }
    const o = (y * SKY_W + x) * 4; for (let c = 0; c < 3; c++) { const v = Math.min(6, Math.max(0, sum[c] / n)); data[o + c] = THREE.DataUtils.toHalfFloat(v); mean[c] += v / (SKY_W * SKY_H); } data[o + 3] = 15360;
  }
  if (!(mean[0] + mean[1] + mean[2] > 0.02)) return null; // nothing was read (no float target, lost context): keep the plain colour, never a black haze
  const t = flat(THREE.HalfFloatType, data, SKY_W, SKY_H); t.wrapS = THREE.RepeatWrapping; t.name = 'vista air sky'; return t;
};
// A panorama that still has its numbers in memory needs no GPU at all: no extra pass, no wait, the same on every card.
function skyFromPanorama(scene) {
  const b = scene.background, img = b?.image, d = img?.data; if (!d || !b.isDataTexture || b.mapping !== THREE.EquirectangularReflectionMapping || (b.type !== THREE.HalfFloatType && b.type !== THREE.FloatType) || d.length !== img.width * img.height * 4) return null;
  const read = b.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat : (v) => v, { width: w, height: h } = img, k = scene.backgroundIntensity, e = scene.backgroundRotation, v = new THREE.Vector3(), turn = new THREE.Matrix4().makeRotationFromEuler(e).transpose();
  return skyStrip((az, el, out) => { v.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).applyMatrix4(turn); const x = Math.floor((Math.atan2(v.z, v.x) / (2 * Math.PI) + 0.5) * w) % w, up = Math.asin(Math.min(1, Math.max(-1, v.y))) / Math.PI + 0.5, y = Math.min(h - 1, Math.floor((b.flipY ? 1 - up : up) * h)), i = (y * w + x) * 4; for (let c = 0; c < 3; c++) out[c] += Math.min(6, read(d[i + c]) * k); });
}
function readSky(renderer, scene) {
  const stage = new THREE.Scene(); let subject = stage; Object.assign(stage, { background: scene.background, backgroundIntensity: scene.backgroundIntensity, backgroundBlurriness: scene.backgroundBlurriness }); stage.backgroundRotation.copy(scene.backgroundRotation);
  if (!scene.background || scene.background.isColor) { const dome = scene.children.find((o) => /sky|himmel|dome/i.test(o.name) && o.isMesh); if (dome) subject = dome; else if (!scene.background) return null; }
  const target = new THREE.WebGLRenderTarget(FACE, FACE, { type: THREE.FloatType, depthBuffer: false }), camera = new THREE.PerspectiveCamera(90, 1, 0.1, 20000), px = [];
  const old = [renderer.getRenderTarget(), renderer.toneMapping, renderer.autoClear, renderer.shadowMap.autoUpdate]; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
  for (let f = 0; f < 4; f++) { camera.lookAt([1, 0, -1, 0][f], 0, [0, 1, 0, -1][f]); camera.updateMatrixWorld(); renderer.setRenderTarget(target); renderer.render(subject, camera); const b = new Float32Array(FACE * FACE * 4); renderer.readRenderTargetPixels(target, 0, 0, FACE, FACE, b); px.push(b); }
  renderer.setRenderTarget(old[0]); renderer.toneMapping = old[1]; renderer.autoClear = old[2]; renderer.shadowMap.autoUpdate = old[3]; target.dispose();
  const at = (az, el, out) => { // az 0 = +x, a quarter turn = +z; faces look along +x +z -x -z
    const f = ((Math.round(az / (Math.PI / 2)) % 4) + 4) % 4, a = az - Math.round(az / (Math.PI / 2)) * (Math.PI / 2), u = Math.tan(a), v = Math.tan(el) / Math.cos(a);
    const i = ((Math.min(FACE - 1, Math.max(0, Math.floor((v * 0.5 + 0.5) * FACE))) * FACE) + Math.min(FACE - 1, Math.max(0, Math.floor((u * 0.5 + 0.5) * FACE)))) * 4; for (let c = 0; c < 3; c++) out[c] += Math.min(px[f][i + c], 6);
  };
  return skyStrip(at);
}

// ---- relief: height of the land and of the valley floor around every point. The triangles are drawn into a small height map by the CPU:
// no extra pass, shader or read-back on the GPU. Land that is only raised in a vertex shader passes its own height(x, z) to finish().
function readRelief(root, height) {
  const box = new THREE.Box3(), list = [], sea = -1.6, n = RELIEF, H = new Float32Array(n * n).fill(sea); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isBatchedMesh || o.isSkinnedMesh || o.userData.air === 'own') return; const g = o.geometry; if (!g.attributes.position || g.isInstancedBufferGeometry) return; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 150 && ![o.material].flat()[0].transparent) { list.push(o); box.expandByObject(o); } });
  if (!list.length && !height) return null;
  const size = height && !list.length ? 16000 : Math.min(16000, 2 * Math.max(500, -box.min.x, box.max.x, -box.min.z, box.max.z)), cell = size / n;
  if (height) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const h = height((x + 0.5) * cell - size / 2, (z + 0.5) * cell - size / 2); if (h > sea) H[z * n + x] = h; }
  else for (const o of list) {
    const p = o.geometry.attributes.position, index = o.geometry.index, v = new THREE.Vector3(), P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P[i * 3] = (v.x + size / 2) / cell - 0.5; P[i * 3 + 1] = v.y; P[i * 3 + 2] = (v.z + size / 2) / cell - 0.5; }
    for (let t = 0, m = index ? index.count : p.count; t + 2 < m; t += 3) {
      const a = (index ? index.getX(t) : t) * 3, b = (index ? index.getX(t + 1) : t + 1) * 3, c = (index ? index.getX(t + 2) : t + 2) * 3, ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2];
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(n - 1, Math.floor(Math.max(ax, bx, cx))), z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(n - 1, Math.floor(Math.max(az, bz, cz))); if (x0 > x1 || z0 > z1) continue;
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(area) < 1e-9) continue;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area, w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area; if (u < -1e-6 || w < -1e-6 || u + w > 1.000001) continue; const h = P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w; if (h > H[z * n + x]) H[z * n + x] = h; }
    }
  }
  const pass = (a, r, f) => { for (const [s, l] of [[1, n], [n, 1]]) { const b = new Float32Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let v = f === 'mean' ? 0 : a[i * l + j * s]; for (let k = -r; k <= r; k++) { const w = a[i * l + Math.min(n - 1, Math.max(0, j + k)) * s]; v = f === 'mean' ? v + w : f === 'min' ? Math.min(v, w) : Math.max(v, w); } b[i * l + j * s] = f === 'mean' ? v / (2 * r + 1) : v; } a = b; } return a; };
  const r = Math.max(2, Math.round(260 / cell)), floor = pass(pass(H, r, 'min'), r, 'mean'), top = pass(pass(H, 2 * r, 'max'), r, 'mean'), data = new Uint16Array(n * n * 4), deep = new Float32Array(n * n), toHalf = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n * n; i++) { const land = Math.min(1, Math.max(0, (floor[i] - sea) / 12)); deep[i] = Math.min(1, Math.max(0, (top[i] - floor[i] - 25) / 130)) * (0.35 + 0.65 * land); data[i * 4] = toHalf(H[i]); data[i * 4 + 1] = toHalf(floor[i]); data[i * 4 + 2] = toHalf(deep[i]); data[i * 4 + 3] = 15360; }
  const texture = flat(THREE.HalfFloatType, data, n, n); texture.name = 'vista air relief'; const at = (a, x, z) => a[Math.min(n - 1, Math.max(0, Math.floor((z / size + 0.5) * n))) * n + Math.min(n - 1, Math.max(0, Math.floor((x / size + 0.5) * n)))];
  return { texture, size, cell, sea, height: (x, z) => at(H, x, z), floor: (x, z) => at(floor, x, z), top: (x, z) => at(top, x, z), deep: (x, z) => at(deep, x, z) };
}

// ---- banks of mist in the valleys and small clouds that hang on the peaks: real clouds cut from a photo, one draw call.
const CELLS = [[0, 0.75, 1, 0.25], [0, 0.5, 1, 0.25], [0, 0.25, 0.5, 0.25], [0.5, 0.25, 0.5, 0.25], [0, 0, 0.5, 0.25], [0.5, 0, 0.5, 0.25]]; // u, v, width, height in the atlas, v from the bottom
function banks(relief, random, atlas) {
  // The eye never leaves the map, so every bank is chosen by what the map sees. One look along each direction over the relief finds the gaps in
  // which the land dips behind a ridge: mist stands there and lifts the next slope off the ridge in front. The skyline gets the peak clouds.
  const list = [], eye = 8, far = relief.size / 2 * 0.96, gaps = [], tops = [], rays = 240, apart = (l, a, d, gap) => l.every((b) => Math.hypot(b.x - Math.cos(a) * d, b.z - Math.sin(a) * d) > gap);
  for (let k = 0; k < rays; k++) {
    const a = ((k + 0.5) / rays) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); let high = -1, from = 0, low = 0, crest = 0;
    for (let d = 260; d < far; d += Math.max(30, relief.cell * 0.6)) {
      const h = relief.height(ca * d, sa * d), t = (h - eye) / d; if (t < high) { low = Math.min(low, h); continue; }
      const wide = d - from; if (from && wide > 240 && crest - low > 25 && crest > relief.sea + 12) { let rise = high; for (let e = d; e < Math.min(far, d + wide); e += relief.cell) rise = Math.max(rise, (relief.height(ca * e, sa * e) - eye) / e); if (rise - high > 0.02) gaps.push({ a, d: from + wide * 0.72, t: high, rise: rise - high, s: Math.min(wide, 1600) / 1600 + Math.min(crest - low, 200) / 200 + Math.min(rise - high, 0.15) * 6 + random() * 0.7 }); }
      high = t; from = d; low = crest = h;
    }
    if (from > 2200 && crest > 260) tops.push({ a, d: from, t: high, h: crest });
  }
  gaps.sort((x, y) => y.s - x.s); const mist = []; for (const g of gaps) { const w = Math.min(1500, g.d * (0.3 + random() * 0.22)); if (mist.length >= 26 || !apart(mist, g.a, g.d, w * 0.55)) continue;
    const h = Math.min(w * (0.15 + random() * 0.05), g.d * g.rise * 0.5 + 16); mist.push({ x: Math.cos(g.a) * g.d, z: Math.sin(g.a) * g.d, w, h: h * 1.5, y: eye + g.t * g.d - h * 0.5, cell: random() < 0.5 ? 0 : 1, a: 0.36 + random() * 0.22, soft: 18 + g.d * 0.008, near: 260 }); }
  const peak = []; for (const t of tops.filter((t, i) => tops.every((o, j) => Math.abs(i - j) > 4 || o.t <= t.t)).sort((x, y) => y.t - x.t)) { if (peak.length >= 9 || !apart(peak, t.a, t.d, 700)) continue;
    const w = t.d * (0.15 + random() * 0.12), front = peak.length % 3 !== 2, d = t.d * (front ? 0.955 : 1.06), a = t.a + (random() - 0.5) * 0.09; peak.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, w, h: w * (0.36 + random() * 0.1), y: eye + t.t * d - w * (front ? 0.3 : 0.12), cell: 2 + Math.floor(random() * 4), a: 0.85, soft: 55, near: 900 }); }
  list.push(...mist, ...peak);
  if (!list.length) return null;
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), at = new Float32Array(list.length * 4), dim = new Float32Array(list.length * 4), cell = new Float32Array(list.length * 4), look = new Float32Array(list.length * 2);
  list.sort((a, b) => b.x ** 2 + b.z ** 2 - a.x ** 2 - a.z ** 2); // far to near, the eye never leaves the map
  list.forEach((b, i) => { at.set([b.x, b.y, b.z, random() * 6.28], i * 4); dim.set([b.w, b.h, Math.atan2(-b.x, -b.z), b.soft], i * 4); const c = CELLS[b.cell], flip = random() < 0.5; cell.set(flip ? [c[0] + c[2], c[1], -c[2], c[3]] : c, i * 4); look.set([b.a, b.near], i * 2); });
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (const [n, a, s] of [['aAt', at, 4], ['aSize', dim, 4], ['aCell', cell, 4], ['aLook', look, 2]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, s)); g.instanceCount = list.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), relief.size);
  const m = new THREE.ShaderMaterial({ name: 'vista mist banks', transparent: true, depthWrite: false, uniforms: { ...airUniforms, uTime: { value: 0 }, uAtlas: { value: atlas } },
    vertexShader: /* glsl */`attribute vec4 aAt, aSize, aCell; attribute vec2 aLook; uniform float uTime; varying vec2 vUv; varying vec3 vP; varying vec4 vLook;
      void main() { float s = sin(aSize.z), c = cos(aSize.z), drift = sin(uTime * .006 + aAt.w) * aSize.x * .12; vP = vec3(aAt.x + c * (position.x * aSize.x + drift), aAt.y + position.y * aSize.y * (1. + .08 * sin(uTime * .021 + aAt.w * 3.)), aAt.z - s * (position.x * aSize.x + drift));
        vUv = aCell.xy + (vec2(position.x + .5, position.y)) * aCell.zw; vLook = vec4(aLook.x * (.85 + .15 * sin(uTime * .017 + aAt.w * 5.)), aLook.y, aSize.w, aAt.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: /* glsl */`${COMMON} uniform sampler2D uAtlas, uAirRelief; uniform float uAirReliefSize; varying vec2 vUv; varying vec3 vP; varying vec4 vLook;
      void main() { vec4 t = texture2D(uAtlas, vUv); vec3 ray = vP - cameraPosition; float d = length(ray), over = vP.y - texture2D(uAirRelief, vP.xz / uAirReliefSize + .5).r;
        float a = t.a * vLook.x * smoothstep(0., vLook.z, over) * smoothstep(vLook.y, vLook.y * 1.8, d); if (a < .004) discard;
        vec3 dir = ray / d, sky = airSky(vec3(dir.x, .12, dir.z)); float mu = max(dot(dir, uAirSunDir), 0.); vec3 col = sky * (.5 + .45 * t.r) + uAirSunColor * t.r * t.r * (.8 + .4 * mu * mu * mu);
        gl_FragColor = vec4(airApply(col, ray, 0.), a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'vista mist banks'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.air = 'own'; mesh.matrixAutoUpdate = false; return mesh;
}

// ---- birds: one gull mesh, wings bent in the vertex shader, every flight path is a few numbers. One draw call, nothing to do per bird on the CPU.
function gull() {
  const pos = [], col = [], idx = [], part = [], C = (h) => new THREE.Color(h), white = C(0xf2f1ec), grey = C(0x8d979f), black = C(0x23252a), bill = C(0xd9a02c), t = new THREE.Color();
  const add = (x, y, z, c, wing = 0) => { pos.push(x, y, z); part.push(wing); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  // Body: rings along z, the bill points to -z. [z, half width, half height, centre height]
  const rings = [[-0.335, 0.002, 0.002, 0.004], [-0.325, 0.006, 0.009, 0.006], [-0.285, 0.011, 0.014, 0.012], [-0.272, 0.026, 0.028, 0.018], [-0.235, 0.04, 0.042, 0.022], [-0.195, 0.04, 0.043, 0.018], [-0.14, 0.055, 0.056, 0.006], [-0.05, 0.072, 0.07, 0], [0.05, 0.068, 0.062, 0.002], [0.14, 0.045, 0.04, 0.01], [0.2, 0.034, 0.018, 0.014], [0.3, 0.075, 0.005, 0.014], [0.325, 0.07, 0.002, 0.014]], seg = 12;
  rings.forEach(([z, w, h, y], r) => { for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, up = Math.sin(a); add(Math.cos(a) * w, y + up * h, z, z < -0.28 ? bill : t.copy(white).lerp(grey, up > 0.3 && z > -0.13 && z < 0.17 ? 0.9 : 0)); } if (r) for (let i = 0; i < seg; i++) { const a = (r - 1) * seg + i, b = (r - 1) * seg + ((i + 1) % seg); idx.push(a, a + seg, b, b, a + seg, b + seg); } });
  // Wings: leading edge, chord and thickness over the half span; the tip sweeps back like a gull's.
  const lead = [[0.04, -0.12], [0.16, -0.155], [0.3, -0.165], [0.42, -0.13], [0.54, -0.07], [0.64, 0.0], [0.7, 0.055]], chord = [0.21, 0.2, 0.175, 0.15, 0.115, 0.07, 0.015], across = [[0, 0], [0.12, 1], [0.4, 0.8], [0.75, 0.35], [1, 0]];
  for (const s of [1, -1]) for (const under of [0, 1]) { const start = pos.length / 3, m = across.length;
    lead.forEach(([x, z], i) => across.forEach(([u, h]) => add(s * x, 0.035 + (under ? -0.1 : 1) * h * 0.02 * (1 - i / 8), z + u * chord[i], i > 4 ? black : t.copy(under ? white : grey).lerp(white, u > 0.95 ? 0.9 : 0).lerp(black, i === 4 && u > 0.5 ? 0.6 : 0), 1)));
    for (let i = 1; i < lead.length; i++) for (let j = 1; j < m; j++) { const a = start + (i - 1) * m + j - 1, b = a + 1, c = a + m, d = c + 1; (s > 0) === !under ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// [centre x, z, radius x, radius z, height, spread, speed m/s, birds, size, kind]; the first circle over the quay, the last one is a line of cormorants far out along the coast
const FLOCKS = [[66, 6, 26, 40, 15, 9, 8.5, 9, 1, 0], [4, -6, 46, 34, 33, 10, 9, 6, 1, 0], [170, -70, 90, 60, 24, 20, 9.5, 14, 1, 0], [120, 150, 60, 80, 30, 24, 9, 10, 1, 0], [-210, -190, 80, 110, 85, 30, 10, 10, 1.05, 0], [560, 40, 460, 900, 46, 3, 15, 13, 1.25, 1]];
function birds(random, time) {
  const n = FLOCKS.reduce((s, f) => s + f[7], 0), path = new Float32Array(n * 4), fly = new Float32Array(n * 4), wing = new Float32Array(n * 4), mesh = new THREE.InstancedMesh(gull(), new THREE.MeshStandardMaterial({ name: 'vista birds', vertexColors: true, roughness: 0.75, metalness: 0 }), n); let i = 0; const c = new THREE.Color();
  for (const [x, z, rx, rz, y, spread, speed, count, size, line] of FLOCKS) for (let k = 0; k < count; k++, i++) {
    const v = random, q = line ? 1 : 0.62 + v() * 0.6, side = k % 2 ? 1 : -1, row = Math.ceil(k / 2);
    path.set(line ? [x, z, rx + side * row * 2.6, rz + side * row * 2.6] : [x + (v() - 0.5) * 14, z + (v() - 0.5) * 14, rx * q, rz * q], i * 4);
    fly.set([y + (v() - 0.5) * 2 * spread, line ? 2.2 - (row * 3.4) / ((rx + rz) / 2) : v() * 6.283, ((line || v() < 0.7 ? 1 : -1) * speed * (0.88 + v() * 0.24 * (1 - line))) / (((rx + rz) / 2) * q), line ? 0 : 1 + v() * 2.5], i * 4);
    wing.set([size * (0.92 + v() * 0.16), line ? 5.2 + v() * 0.4 : 2.7 + v() * 0.6, v() * 6.283, line], i * 4); mesh.setMatrixAt(i, new THREE.Matrix4()); mesh.setColorAt(i, line ? c.setRGB(0.05, 0.052, 0.055) : c.setScalar(0.88 + v() * 0.12));
  }
  for (const [n2, a] of [['aPath', path], ['aFly', fly], ['aWing', wing]]) mesh.geometry.setAttribute(n2, new THREE.InstancedBufferAttribute(a, 4));
  mesh.name = 'vista birds'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.air = 'own';
  mesh.material.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aPath, aFly, aWing; attribute float aPart; uniform float uTime; mat3 airTurn; vec3 airAt; vec2 airFold; vec2 airRot(vec2 p, float a) { float s = sin(a), c = cos(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
void airFlight() {
  float a = aFly.y + aFly.z * uTime, ca = cos(a), sa = sin(a), w = a * 2. + aWing.z; airAt = vec3(aPath.x + ca * aPath.z, aFly.x + sin(w) * aFly.w, aPath.y + sa * aPath.w);
  vec3 go = normalize(vec3(-sa * aPath.z, 2. * cos(w) * aFly.w, ca * aPath.w) * sign(aFly.z)), side = normalize(cross(go, vec3(0., 1., 0.))), up = cross(side, go);
  float bank = clamp(aFly.z * abs(aFly.z) * aPath.z * .1 + .12 * sin(uTime * .7 + aWing.z), -.7, .7); vec3 s2 = side * cos(bank) - up * sin(bank); airTurn = mat3(s2, cross(s2, go), -go);
  float beat = mix(smoothstep(-.1, .55, sin(uTime * .42 + aWing.z * 4.) + .5 * cos(w)), 1., aWing.w), f = uTime * aWing.y * 6.283 + aWing.z * 9.; airFold = mix(vec2(.16, -.2), vec2(.1 + .55 * sin(f), .5 * sin(f - 1.1) - .15), beat);
}`)
      .replace('#include <beginnormal_vertex>', `airFlight(); vec3 objectNormal = normal; float airK = sign(position.x), airX = abs(position.x), airOut = step(.29, airX) * aPart;
{ vec3 n = vec3(objectNormal.x * airK, objectNormal.yz); float w = smoothstep(.03, .09, airX) * aPart; n.xy = airRot(n.xy, (airFold.x + airOut * airFold.y) * w); objectNormal = airTurn * vec3(n.x * airK, n.yz); }
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif`)
      .replace('#include <begin_vertex>', `vec3 transformed; { vec3 p = vec3(airX, position.yz); float w = smoothstep(.03, .09, airX) * aPart; if (airX * aPart > .3) p.xy = vec2(.3, .035) + airRot(p.xy - vec2(.3, .035), airFold.y); p.xy = vec2(.04, .035) + airRot(p.xy - vec2(.04, .035), airFold.x * w); transformed = airTurn * (vec3(p.x * airK, p.yz) * aWing.x) + airAt; }`);
  };
  mesh.material.customProgramCacheKey = () => 'vista birds'; return mesh;
}

export function build(ctx) {
  const { scene, renderer, assets } = ctx, map = ctx.map ?? {}, u = airUniforms, group = new THREE.Group(), time = { value: 0 }, random = map.random?.(ctx.map?.layout?.seed ?? 7) ?? (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })(); group.name = 'vista air';
  u.uAirShade.value = assets.texture(SHADE); const flock = applyAir(birds(random, time)); group.add(flock); let mist = null, done = false, seen = null, strength = 0, reads = 0;
  const sun = map.env?.sun ?? ctx.world?.sun, dir = new THREE.Vector3(), readSunAndSky = () => {
    if (sun) { dir.copy(sun.position).sub(sun.target.position); if (dir.lengthSq() > 0) u.uAirSunDir.value.copy(dir).normalize(); u.uAirSunColor.value.copy(sun.color).multiplyScalar(Math.min(sun.intensity, 8) / Math.PI); }
    u.uAirEnd.value = ctx.camera?.far ?? 6000; const key = scene.background, power = scene.backgroundIntensity;
    // Only a sky without its numbers in memory is read back from the GPU, which makes the CPU wait: once, and again only for a really different sky and never during a match.
    if (reads && (ctx.state === 'playing' || reads > 6 || (key === seen && Math.abs(power - strength) <= 0.05 * strength))) return; seen = key; strength = power; reads++;
    try { const s = skyFromPanorama(scene) ?? readSky(renderer, scene); if (s) { const old = u.uAirSky.value; u.uAirSky.value = s; old.dispose(); } } catch (e) { console.warn('[vista air] sky not readable, plain haze colour is used', e); }
  };
  let ground = null; import('./terrain.js').then(async (t) => { await t.loadGround?.(ctx); ground = t.heightAt; }).catch(() => {}); // its mesh leaves out land the map cannot see, its height map does not
  const finish = (root, { height = ground } = {}) => {
    if (done || !root) return; done = true; applyAir(root); readSunAndSky(); const r = readRelief(root, height); if (!r) return;
    u.uAirRelief.value.dispose(); u.uAirRelief.value = r.texture; u.uAirReliefSize.value = r.size; u.uAirMist.value.w = 1; mist = banks(r, random, assets.texture(CLOUDS)); if (mist) { mist.material.uniforms.uTime = time; group.add(mist); }
  };
  return {
    objects: [group], finish, group,
    update(dt) {
      if (!done) { let root = group.parent; while (root?.parent && root.parent !== scene && !/^vista$/i.test(root.name)) root = root.parent; finish(root); }
      time.value += dt; readSunAndSky(); const d = u.uAirDrift.value; d.x -= dt * 11 * u.uAirCloud.value.x; d.y -= dt * 5.5 * u.uAirCloud.value.x; d.z += dt * 0.0006; d.w += dt * 0.0002;
    },
  };
}
