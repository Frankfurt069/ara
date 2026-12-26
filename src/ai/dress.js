// Team fights: both sides wear the same kit, so the cloth gets the colour of the team. Clones of the character materials, made once per team;
// they share textures and shader program with the original, so nothing is loaded or compiled for them.
import * as THREE from 'three';

// Multiplied with the cloth texture. Values above 1 lift the dark fabric so that the colour can be seen from across the map.
const CLOTH = { own: [0.5, 0.98, 1.16], foe: [1.5, 0.74, 0.5] }, PARTS = { uniform: 0.85, headgear: 0.8, gear: 0.25 };
const made = new WeakMap(), WHITE = new THREE.Color(1, 1, 1), tint = new THREE.Color();

function dyed(material, team) {
  const share = PARTS[(material.name ?? '').split(':')[0]]; if (!share || !material.color) return null;
  let both = made.get(material); if (!both) made.set(material, (both = {}));
  if (both[team]) return both[team];
  const own = material.userData; material.userData = {}; let copy; try { copy = material.clone(); } finally { material.userData = own; } // clone() would turn textures in userData into text
  copy.userData = own; copy.onBeforeCompile = material.onBeforeCompile; copy.customProgramCacheKey = material.customProgramCacheKey; copy.name = material.name;
  copy.color.multiply(tint.setRGB(...CLOTH[team]).lerp(WHITE, 1 - share)); return (both[team] = copy);
}

/** Puts a soldier into the colour of the team. Returns a function that gives the kit back: soldiers come from a pool. */
export function dress(root, team) {
  if (!CLOTH[team]) return null;
  const c = root?.userData.character; // the soldiers have a look of their own for friends: sand with blue bands
  if (c?.wear && c.meshes?.some((m) => m.userData.looks)) { c.wear(team === 'own' ? 'f' : 'a'); return () => c.wear('a'); }
  const worn = [];
  root?.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const m = dyed(o.material, team); if (m) { worn.push([o, o.material, m]); o.material = m; } });
  return () => { for (const [mesh, before, m] of worn) if (mesh.material === m) mesh.material = before; };
}
