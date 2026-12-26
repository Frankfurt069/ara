// "Schichtwechsel": five against five, soldiers on both sides, first team to 50. prep -> fight -> end.
// Who fights whom is decided in src/ai/sides.js, where somebody comes back in teamSpawns.js. The board for the HUD is hud.board, see README.md.
import { createTeamSpawns } from './teamSpawns.js';

export const info = { id: 'tdm', order: 20, name: 'Schichtwechsel', text: 'Fünf gegen fünf: Deine Frühschicht löst die Nachtschicht ab. Wer zuerst 50 Gegner ausschaltet, gewinnt.', needsEnemies: true, spawnsEnemies: true };

export const TEAMS = { own: 'Frühschicht', foe: 'Nachtschicht' };
const LIMIT = 50, TIME = 600, SIZE = 5, PREP = 5, END = 5.5, RESPAWN = 4, SUPPLY_EVERY = 3, ASSIST = 6;
const ROSTER = {
  own: [['Brandt', 'rifle'], ['Yildiz', 'rusher'], ['Nowak', 'gunner'], ['Lindner', 'rifle'], ['Seidel', 'breacher']],
  foe: [['Voss', 'rifle'], ['Harms', 'rusher'], ['Krall', 'gunner'], ['Dressler', 'rifle'], ['Mertens', 'breacher'], ['Petzold', 'rifle']],
};
const other = (team) => (team === 'own' ? 'foe' : 'own'), number = (n, fallback, low, high) => (Number.isFinite(+n) && +n > 0 ? Math.min(high, Math.max(low, Math.round(+n))) : fallback);

export function create(match) {
  const { ctx, hud } = match, limit = number(match.options.limit, LIMIT, 1, 200), size = number(match.options.size, SIZE, 1, 8), time = number(match.options.time, TIME, 20, 3600);
  const team = (id) => ({ id, name: TEAMS[id], score: 0 }), teams = { own: team('own'), foe: team('foe') }, me = { name: 'Du', team: 'own', kills: 0, deaths: 0, assists: 0, me: true, alive: true };
  const bots = [], board = { rows: [me], version: 1 }, spawns = createTeamSpawns(match);
  let sides = null, quiet = 0, watchAt = 0, supplyAt = SUPPLY_EVERY, leader = null, spoken = null, told = 0, over = false, final = false;
  const touch = () => { board.version++; }, ai = (id) => (id === 'own' ? sides.friends : ctx.ai);

  // ---- soldiers

  function enlist(id, count) {
    for (let i = 0; i < count; i++) {
      const [name, kit] = ROSTER[id][i % ROSTER[id].length], row = { name, team: id, kills: 0, deaths: 0, assists: 0, me: false, alive: false };
      board.rows.push(row); bots.push({ row, team: id, kit, soldier: null, dueAt: 0, searchAt: 0, escort: id === 'own' && i === 0, spot: null, stillSince: 0 });
    }
  }
  function send(bot, place) {
    const soldier = ai(bot.team).spawn(place, { kit: bot.kit, name: bot.row.name });
    if (!soldier) return false;
    soldier.bot = bot; bot.soldier = soldier; bot.row.alive = true; bot.spot = soldier.pos.clone(); bot.stillSince = match.time; touch(); return true;
  }
  function comeBack() {
    for (const bot of bots) {
      if (bot.row.alive || match.time < bot.dueAt) continue;
      if (match.time < bot.searchAt) continue;
      bot.searchAt = match.time + 0.35; const place = spawns.find(bot.team, match.time - bot.dueAt);
      if (place) send(bot, place);
      return; // one search per frame
    }
  }
  /** Nobody hangs in a corner for the rest of the match. Checked every two seconds, moved only when no opponent and not the player can see it. */
  function watch() {
    if (match.time < watchAt) return; watchAt = match.time + 2;
    for (const bot of bots) {
      const s = bot.soldier; if (!bot.row.alive || !s) continue;
      if (s.pos.distanceToSquared(bot.spot) > 2.25 || s.mind.sees) { bot.spot.copy(s.pos); bot.stillSince = match.time; continue; }
      if (match.time - bot.stillSince < 24 || spawns.watched(bot.team, s.pos)) continue;
      const place = spawns.find(bot.team, 3); if (!place) continue;
      ai(bot.team).nav.cancel(s); s.pos.copy(place.pos); s.vel.set(0, 0, 0); ai(bot.team).go(s, 'advance'); bot.stillSince = match.time;
    }
  }

  /** Where a soldier who sees nobody goes: towards the fight. The longer it is quiet, the better he knows the way. */
  function goal(soldier, out) {
    const { nav } = soldier.ai, { random } = match, p = ctx.player;
    if (soldier.bot?.escort && p?.alive !== false && random() < 0.75) return nav.near(p.pos, 2.5, 9, out);
    const list = soldier.team === 'own' ? ctx.ai.enemies : sides.friends.enemies, n = list.length + (soldier.team === 'foe' && p?.alive !== false ? 1 : 0);
    if (quiet < 14 && random() < 0.4) { const point = spawns.onLane(soldier.pos); if (point && nav.near(point, 0, 3, out)) return true; }
    if (!n) return false;
    let best = null, d = Infinity; // the closer one of two
    for (let i = 0; i < 2; i++) { const k = (random() * n) | 0, at = (list[k] ?? p).pos, e = at.distanceToSquared(soldier.pos); if (e < d) { d = e; best = at; } }
    return nav.near(best, 0, quiet > 14 ? 3 : 8, out);
  }

  // ---- score

  function point(id) {
    if (over) return;
    quiet = 0; teams[id].score++; touch();
    if (teams[id].score >= limit) { end(); return; }
    const lead = teams.own.score - teams.foe.score, now = lead > 0 ? 'own' : lead < 0 ? 'foe' : leader;
    if (now !== leader) {
      if (leader === null) spoken = now; leader = now;
      if (now !== spoken && match.time > told) { told = match.time + 14; spoken = now; match.announce(now === 'own' ? 'Führung übernommen' : 'Führung verloren', `${teams.own.score} zu ${teams.foe.score}`, now === 'own' ? 'good' : 'warn', 2.6); ctx.events.emit('radio:say', { id: now === 'own' ? 'ahead' : 'behind', delay: 0.4 }); }
    }
    if (limit >= 20 && teams[id].score === limit - 5) { ctx.audio?.music?.('tension'); match.announce(id === 'own' ? 'Noch 5 bis zum Sieg' : `Der ${TEAMS.foe} fehlen noch 5`, `${teams.own.score} zu ${teams.foe.score}`, id === 'own' ? 'good' : 'warn', 3); }
  }
  function fell(soldier) {
    const { bot } = soldier ?? {}; if (!bot || bot.soldier !== soldier) return;
    bot.row.alive = false; bot.row.deaths++; bot.dueAt = match.time + RESPAWN + match.random() * 1.5; bot.soldier = null; touch();
  }
  const credit = (soldier) => { const row = soldier?.bot?.row; if (row) row.kills++; };

  /** The voices of the audio system answer to the player's kills only. Cries of others are quieter and heard nearby. */
  function cry(soldier) {
    const id = `voice.enemy.${'abc'[soldier.id % 3]}.death`, near = ctx.player?.pos; if (!near || soldier.pos.distanceTo(near) > 26 || !ctx.audio?.has?.(id)) return;
    ctx.audio.play(id, { pos: soldier.eye.clone(), volume: 0.7 });
  }

  function begin() {
    if (over) return;
    sides.peace = false; quiet = 7; hud.objective = `Schaltet ${limit} Gegner aus`; match.setPhase('fight', time); match.announce('Schichtwechsel', `Los! ${limit} entscheiden.`, 'info', 2.6);
  }
  function end() {
    if (over) return;
    over = true; sides.peace = true; const { own, foe } = teams, won = own.score === foe.score ? null : own.score > foe.score;
    match.setPhase('end'); hud.respawnIn = null; hud.objective = ''; board.title = won ? 'Sieg' : won === false ? 'Niederlage' : 'Unentschieden'; touch();
    if (!ctx.mobile) match.announce(board.title, `${own.score} zu ${foe.score}`, won ? 'good' : won === false ? 'warn' : 'info', END);
    match.after(END, () => match.finish({ won, title: won ? 'Schicht übernommen' : won === false ? 'Schicht verloren' : 'Unentschieden', teams: { own: { ...own }, foe: { ...foe } }, board: board.rows.map((r) => ({ ...r })) }));
  }

  return {
    start() {
      sides = ctx.ai.startSides({ goal }); ctx.ai.maxCorpses = sides.friends.maxCorpses = ctx.mobile ? 1 : 4;
      hud.teams = teams; hud.scoreLimit = limit; hud.board = board; hud.objective = 'Bleib bei deiner Schicht';
      enlist('own', size - 1); enlist('foe', size); const start = spawns.start(size);
      match.respawnPlayer({ spawn: start.own[0], protection: 0 }); let own = 1, foe = 0;
      for (const bot of bots) if (!send(bot, bot.team === 'own' ? start.own[own++] : start.foe[foe++])) bot.dueAt = match.time;
      match.on('bot:kill', ({ killer, enemy }) => {
        credit(killer); fell(enemy); cry(enemy);
        if (killer.team === 'own' && match.time - (enemy.hitByPlayer ?? -99) < ASSIST) { me.assists++; match.addScore(50, 'assist'); }
        point(killer.team);
      });
      match.on('ally:fire', ({ weapon, pos, enemy }) => { const id = `${weapon}.fire`; if (ctx.audio?.has?.(id)) ctx.audio.play(id, { pos, key: enemy }); }); // the weapon sounds of the audio system listen to enemy:fire only
      match.on('hit', (e) => { if (e?.enemy) e.enemy.hitByPlayer = match.time; });
      match.setPhase('prep', PREP); match.announce(`${TEAMS.own} gegen ${TEAMS.foe}`, `Zuerst ${limit} gewinnt.`, 'info', 2.2);
    },
    update(dt) {
      if (hud.phase === 'prep') { if (hud.timer <= 0) begin(); return; }
      if (over) return;
      quiet += dt; comeBack(); watch(); if (!final && hud.timer < 60) { final = true; ctx.audio?.music?.('tension'); }
      if (hud.timer <= 0) end();
    },
    killed({ enemy, weapon } = {}) {
      if (over) return;
      me.kills++; fell(enemy); point('own');
      if (weapon !== 'debug' && match.stats.kills >= supplyAt) { supplyAt = match.stats.kills + SUPPLY_EVERY; match.resupply(0.25); }
    },
    playerDied(e) {
      me.alive = false; me.deaths++; touch(); if (over) return;
      credit(e?.killer ?? e?.info?.enemy); point('foe'); if (over) return;
      hud.respawnIn = RESPAWN;
      match.after(RESPAWN, () => { if (over) return; match.respawnPlayer({ spawn: spawns.find('own', 99, true) }); match.resupply(1, { grenades: 2, armor: 50 }); me.alive = true; touch(); });
    },
    filterDamage: (amount) => (over || hud.phase === 'prep' ? 0 : amount),
    stop() { if (ctx.ai) { ctx.ai.endSides?.(); ctx.ai.maxCorpses = ctx.ai.tuning?.maxCorpses ?? 8; } },
  };
}
