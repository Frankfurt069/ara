// "Schichtdienst": hold the map shift after shift. prep -> wave -> break -> wave ... until no replacement is left.
import { wavePlan, pickKit, levelFor, activeLimit } from './waves.js';
import { fill } from './words.js';

export const info = { id: 'wellen', order: 10, name: 'Schichtdienst', text: 'Halte {the} Schicht für Schicht. Jede bringt mehr und bessere Gegner.', needsEnemies: true, spawnsEnemies: true };

const PREP = 6, BREAK = 12, RESPAWN = 4, LAST_LOOK = 2.5;
const LIVES = 2, MAX_LIVES = 3, LIFE_EVERY = 5;
const URGE = 6, HUNT_AFTER = 18, RELOCATE_AFTER = 60, KILLS_PER_SUPPLY = 4;
const KIND_TEXT = { normal: '', akkord: 'Viele leichte Gegner im Laufschritt.', schwerlast: 'Wenige, aber schwer gepanzerte Gegner.' };
const resultTitle = (n) => (n ? `${n} ${n === 1 ? 'Schicht' : 'Schichten'} überstanden` : 'Dienstschluss in der ersten Schicht');

export function create(match) {
  const { ctx, hud, squad, stats } = match, limit = Math.min(activeLimit(ctx.settings?.quality), ctx.world?.layout?.play?.most ?? Infinity); // a small map holds fewer soldiers at once
  const baseLevel = () => ctx.settings?.difficulty ?? 'soldat';
  let plan = null, sent = 0, spawnIn = 0, urgeIn = 0, quiet = 0, failures = 0, damageBefore = 0, supplyAt = KILLS_PER_SUPPLY, cleared = 0, lost = false;
  const setLevel = () => ctx.ai?.setDifficulty?.(levelFor(baseLevel(), Math.max(1, hud.round)));

  function prepare(round, seconds) {
    plan = wavePlan(round, limit); sent = 0;
    hud.round = round; hud.roundName = plan.name; hud.roundKind = plan.kind; hud.enemiesLeft = hud.enemiesTotal = plan.total;
    setLevel(); match.setPhase(cleared ? 'break' : 'prep', seconds);
    hud.objective = cleared ? 'Nachladen und Stellung wählen' : 'Such dir eine gute Stellung';
    hud.hint = cleared ? 'Nächste Schicht sofort beginnen' : '';
  }
  function beginWave() {
    hud.objective = fill('Halte {the}', ctx.world?.info); hud.hint = ''; spawnIn = 0; urgeIn = URGE; quiet = failures = 0; damageBefore = stats.damageTaken;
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
    match.resupply(1, { grenades: 1, armor: 50 });
    match.announce(`Schicht ${round} überstanden`, relief ? 'Nachschub und eine zusätzliche Ablösung sind da.' : 'Nachschub ist da.', 'good');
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
  /** Keeps the pressure up and makes sure that a round always ends. */
  function press(dt) {
    quiet += dt;
    if ((urgeIn -= dt) > 0) return;
    urgeIn = URGE;
    const few = sent >= plan.total && squad.count <= 3;
    squad.urge(few && quiet > HUNT_AFTER);
    if (few && quiet > RELOCATE_AFTER) { for (const e of squad.alive) if (!e.mind?.sees && !match.spawns.sees(e.pos, ctx.player.pos)) squad.relocate(e); quiet = HUNT_AFTER; }
  }

  return {
    start({ round = 1 } = {}) {
      hud.lives = LIVES; prepare(Math.max(1, Math.floor(round) || 1), PREP);
      match.on('hit', () => { quiet = 0; });
      match.on('settings:changed', setLevel); // the AI system goes back to the chosen level then
      match.announce('Dienstbeginn', 'Die erste Schicht kommt gleich.');
    },
    update(dt) {
      if (lost) return;
      if (hud.phase !== 'wave') {
        const early = hud.phase === 'break' && ctx.player?.alive !== false && ctx.input?.pressed?.('interact');
        if (hud.timer <= 0 || early) beginWave();
        return;
      }
      if (ctx.player?.alive !== false) { send(dt); press(dt); }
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
    stop() { ctx.ai?.setDifficulty?.(baseLevel()); },
  };
}
