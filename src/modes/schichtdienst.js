// "Schichtdienst": hold the map shift after shift. prep -> wave -> break -> wave ... until no replacement is left.
import { wavePlan, pickKit, levelFor, activeLimit } from './waves.js';
import { fill } from './words.js';
import { createCrate } from './crate.js';

export const info = { id: 'wellen', order: 10, name: 'Schichtdienst', text: 'Halte {the} Schicht für Schicht. Jede bringt mehr und bessere Gegner.', needsEnemies: true, spawnsEnemies: true };

const PREP = 6, BREAK = 20, RESPAWN = 4, LAST_LOOK = 2.5;
const LIVES = 2, MAX_LIVES = 3, LIFE_EVERY = 5;
const URGE = 6, HUNT_AFTER = 18, RELOCATE_AFTER = 60, KILLS_PER_SUPPLY = 4, HANG = 16;
const KIND_TEXT = { normal: '', akkord: 'Viele leichte Gegner im Laufschritt.', schwerlast: 'Wenige, aber schwer gepanzerte Gegner.' };
const resultTitle = (n) => (n ? `${n} ${n === 1 ? 'Schicht' : 'Schichten'} überstanden` : 'Dienstschluss in der ersten Schicht');

export function create(match) {
  const { ctx, hud, squad, stats } = match, limit = Math.min(activeLimit(ctx.settings?.quality), ctx.world?.layout?.play?.most ?? Infinity); // a small map holds fewer soldiers at once
  const baseLevel = () => ctx.settings?.difficulty ?? 'soldat';
  let plan = null, sent = 0, spawnIn = 0, urgeIn = 0, quiet = 0, failures = 0, damageBefore = 0, supplyAt = KILLS_PER_SUPPLY, crate = null, watchAt = 0, cleared = 0, lost = false;
  const setLevel = () => ctx.ai?.setDifficulty?.(levelFor(baseLevel(), Math.max(1, hud.round)));

  function prepare(round, seconds) {
    plan = wavePlan(round, limit); sent = 0;
    hud.round = round; hud.roundName = plan.name; hud.roundKind = plan.kind; hud.enemiesLeft = hud.enemiesTotal = plan.total;
    setLevel(); match.setPhase(cleared ? 'break' : 'prep', seconds);
    hud.objective = cleared ? 'Nachschub holen und Stellung wählen' : 'Such dir eine gute Stellung';
  }
  function beginWave() {
    hud.objective = fill('Halte {the}', ctx.world?.info); spawnIn = 0; urgeIn = URGE; quiet = failures = 0; damageBefore = stats.damageTaken;
    match.setPhase('wave');
    ctx.events.emit('round:start', { round: plan.round, name: plan.name, kind: plan.kind, enemies: plan.total });
    match.announce(`Schicht ${plan.round}: ${plan.name}`, KIND_TEXT[plan.kind], plan.kind === 'normal' ? 'info' : 'warn');
  }
  function endWave() {
    const { round } = plan, flawless = stats.damageTaken === damageBefore;
    cleared = round;
    const bonus = match.addScore(200 + round * 50, 'round', { round }) + (flawless ? match.addScore(250, 'flawless', { round }) : 0);
    ctx.events.emit('round:end', { round, bonus, flawless });
    const relief = round % LIFE_EVERY === 0 && hud.lives < MAX_LIVES;
    if (relief) hud.lives++;
    match.resupply(0.4, { grenades: 0, armor: 15 }); const fresh = crate.bring(), kept = !fresh && crate.state === 'full';
    match.announce(`Schicht ${round} überstanden`, relief ? 'Nachschub und eine zusätzliche Ablösung sind da.' : fresh ? 'In der Nähe steht eine Kiste mit Nachschub.' : kept ? 'Die Kiste mit Nachschub steht noch bereit.' : 'Nachschub ist da.', 'good'); if (!fresh && !kept) match.resupply(1, { grenades: 1, armor: 50 });
    prepare(round + 1, BREAK);
  }

  function send(dt) {
    if (sent >= plan.total || squad.count >= plan.active || (spawnIn -= dt) > 0) return;
    // New soldiers know the direction from the start: a siege, not a search.
    const enemy = squad.spawn({ kit: pickKit(plan.kits, match.random), toughness: plan.toughness, alerted: true });
    if (enemy) { sent++; failures = 0; spawnIn = plan.interval * (0.7 + match.random() * 0.6); return; }
    spawnIn = 0.5; // every point is in use or too close; try again soon
    if (++failures <= 30) return;
    console.warn(`[mode] no enemy could be placed for 15 s, round ${plan.round} ends with ${sent} of ${plan.total}`);
    if (sent) { plan.total = hud.enemiesTotal = sent; failures = 0; } else match.finish({ title: 'Einsatz abgebrochen', roundsCleared: cleared });
  }
  /** Nobody hangs in a corner: whoever stays on one spot for long without seeing the player starts again elsewhere, unseen. */
  function watch() {
    if (match.time < watchAt) return; watchAt = match.time + 2;
    for (const e of squad.alive) {
      if (!e.pos?.clone) continue; const s = (e.post ??= { pos: e.pos.clone(), since: match.time });
      if (e.mind?.sees || e.pos.distanceToSquared(s.pos) > 2.25) { s.pos.copy(e.pos); s.since = match.time; continue; }
      if (match.time - s.since > HANG && !match.spawns.sees(e.pos, ctx.player.pos) && squad.relocate(e)) { s.pos.copy(e.pos); s.since = match.time; squad.urge(); }
    }
  }
  /** Keeps the pressure up and makes sure that a round always ends. */
  function press(dt) {
    quiet += dt;
    if ((urgeIn -= dt) > 0) return;
    urgeIn = URGE;
    const few = sent >= plan.total && squad.count <= 3;
    squad.urge(few && quiet > HUNT_AFTER);
    if (few && quiet > RELOCATE_AFTER) { for (const e of squad.alive) if (!e.mind?.sees && !match.spawns.sees(e.pos, ctx.player.pos)) squad.relocate(e); quiet = HUNT_AFTER; }
  }

  /** One key for both: at the crate it opens the crate, elsewhere it ends the break. */
  function act() {
    const alive = ctx.player?.alive !== false, near = alive && crate.near, early = alive && !near && hud.phase === 'break'; hud.hint = near ? 'Nachschubkiste öffnen' : early ? 'Nächste Schicht sofort beginnen' : '';
    if (!(near || early) || !ctx.input?.pressed?.('interact')) return false; if (near) { crate.open(); return false; } return true;
  }

  return {
    start({ round = 1 } = {}) {
      hud.lives = LIVES; crate = createCrate(match); prepare(Math.max(1, Math.floor(round) || 1), PREP);
      match.on('hit', () => { quiet = 0; });
      match.on('settings:changed', setLevel); // the AI system goes back to the chosen level then
      match.announce('Dienstbeginn', 'Die erste Schicht kommt gleich.');
    },
    update(dt) {
      if (lost) return; crate.update(dt); const early = act();
      if (hud.phase !== 'wave') {
        if (hud.timer <= 0 || early) beginWave();
        return;
      }
      if (ctx.player?.alive !== false) { send(dt); press(dt); watch(); }
      hud.enemiesLeft = plan.total - sent + squad.count;
      if (sent >= plan.total && squad.count === 0) endWave();
    },
    killed() {
      quiet = 0;
      if (stats.kills < supplyAt) return;
      supplyAt = stats.kills + KILLS_PER_SUPPLY; match.resupply(0.2);
    },
    playerDied() {
      if (hud.lives > 0) {
        hud.lives--; hud.respawnIn = RESPAWN;
        match.after(RESPAWN, () => { match.respawnPlayer(); match.announce('Ablösung', hud.lives ? `Noch ${hud.lives} in Reserve.` : 'Das ist die letzte. Danach ist Dienstschluss.', hud.lives ? 'info' : 'warn'); });
        return;
      }
      lost = true;
      match.after(LAST_LOOK, () => match.finish({ title: resultTitle(cleared), roundsCleared: cleared }));
    },
    stop() { crate?.remove(); ctx.ai?.setDifficulty?.(baseLevel()); },
  };
}
