// Weapon handling. "<weapon>.<step>" is used when it exists, otherwise "weapon.<step>".
const STEPS = ['mag_out', 'mag_in', 'bolt', 'pump', 'shell_insert', 'empty', 'switch', 'ads_in', 'ads_out', 'raise'];
// Names the weapons team may use for weapon:reload phases. Unknown phases stay silent.
const PHASE = { mag_out: 'mag_out', magout: 'mag_out', out: 'mag_out', mag_in: 'mag_in', magin: 'mag_in', in: 'mag_in', bolt: 'bolt', rack: 'bolt', chamber: 'bolt', charge: 'bolt', slide: 'bolt', pump: 'pump', shell: 'shell_insert', shell_in: 'shell_insert', shell_insert: 'shell_insert', insert: 'shell_insert' };
export default (audio, ctx) => {
  const table = new Map(), nameOf = (w) => (typeof w === 'object' && w ? w.id : w) ?? 'weapon';
  const step = (weapon, s, opts) => {
    const w = nameOf(weapon); let t = table.get(w);
    if (!t) { t = {}; for (const k of STEPS) t[k] = audio.pick(`${w}.${k}`, `weapon.${k}`); table.set(w, t); }
    if (t[s]) audio.play(t[s], opts);
  };
  const { events } = ctx; let aiming = false;
  events.on('weapon:reload', (e) => { const s = PHASE[String(e?.phase ?? '').toLowerCase()]; if (s) step(e.weapon, s); });
  events.on('weapon:empty', (e) => step(e?.weapon, 'empty'));
  events.on('weapon:switch', (e) => step(e?.weapon, 'switch'));
  return { update() { const a = ctx.player?.adsAmount ?? 0, now = aiming ? a > 0.35 : a > 0.15; if (now !== aiming) { aiming = now; if (ctx.state === 'playing') step(ctx.weapons?.current, now ? 'ads_in' : 'ads_out'); } } };
};
