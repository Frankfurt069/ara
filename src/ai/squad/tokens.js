// Fire tokens: only as many soldiers shoot at the same time as the difficulty allows. Holding one lasts for a burst or two, then it moves on
// to whoever has waited, so the fire comes from changing places. The rules lean towards the player:
//   - the first seconds of a fight, after a respawn and at low health fewer may fire,
//   - soldiers outside of the picture wait longer, and only one of them may fire,
//   - blind covering fire never takes the last token while somebody has a clear shot.
const HOLD = { rifle: [1.5, 2.4], rusher: [1.3, 2.1], breacher: [1.5, 2.2], gunner: [2.4, 3.6] };
const ASKING = 0.12, UNUSED = 1.7, FINISH = 0.7;

export function createTokens(ai) {
  const { target, ctx } = ai, holders = new Map(), waiting = [], stats = { given: 0, rested: 0, unused: 0 };
  let aliveSince = -Infinity, wasAlive = false, contactAt = -Infinity, lastAsk = -Infinity;
  const between = ([a, b]) => a + ai.random() * (b - a);
  const sees = (enemy) => enemy.mind.sees;
  const inPicture = (enemy) => {
    const yaw = ctx.player?.yaw;
    if (!Number.isFinite(yaw)) return true;
    const x = enemy.pos.x - target.pos.x, z = enemy.pos.z - target.pos.z, d = Math.hypot(x, z) || 1;
    return (-Math.sin(yaw) * x - Math.cos(yaw) * z) / d > 0.6;
  };

  function limit() {
    const all = ai.difficulty.tokens, fight = ai.time - contactAt, health = (ctx.player?.health ?? 100) / (ctx.player?.maxHealth ?? 100);
    if (!target.alive || ai.time - aliveSince < 1.2) return 0;
    let n = fight < 0.9 ? 1 : fight < 2.4 ? Math.min(2, all) : all;
    if (health < 0.35 && n > 1 && ai.difficulty.notice < 1.5) n--;
    return n;
  }

  function rank(enemy) {
    const s = enemy.squad, d = enemy.pos.distanceTo(target.pos);
    return (sees(enemy) ? 3 : 0) + (inPicture(enemy) ? 1.6 : 0) + Math.min(3, (ai.time - (s.restedSince ?? 0)) * 0.5) - d / 22 + (enemy.state === 'cover' ? 0.8 : 0) + (s.order === 'suppress' ? 1 : 0) + (enemy.mind.suppression > 0.3 ? 0.5 : 0);
  }

  function release(enemy, rest) { holders.delete(enemy); const s = enemy.squad; s.restUntil = ai.time + rest; s.restedSince = ai.time; }

  return {
    stats, holders, limit, inPicture,
    /** Asked every frame by a soldier who wants to shoot. */
    ask(enemy) {
      if (ai.time - lastAsk > 7) contactAt = ai.time; // a new fight
      lastAsk = ai.time; enemy.squad.askedAt = ai.time;
      return holders.has(enemy);
    },
    drop(enemy) { holders.delete(enemy); },
    update() {
      if (target.alive !== wasAlive) { wasAlive = target.alive; if (wasAlive) aliveSince = ai.time; }
      const max = limit();
      waiting.length = 0;
      for (const enemy of ai.enemies) {
        const s = enemy.squad;
        if (holders.has(enemy) || !(ai.time - s.askedAt < ASKING) || ai.time < (s.restUntil ?? 0)) continue;
        // Its reaction or the break between two bursts still runs: a token would lie idle.
        if (enemy.gun.readyAt - ai.time > 0.25) continue;
        if (!inPicture(enemy) && enemy.mind.seenFor < 0.9 / ai.difficulty.notice) continue;
        waiting.push(enemy);
      }
      for (const [enemy, token] of holders) {
        const { lastShotAt } = enemy.gun, fired = lastShotAt >= token.since;
        if (!enemy.alive || ai.time - enemy.squad.askedAt > 0.35) release(enemy, 0.3);
        else if (!fired && ai.time - token.since > UNUSED) { stats.unused++; release(enemy, 0.8); }
        else if (ai.time > token.until) {
          if (ai.time - lastShotAt < 0.15 && ai.time - token.until < FINISH) continue; // finishes the burst
          if (waiting.length || holders.size > max) { stats.rested++; release(enemy, between([0.5, 1.1])); } else token.until = ai.time + 0.5;
        }
      }
      while (waiting.length && holders.size < max) {
        let best = -1, bestRank = -Infinity, blind = 0, behind = 0, clear = false;
        for (const h of holders.keys()) { if (!sees(h)) blind++; if (!inPicture(h)) behind++; if (sees(h)) clear = true; }
        for (let i = 0; i < waiting.length; i++) {
          const e = waiting[i], r = rank(e);
          if (!sees(e) && blind >= Math.max(1, max >> 1)) continue;
          if (!sees(e) && !clear && holders.size === max - 1 && max > 1 && waiting.some(sees)) continue;
          if (behind >= 1 && !inPicture(e)) continue;
          if (r > bestRank) { bestRank = r; best = i; }
        }
        if (best < 0) break;
        const enemy = waiting.splice(best, 1)[0];
        holders.set(enemy, { since: ai.time, until: ai.time + between(HOLD[enemy.kitName] ?? HOLD.rifle) }); stats.given++;
      }
    },
  };
}
