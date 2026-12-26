// Light of the rooms. The soft part was calculated once (tools/maps/hallenbad/light.mjs) and lies in a small 3D picture; every material of the map reads it in place of the even light from
// everywhere, so the corridor is dark, corners are darker than open walls and the sun on the deck brightens the gallery. The lamps of the layout are points without shadow.
import * as THREE from 'three';
import grid from '../surface/light.json';
import { mirror, reflecting } from '../surface/mirror.js';
export async function build(ctx, L) {
  const lamps = L.lamps.filter((l) => l.intensity && !(l.pc && ctx.mobile)).map((l) => { const p = new THREE.PointLight(l.color ?? 0xffd9a8, l.intensity * 0.55, l.range ?? 22, 2); p.position.set(l.x, l.y - 0.2, l.z); p.name = `lamp ${l.x},${l.z}`; return p; });
  if (typeof document === 'undefined') return { objects: lamps };
  const r = await fetch(`${import.meta.env.BASE_URL}maps/hallenbad/light.bin`); if (!r.ok) throw new Error(`light.bin ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer()), [nx, ny, nz] = grid.size, n = nx * ny * nz, data = new Uint8Array(n * 4); if (bytes.length !== n * 3) throw new Error('light.bin has another size'); for (let i = 0; i < n; i++) { data[i * 4] = bytes[i * 3]; data[i * 4 + 1] = bytes[i * 3 + 1]; data[i * 4 + 2] = bytes[i * 3 + 2]; data[i * 4 + 3] = 255; }
  const t = new THREE.Data3DTexture(data, nx, ny, nz); t.name = 'hallenbad light'; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true;
  const min = new THREE.Vector3(...grid.min).subScalar(grid.step / 2), size = new THREE.Vector3(nx, ny, nz).multiplyScalar(grid.step), uniforms = { tRoom: { value: t }, uRoomMin: { value: min }, uRoomSize: { value: size }, uRoom: { value: new THREE.Vector3(grid.scale * 1.16, 0.27, 0.052) } }, done = new Set();
  // Phones keep the sky: their materials have no gloss.
  let probe = null; if (!ctx.mobile && !ctx.params?.has('noprobe')) try { probe = await mirror(ctx); } catch (e) { console.warn('[hallenbad mirror]', e); }
  ctx.map.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!done.has(m)) { done.add(m); if ((m.isMeshStandardMaterial || m.isMeshLambertMaterial) && !(m.transparent && m.emissiveIntensity >= 0.5)) room(m, uniforms, probe); } });
  return { objects: lamps, dispose() { t.dispose(); probe?.dispose(); } };
}
function room(m, uniforms, probe) {
  const shiny = probe && m.isMeshStandardMaterial && !m.envMap; if (shiny) { m.envMap = probe.texture; m.envMapIntensity = 1; }
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}|hallenbad-room${shiny ? '-mirror' : ''}`;
  m.onBeforeCompile = function (s, renderer) {
    before.call(this, s, renderer); Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler3D tRoom; uniform vec3 uRoomMin, uRoomSize, uRoom;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 roomN = normal * mat3(viewMatrix), roomP = cameraPosition - vViewPosition * mat3(viewMatrix), roomL = texture(tRoom, (roomP + roomN * .3 - uRoomMin) / uRoomSize).rgb; roomL = roomL * roomL * uRoom.x + uRoom.z;
reflectedLight.indirectDiffuse = roomL * diffuseColor.rgb${m.isMeshStandardMaterial ? ' * (1. - metalnessFactor)' : ''};
reflectedLight.indirectSpecular *= clamp(dot(roomL, vec3(.33)) / uRoom.y, 0., ${shiny ? '1.' : '1.6'}); }`);
    if (shiny) s.fragmentShader = reflecting(s.fragmentShader);
  };
  m.needsUpdate = true;
}
