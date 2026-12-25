// Team play of the soldiers. Interface in hooks.js, section "squad".
//   squad/tokens.js   who may fire at the same time
//   squad/routes.js   ways around the target that stay out of its view
//   this file         groups of up to four, roles, and one manoeuvre per group:
//                     scout (looks for a way) -> cover (somebody opens covering fire) -> move (the flanker runs) -> strike (closes in from two sides)
//
// Written to enemy.squad: group, role ('support' | 'flanker' | 'assault' | 'rifle'), order (the last one given).
// Everything rests on what the group believes (the freshest mind.lastKnown), never on the true position.
// Emits enemy:callout { enemy, pos, kind, radio: false } with kind 'covering' | 'flanking' | 'inposition' | 'pushing' | 'shaken'.
import * as THREE from 'three';
import { flatDistance } from './geometry.js';
import { createTokens } from './squad/tokens.js';
import { createRoutes } from './squad/routes.js';

const SIZE = 4, NEAR = 24, TICK = 0.2;

export function create(ai) {
  const { target, ctx } = ai, { events } = ctx, tokens = createTokens(ai), routes = createRoutes(ai), groups = [];
  const eye = new THREE.Vector3(), chest = new THREE.Vector3(), stats = { scouted: 0, noWay: 0, flanks: 0, strikes: 0, broken: 0, rushes: 0, shaken: 0 };
  let nextId = 1, nextGrenade = 9, regroupAt = 0;
  const between = (a, b) => a + ai.random() * (b - a), slow = () => 1 / Math.max(0.5, ai.difficulty.notice);
  const fighting = (e) => e.alive && e.mind.alert === 'combat', healthy = (e, part = 0.5) => e.health >= e.maxHealth * part, assault = (e) => e.kit.near < 6;
  const contact = (e, within = 3.5) => e.mind.sees || ai.time - e.mind.lastSeenAt < within;

  function say(enemy, kind) {
    const { group } = enemy.squad;
    if (ai.time < (group.quietUntil ?? 0)) return;
    group.quietUntil = ai.time + 1.2; events?.emit('enemy:callout', { enemy, pos: enemy.pos, kind, radio: false });
  }

  // ---- groups

  const newGroup = () => { const g = { id: nextId++, members: [], losses: [], plan: null, fight: false, readyAt: 0, shakenUntil: 0, openingUntil: 0, usedSide: 0, seenAt: -Infinity, stillSince: 0, tickAt: ai.time + ai.random() * TICK, threat: new THREE.Vector3(), anchor: new THREE.Vector3() }; groups.push(g); return g; };
  function nearest(pos, except, reach) {
    let best = null, d = reach;
    for (const g of groups) if (g !== except && g.members.length && g.members.length < SIZE) for (const m of g.members) { const e = m.pos.distanceTo(pos); if (e < d) { d = e; best = g; } }
    return best;
  }
  const enlist = (enemy, group) => { enemy.squad.group = group; group.members.push(enemy); };
  function remove(enemy) {
    const { group } = enemy.squad; if (!group) return;
    group.members.splice(group.members.indexOf(enemy), 1); enemy.squad.group = null;
    if (group.plan && (group.plan.flanker === enemy || group.plan.fixer === enemy)) { if (group.plan.flanker === enemy) end(group, 5); else group.plan.fixer = null; }
    if (!group.members.length) { end(group, 0); groups.splice(groups.indexOf(group), 1); }
  }
  /** Whoever is left alone joins the next group. */
  function regroup() {
    for (const g of [...groups]) if (g.members.length === 1 && !g.plan) { const enemy = g.members[0], other = nearest(enemy.pos, g, NEAR * 1.4); if (other) { remove(enemy); enlist(enemy, other); } }
  }

  // ---- one group, five times a second

  function tick(g) {
    const men = g.members.filter(fighting);
    if (!men.length || !target.alive) { if (g.fight) { g.fight = false; end(g, 0); } return; }
    if (!g.fight) { g.fight = true; g.readyAt = ai.time + between(1.4, 3) * slow(); g.stillSince = ai.time; g.anchor.copy(men[0].mind.lastKnown); }
    believe(g, men); roles(g, men);
    if (ai.time < g.shakenUntil) { if (g.plan && g.plan.phase !== 'strike') end(g, 4); return; }
    if (g.plan) follow(g, men); else consider(g, men);
  }

  function believe(g, men) {
    let best = men[0];
    for (const m of men) if (m.mind.sees ? !best.mind.sees : !best.mind.sees && m.mind.lastSeenAt > best.mind.lastSeenAt) best = m;
    g.threat.copy(best.mind.lastKnown); g.seenAt = best.mind.sees ? ai.time : best.mind.lastSeenAt;
    if (flatDistance(g.threat, g.anchor) > 3.5) { g.anchor.copy(g.threat); g.stillSince = ai.time; }
  }

  function roles(g, men) {
    const gunner = g.support?.kitName !== 'gunner' && men.some((m) => m.kitName === 'gunner' && m !== g.plan?.flanker && healthy(m, 0.4));
    if (gunner || !men.includes(g.support) || !healthy(g.support, 0.4)) {
      let best = -Infinity; g.support = null;
      if (men.length > 1) for (const m of men) { const s = (m.kitName === 'gunner' ? 4 : assault(m) ? -3 : 1) + (m.mind.sees ? 1.5 : 0) + m.health / m.maxHealth; if (s > best && g.plan?.flanker !== m) { best = s; g.support = m; } }
    }
    for (const m of men) m.squad.role = g.plan?.flanker === m ? 'flanker' : g.support === m ? 'support' : assault(m) ? 'assault' : 'rifle';
  }

  // ---- the manoeuvre

  const flankers = () => groups.filter((g) => g.plan && g.plan.phase !== 'strike');
  function consider(g, men) {
    if (ai.time < g.readyAt || men.length < 2 || ai.time - g.seenAt > 7) return;
    let active = 0; for (const e of ai.enemies) if (fighting(e)) active++;
    if (flankers().length >= (active >= 6 ? 2 : 1)) return;
    let best = null, bestScore = -Infinity;
    for (const m of men) {
      const d = flatDistance(m.pos, g.threat);
      if (m === g.support || !healthy(m) || m.gun.reloading || !['engage', 'cover', 'suppress'].includes(m.state) || d < 7 || d > 40) continue;
      if (!men.some((o) => o !== m && contact(o))) continue; // somebody has to keep the target busy
      const s = (m.kitName === 'rusher' ? 1.6 : m.kitName === 'gunner' ? -4 : m.kitName === 'breacher' ? 0.6 : 1) - (m.mind.sees ? 0.8 : 0) - m.mind.suppression * 2 + ai.random() * 1.2 - (g.lastFlanker === m ? 1.5 : 0);
      if (s > bestScore) { bestScore = s; best = m; }
    }
    g.readyAt = ai.time + 1;
    if (best) scout(g, best, men);
  }

  function scout(g, flanker, men) {
    const plan = (g.plan = { phase: 'scout', flanker, fixer: null, route: null, since: ai.time }); stats.scouted++;
    search(g, plan, men, (route) => {
      if (!route) { stats.noWay++; end(g, between(3, 5)); return; }
      plan.route = route; plan.phase = 'cover'; plan.since = ai.time; plan.goAt = ai.time + between(0.35, 0.8);
    });
  }

  function search(g, plan, men, tell) {
    const base = new THREE.Vector3(); let n = 0;
    for (const m of men) if (m !== plan.flanker) { base.add(m.pos); n++; }
    if (n) base.multiplyScalar(1 / n); else base.copy(plan.flanker.pos);
    const avoid = groups.filter((o) => o !== g && o.plan?.route).map((o) => o.plan.route.goal);
    routes.find({ enemy: plan.flanker, threat: g.threat, base, avoid, usedSide: g.usedSide }, (route) => { if (g.plan === plan) tell(route); });
  }

  function end(g, pause) {
    if (g.plan) { routes.cancel(g.plan.flanker); if (g.plan.flanker.alive) { g.plan.flanker.squad.follow = null; g.lastFlanker = g.plan.flanker; } }
    g.plan = null; g.readyAt = ai.time + pause * slow();
  }

  function follow(g, men) {
    const { plan } = g, { flanker } = plan, age = ai.time - plan.since;
    if (!fighting(flanker) || !men.includes(flanker)) { end(g, 4); return; }
    if (plan.phase === 'scout') { if (age > 6) end(g, 3); return; }
    if (plan.phase === 'strike') {
      if (age > plan.time || (age > 2 && ai.time - g.seenAt > 4)) end(g, between(6, 11));
      else for (const m of men) if (m !== flanker && m.squad.role === 'assault' && healthy(m, 0.55) && !m.squad.struck) { m.squad.struck = true; m.squad.pushUntil = ai.time + 4; nudge(m); }
      return;
    }
    coverFire(g, plan, men);
    if (plan.phase === 'cover') {
      if (flanker.state === 'flank') { plan.phase = 'move'; plan.since = ai.time; g.usedSide = plan.route.side; stats.flanks++; say(flanker, 'flanking'); }
      else if (!healthy(flanker, 0.4) || age > 5 || flatDistance(g.threat, plan.route.threat) > 8) end(g, 2.5);
      else if (ai.time > plan.goAt) {
        // He has moved on while the way was being looked for.
        if (flanker.pos.distanceTo(plan.route.start) > 6 && !plan.again) { plan.again = true; plan.goAt = ai.time + 1; search(g, plan, men, (route) => { if (route) plan.route = route; plan.goAt = ai.time; }); } else nudge(flanker);
      }
      return;
    }
    // move: the target has gone elsewhere, so the way has to change as well.
    if (flanker.state !== 'flank') {
      if (flanker.state === 'engage' && flanker.mind.sees) strike(g, plan);
      else if (flanker.state !== 'stagger' || !healthy(flanker, 0.45)) { stats.broken++; end(g, between(4, 7)); }
      return;
    }
    if (flatDistance(g.threat, plan.route.threat) > 7 && ai.time > (plan.againAt ?? 0)) {
      if ((plan.changes = (plan.changes ?? 0) + 1) > 2) { end(g, 3); ai.brain.decide(flanker, 'flank'); return; } // it keeps running: no point in chasing it around the block
      plan.againAt = ai.time + 1.5;
      search(g, plan, men, (route) => { if (!route || flanker.state !== 'flank') return; plan.route = route; flanker.stateTime = Math.min(flanker.stateTime, 3); flanker.squad.follow = route; ai.locomotion.goTo(flanker, route.goal, ai.tuning.run); });
    }
  }

  /** One man, relieved when he has to reload, keeps the head of the target down while the flanker runs. */
  function coverFire(g, plan, men) {
    const fit = (m) => m && m.alive && m !== plan.flanker && !m.gun.reloading && m.gun.ammo > m.kit.magazine * 0.2 && m.mind.suppression < 0.6 && healthy(m, 0.35) && m.kitName !== 'breacher' && lineTo(m, g.threat);
    if (plan.fixer && ai.time < (plan.fixCheck ?? 0)) return;
    plan.fixCheck = ai.time + 0.8;
    if (!fit(plan.fixer)) {
      plan.fixer = null;
      let best = -Infinity;
      for (const m of men) if (fit(m)) { const s = (m === g.support ? 2 : 0) + (m.mind.sees ? 1 : 0) + m.gun.ammo / m.kit.magazine; if (s > best) { best = s; plan.fixer = m; } }
      if (plan.fixer) say(plan.fixer, 'covering');
    }
    if (plan.fixer && plan.fixer.state !== 'suppress') nudge(plan.fixer);
  }
  const lineTo = (enemy, feet) => { eye.set(enemy.pos.x, enemy.pos.y + ai.tuning.standEye, enemy.pos.z); chest.copy(feet).setY(feet.y + 1.4); const d = eye.distanceTo(chest); return ai.sight.distance(eye, chest.sub(eye).multiplyScalar(1 / Math.max(d, 1e-3)), d) > d - 2.2; };

  function strike(g, plan) {
    plan.phase = 'strike'; plan.since = ai.time; plan.time = between(5, 7.5); stats.strikes++;
    plan.flanker.squad.follow = null; for (const m of g.members) m.squad.struck = false; say(plan.flanker, 'inposition');
  }

  /** Asks a soldier to think again now, but only where that does not tear him out of something. */
  function nudge(enemy) {
    const { state, memo } = enemy;
    if (ai.time - (enemy.squad.nudgedAt ?? -9) < 0.5) return false;
    if (state === 'engage' || (state === 'suppress' && enemy.stateTime > 0.8) || (state === 'cover' && memo.phase === 'hide' && enemy.mind.suppression < 0.6)) { enemy.squad.nudgedAt = ai.time; ai.brain.decide(enemy); return true; }
    return false;
  }

  // ---- closing in

  function pushers() { let n = 0; for (const e of ai.enemies) if (e.squad.pushUntil > ai.time) n++; return n; }
  /** One soldier at a time leaves cover to close in: when the target reloads, when nobody can see it any more, or because of his weapon. */
  function mayPush(g, enemy) {
    const s = enemy.squad;
    if (s.pushUntil > ai.time) return true;
    if (!healthy(enemy, 0.55) || enemy.mind.suppression > 0.45 || ai.time < (s.pushAgainAt ?? 0)) return false;
    if (pushers() >= (ai.difficulty.notice > 1.2 ? 2 : 1)) return false;
    const backed = g.members.some((m) => m !== enemy && fighting(m) && contact(m, 5)), blind = ai.time - g.seenAt;
    const reason = ai.time < g.openingUntil ? 1 : blind > 3.5 ? 0.5 : assault(enemy) ? (backed ? 0.75 : 0.35) : 0;
    if (ai.random() >= reason) { s.pushAgainAt = ai.time + 1.5; return false; }
    s.pushUntil = ai.time + between(3.5, 5.5); s.pushAgainAt = s.pushUntil + between(4, 8) * slow(); stats.rushes++; say(enemy, 'pushing');
    return true;
  }

  // A reload that can be heard is an invitation.
  events?.on('weapon:reload', (e) => {
    if (e?.phase !== 'start' || e.kind === 'cycle') return;
    for (const g of groups) {
      if (!g.fight || ai.time < g.shakenUntil) continue;
      let best = null, d = 15;
      for (const m of g.members) { const near = m.pos.distanceTo(target.pos); if (fighting(m) && near < d && healthy(m, 0.55)) { d = near; best = m; } }
      if (best) { g.openingUntil = ai.time + 2.4; best.squad.pushAgainAt = 0; nudge(best); }
    }
  });

  function giveOrder(enemy) {
    const g = enemy.squad.group, plan = g?.plan;
    if (!g) return 'hold';
    if (plan?.flanker === enemy) {
      if (plan.phase === 'cover' && plan.route && ai.time >= plan.goAt) return 'flank';
      if (plan.phase === 'move' && enemy.state === 'stagger') return healthy(enemy, 0.45) ? 'flank' : 'hold'; // hit on the way: on he goes
      if (plan.phase === 'move' && enemy.state === 'engage') { strike(g, plan); return 'push'; } // came upon the target
      if (plan.phase === 'move' && enemy.state === 'flank') {
        if (enemy.move.status !== 'arrived' && !enemy.mind.sees) { stats.broken++; end(g, between(3, 6)); return 'hold'; }
        strike(g, plan); return 'push';
      }
      if (plan.phase === 'strike') return 'push';
      if (plan.phase !== 'scout') return 'hold';
    }
    if (ai.time < g.shakenUntil) return 'hold';
    if (plan?.fixer === enemy && (plan.phase === 'cover' || plan.phase === 'move')) return 'suppress';
    if (!routes.available && !plan && g.members.length > 1 && ai.random() < 0.2 && !ai.enemies.some((e) => e.state === 'flank')) return 'flank';
    if (g.support === enemy && g.members.length > 1) return 'hold';
    return mayPush(g, enemy) ? 'push' : 'hold';
  }

  /** The cells of the route replace the shortest path, which would lead through the view of the target. */
  function takeRoute(enemy) {
    const { move, squad } = enemy, route = squad.follow;
    if (enemy.state !== 'flank') { squad.follow = null; return; }
    if (move.status !== 'pending' || move.repaths > 0 || move.dest.distanceToSquared(route.goal) > 0.3) return;
    const path = routes.ahead(route, enemy.pos); squad.follow = null;
    if (!path) return;
    ai.nav.cancel(enemy); move.path = path; move.index = 0; move.stuckTime = 0; move.status = 'moving';
  }

  return {
    join(enemy) { Object.assign(enemy.squad, { role: 'rifle', order: 'hold', askedAt: -Infinity, pushUntil: -Infinity, restedSince: ai.time, follow: null }); enlist(enemy, nearest(enemy.pos, null, NEAR) ?? newGroup()); },

    leave(enemy) {
      tokens.drop(enemy); routes.cancel(enemy);
      const { group } = enemy.squad; remove(enemy);
      if (enemy.health > 0 || !group?.members.length) return;
      // Two men within a few seconds, or the last comrade: the rest stays down for a moment.
      group.losses = group.losses.filter((t) => ai.time - t < 9); group.losses.push(ai.time);
      if (!group.fight || !(group.losses.length >= 2 || group.members.length === 1) || ai.time < group.shakenUntil + 12) return;
      group.shakenUntil = ai.time + between(3.5, 6) * slow(); stats.shaken++;
      for (const m of group.members) m.squad.pushUntil = -Infinity;
      const voice = group.members.find(fighting); if (voice) say(voice, 'shaken');
    },

    update() {
      tokens.update(); routes.update();
      if (ai.time > regroupAt) { regroupAt = ai.time + 2; regroup(); }
      for (let i = groups.length - 1; i >= 0; i--) { const g = groups[i]; if (g && ai.time >= g.tickAt) { g.tickAt = ai.time + TICK; tick(g); } }
      // Last: a soldier sent off just now must get his route before the navigation answers with the shortest path.
      for (const g of groups) for (const m of g.members) if (m.squad.follow) takeRoute(m);
    },

    order(enemy) { return (enemy.squad.order = giveOrder(enemy)); },
    mayFire: (enemy) => tokens.ask(enemy),

    /** Grenades drive a target out that sits still; seldom otherwise, never two at once, never onto a comrade who is closing in. */
    mayThrow(enemy) {
      const { group: g, throwAgainAt = 0 } = enemy.squad, { mind } = enemy;
      if (!g || ai.time < throwAgainAt || ai.grenades.live > 0 || (g.plan?.flanker === enemy && g.plan.phase !== 'scout')) return false;
      const sits = ai.time - g.stillSince > 5, radius = ai.tuning.grenade.radius;
      if (ai.time < nextGrenade - (sits ? 6 : 0) || ai.time < g.shakenUntil || (mind.error ?? 0) > 5 || tokens.limit() < 2) return false;
      for (const e of ai.enemies) {
        if (e === enemy) continue;
        if (e.state === 'grenade') return false;
        const closing = e.squad.pushUntil > ai.time || e.squad.role === 'flanker' && e.squad.group?.plan?.phase !== 'cover' && e.squad.group?.plan;
        if (closing && flatDistance(e.pos, mind.lastKnown) < radius + 6) return false;
      }
      enemy.squad.throwAgainAt = ai.time + 4; // the throw may fail for want of room
      return true;
    },
    threw() { nextGrenade = ai.time + between(14, 22) * slow(); },

    flankPoint(enemy, threat, out) {
      const plan = enemy.squad.group?.plan;
      if (plan?.flanker === enemy && plan.route) { out.copy(plan.route.goal); enemy.squad.follow = plan.route; return true; }
      // Without a cover map: a free point at the side, the one that costs the least way.
      const base = Math.atan2(enemy.pos.z - threat.z, enemy.pos.x - threat.x), r = Math.max(6, Math.min(16, flatDistance(enemy.pos, threat) * 0.75)), side = ai.random() < 0.5 ? 1 : -1;
      for (const angle of [1.4, -1.4, 1.1, -1.1, 1.9, -1.9]) {
        out.set(threat.x + Math.cos(base + angle * side) * r, enemy.pos.y, threat.z + Math.sin(base + angle * side) * r);
        const snap = ctx.world?.nav?.nearest?.(out, 1.5); if (snap) out.copy(snap);
        if (ai.nav.isFree(out)) return true;
      }
      return false;
    },

    // Beyond the interface, reachable as ai.hooks.squad.special.
    stats, tokens, routes, groups,
    describe: () => groups.map((g) => ({ id: g.id, phase: g.plan?.phase ?? '-', shaken: ai.time < g.shakenUntil, members: g.members.map((m) => `${m.id} ${m.kitName} ${m.squad.role}/${m.squad.order} ${m.state}${tokens.holders.has(m) ? ' *' : ''}`) })),
  };
}
