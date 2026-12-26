// The AI system: owns the list of enemies, runs perception, decisions, states, movement and bodies in this order.
// Contract: enemies, spawn(point, options), hitTest, damageRadius, clear. Everything else is for the files in this folder.
import * as THREE from 'three';
import { TUNING, DIFFICULTY, DEFAULT_DIFFICULTY, pickKit } from './config.js';
import { Enemy } from './enemy.js';
import { buildHooks } from './hooks.js';
import { createTarget } from './target.js';
import { createSight } from './sight.js';
import { createNavigation } from './navigation.js';
import { createLocomotion } from './locomotion.js';
import { createShooting } from './shooting.js';
import { createGrenades } from './grenades.js';
import { createBrain } from './brain.js';
import { createSkirmish } from './skirmish.js';
import { listen } from './listeners.js';
import { STATES } from './states/index.js';
import { createSides } from './sides.js';
import { rayPointDistance } from './geometry.js';

export function createAI(ctx, specialists = {}, options = {}) {
  let link = null; // two teams, made for the first match that needs them
  const disabled = !!ctx.params?.has?.('noai'), corpses = [], centre = new THREE.Vector3(), away = new THREE.Vector3();
  const ai = {
    ctx, hooks: {}, enemies: [], corpses, time: 0, dt: 0, tuning: TUNING, disabled, sides: null, side: 'foe', maxCorpses: TUNING.maxCorpses,
    random: options.random ?? Math.random, states: { ...STATES }, stats: { shots: 0, hits: 0, kills: 0, spawned: 0 },
    difficultyName: DEFAULT_DIFFICULTY, difficulty: DIFFICULTY[DEFAULT_DIFFICULTY],
    setDifficulty(name) { if (DIFFICULTY[name]) { ai.difficultyName = name; ai.difficulty = DIFFICULTY[name]; } },

    /** Team fight: comrades of the player in ai.friends, soldiers of both teams fight each other. See sides.js. */
    startSides(opts) { link ??= createSides(ai, (own) => createAI(own, specialists, options)); return link.start(opts); },
    endSides() { link?.stop(); },

    /** point: { pos, yaw } or a Vector3. options: { kit, variant, health, patrol: Vector3[], alerted, name, team }. Null with ?noai=1. */
    spawn(point, opts = {}) {
      if (disabled) return null;
      const enemy = new Enemy(ai, point, { ...opts, kit: opts.kit ?? pickKit(ai.random) });
      enemy.thinkAt = ai.time + (enemy.id % 5) * 0.02; // spread the thinking over the frames
      ai.enemies.push(enemy); ai.stats.spawned++;
      ai.hooks.combat.init(enemy); ai.hooks.squad.join(enemy);
      ai.go(enemy, 'patrol');
      if (opts.alerted && ai.target.pos) ai.hooks.perception.alert(enemy, ai.target.pos, 0.6);
      ctx.events?.emit('enemy:spawn', { enemy });
      return enemy;
    },

    /** Changes the state. An unknown name is ignored. */
    go(enemy, name, arg) {
      const next = ai.states[name];
      if (!next || !enemy.alive) return;
      ai.states[enemy.state]?.exit?.(ai, enemy);
      enemy.state = name; enemy.stateTime = 0; enemy.memo = {}; enemy.gun.firing = false;
      next.enter?.(ai, enemy, arg);
    },

    hitTest(origin, dir, maxDist = 200) {
      let best = null;
      for (const enemy of ai.enemies) {
        centre.set(enemy.pos.x, enemy.pos.y + 0.95, enemy.pos.z);
        if (rayPointDistance(origin, dir, centre, maxDist) > 1.35) continue;
        const hit = enemy.body.hitTest(origin, dir, best?.distance ?? maxDist);
        if (hit && hit.distance <= maxDist && (!best || hit.distance < best.distance)) best = { ...hit, enemy };
      }
      return best;
    },

    /** For weapons: amount is final (distance and body part included). -> { damage, killed } */
    damage: (enemy, amount, info) => enemy?.damage?.(amount, info) ?? { damage: 0, killed: false },

    /** Damage with fall-off and cover; returns how many were hit. info as in Enemy.damage. */
    damageRadius(pos, radius, damage, info = {}) {
      let count = 0;
      for (const enemy of [...ai.enemies]) {
        centre.set(enemy.pos.x, enemy.pos.y + enemy.height * 0.6, enemy.pos.z);
        const d = Math.min(centre.distanceTo(pos), enemy.pos.distanceTo(pos));
        if (d >= radius || !(ai.sight.clear(pos, centre) || ai.sight.clear(pos, enemy.eye))) continue;
        const dir = away.subVectors(centre, pos).normalize().clone();
        enemy.damage(damage * (1 - d / radius) ** 1.2, { weapon: 'granate', ...info, part: 'torso', dir, point: centre.clone(), explosive: true });
        count++;
      }
      return count;
    },

    /** Something is about to explode: soldiers who are close enough run. Weapons may call it for the player's grenades. */
    warnDanger(pos, radius) { for (const e of ai.enemies) if (e.pos.distanceTo(pos) < radius + 1 && e.state !== 'evade') ai.go(e, 'evade', { pos, radius }); },

    kill(enemy, info = {}) {
      if (!enemy.alive) return;
      ai.states[enemy.state]?.exit?.(ai, enemy);
      enemy.alive = false; enemy.state = 'dead'; enemy.gun.firing = false; enemy.deadAt = ai.time;
      ai.enemies.splice(ai.enemies.indexOf(enemy), 1); corpses.push(enemy);
      ai.nav.cancel(enemy); ai.hooks.cover.release(enemy); ai.hooks.squad.leave(enemy);
      enemy.body.die(info.dir ?? new THREE.Vector3(Math.sin(enemy.yaw), 0, Math.cos(enemy.yaw)));
      while (corpses.length > ai.maxCorpses) corpses.shift().body.dispose();
      if (info.by) ctx.events?.emit('bot:kill', { killer: info.by, enemy, weapon: info.weapon, headshot: info.part === 'head', point: info.point });
      else if (info.source !== 'enemy') { ai.stats.kills++; ctx.events?.emit('kill', { enemy, weapon: info.weapon ?? ctx.weapons?.current?.id ?? ctx.weapons?.current, headshot: info.part === 'head', point: info.point }); }
    },

    /** Short overview for tests and the console. */
    describe: () => ai.enemies.map((e) => ({ id: e.id, kit: e.kitName, state: e.state, alert: e.mind.alert, sees: e.mind.sees, move: e.move.status, health: Math.round(e.health), ammo: e.gun.ammo, pos: e.pos.toArray().map((n) => Math.round(n * 10) / 10) })),

    clear() {
      for (const e of [...ai.enemies]) { ai.nav.cancel(e); ai.hooks.cover.release(e); ai.hooks.squad.leave(e); e.alive = false; e.body.dispose(); }
      for (const e of corpses) e.body.dispose();
      ai.enemies.length = corpses.length = 0; ai.grenades.clear();
      if (link?.friends) { link.stop(); link.friends.clear(); }
    },

    update(dt) {
      if (ctx.state !== 'playing' || !(dt > 0)) return;
      ai.time += dt; ai.dt = dt; ai.sides?.begin(); ai.target.refresh(); ai.skirmish.update(dt);
      ai.hooks.squad.update(dt); ai.nav.update(TUNING.pathsPerFrame);
      for (let i = ai.enemies.length - 1; i >= 0; i--) { const e = ai.enemies[i]; if (e) step(e, dt); }
      if (ai.sides) ai.target.refresh();
      ai.grenades.update(dt);
      while (corpses.length && ai.time - corpses[0].deadAt > TUNING.corpseTime) corpses.shift().body.dispose();
      if (ai.sides && ai.side === 'foe') ai.friends.update(dt);
    },
  };

  function step(enemy, dt) {
    if (ai.sides) ai.sides.turn(ai, enemy);
    enemy.stateTime += dt;
    enemy.mind.suppression = Math.max(0, enemy.mind.suppression - dt * 0.32);
    if (ai.time >= enemy.thinkAt) {
      const since = Math.min(0.3, ai.time - (enemy.lastThink ?? ai.time - TUNING.thinkInterval));
      enemy.lastThink = ai.time; enemy.thinkAt = ai.time + TUNING.thinkInterval;
      ai.hooks.perception.update(enemy, since);
      ai.brain.react(enemy);
    }
    ai.hooks.combat.update(enemy, dt);
    enemy.gun.firing = ai.time - enemy.gun.lastShotAt < 0.12;
    ai.states[enemy.state]?.update?.(ai, enemy, dt);
    if (!enemy.alive) return; // a grenade or a comrade can end it in between
    ai.locomotion.update(enemy, dt);
    enemy.body.sync(dt);
  }

  ai.target = createTarget(ctx); ai.sight = createSight(ctx); ai.nav = createNavigation(ai);
  ai.locomotion = createLocomotion(ai); ai.shooting = createShooting(ai); ai.grenades = createGrenades(ai);
  ai.brain = createBrain(ai); Object.assign(ai.hooks, buildHooks(ai, specialists)); ai.skirmish = createSkirmish(ai);
  ai.setDifficulty(ctx.settings?.difficulty);
  ai.target.refresh(); listen(ai);
  return ai;
}
