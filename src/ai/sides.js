// Two teams of soldiers that fight each other. Off by default: without it the soldiers know one target, the player.
//   const sides = ctx.ai.startSides({ goal(enemy, out) })     a mode switches it on; ctx.ai.endSides() or clear() switches it off
//   ctx.ai            the opponents of the player, as always. Their targets: the player and his comrades
//   ctx.ai.friends    a second AI system for the comrades, same interface (spawn, enemies, clear). Their targets: the opponents
//   sides.peace       true: nobody sees, shoots or is hurt (before the start, after the end)
//
// How it works: `ai.target` is the target of the soldier whose turn it is. Before a soldier thinks or moves, focus() points it at his own
// opponent, so perception, cover, aim and states stay as they are. Between the soldiers it points at the player again.
// The comrades have events of their own ("ally:fire" instead of "enemy:fire" and so on), so nothing of the HUD or the voices takes them for enemies.
// A soldier brought down by another soldier: bot:kill { killer, enemy, weapon, headshot, point }. Hits between soldiers emit nothing.
import { createTarget } from './target.js';
import { rayPointDistance, wrapAngle, yawTo } from './geometry.js';

const CHOOSE = 0.3, RANGE = 75, HEARD = 48, NEAR_MISS = 1.2;
const SILENT = new Set(['bullet:flyby', 'hit', 'kill']), DEAF = /^(weapon|player):/;

export function createSides(foes, makeAI) {
  const { ctx } = foes, body = createTarget(ctx); // body: the player as somebody to be hit
  let friends = null, on = false;

  /** The comrades hear nothing of the player's noises and call their own actions ally:*. */
  function friendlyEvents() {
    const { events } = ctx, rename = (name) => name.replace(/^enemy:/, 'ally:');
    const flip = (e) => (e?.source === 'ally' ? { ...e, source: 'enemy' } : e?.source === 'enemy' ? { ...e, source: 'player' } : e);
    return {
      on(name, fn) { return DEAF.test(name) ? () => {} : events.on(rename(name), name === 'smoke' ? (e) => on && fn(flip(e)) : (e) => on && fn(e)); },
      emit(name, e) { if (SILENT.has(name)) return; events.emit(rename(name), e?.source === 'enemy' ? { ...e, source: 'ally' } : e); },
    };
  }
  function makeFriends() {
    const own = Object.create(ctx, { events: { value: friendlyEvents() } });
    friends = makeAI(own); friends.side = 'own'; friends.skirmish.stop(); foes.friends = friends;
    friends.target.fallback = () => foes.enemies.find((e) => e.alive) ?? null;
  }
  const rivals = (ai) => (ai === friends ? foes : friends);

  // ---- choosing an opponent

  /** Lower is better: near, in sight, not the one everybody else is after already. who: a soldier, or null for the player. */
  function rate(ai, enemy, who, at) {
    const { mind } = enemy, d = enemy.pos.distanceTo(at.pos), same = (enemy.foe ?? null) === who, hurt = enemy.hurtBy === (who ?? 'player') && ai.time - enemy.hurtAt < 4;
    if (d > RANGE) return { score: Infinity, seen: false };
    const turned = Math.abs(wrapAngle(yawTo(enemy.pos, at.pos) - enemy.yaw)), aware = d < 3.5 || turned < 1.25 || hurt || (same && mind.sees);
    const seen = aware && ai.sight.clear(enemy.eye, at.eye) && !ai.smoke?.hides(enemy.eye, at.eye);
    let crowd = 0; for (const o of ai.enemies) if (o !== enemy && (o.foe ?? null) === who && o.mind.alert === 'combat') crowd++;
    return { score: d + (seen ? 0 : 60) + crowd * (who ? 4 : 7) - (same ? (mind.sees ? 9 : 14) : 0) - (hurt ? 14 : 0), seen };
  }

  function choose(ai, enemy) {
    const before = enemy.foe ?? null, had = before ? before.alive : ai === foes && body.alive; let best = null, r = null;
    const consider = (who, at) => { const x = rate(ai, enemy, who, at); if (!r || x.score < r.score) { r = x; best = who; } };
    if (ai === foes && body.alive) consider(null, body);
    for (const e of rivals(ai).enemies) consider(e, e);
    enemy.chooseAt = ai.time + CHOOSE * (0.8 + ai.random() * 0.4);
    if (!r || (best === before && had)) { if (!had && !r) forget(ai, enemy); return; }
    if (had && !r.seen) return; // no reason to leave the one he knows about
    enemy.foe = best; const { mind } = enemy, s = mind.senses;
    if (s) { s.lock = 0; s.guessed = false; s.vel.set(0, 0, 0); }
    mind.sees = mind.glimpse = false; mind.seenFor = 0;
    if (!r.seen) forget(ai, enemy);
  }

  /** His opponent is gone and nobody else is in sight: back to the advance, awake but without a place to shoot at. */
  function forget(ai, enemy) {
    const { mind } = enemy; if (mind.alert !== 'combat') return;
    mind.alert = 'suspicious'; mind.awareness = 0.55; mind.known = false; mind.lastSeenAt = mind.noiseAt = -Infinity; mind.sees = mind.glimpse = false; if (mind.senses) mind.senses.newsAt = -Infinity;
    if (enemy.state !== 'evade' && enemy.state !== 'stagger') ai.go(enemy, 'advance');
  }

  const sides = {
    peace: true, goal: null, foes, get friends() { return friends; },
    /** Damage between soldiers compared with damage to the player: their fights should end while one is watching. */
    botDamage: 1.9,
    /** How often a soldier stays in the open and closes in instead of taking cover, 0..1. */
    bold: 0.65,

    start({ goal = null } = {}) {
      if (!friends) makeFriends();
      friends.time = foes.time; friends.clear(); friends.setDifficulty(foes.difficultyName); sides.goal = goal; sides.peace = true; on = true; foes.sides = friends.sides = sides; body.refresh();
      return sides;
    },
    stop() { on = false; foes.sides = null; if (friends) friends.sides = null; foes.target.refresh(); },

    /** Points ai.target at the opponent of this soldier. */
    focus(ai, enemy) { ai.target.refresh(enemy.foe ?? null); if (sides.peace) ai.target.alive = false; },
    /** Before a soldier's turn. */
    turn(ai, enemy) {
      const gone = enemy.foe ? !enemy.foe.alive : ai === friends || !body.alive;
      if (!sides.peace && (ai.time >= (enemy.chooseAt ?? 0) || (gone && !enemy.lonely))) { choose(ai, enemy); enemy.lonely = enemy.foe ? !enemy.foe.alive : ai === friends || !body.alive; }
      sides.focus(ai, enemy);
    },
    /** Once per frame, before anybody moves. */
    begin() { body.refresh(); },

    /** First opponent on a ray: { soldier (null = the player), part, point, normal, distance } or null. */
    hit(ai, origin, dir, max) {
      const h = rivals(ai).hitTest(origin, dir, max); let best = h && { soldier: h.enemy, part: h.part, point: h.point, normal: h.normal, distance: h.distance };
      if (ai === foes && body.alive) { const t = body.raycast(origin, dir); if (t >= 0 && t < (best?.distance ?? max)) best = { soldier: null, part: body.hitPart, distance: t }; }
      return best;
    },
    /** Everybody hears a shot; whoever it passes closely ducks and looks for the shooter. */
    fired(ai, enemy, dir, reach) {
      const other = rivals(ai); other.hooks.perception.noise(enemy.pos, HEARD, 'shot');
      for (const e of other.enemies) {
        if (rayPointDistance(enemy.eye, dir, e.eye, reach + 1) > NEAR_MISS) continue;
        e.mind.suppression = Math.min(1, e.mind.suppression + 0.12);
        if (!e.mind.sees) { e.hurtBy = enemy; e.hurtAt = other.time - 1; other.hooks.perception.alert(e, enemy.pos, 0.5); }
      }
    },
    /** A hit tells where it came from. by: a soldier, or null for the player. */
    struck(enemy, by) { enemy.hurtBy = by ?? 'player'; enemy.hurtAt = enemy.ai.time; if (!enemy.mind.sees) enemy.chooseAt = 0; },
    /** Grenades of soldiers hurt the other team only. */
    blast(ai, pos, radius, damage, by) { rivals(ai).damageRadius(pos, radius, damage, { source: 'bot', by, weapon: 'granate' }); },
    warn(ai, pos, radius) { rivals(ai).warnDanger(pos, radius); },
    /** Comrades do not shoot through the back of the player. */
    inWay(ai, enemy, dir, d) { if (ai !== friends || !body.alive) return false; const t = rayPointDistance(enemy.eye, dir, body.chest, d); return t < 0.6 && enemy.pos.distanceTo(body.pos) < d; },
    player: body,
  };
  return sides;
}
