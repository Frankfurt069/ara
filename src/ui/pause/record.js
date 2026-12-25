// Keeps the course of the running match: where and when something happened. The mode system counts totals, this remembers places and times.
// Used by the pause, death and results screens; other UI parts may read ui.modules.pause.record.log.
const PATH_STEP = 1.2, PATH_MAX = 6000, JUMP = 7;
const idOf = (w) => (typeof w === 'string' ? w : w?.id) ?? 'unbekannt';

const fresh = () => ({
  time: 0, over: false, distance: 0,
  kills: [], // { t, x, z, px, pz, weapon, headshot, round }
  deaths: [], // { t, x, z, kx, kz, round } with kx null when nobody fired
  rounds: [], // { n, name, kind, from, to, bonus, flawless, cleared }
  weapons: new Map(), // id -> { shots, hits, kills, headshots }
  lives: [], // one route per life: { t: [], x: [], z: [] }
});

export function createRecord(ctx) {
  const { events } = ctx;
  let log = fresh(), clock = 0, struck = false, points = 0, step = PATH_STEP;
  const running = () => ctx.state === 'playing' && !log.over;
  const time = () => ctx.mode?.match?.time ?? clock;
  const weapon = (id) => { let w = log.weapons.get(id); if (!w) log.weapons.set(id, (w = { shots: 0, hits: 0, kills: 0, headshots: 0 })); return w; };
  const round = () => log.rounds.length - 1;
  const reset = () => { log = fresh(); clock = 0; struck = false; points = 0; step = PATH_STEP; };

  events.on('ui:start', reset); events.on('mode:start', reset);
  // Weapons report the hits of a round just before weapon:fire. A shotgun blast counts as one hit.
  events.on('hit', () => { struck = true; });
  events.on('weapon:fire', (e) => { if (log.over) return; const w = weapon(idOf(e?.weapon ?? ctx.weapons?.current)); w.shots++; if (struck) w.hits++; struck = false; });
  events.on('kill', (e) => {
    if (log.over) return;
    const id = idOf(e?.weapon), w = weapon(id), p = ctx.player?.pos, at = e?.enemy?.pos ?? e?.point ?? null;
    w.kills++; if (e?.headshot) w.headshots++;
    log.kills.push({ t: time(), x: at?.x ?? null, z: at?.z ?? null, px: p?.x ?? null, pz: p?.z ?? null, weapon: id, headshot: !!e?.headshot, round: round() });
  });
  events.on('player:death', (e) => {
    if (log.over) return;
    const p = ctx.player?.pos, from = e?.killer?.pos ?? e?.info?.enemy?.pos ?? e?.fromPos ?? null;
    log.deaths.push({ t: time(), x: p?.x ?? null, z: p?.z ?? null, kx: from?.x ?? null, kz: from?.z ?? null, round: round() });
  });
  events.on('round:start', (e) => {
    const t = time(), last = log.rounds.at(-1); if (last) last.to = t;
    log.rounds.push({ n: e?.round ?? log.rounds.length + 1, name: e?.name ?? '', kind: e?.kind ?? 'normal', from: last ? t : 0, to: null, bonus: 0, flawless: false, cleared: false });
  });
  events.on('round:end', (e) => { const r = log.rounds.at(-1); if (r) { r.cleared = true; r.bonus = e?.bonus ?? 0; r.flawless = !!e?.flawless; } });
  events.on('mode:end', (e) => { log.time = e?.result?.time ?? time(); log.over = true; const r = log.rounds.at(-1); if (r) r.to = log.time; });

  function thin() { // very long matches: keep every second point and measure in wider steps from now on
    points = 0; step *= 2;
    for (const l of log.lives) { let n = 0; for (let i = 0; i < l.t.length; i += 2) { l.t[n] = l.t[i]; l.x[n] = l.x[i]; l.z[n] = l.z[i]; n++; } l.t.length = l.x.length = l.z.length = n; points += n; }
  }
  return {
    get log() { return log; },
    update(dt) {
      if (!running() || ctx.debug?.pinned) return;
      clock += dt; log.time = time(); const p = ctx.player; if (!p?.pos || p.alive === false) return;
      let life = log.lives.at(-1); const n = life ? life.t.length - 1 : -1, dx = n < 0 ? 0 : p.pos.x - life.x[n], dz = n < 0 ? 0 : p.pos.z - life.z[n], d = Math.sqrt(dx * dx + dz * dz);
      if (n >= 0 && d < step) return;
      if (n < 0 || d > Math.max(JUMP, step * 3)) log.lives.push((life = { t: [], x: [], z: [] })); else log.distance += d;
      life.t.push(log.time); life.x.push(p.pos.x); life.z.push(p.pos.z); if (++points > PATH_MAX) thin();
    },
  };
}
