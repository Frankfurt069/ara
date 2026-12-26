import * as THREE from 'three';
// Materials of the level. Names not listed here come from ctx.assets.material(name), which another team owns.
// What a bullet or a boot hits, by material name.
export const SURFACE = {
  asphalt: 'concrete', yard: 'concrete', concrete: 'concrete', concreteDark: 'concrete', brick: 'concrete', brickOld: 'concrete', plaster: 'concrete', plasterTeal: 'concrete', rock: 'concrete',
  metal: 'metal', rust: 'metal', steel: 'metal', paintTeal: 'metal', paintOchre: 'metal', paintRed: 'metal', paintWhite: 'metal', paintGrey: 'metal', galvanised: 'metal', galvanisedOld: 'metal',
  wood: 'wood', woodDark: 'wood', salt: 'salt', dirt: 'dirt', glass: 'glass', water: 'water', fabric: 'fabric',
};
// Metals: a scanned base coat, broken up by a second scan-like rust set. `rust` 0..1 is the corroded share, `run` the length of rust streaks.
const METALS = {
  rust: { base: 'Metal063', tile: 2, color: 0x6b4a36, metalness: 0.35, rust: 0.76, run: 0.3 },
  steel: { base: 'Metal063', tile: 1.5, color: 0x6d6f70, metalness: 0.7, rust: 0.34, run: 0.5 },
  metal: { base: 'Metal055A', tile: 2.4, color: 0x9a9e9d, metalness: 0.75, rust: 0.3, run: 1 },
  paintTeal: { base: 'Metal063', tile: 2, color: 0x3f8480, metalness: 0, rust: 0.24, run: 0.8, paint: true },
  paintOchre: { base: 'Metal063', tile: 2, color: 0xc98a3a, metalness: 0, rust: 0.28, run: 0.8, paint: true },
  paintRed: { base: 'Metal063', tile: 2, color: 0x93382c, metalness: 0, rust: 0.27, run: 0.8, paint: true },
  paintWhite: { base: 'Metal063', tile: 2, color: 0xcfcdc4, metalness: 0, rust: 0.2, run: 0.9, paint: true },
  paintGrey: { base: 'Metal063', tile: 2, color: 0x767c7c, metalness: 0, rust: 0.22, run: 0.8, paint: true },
  // Hot-dip galvanised steel: gratings, handrails, ducts. The old one has lost its zinc at the edges and near the ground.
  galvanised: { base: 'Metal055A', tile: 1.2, color: 0xb4b9ba, metalness: 0.72, rust: 0.04, run: 0.5 },
  galvanisedOld: { base: 'Metal055A', tile: 1.2, color: 0x969b9b, metalness: 0.6, rust: 0.24, run: 0.9 },
};
const RUST_TILE = 2.2;

const NOISE = /* glsl */`
varying vec3 vMapPos; uniform sampler2D tRustColor, tRustNormal, tRustOrm; uniform vec4 uRust; float gRust = 0.; vec3 gRustOrm = vec3(1.);
float mapHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float mapNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(mapHash(i), mapHash(i + vec3(1,0,0)), f.x), mix(mapHash(i + vec3(0,1,0)), mapHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mapHash(i + vec3(0,0,1)), mapHash(i + vec3(1,0,1)), f.x), mix(mapHash(i + vec3(0,1,1)), mapHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

function weathered(material, set, spec) {
  const uniforms = {
    tRustColor: { value: set.color }, tRustNormal: { value: set.normal }, tRustOrm: { value: set.orm },
    uRust: { value: new THREE.Vector4(spec.rust, spec.run, spec.tile / RUST_TILE, spec.paint ? 1 : 0) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMapPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 mapPos = vec4(transformed, 1.);
#ifdef USE_INSTANCING
mapPos = instanceMatrix * mapPos;
#endif
vMapPos = (modelMatrix * mapPos).xyz;`);
    const normals = THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN = mix(mapN, texture2D(tRustNormal, vMapUv * uRust.z).xyz * 2. - 1., gRust); mapN.xy *= normalScale;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + NOISE)
      // Broad patches, vertical runs below them and the rust set's own height detail decide where the coat has gone.
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 rustColor = texture2D(tRustColor, vMapUv * uRust.z).rgb * vec3(1.15, 1.5, 1.85); gRustOrm = texture2D(tRustOrm, vMapUv * uRust.z).rgb;
float patches = mapNoise(vMapPos * .8) * .5 + mapNoise(vMapPos * 2.9 + 7.) * .3 + mapNoise(vMapPos * 11.) * .2;
float runs = mapNoise(vec3(vMapPos.x * 9., vMapPos.y * .55, vMapPos.z * 9.));
float field = patches + (runs - .5) * .34 * uRust.y + (gRustOrm.r - .5) * .3 + .1 * (1. - smoothstep(0., .5, vMapPos.y));
float edge = 1. - uRust.x * .82; gRust = smoothstep(edge - .06, edge + .035, field);
float halo = smoothstep(edge - .3, edge, field) * (1. - gRust);
diffuseColor.rgb *= mix(.82, 1.12, mapNoise(vMapPos * .5 + 3.));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.78, .6, .46), halo * .75);
diffuseColor.rgb = mix(diffuseColor.rgb, rustColor * mix(.75, 1.15, patches), gRust);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uRust.w > .5) roughnessFactor = clamp(roughnessFactor * .75 + .12, .3, .8);\nroughnessFactor = mix(roughnessFactor, gRustOrm.g, gRust);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0., gRust);')
      .replace('#include <normal_fragment_maps>', normals);
  };
  material.customProgramCacheKey = () => 'ara-map-metal';
}

export function createMaterials(ctx) {
  const { assets } = ctx, cache = new Map(), makers = new Map(), dir4k = ctx.settings?.quality === 'ultra' ? '4k/' : '';
  const rustSet = () => ({ color: assets.texture(`textures/MapRust/${dir4k}color.webp`, { srgb: true }), normal: assets.texture(`textures/MapRust/${dir4k}normal.webp`), orm: assets.texture(`textures/MapRust/${dir4k}orm.webp`) });
  function metal(name, spec) {
    const dir = `textures/${spec.base}/`, orm = assets.texture(dir + 'orm.webp');
    const m = new THREE.MeshStandardMaterial({ map: assets.texture(dir + 'color.webp', { srgb: true }), normalMap: assets.texture(dir + 'normal.webp'), roughnessMap: orm, roughness: 1, metalness: spec.metalness, color: spec.color });
    // The scans are darker than the wanted coat, so paint is lifted before the scan modulates it.
    if (spec.paint) m.color.multiplyScalar(3.2);
    m.name = name; m.userData.tile = spec.tile; weathered(m, rustSet(), spec); return m;
  }
  const get = (name) => { if (!cache.has(name)) cache.set(name, makers.has(name) ? makers.get(name).make() : METALS[name] ? metal(name, METALS[name]) : assets.material(name)); return cache.get(name); };
  // Announces a material that is only made, and its pictures only loaded, when something uses it.
  const define = (name, make, { tile = 1, surface } = {}) => { makers.set(name, { make, tile }); if (surface) SURFACE[name] = surface; };
  return { get, define, tile: (name) => makers.get(name)?.tile ?? METALS[name]?.tile ?? assets.tile?.(name) ?? 2, surface: (name) => SURFACE[name] ?? 'concrete', set(name, material, surface) { cache.set(name, material); if (surface) SURFACE[name] = surface; return material; } };
}
