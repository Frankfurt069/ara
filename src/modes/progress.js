// Experience, levels, weapon statistics and tasks (rules in career.js). Counts during the match and saves at the end, when the player leaves and when the page closes.
// ctx.mode.progress.own: { career, level, tasks(), next(n) } for the interface. Event: career:task { name, text, reward }, career:saved.
import { addKill, levelOf, load, nextTasks, save, settle, tasks, weaponOf } from './career.js';

const FACTOR = { rekrut: 0.8, soldat: 1, veteran: 1.25, elite: 1.5 };
const FINISHED = 300, WON = 500, PER_ROUND = 60;

export function create(mode, ctx) {
  const { events } = ctx, career = load(); let match = null, before = 0, earned = 0, done = [], struck = false, streak = 0, dirty = false;
  const idOf = (w) => (typeof w === 'string' ? w : w?.id) ?? null, live = () => !!match && !match.over;
  const store = () => { if (!dirty) return; dirty = false; save(career); events.emit('career:saved', {}); };
  function check() {
    const list = settle(career); if (!list.length) return; dirty = true; done.push(...list);
    for (const t of list) { events.emit('career:task', t); const m = match; m?.after?.(0.6, () => m.announce('Auftrag erfüllt', `${t.name}: ${t.reward} Erfahrung`, 'good', 3)); } // after the message of the mode itself
    save(career);
  }
  /** Experience for the points of this match, once. */
  function pay(bonus = 0) { const x = Math.round((match.score * 1 + bonus) * (FACTOR[ctx.settings?.difficulty] ?? 1)); earned = x; career.xp += x; dirty = true; }

  events.on('hit', () => { struck = true; });
  events.on('weapon:fire', (e) => { const hit = struck; struck = false; const id = idOf(e?.weapon ?? ctx.weapons?.current); if (!live() || !id) return; const w = weaponOf(career, id); w.shots++; career.count.shots++; if (hit) { w.hits++; career.count.hits++; } dirty = true; });
  events.on('kill', (e) => {
    const weapon = idOf(e?.weapon); if (!live() || !weapon || weapon === 'debug') return;
    const a = ctx.player?.pos, b = e.enemy?.pos; addKill(career, { weapon, headshot: !!e.headshot, distance: a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : 0 });
    career.count.streak = Math.max(career.count.streak, ++streak); dirty = true; check();
  });
  events.on('player:death', () => { streak = 0; if (live()) { career.count.deaths++; dirty = true; } });
  events.on('round:end', (e) => { if (!live()) return; career.count.round = Math.max(career.count.round, e?.round ?? 0); if (e?.flawless) career.count.flawless++; dirty = true; check(); });
  events.on('score', (e) => { if (live() && e?.reason === 'assist') { career.count.assists++; dirty = true; check(); } });
  // Somebody who leaves early keeps what he has earned, without the bonus for finishing.
  const leave = () => { if (!match) return; if (match.info.id !== 'frei') { career.count.time += match.time; pay(); } match = null; store(); };
  events.on('state', (e) => { if (e?.state === 'menu') leave(); });
  globalThis.addEventListener?.('pagehide', leave);

  return {
    career, tasks: () => tasks(career), next: (n) => nextTasks(career, n), get level() { return levelOf(career.xp); },
    matchStart(m) { leave(); match = m; before = career.xp; earned = 0; done = []; streak = 0; struck = false; },
    matchEnd(m, result) {
      if (m !== match) return; const { count } = career, free = m.info.id === 'frei';
      if (!free) {
        count.matches++; count.time += m.time; if (result.won === true) count.wins++; else if (result.won === false) count.losses++;
        pay(FINISHED * Math.min(1, m.time / 120) + (result.won === true ? WON : 0) + (result.roundsCleared ?? 0) * PER_ROUND); check();
      }
      result.xp = { gained: career.xp - before, match: earned, before, after: career.xp }; result.tasks = done; match = null; store();
    },
  };
}
