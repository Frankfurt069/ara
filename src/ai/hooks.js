// Specialist hooks. Each file src/ai/<name>.js exports `create(ai)` and returns an object with any of the functions below.
// Everything it leaves out comes from basics/<name>.js; a function that throws is reported once and replaced by its basic version.
//
// `ai` (see core.js): ctx, time, dt, enemies, target, sight, nav, difficulty, tuning, hooks, go(enemy, state, arg), random().
// `enemy` (see enemy.js): pos (feet), eye, yaw, crouched, health, maxHealth, gun, kit, mind, cover, squad, state, stateTime.
//
// In a team fight (sides.js) `target` is the opponent of the soldier whose turn it is, a soldier or the player; target.who is null for the player.
//
// perception  update(enemy, dt)            about 10 times a second; writes enemy.mind (fields in enemy.js)
//             noise(pos, radius, kind)     kind: shot | step | land | explosion | shout; once per noise, for all enemies
//             alert(enemy, pos, amount)    enemy was hit, or a bullet passed; amount 0..1 is added to awareness
//             share(enemy, pos)            enemy tells the others where the target is
// cover       find(enemy, threat, purpose) -> spot | null   threat = eye position; purpose: fight | retreat | advance
//             spot: { pos, low, peek: Vector3, stand: boolean }  low = crouch behind it; peek = where to fire from; stand = rise to fire
//             safe(enemy, spot, threat) -> boolean          false when the threat can now see into it
//             preparePeek(enemy, spot, threat) -> boolean   refresh spot.peek/spot.stand; false = no line of fire from here
//             claim(enemy, spot) release(enemy)             the state calls these when it takes or leaves the spot
// squad       join(enemy) leave(enemy) update(dt)
//             order(enemy) -> 'hold' | 'push' | 'flank' | 'suppress'
//             mayFire(enemy) -> boolean    fire token; asked while the enemy wants to shoot
//             mayThrow(enemy) -> boolean   asked right before a throw; threw(enemy) after it
//             flankPoint(enemy, threat, out) -> boolean     threat = feet position; out = where to run to
// combat      init(enemy)                  prepare enemy.gun
//             update(enemy, dt)            every frame: reload, recoil recovery, settling
//             trigger(enemy, dt, point) -> number of rounds to fire now (0..3); reaction time and bursts live here
//             aim(enemy, point, out)       unit direction from enemy.eye with aim error
//             damage(enemy, distance, part) -> damage of one round
//             reload(enemy)                start a reload; enemy.gun.reloading must be true until it is done
import * as perception from './basics/perception.js';
import * as cover from './basics/cover.js';
import * as squad from './basics/squad.js';
import * as combat from './basics/combat.js';

const BASICS = { perception, cover, squad, combat };
export const SPECIALISTS = Object.keys(BASICS);

export function buildHooks(ai, specialists = {}) {
  const hooks = {};
  for (const name of SPECIALISTS) {
    const basic = BASICS[name].create(ai);
    let special = null;
    try { special = specialists[name]?.create?.(ai) ?? null; } catch (error) { report(ai, name, 'create', error); }
    const hook = (hooks[name] = { basic, special });
    for (const key of Object.keys(basic)) hook[key] = guard(ai, name, key, basic, special);
    // Extra functions of a specialist stay reachable through hooks.<name>.special.
  }
  return hooks;
}

function guard(ai, name, key, basic, special) {
  if (typeof special?.[key] !== 'function') return (a, b, c) => basic[key](a, b, c);
  let broken = false;
  return (a, b, c) => {
    if (!broken) {
      try { return special[key](a, b, c); } catch (error) { broken = true; report(ai, name, key, error); }
    }
    return basic[key](a, b, c);
  };
}

function report(ai, name, key, error) {
  console.error(`[ai ${name}.${key}] failed, basic version is used`, error);
  ai.ctx.errors?.push({ name: `ai/${name}.${key}`, message: String(error?.stack || error) });
}
