import * as THREE from 'three';
// Sky, image light, fog and the one shadow-casting sun. The lighting part receives all of it as ctx.map.env.
export async function createEnvironment({ scene, assets, renderer, settings }) {
  const direction = new THREE.Vector3(0.62, 0.52, 0.42).normalize(), size = settings?.quality === 'low' ? 1024 : settings?.quality === 'ultra' ? 4096 : 2048;
  const sun = new THREE.DirectionalLight(0xffd3a0, 4.6); sun.position.copy(direction).multiplyScalar(90); sun.castShadow = true; sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 48, bottom: -48, near: 1, far: 190 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(0xc9b9a4, 0.0045); let sky = null;
  try {
    sky = await assets.hdri('kloppenheim_06_puresky_2k'); sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.backgroundIntensity = 0.9;
    const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromEquirectangular(sky).texture; pmrem.dispose(); scene.environmentIntensity = 0.55;
  } catch (e) { console.error('[map sky]', e); scene.background = new THREE.Color(0xb9c4cc); scene.add(new THREE.HemisphereLight(0xcfdde6, 0x6b6258, 1.4)); }
  return { sun, sunDir: direction, sky };
}
