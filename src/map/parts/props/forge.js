// The workshop of the movable things (containers, vehicles, crates, stacks). Everything is built around the origin with the helpers of salzwerk/shapes.js and then put on the map as often as needed.
//   const b = forge(ctx, 'truck'); b.box('pBlack', ...); const parts = b.cast();                 geometry by material
//   const y = yard(ctx, 'props_vehicles'); y.put(parts, [{ matrix, tint: 0x3f8480, wear: 0.5 }]); objects = y.objects()
// Colours starting with p (PALETTE) are not materials: they become colour, roughness, metal and rust in the vertices, so that a whole truck is one draw call. Three materials share them: metal, stone, cloth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bench } from '../../salzwerk/shapes.js';
import { boards } from '../../salzwerk/surface.js';
import letters from '../../salzwerk/letters.json';
import { writing } from '../../salzwerk/shapes.js';

// name: [colour, roughness, metalness, rust 0..1, takes the colour of the instance, family]
export const PALETTE = {
  pPaint: [0xffffff, 0.52, 0, 0.5, 1], pPaintOld: [0xd8d2c6, 0.62, 0, 0.8, 1], pSmooth: [0xffffff, 0.4, 0, 0.26, 1], pGalv: [0xa4aaab, 0.46, 0.75, 0.3], pZinc: [0xb9bdbd, 0.4, 0.8, 0.12], pSteel: [0x8f9495, 0.34, 0.9, 0.22], pShine: [0xd4d8d9, 0.16, 0.95, 0.03], pRust: [0x6d4a33, 0.86, 0.1, 0.85], pIron: [0x3d3a37, 0.6, 0.45, 0.62],
  pBlack: [0x1e2022, 0.62, 0, 0.42], pGloss: [0x121315, 0.32, 0, 0.05], pDark: [0x070707, 1, 0, 0], pRubber: [0x1b1b1c, 0.88, 0, 0], pTyre: [0x232222, 0.92, 0, 0], pPlastic: [0x2b2c2d, 0.56, 0, 0], pPlate: [0xc9cbc4, 0.42, 0.55, 0.1], pCream: [0xd9d0b4, 0.5, 0, 0.24], pWhite: [0xe3e0d6, 0.5, 0, 0.26], pRed: [0x93271d, 0.48, 0, 0.42], pYellow: [0xd39a24, 0.5, 0, 0.34], pOrange: [0xb4551f, 0.5, 0, 0.3], pGreen: [0x3f5e49, 0.52, 0, 0.36], pTeal: [0x2f7672, 0.52, 0, 0.38], pBlue: [0x2d4d69, 0.52, 0, 0.36], pGrey: [0x7c8180, 0.55, 0, 0.36], pInside: [0xb9b8ab, 0.6, 0, 0.42],
  pLampClear: [0xdfe4e6, 0.12, 0.35, 0], pLampRed: [0x8c120d, 0.16, 0, 0], pLampAmber: [0xc8650f, 0.16, 0, 0], pBrass: [0xa88343, 0.36, 0.85, 0.06], pPaper: [0xddd5c0, 0.9, 0, 0], pBand: [0x55585a, 0.38, 0.8, 0.3], pTape: [0x1d2a33, 0.4, 0, 0], pDash: [0x24262a, 0.75, 0, 0], pBakelite: [0x120f0c, 0.3, 0, 0], pDial: [0xe6e0d0, 0.5, 0, 0],
  sConcrete: [0xa8a298, 0.88, 0, 0.4, 0, 'stone'], sBrick: [0x8a5442, 0.9, 0, 0.25, 0, 'stone'], sBrickDark: [0x6a4036, 0.88, 0, 0.25, 0, 'stone'], sBrickPale: [0x9f705a, 0.92, 0, 0.3, 0, 'stone'], sBrickBurnt: [0x553a36, 0.8, 0, 0.2, 0, 'stone'],
  cJute: [0xb39a72, 0.98, 0, 0.3, 1, 'cloth'], cBag: [0xd6d0c2, 0.62, 0, 0.2, 1, 'cloth'], cStraw: [0xb79a58, 0.9, 0, 0, 0, 'cloth'], cCanvas: [0x66705a, 0.95, 0, 0.3, 1, 'cloth'], cSeat: [0x2c2622, 0.6, 0, 0.2, 0, 'cloth'], cRope: [0xa38c5f, 0.96, 0, 0, 0, 'cloth'], cBlue: [0x2c5878, 0.62, 0, 0.2, 0, 'cloth'], cTeal: [0x2c6d68, 0.62, 0, 0.2, 0, 'cloth'],
};
// What salzwerk/things.js calls by the names of whole materials
const ALIAS = { swSteel: 'pSteel', swShadow: 'pDark', swRubber: 'pRubber', galvanisedOld: 'pGalv', galvanised: 'pZinc', swRope: 'cRope', swBlack: 'pBlack', swDial: 'pDial', swPaper: 'pPaper' };
const tileOf = (e) => (e[5] === 'stone' ? 1.3 : e[5] === 'cloth' ? 0.42 : 1.7);
// family: [first set, brightness that makes its mean 1, second set (under the coat), repeats against the first, strength of the relief]
const FAMILY = { metal: ['maps/hallenbad/textures/paint/', 1, 'textures/MapRust/', 0.8, 0.5], stone: ['textures/Concrete034/', 1, 'textures/Concrete047A/', 1.7, 1], cloth: ['maps/gerbergasse/textures/jute/', 1, 'maps/gerbergasse/textures/jute/', 1, 1] };
const MEAN = { metal: 1.61, stone: 2.07, cloth: 5.7 };

const NOISE = /* glsl */`float fc(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(fc(i), fc(i + vec3(1.,0.,0.)), f.x), mix(fc(i + vec3(0.,1.,0.)), fc(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(fc(i + vec3(0.,0.,1.)), fc(i + vec3(1.,0.,1.)), f.x), mix(fc(i + vec3(0.,1.,1.)), fc(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`;
// What years outside do. All in the frame of the thing itself, so that rust sits on its edges and dirt at its foot wherever it stands.
const COAT = {
  metal: /* glsl */`float thr = mix(.88, .565, fRust), field = fa * .42 + fb * .5 + run * .08 + (run - .5) * .26 * (1. - up) + fWear * .17, chip = smoothstep(thr - .018, thr + .018, field) * step(.01, fRust), halo = smoothstep(thr - .14, thr, field) * (1. - chip), streak = smoothstep(.5, .8, run * .62 + fa * .38 + fWear * .12) * (1. - up) * min(1., fRust * 2.);
float scratch = smoothstep(.79, .86, fn(vec3(vO.x * 9. + vO.y * 60., vO.y * 7. - vO.x * 5., vO.z * 9. + vO.y * 47.))) * smoothstep(.45, .65, fa) * step(.01, fRust);
vec3 under = texture2D(tUnder, vMapUv * uUnder).rgb; coat *= mix(.84, 1.1, fa); coat = mix(coat, vec3(dot(coat, vec3(.3, .5, .2))) * 1.15, .08 + .2 * smoothstep(.45, .75, fa) * step(.01, fRust)); coat = mix(coat, coat * vec3(.72, .5, .34), halo * fRust); coat = mix(coat, coat * vec3(.55, .44, .33), streak * .72); coat = mix(coat, vec3(.17, .075, .032) + coat * .3, smoothstep(.56, .78, run * .5 + fa * .38 + fWear * .2) * (1. - up) * fRust * .8); coat = mix(coat, coat * 1.45 + .03, scratch * .4);
coat = mix(coat, under * vec3(1.8, 2.5, 2.9) * mix(.7, 1.2, fa), chip * .96);`,
  stone: /* glsl */`float chip = smoothstep(.62, .66, fa * .35 + fb * .65 + fWear * .2), streak = smoothstep(.48, .8, run * .6 + fa * .4) * (1. - up); vec3 under = texture2D(tUnder, vMapUv * uUnder).rgb;
coat *= mix(.78, 1.14, fa) * mix(.9, 1.08, fb); coat = mix(coat, coat * vec3(.6, .56, .5), streak * fRust); coat = mix(coat, coat * 1.16 + under * .05, chip * .6);`,
  cloth: /* glsl */`float chip = 0., streak = smoothstep(.42, .72, run * .3 + fa * .7); coat *= mix(.74, 1.16, fa) * mix(.9, 1.06, fb); coat = mix(coat, coat * vec3(.5, .43, .35), streak * min(1., fRust * 2.2));`,
};
function weather(m, family, under) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uUnder: { value: FAMILY[family][3] }, tUnder: { value: under.map }, tUnderN: { value: under.normalMap } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aPaint, aSurf; varying vec4 vPaint, vSurf; varying vec3 vO, vON;
#ifdef USE_INSTANCING
attribute vec4 aTint;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
vPaint = vec4(aPaint.rgb * aPaint.rgb, aPaint.a); vSurf = aSurf; vO = transformed; vON = objectNormal;
#ifdef USE_INSTANCING
vPaint.rgb *= mix(vec3(1.), aTint.rgb, aSurf.w); vSurf.z = clamp(aSurf.z * (.45 + 1.1 * fract(aTint.w)), 0., 1.); vO.xz += floor(aTint.w) * vec2(17.3, 31.7);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vPaint, vSurf; varying vec3 vO, vON; uniform sampler2D tUnder, tUnderN; uniform float uUnder; ${NOISE}`)
      .replace('#include <map_fragment>', /* glsl */`float px = max(length(dFdx(vO)), length(dFdy(vO))), near = 1. - smoothstep(.004, .016, px), fRust = vSurf.z, fWear = vPaint.a; vec3 oN = vON / max(length(vON), 1e-4);
float lum = dot(texture2D(map, vMapUv).rgb, vec3(.3333)) * ${MEAN[family].toFixed(2)}, fa = fn(vO * 1.3) * .58 + fn(vO * 4.9) * .42, fb = fn(vO * 14.) * .62 + mix(.5, fn(vO * 47.), near) * .38, run = fn(vec3(vO.x * 21., vO.y * .8, vO.z * 21.)) * .6 + fn(vec3(vO.x * 57., vO.y * 2.1, vO.z * 57.)) * .4, up = smoothstep(.55, .9, oN.y);
vec3 coat = vPaint.rgb * mix(1., lum, ${family === 'metal' ? '.8' : '1.'}); ${COAT[family]}
float foot = 1. - smoothstep(.02, .55, vO.y + (fa - .5) * .3), dust = clamp(up * smoothstep(.3, .66, fa * .5 + fb * .5) * .8 + foot * (.25 + fb * .55), 0., 1.) * step(.03, dot(vPaint.rgb, vec3(1.)) + (1. - vSurf.x)); coat = mix(coat, vec3(.30, .262, .205) * mix(.7, 1.15, fb), dust * .58); diffuseColor.rgb = coat;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(mix(vSurf.x * mix(.8, 1.12, fa) + streak * .16, .9, max(chip * ${family === 'metal' ? '.9' : '.2'}, dust * .75)), .07, 1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * (1. - chip) * (1. - dust * .8);')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', family === 'metal' ? 'mapN = mix(mapN, texture2D(tUnderN, vMapUv * uUnder).xyz * 2. - 1., chip); mapN.xy *= normalScale * mix(1., 1.8, chip);' : 'mapN.xy *= normalScale;')
        + `\n{ vec3 sway = vec3(fn(vO * 2.3 + 3.), fn(vO * 2.3 + 17.), fn(vO * 2.3 + 31.)) - .5; normal += (viewMatrix * vec4(sway, 0.)).xyz * ${family === 'metal' ? '.05' : family === 'cloth' ? '.35' : '.04'}; normal /= max(length(normal), 1e-6); }`);
  };
  m.customProgramCacheKey = () => `salzwerk-forge-${family}`; return m;
}
const made = new WeakMap();
export function family(ctx, name) {
  const kit = ctx.map.materials; if (!made.has(kit)) made.set(kit, {}); const all = made.get(kit); if (all[name]) return all[name];
  const [first, , second, , relief] = FAMILY[name], get = (dir) => ({ map: ctx.assets.texture(dir + 'color.webp', { srgb: true }), normalMap: ctx.assets.texture(dir + 'normal.webp') }), set = get(first);
  const m = new THREE.MeshStandardMaterial(ctx.mobile ? { map: set.map, vertexColors: true, roughness: 0.75, metalness: 0 } : { ...set, normalScale: new THREE.Vector2(relief, relief), roughness: 1, metalness: 0 }); m.name = `salzwerk forge ${name}`;
  if (ctx.mobile) m.color.setScalar(MEAN[name] * 0.92); else weather(m, name, get(second)); return (all[name] = m);
}

const C = new THREE.Color();
/** Makes one vertex-coloured geometry of a list of builder batches. wear(x, y, z) 0..1: where a coat goes first, on top of the bevelled edges */
function paint(lists, wear) {
  let n = 0; for (const [, l] of lists) for (const g of l) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), srf = new Uint8Array(n * 4); let o = 0; const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const [name, l] of lists) { const [hex, rough, metal, rust, tint = 0] = PALETTE[name]; C.set(hex); const c = [C.r, C.g, C.b].map((v) => Math.round(Math.sqrt(v) * 255)), s = [rough, metal, rust, tint].map((v) => Math.round(v * 255));
    for (const g of l) { const p = g.attributes.position.array, q = g.attributes.normal.array, k = g.attributes.position.count; pos.set(p, o * 3); nor.set(q, o * 3); uv.set(g.attributes.uv.array, o * 2);
      for (let i = 0; i < k; i += 3) { const a = i * 3; e1.set(p[a + 3] - p[a], p[a + 4] - p[a + 1], p[a + 5] - p[a + 2]); e2.set(p[a + 6] - p[a], p[a + 7] - p[a + 1], p[a + 8] - p[a + 2]); e1.cross(e2); const len = e1.length() || 1, edge = (e1.x * q[a] + e1.y * q[a + 1] + e1.z * q[a + 2]) / len < 0.82 ? 0.85 : 0;
        for (let j = i; j < i + 3; j++) { const w = wear ? Math.max(edge, wear(p[j * 3], p[j * 3 + 1], p[j * 3 + 2], name)) : edge, t = (o + j) * 4; col[t] = c[0]; col[t + 1] = c[1]; col[t + 2] = c[2]; col[t + 3] = Math.round(Math.min(1, Math.max(0, w)) * 255); srf[t] = s[0]; srf[t + 1] = s[1]; srf[t + 2] = s[2]; srf[t + 3] = s[3]; } }
      o += k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aPaint', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(srf, 4, true)); return g;
}
/** Window of a vehicle: green tinted, dusty from below, wiped in the middle by rain */
function pane(ctx) {
  const m = new THREE.MeshStandardMaterial({ color: 0x26302c, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }); m.name = 'swPane'; if (ctx.mobile) return m;
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <project_vertex>', '#include <project_vertex>\nvO = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; ${NOISE}`).replace('#include <map_fragment>', /* glsl */`vec3 q = vec3(vO.x * .8 + vO.z * .6, vO.y * .9 + vO.x * .3, vO.z * .8 - vO.x * .6); float film = clamp(smoothstep(.36, .8, fn(q * 2.1) * .5 + fn(q * 7.3 + 3.) * .3 + fn(q.zxy * 17.) * .2) * .42 + smoothstep(.52, .9, fn(vec3(vO.x * 17., vO.y * 1.3, vO.z * 17.))) * .16, 0., 1.);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .4, .34), film); diffuseColor.a = .34 + film * .5;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.06, .7, film);'); };
  m.customProgramCacheKey = () => 'salzwerk-pane'; return m;
}
/** The bench of salzwerk/shapes.js that also takes the colours of PALETTE; b.cast({ wear }) gives { metal, stone, cloth, swCrate, ... } */
export function forge(ctx, seed, light = false) {
  let b = bench(ctx, `forge ${seed}`); if (light) b = bench(Object.create(ctx, { mobile: { value: true } }), `forge ${seed}`); b.phone = !!ctx.mobile; const kit = ctx.map.materials; for (const [k, e] of Object.entries(PALETTE)) kit.define(k, () => family(ctx, e[5] ?? 'metal'), { tile: tileOf(e) });
  kit.define('swWagonBoard', () => { const from = kit.get('swCrateOld'), m = from.clone(); m.name = 'swWagonBoard'; m.color.set(0x7d5241); if (ctx.mobile) { m.color.set(0x5e453b); m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; return m; } return boards(m, 0.42); }, { tile: kit.tile('swCrateOld'), surface: 'wood' }); // oxide paint that has soaked into the boards
  kit.define('swPane', () => pane(ctx), { tile: 1, surface: 'glass' }); b.random = ctx.map.random(`forge ${seed} rnd`); const { board } = b; b.board = (m, ...a) => board(m === 'swTimber' ? 'swCrateOld' : m, ...a); // one kind of wood less to draw
  b.cast = ({ wear } = {}) => { const by = new Map(); for (const [key, list] of b.batches) { const n = key.split('|')[0], k = ALIAS[n] ?? n; by.set(k, [...(by.get(k) ?? []), ...list]); } b.batches.clear(); const out = {}, fam = {}; for (const [k, list] of by) if (PALETTE[k]) (fam[PALETTE[k][5] ?? 'metal'] ??= []).push([k, list]); else out[k] = mergeGeometries(list); for (const [f, lists] of Object.entries(fam)) out[f] = paint(lists, wear); return out; };
  return b;
}
/** Builds a thing twice: { near, far, made }. far is the light version for more than a few metres (on phones there is only that one, as near); made = what f returned */
export function twice(ctx, seed, f, wear) { const w = forge(ctx, seed), made = f(w), near = w.cast({ wear }); if (ctx.mobile) return { near, made }; const v = forge(ctx, seed, true); f(v); return { near, made, far: v.cast({ wear }) }; }
const real = (ctx, k) => (FAMILY[k] ? family(ctx, k) : ctx.map.materials.get(k));
/** Collects what was cast and where it stands. On a computer instances; with a `far` version the light one is drawn beyond `at` metres. On phones one mesh per material for everything.
 *  Hand update() on to the map: return { objects: y.objects(), update: y.update }. */
export function yard(ctx, name) {
  const out = [], phone = new Map(), sets = [], last = new THREE.Vector3(1e9, 0, 0), here = new THREE.Vector3(); let runs = 0;
  const lay = (parts, n, cast) => Object.entries(parts).map(([k, geo]) => {
    let g = geo; if (FAMILY[k]) { g = new THREE.BufferGeometry(); for (const [a, v] of Object.entries(geo.attributes)) g.setAttribute(a, v); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); }
    const m = new THREE.InstancedMesh(g, real(ctx, k), n); m.name = `${name} ${k}`; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); return m;
  });
  const fill = (meshes, places) => { for (const m of meshes) { const t = m.geometry.attributes.aTint; places.forEach((p, i) => { m.setMatrixAt(i, p.matrix); if (t) t.array.set(p.t, i * 4); }); m.count = places.length; m.visible = places.length > 0; m.instanceMatrix.needsUpdate = true; if (t) t.needsUpdate = true; if (places.length) m.computeBoundingSphere(); } };
  return {
    put(parts, places, { cells = 2, shadow = true, at = 13 } = {}) {
      places = places.map((p) => (p.isMatrix4 ? { matrix: p } : { ...p })); if (!places.length) return this; const { near, far } = parts.near ? parts : { near: parts };
      if (ctx.mobile) { for (const [k, geo] of Object.entries(near)) for (const p of places) { const g = geo.clone().applyMatrix4(p.matrix); if (g.attributes.aPaint) { const c = g.attributes.aPaint, s = g.attributes.aSurf, col = new Float32Array(c.count * 3); C.set(p.tint ?? 0xffffff); for (let i = 0; i < c.count; i++) for (let a = 0; a < 3; a++) col[i * 3 + a] = c.getComponent(i, a) ** 2 * (s.getW(i) > 0.5 ? [C.r, C.g, C.b][a] : 1) * (0.72 + 0.28 * Math.min(1, geo.attributes.position.getY(i) / 0.9)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('aPaint'); g.deleteAttribute('aSurf'); } if (!phone.has(k)) phone.set(k, []); phone.get(k).push(g); } return this; }
      for (const p of places) { const e = p.matrix.elements; C.set(p.tint ?? 0xffffff); p.t = [C.r, C.g, C.b, (p.seed ?? Math.floor(Math.abs(e[12] * 7.3 + e[14] * 3.1)) % 9) + Math.min(0.99, p.wear ?? 0.5)]; p.near = true; }
      if (far) { const set = { places, at, near: lay(near, places.length, shadow), far: lay(far, places.length, shadow) }; fill(set.near, places); fill(set.far, places); for (const m of set.far) m.visible = false; for (const k of ['near', 'far']) for (const m of set[k]) m.userData.set = set; /* parts/optimise.js takes a set over: set.taken */ sets.push(set); return this; } // the light version waits unseen until update() runs
      const groups = new Map(); for (const p of places) { const c = cells < 2 ? 0 : Math.floor(((p.matrix.elements[12] + 45) / 90) * cells); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(p); } for (const some of groups.values()) fill(lay(near, some.length, shadow), some); return this;
    },
    objects() { for (const [k, list] of phone) { const m = new THREE.Mesh(mergeGeometries(list), real(ctx, k)); m.name = `${name} ${k}`; m.castShadow = k === 'metal'; m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); } phone.clear(); return out; },
    /** Near things in full, the others light. The first run shows both, so that everything has gone to the graphics card before play. */
    update() {
      if (!sets.length || sets[0].taken) return; if (runs++ < 1) { for (const s of sets) for (const m of s.far) m.visible = true; return; } ctx.camera.getWorldPosition(here); if (runs > 2 && here.distanceToSquared(last) < 0.2) return; last.copy(here);
      for (const s of sets) { let news = runs === 2; for (const p of s.places) { const e = p.matrix.elements, d = Math.hypot(e[12] - here.x, e[13] - here.y, e[14] - here.z), n = d < s.at + (p.near ? 1 : 0); if (n !== p.near) { p.near = n; news = true; } } if (news) { fill(s.near, s.places.filter((p) => p.near)); fill(s.far, s.places.filter((p) => !p.near)); } }
    },
  };
}

/** Lettering and painted marks that lie on folded sheet too. put(text, matrix, { height, color, style, align, cuts, depth }): matrix has its origin on the middle line of the text and looks along +z;
 *  cuts = { x: [...], y: [...] } where the sheet folds, depth(x, y) = how far it lies in front (+) or behind (-). fill(points, matrix, color): a painted patch, corners counter-clockwise. */
export function marks(ctx, name) {
  const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Color(), S = letters.size, px = letters.pixel, solid = (() => { const k = letters.cells.paint.I; return [(k[0] + k[2] / 2) / S, 1 - (k[1] + k[3] / 2) / S]; })();
  const tri = (M, P, T) => { const w = P.map((p) => new THREE.Vector3(...p).applyMatrix4(M)); a.copy(w[1]).sub(w[0]).cross(v.copy(w[2]).sub(w[0])); const l = a.length(); if (l < 1e-12) return; a.multiplyScalar(1 / l); w.forEach((p, i) => { p.addScaledVector(a, 0.0015); pos.push(p.x, p.y, p.z); nor.push(a.x, a.y, a.z); uv.push(...T[i]); col.push(c.r, c.g, c.b); }); };
  const quad = (M, x0, x1, y0, y1, u0, u1, v0, v1, cuts, depth) => { const at = (list, lo, hi) => [lo, ...(list ?? []).filter((t) => t > lo + 1e-4 && t < hi - 1e-4), hi], X = at(cuts?.x, x0, x1), Y = at(cuts?.y, y0, y1), U = (x) => u0 + ((x - x0) / (x1 - x0)) * (u1 - u0), W = (y) => v0 + ((y - y0) / (y1 - y0)) * (v1 - v0), P = (x, y, e) => [x, y, depth ? depth(x + (e[0] * 1e-4), y + (e[1] * 1e-4)) : 0];
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) { const [l, r, b, t] = [X[i], X[i + 1], Y[j], Y[j + 1]], A = [P(l, b, [1, 1]), P(r, b, [-1, 1]), P(r, t, [-1, -1]), P(l, t, [1, -1])], T = [[U(l), W(b)], [U(r), W(b)], [U(r), W(t)], [U(l), W(t)]]; tri(M, [A[0], A[1], A[2]], [T[0], T[1], T[2]]); tri(M, [A[0], A[2], A[3]], [T[0], T[2], T[3]]); } };
  const width = (text, style, gap) => [...text].reduce((s, ch) => s + (letters.cells[style][ch]?.[6] ?? 0.32) + gap, -gap);
  return {
    put(text, M, { height = 0.1, color = 0x1a1a18, style = 'stencil', gap = 0.03, align = 'center', cuts, depth } = {}) {
      if (ctx.mobile && height < 0.12) return this; c.set(color); let s = align === 'left' ? 0 : -width(text, style, gap) * (align === 'right' ? 1 : 0.5);
      for (const ch of text) { const k = letters.cells[style][ch]; if (!k) { s += 0.32 + gap; continue; } const [x, y, w, h, left, top, adv] = k, lo = Math.max(0, (-gap / 2 - left) / (w * px)), hi = Math.min(1, (adv + gap / 2 - left) / (w * px)); quad(M, (s + left + lo * w * px) * height, (s + left + hi * w * px) * height, (top - h * px - 0.5) * height, (top - 0.5) * height, (x + lo * w) / S, (x + hi * w) / S, 1 - (y + h) / S, 1 - y / S, cuts, depth); s += adv + gap; } return this;
    },
    fill(points, M, color) { c.set(color); for (let i = 1; i < points.length - 1; i++) tri(M, [points[0], points[i], points[i + 1]].map((p) => [p[0], p[1], p[2] ?? 0]), [solid, solid, solid]); return this; },
    rect(x0, x1, y0, y1, M, color, { cuts, depth } = {}) { c.set(color); quad(M, x0, x1, y0, y1, solid[0], solid[0], solid[1], solid[1], cuts, depth); return this; },
    mesh() { const m = writing(ctx).mesh(name); if (!pos.length) return null; const g = new THREE.BufferGeometry(); for (const [k, l, i] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, i)); m.geometry = g; return m; },
  };
}
