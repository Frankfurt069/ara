// ctx.weapons. Wiring only: input -> machine.js (rules) -> shooting.js (hits) and hooks (looks) -> viewmodel.js (drawing).
//   current { id, name, stats, ammo, reserve }  slots [..]  ammo  reserve  state  grenades { frag, smoke }  spread() radians
//   setLoadout(['falk7', { id:'dorn45', attachments:['laser'] }])   refit()  attachments and finish from settings.loadout, live   sight  refill()   viewmodelScene  viewmodelCamera  hidden
//   for the player: busy, mobility, adsFov, zoomSens; this system writes ctx.player.adsAmount
// Extra events: weapon:melee{weapon,surface}  weapon:sight{weapon,sight,mag}, sight null = there is no second one.  weapon:light{weapon,device,on}. "weapon" in all events is the id string. weapon:reload also carries { kind, duration }.
// Test helpers: ?weapon=falk7&ads=1 and ctx.weapons.debug.freeze({ weapon, ads, action, kind, stage, t }) / .free()
import { Machine } from './machine.js';
import { Viewmodel } from './viewmodel.js';
import { createShooting } from './shooting.js';
import { loadHooks } from './hooks.js';
import { WEAPONS, ATTACHMENTS, GRENADES } from './data.js';
import { loadRegistry, repair, carried, fit, finishOf, trim } from './attachments/index.js';
import { createEmitters } from './attachments/emitters.js';
export async function create(ctx) {
  const { events, input, settings, params } = ctx; let hooks = null, frozen = false, adsToggle = false, wasPlaying = false, shooting = null, lastYaw = 0, lastPitch = 0, known = ''; await loadRegistry(ctx.errors); repair(settings);
  const machine = new Machine({
    shot(i) { shooting.shot(i); hooks.on('shot', i); }, empty() { events.emit('weapon:empty', { weapon: machine.current.id }); hooks.on('empty'); },
    phase(phase, kind, duration) { if (phase === 'eject') dump(); events.emit('weapon:reload', { weapon: machine.current.id, phase, kind, duration }); hooks.on('phase', phase, kind); },
    switched() { present(); events.emit('weapon:switch', { weapon: machine.current.id }); }, melee() { hooks.on('melee', shooting.melee()); }, thrown(kind, cooked) { hooks.on('throw', kind, cooked); },
    phases: (id, kind) => hooks?.phases(id, kind), first: (id, stats) => hooks?.byName.reload?.first?.(id, stats), sight(g) { events.emit('weapon:sight', { weapon: machine.current.id, sight: g?.id ?? null, mag: g?.mag ?? 1 }); if (g) hooks.on('sight', g); },
  });
  const rig = new Viewmodel(ctx, (m) => hooks?.on('model', rig, m.id));
  const present = () => { const c = machine.current; rig.pose = c.stats.view; rig.wanted.set(c.id, { equipped: c.stats.equipped, finish: finishOf(settings, c.id) }); rig.show(c.id); hooks?.on('switch', c.id); };
  // yawRate/pitchRate in rad/s, side/forward speed in m/s relative to the view: enough for sway without reading the player.
  const motion = { yawRate: 0, pitchRate: 0, side: 0, forward: 0, up: 0, speed: 0, grounded: true };
  const intent = { fire: false, firePressed: false, ads: false, reload: false, melee: false, inspect: false, slot: -1, cycle: 0, sight: false, frag: false, smoke: false }, env = { sprinting: false }, shown = { ads: 0, sight: null, on: true };
  const w = {
    machine, rig, motion, data: { WEAPONS, ATTACHMENTS, GRENADES }, viewmodelScene: rig.scene, viewmodelCamera: rig.camera, forceHidden: false,
    get current() { return machine.current; }, get sight() { const s = machine.current.stats; return s.sights[s.sight]; }, get slots() { return machine.slots; }, get ammo() { return machine.current.ammo; }, get reserve() { return machine.current.reserve; }, get state() { return machine.state; }, get grenades() { return machine.grenades; },
    get hidden() { return this.forceHidden || !rig.ready || (!frozen && ((ctx.debug?.pinned ?? false) || !(ctx.state === 'playing' || ctx.state === 'paused') || ctx.player?.alive === false)); },
    get busy() { return machine.blocksSprint; }, get mobility() { return machine.current.stats.mobility; }, get adsFov() { return machine.current.stats.view.zoom; }, get zoomSens() { return machine.current.stats.view.zoomSens; },
    spread: () => shooting.spread(), makeGrenade: (kind = 'frag') => hooks?.byName.grenade?.mesh?.(kind), get hooks() { return hooks?.byName ?? {}; },
    setLoadout(ids) { const list = toList(ids); if (!list.length) return Promise.resolve(); machine.setLoadout(list); present(); events.emit('weapon:switch', { weapon: machine.current.id }); return wear(); }, refit,
    refill() { machine.refill(); adsToggle = false; present(); hooks?.on('reset'); },
    debug: {
      freeze({ weapon, attachments, ads = 0, action = 'idle', kind = null, stage = null, t = 0 } = {}) { frozen = true; if (weapon && weapon !== machine.current.id) { machine.setLoadout([{ id: weapon, attachments: fit(weapon, attachments) }, ...machine.slots.filter((s) => s.id !== weapon)]); present(); } else if (attachments) { machine.refit(machine.current.id, attachments); present(); } const r = machine.current.stats; machine.kind = kind; machine.stage = stage; machine.begin(action, action === 'reload' ? r.reload[kind] ?? 0.5 : action === 'cycle' ? r.cycle : 1); machine.t = t * machine.duration; machine.ads = ads; machine.sprint = action === 'sprint' ? 1 : 0; if (action === 'sprint') machine.action = 'idle'; const c = machine.current; return rig.dress(c.id, c.stats.equipped, finishOf(settings, c.id)); },
      free() { frozen = false; machine.idle(); },
    },
    update(dt) {
      const playing = ctx.state === 'playing', p = ctx.player; if (!playing && !frozen) { if (wasPlaying && ctx.state !== 'paused') emitters.update(dt, false); wasPlaying = false; return; }
      read(playing && p?.alive !== false && !frozen); if (!wasPlaying) { intent.firePressed = intent.fire = false; wasPlaying = true; }
      env.sprinting = !!p?.sprinting; if (!frozen && p?.alive !== false) machine.tick(dt, intent, env); if (p) { const a = machine.ads; p.adsAmount = a * a * (3 - 2 * a); }
      move(dt, p); rig.reset(); rig.aim(dt, machine.ads, w.sight); hooks.update(dt); shown.ads = machine.ads; shown.sight = w.sight; shown.on = emitters.on; rig.model.update(dt, shown); rig.finish(dt); emitters.update(dt, playing);
    },
  };
  // The menu may send ids, objects, or { primary, secondary, attachments:{ id:[..] } }.
  function toList(l) { if (!l) return []; const a = Array.isArray(l) ? l : [l.primary, l.secondary], at = l.attachments ?? {}; return a.filter((e) => WEAPONS[e?.id ?? e]).map((e) => (typeof e === 'string' ? { id: e, attachments: fit(e, Array.isArray(at) ? at : at[e]) } : { ...e, attachments: fit(e.id, e.attachments) })).filter((e) => WEAPONS[e.id]); }
  // Models, attachments and finishes of both carried weapons; shaders are compiled here, never while playing.
  async function wear() { await Promise.all(machine.slots.map((s) => rig.dress(s.id, s.stats.equipped, finishOf(settings, s.id)))); if (ctx.state === 'playing') return; trim(machine.slots.map((s) => s.id)); await rig.warm(); }
  /** settings.loadout changed: other parts at once, other weapons as long as no match runs. */
  function refit() {
    const list = carried(settings), key = JSON.stringify(list); if (key === known) return Promise.resolve(); known = key; const free = ctx.state === 'menu' || ctx.state === 'over'; let changed = false;
    if (free && list.map((e) => e.id).join() !== machine.slots.map((s) => s.id).join()) { machine.setLoadout(list); changed = true; } else for (const s of machine.slots) changed = machine.refit(s.id, settings.loadout.attachments[s.id]) || changed; if (changed) present(); return wear();
  }
  // A case is thrown out per shot; a revolver drops all empty ones when it is opened.
  function dump() { if (machine.current.stats.ejects === false) for (let i = machine.current.ammo; i < machine.current.stats.mag; i++) toss(); else toss(); }
  function read(on) {
    intent.fire = on && input.down('fire'); intent.firePressed = on && input.pressed('fire'); if (settings.toggleAds) { if (on && input.pressed('ads')) adsToggle = !adsToggle; if (machine.action !== 'idle' && machine.action !== 'cycle') adsToggle = false; } intent.ads = on && (settings.toggleAds ? adsToggle : input.down('ads'));
    intent.reload = on && input.pressed('reload'); intent.melee = on && input.pressed('melee'); intent.inspect = on && input.pressed('inspect'); intent.slot = on ? (input.pressed('weapon1') ? 0 : input.pressed('weapon2') ? 1 : -1) : -1; intent.cycle = on ? Math.sign(input.wheel) : 0; intent.sight = on && input.pressed('sight'); intent.frag = on && input.down('grenade'); intent.smoke = on && input.down('tactical');
  }
  function move(dt, p) {
    if (!p?.vel || dt <= 0) return; let dy = p.yaw - lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); motion.yawRate = dy / dt; motion.pitchRate = (p.pitch - lastPitch) / dt; lastYaw = p.yaw; lastPitch = p.pitch; const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    motion.side = p.vel.x * c - p.vel.z * s; motion.forward = -p.vel.x * s - p.vel.z * c; motion.up = p.vel.y; motion.speed = Math.hypot(p.vel.x, p.vel.z); motion.grounded = p.grounded !== false;
  }
  const emitters = (w.emitters = createEmitters(ctx, w)); shooting = createShooting(w, ctx); const toss = shooting.shell; shooting.shell = () => { if (machine.current.stats.ejects !== false) toss(); }; present(); hooks = await loadHooks(w, ctx); hooks.on('switch', machine.current.id);
  events.on('ui:start', (e) => w.setLoadout(Array.isArray(e?.loadout) && e.attachments ? { primary: e.loadout[0], secondary: e.loadout[1], attachments: e.attachments } : e?.loadout ?? carried(settings))); events.on('settings:changed', () => { if (settings.loadout) refit().catch((e) => console.warn('[weapons] refit', e)); }); events.on('player:respawn', () => w.refill()); events.on('player:land', (e) => hooks.on('land', e?.speed ?? 0)); events.on('player:jump', () => hooks.on('jump'));
  const q = params?.get('weapon'), first = WEAPONS[q] ? [q, WEAPONS[q].slot === 'secondary' ? 'falk7' : 'dorn45'] : carried(settings);
  // Do not hang the loading screen on a stalled download; the weapon appears as soon as its model arrives.
  await Promise.race([w.setLoadout(first), new Promise((r) => setTimeout(r, 60000))]); if (params?.has('ads')) { const f = () => w.debug.freeze({ ads: Number(params.get('ads')) || 1 }); f(); }
  await Promise.race([rig.warm(), new Promise((r) => setTimeout(r, 8000))]); return w;
}
