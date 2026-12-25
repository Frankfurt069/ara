// Roofs next to the map: low houses right behind the walls, equipment on the big blocks around them, a second row above.
// All of it is one GLB (five regions, each a single mesh) with one material: two compressed texture arrays, the layer,
// metalness, roughness and wind weight come from the vertices, occlusion is baked. Built by tools/vista/rooftops/.
import * as THREE from 'three';
import footprints from './rooftops.footprints.json';

const DIR = 'vista/rooftops/';
/** Ground areas taken by these houses, [{ x, z, w, d, h }], so that other parts of the landscape can keep clear. */
export { footprints };

const VERTEX_HEAD = /* glsl */`
attribute vec4 _tint, _rmat; uniform float uRoofTime, uRoofPixel;
varying vec2 vRoofUv; varying vec4 vRoofTint; varying vec2 vRoofMR; varying vec3 vRoofPos; flat varying int vRoofLayer;`;
// Washing swings on its line: the lower a point hangs, the further it moves.
const VERTEX_BODY = /* glsl */`
vRoofUv = uv; vRoofTint = vec4(_tint.rgb * _tint.rgb, _tint.a); vRoofMR = vec2(_rmat.y / 255., _rmat.z / 200.); int roofCode = int(_rmat.x + .5); vRoofLayer = roofCode & 31;
#ifndef USE_INSTANCING
float roofScale = length(modelMatrix[0].xyz), roofThin = float(roofCode >> 5) * .004;
// Wires and rails keep at least about one pixel (up to 2.6 times their real width), otherwise they break into dashes.
if (roofThin > 0.) { float far = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normal * min(max(0., far * uRoofPixel / projectionMatrix[1][1] - roofThin), roofThin * 1.6) / roofScale; }
float roofSway = _rmat.w / 255.; roofSway *= roofSway;
// Positions are stored in 16 bit and scaled by the matrix, so the way is divided by that scale.
if (roofSway > 0.) { vec3 w = (modelMatrix * vec4(position, 1.)).xyz; float gust = .55 + .45 * sin(uRoofTime * .37 + w.x * .05); vec3 d = vec3(.05 * sin(uRoofTime * 1.1 + w.z * 1.3), 0., .16 * sin(uRoofTime * 1.7 + w.x * .9) + .05 * sin(uRoofTime * 4.3 + w.x * 3.1)); transformed += roofSway * gust * d / roofScale; }
#endif
vRoofPos = (modelMatrix * vec4(transformed, 1.)).xyz;`;
const FRAGMENT_HEAD = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tRoofColor, tRoofNormal;
varying vec2 vRoofUv; varying vec4 vRoofTint; varying vec2 vRoofMR; varying vec3 vRoofPos; flat varying int vRoofLayer;
float roofHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float roofNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(roofHash(i), roofHash(i + vec2(1, 0)), f.x), mix(roofHash(i + vec2(0, 1)), roofHash(i + vec2(1, 1)), f.x), f.y); }`;
// Layers 0..12 are repeating surfaces: large stains, and dark runs below edges on upright walls. The rest are atlases.
const COLOR = /* glsl */`
float roofL = float(vRoofLayer); vec4 roofTex = texture(tRoofColor, vec3(vRoofUv, roofL)); vec3 roofNR = texture(tRoofNormal, vec3(vRoofUv, roofL)).xyz;
diffuseColor.rgb = roofTex.rgb * vRoofTint.rgb; float roofWet = 0.;
if (vRoofLayer < 13) {
  vec3 q = vRoofPos; float along = q.x + q.z, big = roofNoise(vec2(along, q.y + q.z * .7) * .45 + 11.), mid = roofNoise(vec2(along * 1.9, q.y * 1.3 + q.z) + 3.);
  diffuseColor.rgb *= mix(.8, 1.17, big * .65 + mid * .35);
  float upright = 1. - smoothstep(.2, .5, abs(vRoofUp)), run = roofNoise(vec2(along * 5.5, q.y * .32));
  diffuseColor.rgb *= 1. - upright * .3 * smoothstep(.52, .85, run * .7 + mid * .3 + (1. - vRoofTint.a) * .35);
  roofWet = smoothstep(.93, .985, vRoofUp) * smoothstep(.5, .68, big * .7 + mid * .3) * float(vRoofLayer == 5); diffuseColor.rgb *= 1. - .5 * roofWet;
}
diffuseColor.rgb *= mix(vec3(.8, .75, .71), vec3(1.), smoothstep(.1, .7, vRoofTint.a));`;
const NORMAL = /* glsl */`
{ vec3 n = roofNR * 2. - 1.; n.xy *= ${'NORMAL_SCALE'}; n.xy *= 1. - roofWet; n.z = sqrt(max(.05, 1. - min(.95, dot(n.xy, n.xy)))); vec3 e = -vViewPosition, q0 = dFdx(e), q1 = dFdy(e); vec2 s0 = dFdx(vRoofUv), s1 = dFdy(vRoofUv);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float det = max(dot(T, T), dot(B, B)); if (det > 0.) { float k = inversesqrt(det); normal = normalize(T * n.x * k + B * n.y * k + normal * n.z); } }`;

function createMaterial(color, normal, time, pixel) {
  const m = new THREE.MeshStandardMaterial({ name: 'vista rooftops', roughness: 1, metalness: 1, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRoofColor: { value: color }, tRoofNormal: { value: normal }, uRoofTime: time, uRoofPixel: pixel });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERTEX_HEAD + '\nvarying float vRoofUp;').replace('#include <begin_vertex>', '#include <begin_vertex>' + VERTEX_BODY + '\nvRoofUp = normal.y;');
    // v runs down the picture (KTX2 is not flipped), so the green channel of the scans is turned.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAGMENT_HEAD + '\nvarying float vRoofUp;').replace('#include <map_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(roofNR.z * vRoofMR.y, .06, 1.), .08, roofWet);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRoofMR.x;')
      .replace('#include <normal_fragment_maps>', NORMAL.replace('NORMAL_SCALE', 'vec2(1.15, -1.15)'))
      // Window panes mirror more sky than bare plastic would.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (vRoofLayer == 17 && roofNR.z < .3) material.specularColor = material.specularColorBlended = vec3(.14);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vRoofTint.a; reflectedLight.indirectSpecular *= mix(.35, 1., vRoofTint.a) * vRoofTint.a;');
  };
  m.customProgramCacheKey = () => 'ara-vista-rooftops'; return m;
}

async function arrayTexture(ctx, url, srgb, size) {
  const t = await ctx.assets.library.ktx2.loadAsync(import.meta.env.BASE_URL + DIR + url); if (!t.isCompressedArrayTexture) throw new Error(url + ' is not a texture array');
  // Lower tiers drop the largest pictures before anything is uploaded.
  while (t.mipmaps.length > 1 && t.mipmaps[0].width > size) t.mipmaps.shift(); t.image = { ...t.image, width: t.mipmaps[0].width, height: t.mipmaps[0].height };
  t.name = DIR + url; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(ctx.tier?.anisotropy ?? 4, 8, ctx.renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}

export async function build(ctx) {
  const low = ['low', 'medium'].includes(ctx.settings?.quality), time = { value: 0 }, pixel = { value: 1 / 1080 }, size = new THREE.Vector2();
  // Half the height of a pixel in clip space, times 1.1.
  const measure = () => { pixel.value = 1.1 / Math.max(360, ctx.renderer.getDrawingBufferSize(size).y); }; measure(); ctx.events?.on?.('resize', measure);
  const [glb, color, normal] = await Promise.all([ctx.assets.gltf(DIR + 'rooftops.glb'), arrayTexture(ctx, 'color.ktx2', true, low ? 384 : 768), arrayTexture(ctx, 'normal.ktx2', false, low ? 256 : 512)]);
  const material = createMaterial(color, normal, time, pixel), objects = []; let spin = null; glb.scene.updateMatrixWorld(true);
  glb.scene.traverse((o) => {
    if (!o.isMesh) return; if (o.name === 'spin') { spin = o; return; }
    const m = new THREE.Mesh(o.geometry, material); m.name = 'vista rooftops ' + o.name; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.matrixWorld.copy(o.matrixWorld); m.geometry.computeBoundingSphere();
    // Only the south and west rows can throw a shadow into the map; the sun stands in the south-east.
    m.castShadow = o.name === 'south' || o.name === 'north' || o.name === 'west'; m.receiveShadow = m.castShadow; objects.push(m);
  });
  const at = glb.scene.userData.turbines ?? []; let update;
  if (spin && at.length) {
    const heads = new THREE.InstancedMesh(spin.geometry, material, at.length), base = spin.matrixWorld.clone(), m = new THREE.Matrix4(), r = new THREE.Matrix4(); heads.name = 'vista rooftops turbines'; heads.receiveShadow = false; heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const turn = (t) => { for (let i = 0; i < at.length; i++) { r.makeRotationY(t * (2.2 + (i % 3) * 0.7) + i); m.makeTranslation(at[i][0], at[i][1], at[i][2]).multiply(r).multiply(base); heads.setMatrixAt(i, m); } heads.instanceMatrix.needsUpdate = true; };
    turn(0); heads.computeBoundingSphere(); objects.push(heads); let last = -1; update = (dt, t) => { time.value = t; if (t - last > 0.03 || t < last) { last = t; turn(t); } };
  } else update = (dt, t) => { time.value = t; };
  return { objects, footprints, update };
}
