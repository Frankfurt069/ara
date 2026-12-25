// Harbour town on the far side of the bay (about 1.1 km east north east of the refinery) and the farms on the slopes around it.
// public/vista/town/town.bin holds everything: building kit with baked occlusion, copies per part, streets, quay and moles.
// It is made by tools/vista/town/ (atlas.py, encode.mjs, kit.mjs, layout.py) on the heights of tools/vista/terrain, so run layout.py again when the terrain changes.
// One material and one shader program for all; every part is one instanced draw. The sun shadow of the whole town is drawn once into an own depth map.
import * as THREE from 'three';

const DIR = 'vista/town/', BASE = import.meta.env?.BASE_URL ?? './';
const AIR = import.meta.glob('./air.js'); // aerial perspective of the vista; the town also works without it

const VERTEX_HEAD = /* glsl */`
attribute vec2 aUv; attribute vec4 aData, iWall, iRoof, iShut; uniform mat4 uTownShadow;
varying vec2 vTownUv; varying vec3 vTownWall, vTownShut, vTownNormal, vTownPos; varying float vTownAo; varying vec4 vTownShadow; flat varying ivec2 vTownKind;`;
const VERTEX_BODY = /* glsl */`
{ int layer = int(aData.x + .5), kind = int(aData.z + .5); if (layer == 0 && iShut.a > .5) layer = 1; // some houses have lost part of their plaster
  vTownKind = ivec2(layer, kind); vTownUv = vec2(aUv.x, 1. - aUv.y); vTownAo = aData.y / 255.; vec3 w = kind == 1 ? iRoof.rgb : iWall.rgb; vTownWall = w * w; vTownShut = iShut.rgb * iShut.rgb;
  vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  p = modelMatrix * p; n = normalize(mat3(modelMatrix) * n); vTownPos = p.xyz; vTownNormal = n; vTownShadow = uTownShadow * vec4(p.xyz + n * .4, 1.); }`;
const FRAGMENT_HEAD = /* glsl */`
precision highp sampler2DArray; precision highp sampler2DShadow; uniform sampler2DArray tTownColor, tTownAux; uniform sampler2DShadow tTownShadow; uniform float uTownTexel;
varying vec2 vTownUv; varying vec3 vTownWall, vTownShut, vTownNormal, vTownPos; varying float vTownAo; varying vec4 vTownShadow; flat varying ivec2 vTownKind;
float townSun() { vec3 q = vTownShadow.xyz * .5 + .5; if (any(lessThan(q, vec3(.002))) || any(greaterThan(q, vec3(.998)))) return 1.; float d = uTownTexel;
  return .2 * (texture(tTownShadow, q) + texture(tTownShadow, q + vec3(d, d * .4, 0.)) + texture(tTownShadow, q + vec3(-d * .4, d, 0.)) + texture(tTownShadow, q + vec3(-d, -d * .4, 0.)) + texture(tTownShadow, q + vec3(d * .4, -d, 0.))); }`;
const COLOR = /* glsl */`
vec2 townDx = dFdx(vTownUv), townDy = dFdy(vTownUv); vec3 townAt = vec3(vTownUv, float(vTownKind.x));
vec4 townTex = textureGrad(tTownColor, townAt, townDx, townDy), townAux = textureGrad(tTownAux, townAt, townDx, townDy);
if (vTownKind.y == 2) { float wide = max(length(townDx), length(townDy)) * 512.; if (townTex.a < (vTownKind.x == 18 || vTownKind.x == 21 ? .5 : .5 / (1. + .12 * wide))) discard; diffuseColor.rgb = townTex.rgb * (vTownKind.x == 18 || vTownKind.x == 21 ? vec3(1.) : mix(vec3(1.), vTownWall * 1.35, .6)); }
else diffuseColor.rgb = townTex.rgb * mix(vec3(1.), vTownWall, townTex.a) * mix(vec3(1.), vTownShut, townAux.a);
// Rain runs and salt: broad stains over plaster and tiles, darker towards the foot of walls and in corners.
float townStain = sin(vTownPos.x * .43 + sin(vTownPos.y * .31) * 2.) * sin(vTownPos.z * .37 + vTownPos.y * .21); diffuseColor.rgb *= (1. + .07 * townStain) * mix(.72, 1., smoothstep(.1, .85, vTownAo));`;
const NORMAL = /* glsl */`
vec3 townN = normalize(vTownNormal);
if (vTownKind.y != 2) {
  // Tangent frame from the texture directions. Where a wall is only a few pixels wide the relief fades out instead of flickering.
  vec3 dx = dFdx(vTownPos), dy = dFdy(vTownPos), r1 = cross(dy, townN), r2 = cross(townN, dx); vec2 e1 = vec2(townDx.x, -townDx.y), e2 = vec2(townDy.x, -townDy.y);
  vec3 tx = r1 * e1.x + r2 * e2.x, ty = r1 * e1.y + r2 * e2.y; float k = inversesqrt(max(max(dot(tx, tx), dot(ty, ty)), 1e-20)); vec2 b = townAux.xy * 2. - 1.;
  townN = normalize(townN * sqrt(max(1. - dot(b, b), .05)) + k * (tx * b.x + ty * b.y));
} else if (vTownKind.x == 18 || vTownKind.x == 21) townN *= gl_FrontFacing ? 1. : -1.;
normal = normalize((viewMatrix * vec4(townN, 0.)).xyz);`;

function material(uniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1 }); m.name = 'vista town';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERTEX_HEAD).replace('#include <project_vertex>', '#include <project_vertex>' + VERTEX_BODY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAGMENT_HEAD).replace('#include <map_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(townAux.b, .14);').replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float s = townSun(); reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vTownAo; reflectedLight.indirectSpecular *= vTownAo * vTownAo;');
  };
  m.customProgramCacheKey = () => 'ara-vista-town'; return m;
}

async function arrayTexture(loader, name, srgb, anisotropy) {
  const t = await loader.loadAsync(`${BASE}${DIR}${name}.ktx2`); t.name = `vista town ${name}`; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = t.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = anisotropy; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}

function geometry(p, bin, stride) {
  const n = p.vertices, f = new DataView(bin, p.vertexOffset, n * stride), pos = new Float32Array(n * 3), normal = new Int8Array(n * 4), uv = new Float32Array(n * 2), data = new Uint8Array(n * 4);
  for (let i = 0, o = 0; i < n; i++, o += stride) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = f.getFloat32(o + k * 4, true); normal[i * 4 + k] = f.getInt8(o + 12 + k); } uv[i * 2] = f.getFloat32(o + 16, true); uv[i * 2 + 1] = f.getFloat32(o + 20, true); for (let k = 0; k < 4; k++) data[i * 4 + k] = f.getUint8(o + 24 + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  const Type = p.index32 ? Uint32Array : Uint16Array; g.setIndex(new THREE.BufferAttribute(new Type(bin.slice(p.indexOffset, p.indexOffset + p.indices * Type.BYTES_PER_ELEMENT)), 1)); return g;
}
const SHADOW_VERTEX = 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', SHADOW_FRAGMENT = 'void main() { gl_FragColor = vec4(1.); }';

/** Depth of the town as the sun sees it. Drawn while loading, not per frame. */
function createShadow(renderer, uniforms, meta, casters, size) {
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.name = 'vista town shadow';
  const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false }), camera = new THREE.OrthographicCamera(), stage = new THREE.Scene(), drawn = new THREE.Vector3();
  const paint = new THREE.ShaderMaterial({ name: 'vista town shadow', vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 });
  const box = new THREE.Box3(new THREE.Vector3(...meta.town.min), new THREE.Vector3(...meta.town.max)), centre = box.getCenter(new THREE.Vector3());
  uniforms.tTownShadow = { value: depth }; uniforms.uTownTexel = { value: 1.1 / size }; uniforms.uTownShadow = { value: new THREE.Matrix4() };
  return (sun) => {
    if (sun.y < 0.03 || drawn.distanceToSquared(sun) < 1e-6) return; drawn.copy(sun);
    camera.position.copy(centre).addScaledVector(sun, 600); camera.lookAt(centre); camera.updateMatrixWorld(); const view = camera.matrixWorldInverse.copy(camera.matrixWorld).invert(), b = box.clone().applyMatrix4(view);
    Object.assign(camera, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: Math.max(1, -b.max.z - 5), far: -b.min.z + 5 }); camera.updateProjectionMatrix();
    for (const c of casters) { const m = new THREE.InstancedMesh(c.geometry, paint, c.matrices.count); m.instanceMatrix = c.matrices; m.frustumCulled = false; stage.add(m); }
    const old = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate, renderer.autoClear]; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(stage, camera); renderer.setRenderTarget(old[0]); renderer.shadowMap.autoUpdate = old[1]; renderer.autoClear = old[2]; stage.clear();
    uniforms.uTownShadow.value.multiplyMatrices(camera.projectionMatrix, view);
  };
}

let info = null;
const layout = () => (info ??= fetch(BASE + DIR + 'town.json').then((r) => { if (!r.ok) throw new Error('town.json: ' + r.status); return r.json(); }));
/** For parts that scatter plants or rocks: `const taken = await built()`, then taken(x, z) is true on ground the town or a farm stands on. */
export async function built() {
  const b = (await layout()).built, bits = Uint8Array.from(atob(b.bits), (c) => c.charCodeAt(0));
  return (x, z) => { const i = Math.floor((x - b.x) / b.cell), j = Math.floor((z - b.z) / b.cell); if (i >= 0 && j >= 0 && i < b.w && j < b.h) { const k = j * b.w + i; if ((bits[k >> 3] >> (k & 7)) & 1) return true; } return b.farms.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 484); };
}

export async function build(ctx) {
  const { renderer, assets } = ctx, quality = ctx.settings?.quality ?? 'high', loader = assets.library.ktx2, load = async (f, as) => { const r = await fetch(BASE + DIR + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r[as](); };
  const anisotropy = Math.min(ctx.tier?.anisotropy ?? 8, renderer.capabilities.getMaxAnisotropy()), air = AIR['./air.js'] ? AIR['./air.js']().catch(() => null) : null;
  const [meta, bin, color, aux] = await Promise.all([layout(), load('town.bin', 'arrayBuffer'), arrayTexture(loader, 'color', true, anisotropy), arrayTexture(loader, 'aux', false, Math.min(4, anisotropy))]);
  const uniforms = { tTownColor: { value: color }, tTownAux: { value: aux } }, mat = material(uniforms), objects = [], casters = [], proxies = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (const [name, p] of Object.entries(meta.parts)) {
    if (quality === 'low' && p.group === 'prop') continue;
    const n = quality === 'low' && p.group === 'tree' ? Math.ceil(p.instances * 0.6) : p.instances, f = new DataView(bin, p.instanceOffset, n * meta.instanceStride), g = geometry(p, bin, meta.stride), tint = [0, 1, 2].map(() => new Uint8Array(n * 4)), mesh = new THREE.InstancedMesh(g, mat, n); mesh.name = `vista town ${name}`;
    for (let i = 0, o = 0; i < n; i++, o += meta.instanceStride) {
      P.set(f.getFloat32(o, true), f.getFloat32(o + 4, true), f.getFloat32(o + 8, true)); Q.setFromAxisAngle(UP, f.getFloat32(o + 12, true)); S.setScalar(f.getFloat32(o + 16, true)); mesh.setMatrixAt(i, M.compose(P, Q, S)); for (let k = 0; k < 12; k++) tint[k >> 2][i * 4 + (k & 3)] = f.getUint8(o + 20 + k);
      // Walls that are never seen are missing in the parts, so a plain block closes every house for the shadow.
      if (p.group === 'house') { const [w, h, d] = p.box; S.set(w - 0.3, h * 0.8 + 3, d - 0.3); proxies.push(M.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 0.4 - 1.5, -d / 2)).scale(S)); }
    }
    ['iWall', 'iRoof', 'iShut'].forEach((k, j) => g.setAttribute(k, new THREE.InstancedBufferAttribute(tint[j], 4, true)));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(...p.sphere.slice(0, 3)), p.sphere[3]); mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; objects.push(mesh);
    if (p.group !== 'boat' && p.group !== 'prop') casters.push({ geometry: g, matrices: mesh.instanceMatrix });
  }
  const matrices = new THREE.InstancedBufferAttribute(new Float32Array(proxies.length * 16), 16); proxies.forEach((m, i) => m.toArray(matrices.array, i * 16)); casters.push({ geometry: new THREE.BoxGeometry(1, 1, 1), matrices });
  const shadow = createShadow(renderer, uniforms, meta, casters, quality === 'low' ? 1024 : quality === 'ultra' ? 4096 : 2048), sun = new THREE.Vector3(), env = ctx.map?.env ?? {};
  const aim = () => { if (env.sun) { sun.copy(env.sun.position).sub(env.sun.target.position); if (sun.lengthSq() > 0) return sun.normalize(); } return sun.copy(env.sunDir ?? P.set(0.62, 0.52, 0.42)).normalize(); };
  shadow(aim()); (await air)?.applyAir?.(mat);
  // The lighting part may still turn the sun while the map is built; the shadow follows, but never during a match.
  return { objects, houses: meta.houses, triangles: meta.triangles, update() { if (ctx.state !== 'playing') shadow(aim()); } };
}
