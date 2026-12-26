import * as THREE from 'three';
// Sky, image light, fog and the one shadow-casting sun, from the look of the map. The lighting part receives all of it as ctx.map.env.
// The defaults are the Salzwerk: clear late sun after rain.
export const LIGHT = {
  sky: { hdri: 'kloppenheim_06_puresky_2k', background: 0.9, light: 0.55 }, sun: { dir: [0.62, 0.52, 0.42], color: 0xffd3a0, intensity: 4.6 },
  shadow: { x: 58, z: 48, distance: 90, far: 190 }, fog: { color: 0xc9b9a4, density: 0.0045 },
};
const SHADOW = { mobil: 1024, low: 1024, ultra: 4096 };
export async function createEnvironment({ scene, assets, renderer, settings }, look = {}) {
  const [sky, light, shadow, fog] = ['sky', 'sun', 'shadow', 'fog'].map((k) => ({ ...LIGHT[k], ...look[k] })), direction = new THREE.Vector3(...light.dir).normalize(), size = SHADOW[settings?.quality] ?? 2048;
  const sun = new THREE.DirectionalLight(light.color, light.intensity); sun.name = 'sun'; sun.position.copy(direction).multiplyScalar(shadow.distance); sun.castShadow = true; sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -shadow.x, right: shadow.x, top: shadow.z, bottom: -shadow.z, near: 1, far: shadow.far }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(fog.color, fog.density); let picture = null;
  // Rooms: light that comes from everywhere, for maps where the sky picture alone is too dark or too blue.
  if (look.fill) { const f = new THREE.HemisphereLight(look.fill.sky, look.fill.ground, look.fill.intensity); f.name = 'fill'; scene.add(f); }
  try {
    picture = await assets.hdri(sky.hdri); picture.mapping = THREE.EquirectangularReflectionMapping; scene.background = picture; scene.backgroundIntensity = sky.background;
    if (sky.turn) { scene.backgroundRotation.y = sky.turn; scene.environmentRotation.y = sky.turn; }
    const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromEquirectangular(picture).texture; pmrem.dispose(); scene.environmentIntensity = sky.light;
  } catch (e) { console.error('[map sky]', e); scene.background = new THREE.Color(0xb9c4cc); scene.add(new THREE.HemisphereLight(0xcfdde6, 0x6b6258, 1.4)); }
  return { sun, sunDir: direction, sky: picture };
}
