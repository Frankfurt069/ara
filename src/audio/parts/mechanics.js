// Weapon handling. "<weapon>.<step>" is used when it exists, otherwise "weapon.<step>". Files: tools/audio/mechanics.py.
// Second 0 of a file is the moment its event names. What leads up to that moment (magazine sliding into the well, bolt being pulled back)
// is a file of its own and starts LEAD seconds earlier, read from the marks of the weapon's state machine.
const STEPS = ['mag_out', 'mag_slide', 'mag_in', 'bolt', 'bolt_forward', 'pump', 'pump_forward', 'shell_insert', 'empty', 'switch', 'lower', 'ads_in', 'ads_out', 'reload_start', 'reload_end', 'pouch', 'cover_open', 'cover_close', 'belt', 'melee', 'melee_hit', 'melee_hard', 'pin', 'throw'];
// Names the weapons team may use for weapon:reload phases. The names in STEPS work too; unknown phases stay silent.
const PHASE = { magout: 'mag_out', out: 'mag_out', magin: 'mag_in', in: 'mag_in', rack: 'bolt', chamber: 'bolt', charge: 'bolt', slide: 'bolt', shell: 'shell_insert', shell_in: 'shell_insert', insert: 'shell_insert', open: 'cover_open', close: 'cover_close' };
for (const s of STEPS) PHASE[s] = s;
const LEAD = { mag_in: ['mag_slide', 0.13], bolt: ['bolt', 0.15] }; // the same numbers stand in tools/audio/mechanics.py
export default (audio, ctx) => {
  const table = new Map(), nameOf = (w) => (typeof w === 'object' && w ? w.id : w) ?? 'weapon';
  const step = (weapon, s, opts) => {
    const w = nameOf(weapon); let t = table.get(w);
    if (!t) { t = {}; for (const k of STEPS) t[k] = audio.pick(`${w}.${k}`, `weapon.${k}`); table.set(w, t); }
    return t[s] ? audio.play(t[s], opts) : 0;
  };
  const { events } = ctx, LATER = { delay: 0 }, SHELL = { rate: 1 };
  let aiming = false, last = 'bolt', pouch = 0, action = '', time = 0, led = -1, loaded = '', sight = 0;
  const machine = () => ctx.weapons?.machine;
  /** True when a later mark of the running action drives the bolt or pump home by itself. */
  const homeFollows = (m) => { for (let i = m.mark; i < m.marks.length; i++) if (String(m.marks[i][0]).toLowerCase() === 'forward') return true; return false; };
  const quiet = () => { if (pouch) audio.stop(pouch, 0.06); pouch = 0; };

  events.on('weapon:reload', (e) => {
    const p = String(e?.phase ?? '').toLowerCase(), w = e?.weapon, m = machine();
    if (p === 'start') { last = 'bolt'; step(w, 'reload_start'); return; }
    if (p === 'end') { step(w, 'reload_end'); return; }
    if (p === 'cancel') { quiet(); return; }
    if (p === 'forward') { step(w, last + '_forward'); return; }
    const s = PHASE[p]; if (!s) return; if (s === 'bolt' || s === 'pump') last = s;
    if (s === 'bolt' && e.kind !== 'cycle' && (!m || !homeFollows(m))) { // self-loading weapon: the mark is the moment the bolt is let go
      if (m && led === m.mark - 1) step(w, 'bolt_forward'); else { step(w, 'bolt'); LATER.delay = LEAD.bolt[1]; step(w, 'bolt_forward', LATER); }
      return;
    }
    if (s === 'shell_insert') { SHELL.rate = 0.985 + 0.007 * Math.min(8, m?.current?.ammo ?? 0); step(w, s, SHELL); return; } // the fuller the tube, the tighter the spring
    step(w, s);
    if (s === 'mag_out' && e.duration) { LATER.delay = Math.max(0.22, e.duration * 0.14); pouch = step(w, 'pouch', LATER); }
  });
  events.on('weapon:empty', (e) => step(e?.weapon, 'empty'));
  // Other sight: cloth and stock against the shoulder. Lamp or laser: a small, high switch.
  const SWITCH = { rate: 1.6, volume: 0.5 }; events.on('weapon:sight', (e) => { if (e?.sight) step(e.weapon, 'ads_in'); }); events.on('weapon:light', (e) => { if (e?.device) step(e.weapon, 'empty', SWITCH); });
  // A new loadout also sends weapon:switch, for the weapon that is already there: only a real change in the match is heard.
  events.on('weapon:switch', (e) => { const w = nameOf(e?.weapon); if (ctx.state === 'playing' && w !== loaded) step(w, 'switch'); loaded = w; });
  events.on('weapon:melee', (e) => { if (!machine()) step(e?.weapon, 'melee'); if (e?.surface) step(e.weapon, e.surface === 'flesh' || e.surface === 'fabric' ? 'melee_hit' : 'melee_hard'); });
  // Enemies: mono files, placed in the world. The bolt only sometimes, as after an empty magazine.
  const FOE = { out: { pos: null }, in: { pos: null, delay: 1.1 }, bolt: { pos: null, delay: 1.65 } };
  events.on('enemy:reload', (e) => {
    if (!e?.pos) return; for (const k in FOE) FOE[k].pos = e.pos;
    if (!audio.has('enemy.mag_in')) { step(e.weapon, 'mag_out', FOE.out); step(e.weapon, 'mag_in', FOE.in); return; }
    audio.play('enemy.mag_out', FOE.out); audio.play('enemy.mag_in', FOE.in); if (Math.random() < 0.6) audio.play('enemy.bolt', FOE.bolt);
  });

  /** Starts of actions that have no event, and the lead-in of the next mark. No allocation. */
  function watch(m, w) {
    if (m.action !== action || m.t < time) {
      if (m.action !== action) { if (m.action === 'lower') { quiet(); step(w, 'lower'); } else if (m.action === 'melee') { quiet(); step(w, 'melee'); } else if (m.action === 'cook') step(w, 'pin'); else if (m.action === 'throw') step(w, 'throw'); }
      action = m.action; led = -1;
    }
    time = m.t; if ((action !== 'reload' && !(action === 'raise' && m.kind === 'first')) || led >= m.mark || m.mark >= m.marks.length) return;
    const mark = m.marks[m.mark], s = PHASE[mark[0]], lead = LEAD[s]; if (!lead) return;
    if (mark[1] * m.duration - m.t > lead[1] || (s === 'bolt' && homeFollows(m))) return;
    led = m.mark; step(w, lead[0]);
  }
  return { update() {
    const playing = ctx.state === 'playing', w = ctx.weapons?.current, m = machine(); if (m?.marks && playing) watch(m, w);
    const a = ctx.player?.adsAmount ?? 0, now = aiming ? !(a < 0.9 && a < sight) : a > 0.1 && a > sight; sight = a; // heard as soon as the direction turns
    if (now !== aiming) { aiming = now; if (playing) step(w, now ? 'ads_in' : 'ads_out'); }
  } };
};
