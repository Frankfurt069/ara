// Health of the player: damage, armour plates, regeneration, death and respawn. The fall after death is in healthDeath.js.
//
// Armour consists of plates. A plate takes a share of every hit until it is used up; a head shot mostly passes it, a fall fully.
// Armour does not grow back: the action "plate" (X, may be held) pushes a carried plate in. Shooting, aiming, reloading or sprinting stops that.
// Health grows back after a pause without hits, slowly at first.
//
// For HUD, picture, sound and weapons: p.vitals (live, always the same object, read only)
//   maxHealth, maxArmor, plateSize   the first two also as p.maxHealth and p.maxArmor (HUD, supply)
//   plates, slots, carried, maxCarried   worn (a cracked one counts), places in the vest, spare ones in the pouch
//   plating      0 = no, otherwise progress 0..1 of the plate being pushed in: lower the weapon meanwhile
//   low          0..1 closeness to death, smoothed; pulse 0..1 heartbeat envelope, beats counts the beats
//   healing      true while health grows back; sinceHurt in seconds
//   hits         ring of 8 { active, angle, amount, age, armor, kind }: angle to the source from the view direction, radians, clockwise = right,
//                follows the view; repeated hits from one place are merged; active for VITALS.hitTime seconds
//   death        null or { killer, weapon, kind, headshot, distance, fromPos }
// p.addPlates(n) puts spare plates into the pouch and returns how many fitted.
// Events: player:hurt { amount, fromPos, info, absorbed, kind, broke }, player:death { info, killer, weapon, kind, headshot, distance, fromPos },
//   player:plate { action: 'start' | 'insert' | 'cancel' | 'break' | 'empty' | 'gain', plates, carried }, player:heal { action: 'start' | 'full' },
//   player:body { speed, surface, pos } when the dead body hits the ground.
import { Vector3, MathUtils } from 'three';
import { createDeathView } from './healthDeath.js';
const { clamp, damp, smoothstep } = MathUtils, HITS = 8, STOPS = ['fire', 'ads', 'reload', 'melee', 'grenade', 'weapon1', 'weapon2', 'sprint'];

// Live copy in TUNING.vitals. Full health, spawn armour, armour share, pause and speed of healing stay in tune.health/armor/armorShare/regenDelay/regen.
export const VITALS = Object.freeze({
  plate: 25, carried: 2, maxCarried: 3, plateTime: 1.1,
  share: { head: 0.35, blast: 1, fall: 0 }, // factor on armorShare
  healEase: 0.7, lowFrom: 0.45,
  fallSafe: 13.2, fallDeadly: 21, fallMin: 12, // landing speed in m/s; 13.2 is a drop of 5.6 m, so the jump off the bridge (5 m) stays free
  hitTime: 2.2, mergeAngle: 0.35,
});
const PICTURE = {
  death: [[{ filter: 'saturate(1) brightness(1)', offset: 0 }, { filter: 'saturate(0.5) brightness(1.12)', offset: 0.03 }, { filter: 'saturate(0.62) brightness(0.92)', offset: 0.22 }, { filter: 'saturate(0.22) brightness(0.62)', offset: 1 }], { duration: 3800, fill: 'forwards', easing: 'linear' }],
  respawn: [[{ filter: 'saturate(0.3) brightness(0)' }, { filter: 'saturate(0.8) brightness(0.75)', offset: 0.45 }, { filter: 'saturate(1) brightness(1)' }], { duration: 520, easing: 'ease-out' }],
};

export function create(p, ctx, { tune, intent, world }) {
  const { events, input, canvas } = ctx, c = (tune.vitals = { ...VITALS, ...tune.vitals }), fall = createDeathView(p, ctx, { tune, world });
  const hits = Array.from({ length: HITS }, () => ({ active: false, angle: 0, amount: 0, age: 0, armor: false, kind: '', from: new Vector3(), aimless: false }));
  const v = (p.vitals = {
    get maxHealth() { return tune.health; }, get maxArmor() { return tune.armor; }, get plateSize() { return c.plate; }, get plates() { return Math.ceil(p.armor / c.plate - 1e-6); }, get slots() { return Math.ceil(tune.armor / c.plate); },
    carried: c.carried, get maxCarried() { return c.maxCarried; }, plating: 0, low: 0, pulse: 0, beats: 0, healing: false, sinceHurt: 99, hits, death: null,
  });
  Object.defineProperties(p, { maxArmor: { get: () => tune.armor, configurable: true, enumerable: true }, maxHealth: { get: () => tune.health, configurable: true, enumerable: true } });
  if (input?.binds) input.binds.plate ??= ['KeyX'];
  let picture = null, heart = 0, seat = 0, firstLife = true;

  // The colour of a dying picture is left to the compositor: no extra pass, no script while it runs, and the HUD above the canvas stays clean.
  function show(name) { try { picture?.cancel(); picture = name && canvas?.animate ? canvas.animate(...PICTURE[name]) : null; } catch { picture = null; } }
  events.on('state', ({ state } = {}) => {
    if (state === 'menu' || state === 'over') show(null); else if (picture?.playState === 'running' && state === 'paused') picture.pause(); else if (picture?.playState === 'paused' && state === 'playing') picture.play();
    if (state === 'menu') { fall.stop(); clearHits(); }
  });
  events.on('mode:supply', (e) => { if (p.alive && (e?.share ?? 0) >= 1) p.addPlates(c.maxCarried); });

  const tell = (action) => events.emit('player:plate', { action, plates: v.plates, carried: v.carried });
  p.addPlates = (n = 1) => { const add = clamp(Math.floor(n), 0, c.maxCarried - v.carried); if (add) { v.carried += add; tell('gain'); } return add; };

  function kindOf(info) { return info?.kind ?? (info?.explosive || /granate|explos|splitter|mine/i.test(info?.weapon ?? '') ? 'blast' : info?.part === 'head' ? 'head' : 'bullet'); }
  const angleTo = (from) => { const a = p.yaw - Math.atan2(p.pos.x - from.x, p.pos.z - from.z); return Math.atan2(Math.sin(a), Math.cos(a)); };
  function noteHit(amount, from, armor, kind) {
    const angle = from ? angleTo(from) : 0; let slot = null, free = hits[0];
    for (const h of hits) {
      if (h.active && h.aimless === !from && Math.abs(Math.atan2(Math.sin(h.angle - angle), Math.cos(h.angle - angle))) < c.mergeAngle) { slot = h; break; }
      if (free.active && (!h.active || h.age > free.age)) free = h; // an unused place, otherwise the oldest
    }
    if (!slot) { slot = free; slot.amount = 0; }
    slot.active = true; slot.age = 0; slot.amount += amount; slot.angle = angle; slot.armor = armor; slot.kind = kind; slot.aimless = !from; if (from) slot.from.copy(from);
  }
  function clearHits() { for (const h of hits) h.active = false; }

  function stopPlating(quiet) { if (!v.plating) return; v.plating = 0; if (!quiet) tell('cancel'); }
  function plating(dt) {
    if (!v.plating) {
      if (!input.pressed('plate') || p.mantling || p.stance === 'slide' || p.adsAmount > 0.5 || p.armor >= tune.armor) return;
      if (v.carried < 1) { tell('empty'); return; }
      v.plating = 1e-3; tell('start');
    }
    let stop = p.mantling || p.stance === 'slide'; for (const a of STOPS) stop ||= input.pressed(a); if (stop || input.down('fire')) { stopPlating(); return; }
    intent.sprint = false; v.plating += dt / c.plateTime; if (v.plating < 1) return;
    v.carried--; p.armor = Math.min(tune.armor, p.armor + c.plate); v.plating = 0; seat = 1; tell('insert');
    if (input.down('plate') && p.armor < tune.armor && v.carried > 0) { v.plating = 1e-3; tell('start'); }
  }

  return {
    damage(amount, fromPos, info) {
      const kind = kindOf(info), before = v.plates, armored = p.armor > 0, soaked = Math.min(p.armor, amount * tune.armorShare * (c.share[kind] ?? 1)), taken = Math.min(p.health, amount - soaked);
      p.armor -= soaked; if (p.armor < 0.5) p.armor = 0; p.health -= taken; if (p.health < 0.5) p.health = 0; // no display that rounds to 0 on a living player
      v.sinceHurt = 0; v.healing = false; const broke = v.plates < before; noteHit(soaked + taken, fromPos, armored && soaked > 0, kind);
      p.shake(kind === 'blast' ? 0.2 : Math.min(0.32, 0.07 + amount / 220)); // the turn of the head with the direction of the hit is in camera.js
      events.emit('player:hurt', { amount: soaked + taken, fromPos, info, absorbed: soaked, kind, broke }); if (broke) tell('break');
      if (p.health > 0) return;
      p.alive = false; stopPlating(true); const killer = info?.enemy ?? null;
      v.death = { killer, weapon: info?.weapon ?? null, kind, headshot: kind === 'head', distance: fromPos ? Math.hypot(fromPos.x - p.pos.x, fromPos.y - p.pos.y, fromPos.z - p.pos.z) : 0, fromPos: fromPos ? new Vector3(fromPos.x, fromPos.y, fromPos.z) : null };
      fall.start(kind, fromPos, killer); show('death'); ctx.audio?.muffle?.(0.8, 3.2); events.emit('player:death', { info, ...v.death });
    },
    update(dt) {
      for (const h of hits) if (h.active) { h.age += dt; if (h.age > c.hitTime) h.active = false; else if (!h.aimless) h.angle = angleTo(h.from); }
      if (!p.alive) { v.low = 1; v.pulse = 0; return; }
      v.sinceHurt += dt; const wait = v.sinceHurt - tune.regenDelay;
      if (wait > 0 && p.health < tune.health) {
        if (!v.healing) { v.healing = true; events.emit('player:heal', { action: 'start' }); }
        p.health = Math.min(tune.health, p.health + tune.regen * (0.15 + 0.85 * smoothstep(wait, 0, c.healEase)) * Math.min(dt, wait));
        if (p.health >= tune.health) { v.healing = false; events.emit('player:heal', { action: 'full' }); }
      }
      v.low = damp(v.low, clamp(1 - p.health / (tune.health * c.lowFrom), 0, 1), 5, dt); if (v.low < 1e-3) v.low = 0;
      if (v.low > 0.02) { // double beat, 75 to 135 a minute
        heart += dt * (1.25 + v.low); if (heart >= 1) { heart -= 1; v.beats++; }
        v.pulse = Math.exp(-(((heart - 0.08) / 0.05) ** 2)) + 0.6 * Math.exp(-(((heart - 0.34) / 0.06) ** 2));
      } else v.pulse = heart = 0;
    },
    tick: plating,
    land(speed) {
      if (speed <= c.fallSafe || !p.alive) return; const k = (speed - c.fallSafe) / (c.fallDeadly - c.fallSafe);
      p.damage(c.fallMin + k ** 1.3 * (tune.health - c.fallMin), null, { kind: 'fall', weapon: 'sturz' }); // through ctx.player.damage, so spawn protection and mode rules count
    },
    camera(rig, frame) {
      const dt = ctx.state === 'paused' ? 0 : frame; if (!p.alive) { fall.camera(rig, dt); return; }
      const feel = clamp(ctx.settings.cameraShake ?? 1, 0, 1), hip = 1 - p.adsAmount; // only eye height, roll and view angle: the aim is never touched
      if (v.plating) { const k = Math.sin(Math.PI * Math.min(1, v.plating)); rig.y -= 0.014 * k * feel; rig.roll += 0.012 * k * hip * feel; }
      if (seat > 0) { rig.y -= 0.011 * seat * feel; seat = seat < 0.01 ? 0 : damp(seat, 0, 13, dt); }
      if (v.low) rig.fov -= v.pulse * v.low * 0.55 * feel;
    },
    respawn() {
      p.health = tune.health; p.armor = tune.armor; p.alive = true; v.carried = c.carried; v.sinceHurt = 99; v.death = null; fall.stop();
      if (firstLife) firstLife = false; else show('respawn');
    },
    reset() { fall.stop(); stopPlating(true); clearHits(); v.low = v.pulse = heart = seat = 0; v.healing = false; show(null); },
  };
}
