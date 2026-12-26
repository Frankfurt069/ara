// Light of the Salzwerk besides the sun. The soft part was calculated once (tools/maps/salzwerk/light.mjs) and lies in a small 3D picture: the mean light of every place and the direction it comes from.
// Every material of the map reads it in place of the even light of the sky, so rooms are lit from their windows and lamps, corners are dark and the ground throws sunlight up at the walls.
// The lamps are part of it: no point lights, which would cost every pixel and shine through the walls. Glossy things reflect the pictures of maps/salzwerk/probes.js. Phones take the mean light alone.
import * as THREE from 'three';
import grid from '../maps/salzwerk/light.json';
import { loadProbes, mirrorCode, PROBES } from '../maps/salzwerk/probes.js';
export async function build(ctx, L) {
  if (typeof document === 'undefined') return { objects: [] };
  const [nx, ny, nz] = grid.size, floors = ctx.mobile ? ny : ny * 2, t = new THREE.Data3DTexture(await read(nx, ny, nz, floors), nx, floors, nz); t.name = 'salzwerk light'; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true;
  let probe = null; if (!ctx.mobile && !ctx.params?.has('noprobe')) try { probe = await loadProbes(ctx); } catch (e) { console.warn('[salzwerk probes]', e?.message ?? e); }
  const S = grid.step, uniforms = { tRoom: { value: t }, uRoomMin: { value: new THREE.Vector3(...grid.min).subScalar(S / 2) }, uRoomSize: { value: new THREE.Vector3(nx, ny, nz).multiplyScalar(S) }, uRoomLeast: { value: new THREE.Color(0.017, 0.019, 0.022) }, uRoomSky: { value: new THREE.Color(0.40, 0.46, 0.54) }, uRoomLand: { value: new THREE.Color(0.23, 0.22, 0.19) } }; if (probe) uniforms.tProbe = { value: probe };
  // How bright the probes' own places are: a dark corner of the hall reflects less than its middle.
  const lum = (p) => { const [i, j, k] = p.map((v, a) => Math.min(grid.size[a] - 1, Math.max(0, Math.round((v - grid.min[a]) / S)))), o = ((k * floors + j) * nx + i) * 4, d = t.image.data; return Math.max(0.02, [0, 1, 2].reduce((s, c) => s + (d[o + c] / 255) ** 2 * grid.scale / 3, 0)); };
  const code = probe ? mirrorCode(PROBES.map((p) => lum(p.at))) : '', done = new Set();
  ctx.map.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!done.has(m) && (m.isMeshStandardMaterial || m.isMeshLambertMaterial)) { done.add(m); room(m, uniforms, code, ny, !!ctx.mobile); } });
  return { objects: [], dispose() { t.dispose(); probe?.dispose(); } };
}
/** The picture holds 4 x 7 floors of the grid with the light and, below, the same with the direction. In the game all floors stand on top of each other. */
async function read(nx, ny, nz, floors) {
  const r = await fetch(`${import.meta.env.BASE_URL}maps/salzwerk/light.webp`); if (!r.ok) throw new Error(`light.webp ${r.status}`); const image = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const W = nx * 4, H = nz * 7; if (image.width !== W || image.height !== H * 2) throw new Error('light.webp has another size than light.json'); const c = document.createElement('canvas'); c.width = W; c.height = H * floors / ny; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); image.close();
  const px = new Uint32Array(g.getImageData(0, 0, W, c.height).data.buffer), out = new Uint32Array(nx * floors * nz); for (let j = 0; j < floors; j++) for (let k = 0; k < nz; k++) { const e = j % ny, from = ((Math.floor(j / ny) * H + Math.floor(e / 4) * nz + k) * W) + (e % 4) * nx; out.set(px.subarray(from, from + nx), (k * floors + j) * nx); } c.width = c.height = 1; const bytes = new Uint8Array(out.buffer);
  // The eye opens in a room: hall, office and pump house are lifted, dark places more than bright ones, and lose some of the colour that the brick walls outside throw in.
  const at = (v, a) => Math.round((v - grid.min[a]) / grid.step), k4 = grid.scale; for (const [x0, x1, z0, z1, y1, gain, lift, grey] of EYE) for (let j = 0; j <= at(y1, 1); j++) for (let k = at(z0, 2); k <= at(z1, 2); k++) for (let i = at(x0, 0); i <= at(x1, 0); i++) {
    const o = ((k * floors + j) * nx + i) * 4, c3 = [0, 1, 2].map((a) => (bytes[o + a] / 255) ** 2 * k4), m = (c3[0] + c3[1] + c3[2]) / 3, up = (gain * m + lift * (1 - Math.exp(-m / 0.03))) / Math.max(m, 1e-5); for (let a = 0; a < 3; a++) bytes[o + a] = Math.min(255, Math.sqrt((c3[a] + (m - c3[a]) * grey) * up / k4) * 255); }
  return bytes;
}
// x0, x1, z0, z1, height, gain, least light, how much colour goes
const EYE = [[-39.9, -12.1, -31.9, -8.1, 10.4, 2.1, 0.06, 0.45], [14.1, 37.9, -31.9, -14.1, 7, 1.7, 0.24, 0.6], [-39.9, -24.1, 16.1, 29.9, 4.3, 1.8, 0.08, 0.45]];
const DECLARE = 'uniform highp sampler3D tRoom; uniform vec3 uRoomMin, uRoomSize, uRoomLeast, uRoomSky, uRoomLand;';
function room(m, uniforms, code, ny, plain) {
  const shiny = code && m.isMeshStandardMaterial, before = m.onBeforeCompile, key = m.customProgramCacheKey(), half = (0.5 / ny).toFixed(5); m.customProgramCacheKey = () => `${key}|salzwerk-room${shiny ? '-mirror' : ''}`;
  m.onBeforeCompile = function (s, renderer) {
    before.call(this, s, renderer); Object.assign(s.uniforms, uniforms);
    const light = plain ? 'texture(tRoom, roomQ).rgb; roomL *= roomL * SCALE; float roomW = 1.;' : `texture(tRoom, vec3(roomQ.x, roomQ.y * .5, roomQ.z)).rgb; roomL *= roomL * SCALE; vec3 roomD = texture(tRoom, vec3(roomQ.x, roomQ.y * .5 + .5, roomQ.z)).rgb * 2. - 1.; float roomW = 1. + dot(roomD, roomN); roomW *= roomW / (1. + dot(roomD, roomD) / 3.);`;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\n${DECLARE}${shiny ? code : ''}`).replace('#include <lights_fragment_maps>', () => `
#ifdef RE_IndirectDiffuse
vec3 roomN = geometryNormal * mat3(viewMatrix), roomP = cameraPosition - vViewPosition * mat3(viewMatrix) + roomN * ${grid.step.toFixed(2)}, roomQ = (roomP - uRoomMin) / uRoomSize, roomO = max(abs(roomQ - .5) - .5, 0.) * uRoomSize; float roomFar = clamp(max(max(roomO.x, roomO.z), roomO.y) * .25, 0., 1.); roomQ.y = clamp(roomQ.y, ${half}, 1. - ${half});
vec3 roomL = ${light.replace(/SCALE/g, (grid.scale * 1.12).toFixed(2))} roomL = mix(roomL, mix(uRoomLand, uRoomSky, .6), roomFar); /* what looks up sees blue sky, what looks down sees sunny ground */ vec3 roomT = mix(vec3(1.09, .98, .85), vec3(.89, 1.03, 1.24), roomN.y * .5 + .5);
irradiance += PI * (mix(roomL * roomW * roomT, mix(uRoomLand, uRoomSky, roomN.y * .5 + .5), roomFar) + uRoomLeast);
#endif
#ifdef RE_IndirectSpecular
{ float roomH = dot(roomL, vec3(.3333)) + .012; vec3 roomR = reflect(-geometryViewDir, geometryNormal); roomR = normalize(mix(roomR, geometryNormal, pow4(material.roughness)) + 1e-5) * mat3(viewMatrix);
${shiny ? 'radiance += mix(swMirror(roomP, roomR, material.roughness, roomH), roomL, smoothstep(.5, .95, material.roughness));' : `#ifdef USE_ENVMAP
radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(roomH / .4, .05, 1.2);
#endif`}
}
#endif`);
  };
  m.needsUpdate = true;
}
