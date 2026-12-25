// Weapon handling. "<weapon>.<step>" is used when it exists, otherwise "weapon.<step>".
const STEPS = ['mag_out', 'mag_in', 'bolt', 'bolt_forward', 'pump', 'pump_forward', 'shell_insert', 'empty', 'switch', 'ads_in', 'ads_out', 'melee', 'melee_hit'];
// Names the weapons team may use for weapon:reload phases. Unknown phases stay silent.
const PHASE = { mag_out: 'mag_out', magout: 'mag_out', out: 'mag_out', mag_in: 'mag_in', magin: 'mag_in', in: 'mag_in', bolt: 'bolt', rack: 'bolt', chamber: 'bolt', charge: 'bolt', slide: 'bolt', pump: 'pump', shell: 'shell_insert', shell_in: 'shell_insert', shell_insert: 'shell_insert', insert: 'shell_insert' };
export default (audio, ctx) => {
  const table = new Map(), nameOf = (w) => (typeof w === 'object' && w ? w.id : w) ?? 'weapon';
  const step = (weapon, s, opts) => {
    const w = nameOf(weapon); let t = table.get(w);
    if (!t) { t = {}; for (const k of STEPS) t[k] = audio.pick(`${w}.${k}`, `weapon.${k}`); table.set(w, t); }
    if (t[s]) audio.play(t[s], opts);
  };
  const { events } = ctx; let aiming = false, last = 'bolt';
  events.on('weapon:reload', (e) => { const p = String(e?.phase ?? '').toLowerCase(); if (p === 'forward') return step(e.weapon, last + '_forward'); const s = PHASE[p]; if (s === 'bolt' || s === 'pump') last = s; if (s) step(e.weapon, s); });
  events.on('weapon:empty', (e) => step(e?.weapon, 'empty'));
  events.on('weapon:switch', (e) => { if (ctx.state === 'playing') step(e?.weapon, 'switch'); });
  events.on('weapon:melee', (e) => { step(e?.weapon, 'melee'); if (e?.surface) step(e.weapon, 'melee_hit'); });
  events.on('enemy:reload', (e) => { if (e?.pos) { step(e.weapon, 'mag_out', { pos: e.pos, bus: 'foley' }); step(e.weapon, 'mag_in', { pos: e.pos, bus: 'foley', delay: 1.1 }); } });
  return { update() { const a = ctx.player?.adsAmount ?? 0, now = aiming ? a > 0.35 : a > 0.15; if (now !== aiming) { aiming = now; if (ctx.state === 'playing') step(ctx.weapons?.current, now ? 'ads_in' : 'ads_out'); } } };
};
