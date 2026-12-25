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
//   (before arms.js) arms/<id>/anim.js of the weapon in hand, see below
//   arms.js     last: reads rig.hands.r / rig.hands.l world matrices
// Because layers, parts and hands are reset every frame, a hook only writes its offset and never cleans up.
// on(name): 'shot'(index) 'empty' 'phase'(name, kind) 'switch'(id) 'melee'(hit) 'throw'(kind, cooked) 'model'(rig, when a GLB replaced a placeholder) 'land'(speed) 'jump' 'reset' 'sight'(sight)
// Read: weapons.machine (action, kind, stage, t, progress, ads, sprint, shots), weapons.current.stats, weapons.motion, weapons.rig (viewmodel.js).
// Own movements of one weapon: src/weapons/arms/<id>/anim.js, same interface. While that weapon is in hand its update replaces the one of reload.js,
// unless it returns false for this frame; its phases(kind) come before phases(id, kind) of reload.js. on(...) reaches both.
export const HOOKS = ['ads', 'sway', 'recoil', 'reload', 'grenade', 'arms'];
const files = import.meta.glob('./{ads,sway,recoil,reload,grenade,arms}.js');
const moves = import.meta.glob('./arms/*/anim.js');
export async function loadHooks(weapons, ctx) {
  const list = [], byName = {}, fail = (h, e) => { if (!h.errors++) { console.error(`[weapons/${h.name}]`, e); ctx.errors.push({ name: `weapons/${h.name}`, message: String(e?.stack || e) }); } if (h.errors > 120) h.off = true; };
  for (const name of HOOKS) {
    const h = { name, errors: 0, off: false, impl: null };
    if (files[`./${name}.js`]) try { h.impl = await (await files[`./${name}.js`]()).create(weapons, ctx); } catch (e) { fail(h, e); }
    if (h.impl) { list.push(h); byName[name] = h.impl; }
  }
  const anims = new Map(); await Promise.all(Object.entries(moves).map(async ([file, load]) => { const id = file.split('/')[2], h = { name: `arms/${id}/anim`, errors: 0, off: false, impl: null }; try { h.impl = await (await load()).create(weapons, ctx); } catch (e) { fail(h, e); } if (h.impl) anims.set(id, h); }));
  const own = () => { const h = anims.get(weapons.current?.id); return h && !h.off ? h : null; }, marks = (m) => (Array.isArray(m) && m.every((e) => typeof e?.[0] === 'string' && Number.isFinite(e[1])) ? m : undefined);
  const move = (h, dt) => { const o = h.name === 'reload' ? own() : null; if (o?.impl.update) try { if (o.impl.update(dt) !== false) return; } catch (e) { fail(o, e); } if (!h.off) h.impl.update?.(dt); };
  return {
    byName, anims,
    /** Phase marks from reload.js in ascending order; undefined (data.js defaults) when it has none, throws or returns nonsense. */
    phases(id, kind) {
      const a = anims.get(id); if (a?.impl.phases && !a.off) try { const m = marks(a.impl.phases(kind)); if (m) return m; } catch (e) { fail(a, e); }
      const h = list.find((x) => x.name === 'reload'); if (!h?.impl.phases || h.off) return undefined; try { return marks(h.impl.phases(id, kind)); } catch (e) { fail(h, e); return undefined; }
    },
    update(dt) { for (const h of list) if (h.impl.update && (!h.off || h.name === 'reload')) try { move(h, dt); } catch (e) { fail(h, e); } },
    on(name, a, b) { const o = own(); for (const h of o ? [...list, o] : list) if (!h.off && h.impl.on) try { h.impl.on(name, a, b); } catch (e) { fail(h, e); } },
  };
}
