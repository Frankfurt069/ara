// Specialist hooks. Each file is optional: missing, broken or throwing hooks are reported once and skipped.
//
//   export function create(weapons, ctx) -> { update?(dt), on?(name, a, b), dispose?(), ...extras }
//
// Called every frame in this order, after the state machine and after the rig was reset to its rest pose:
//   ads.js      rig.layers.ads      hip/aim position, viewmodel fov, optic. Default when missing: hip pose
//   sway.js     rig.layers.sway     bob, breathing, landing, sprint pose, turn lag, raise/lower
//   recoil.js   rig.layers.recoil   spring kick, camera kick through ctx.player.addRecoil(pitch, yaw) (angular velocity in rad/s)
//   reload.js   rig.layers.action, rig.parts.*, rig.hands.*   reload, cycle, inspect, melee.  extra: phases(id, kind) -> [[name, share], ...]
//   grenade.js  throw animation and projectiles.  on('throw', kind, cookedSeconds).  extra: mesh(kind) -> Object3D, also used for enemy grenades
//   arms.js     last: reads rig.hands.r / rig.hands.l world matrices
// Because layers, parts and hands are reset every frame, a hook only writes its offset and never cleans up.
// on(name): 'shot'(index) 'empty' 'phase'(name, kind) 'switch'(id) 'melee'(hit) 'throw'(kind, cooked) 'model'(rig, when a GLB replaced a placeholder) 'land'(speed) 'jump' 'reset'
// Read: weapons.machine (action, kind, stage, t, progress, ads, sprint, shots), weapons.current.stats, weapons.motion, weapons.rig (viewmodel.js).
export const HOOKS = ['ads', 'sway', 'recoil', 'reload', 'grenade', 'arms'];
const files = import.meta.glob('./{ads,sway,recoil,reload,grenade,arms}.js');
export async function loadHooks(weapons, ctx) {
  const list = [], byName = {}, fail = (h, e) => { if (!h.errors++) { console.error(`[weapons/${h.name}]`, e); ctx.errors.push({ name: `weapons/${h.name}`, message: String(e?.stack || e) }); } if (h.errors > 120) h.off = true; };
  for (const name of HOOKS) {
    const h = { name, errors: 0, off: false, impl: null };
    if (files[`./${name}.js`]) try { h.impl = await (await files[`./${name}.js`]()).create(weapons, ctx); } catch (e) { fail(h, e); }
    if (h.impl) { list.push(h); byName[name] = h.impl; }
  }
  return {
    byName,
    /** Phase marks from reload.js in ascending order; undefined (data.js defaults) when it has none, throws or returns nonsense. */
    phases(id, kind) { const h = list.find((x) => x.name === 'reload'); if (!h?.impl.phases || h.off) return undefined; try { const m = h.impl.phases(id, kind); return Array.isArray(m) && m.every((e) => typeof e?.[0] === 'string' && Number.isFinite(e[1])) ? m : undefined; } catch (e) { fail(h, e); return undefined; } },
    update(dt) { for (const h of list) if (!h.off && h.impl.update) try { h.impl.update(dt); } catch (e) { fail(h, e); } },
    on(name, a, b) { for (const h of list) if (!h.off && h.impl.on) try { h.impl.on(name, a, b); } catch (e) { fail(h, e); } },
  };
}
