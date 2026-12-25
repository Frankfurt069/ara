# ctx.mode: game flow and how to add a mode

`flow.js` owns the state (`menu playing paused over`), starts and ends matches and calls the active mode. `match.js` is the object a mode works with.
`schichtdienst.js` (id `wellen`) is the main mode and the best example; `frei.js` is the smallest one. A missing or broken specialist file never stops the game: it is reported and left out.

## For the UI and other systems
- `ctx.mode.list`: `[{ id, name, text }]` for the menu. Start with `ui:start { mode: id, options }` or `ctx.mode.start(id, options)`; also `restart() pause() resume() quit()`.
- `ctx.mode.hud` (null before the first match, live, same object during a match): `mode title objective hint phase timer round roundName roundKind enemiesLeft enemiesTotal lives respawnIn teams scoreLimit score`.
  `hint` is the action behind the `interact` key. Phases of Schichtdienst: `prep` `wave` `break`. `timer` counts down in seconds or is null. `teams`: `null` or `{ own: { name, score }, foe: { name, score } }`.
- `ctx.mode.stats` during the match; `ctx.mode.result` afterwards: `{ mode, name, won: true|false|null, title, score, round, roundsCleared, time, stats: { kills headshots melee explosive deaths shots hits accuracy damageDealt damageTaken bestStreak byWeapon } }` plus what progress.js adds.
- `ctx.mode.spawnsEnemies`: true while a match brings its own enemies.
- Events besides the contract: `mode:start{mode,name,match}` `mode:end{result}` `mode:phase{phase,seconds}` `mode:announce{title,text,kind,seconds}` `mode:supply{share}`. `round:start` also carries `name, kind, enemies`; `round:end` also `bonus, flawless`.
- Until `ui.modules.feed` exists, announcements appear through `ui.notice`.

## A new mode: `tdm.js`, `training.js`
    export const info = { id: 'tdm', order: 20, name: '...', text: '...', needsEnemies: true, spawnsEnemies: true };
    export function create(match) { return { start(options) {}, update(dt) {}, killed(e) {}, playerDied(e) {}, filterDamage(amount, info) { return amount; }, stop() {} }; }
Every function is optional. `needsEnemies`: without an AI system (or with ?noai=1) free roam starts instead. `stop` always runs once, also after an error; remove your objects from the scene there.
`filterDamage` decides how much damage to the player gets through (own team, shooting range). The mode must bring the player back after `playerDied`, or end the match.

`match`:
- `ctx options time score stats hud random()`; set `hud` fields, never replace the object
- `on(event, fn)` until the match ends; `after(seconds, fn)` on match time, stands still while paused; returns a cancel function
- `addScore(points, reason, data)`, `announce(title, text, 'info'|'good'|'warn', seconds)`, `setPhase(name, seconds)`
- `respawnPlayer({ spawn, protection })`, `resupply(share, { grenades, armor })`, `finish({ won, title, ... })`
- `spawns.enemy(time, { near, ideal, points })`, `spawns.player(false, enemies)`, `spawns.sees(a, b)`
- `squad.spawn({ kit, toughness, alerted, point, ...options of ai.spawn })`, `squad.alive`, `squad.count`, `squad.urge(exact)`, `squad.relocate(enemy)`
Kills of the player are already counted and scored in `stats.js`. The AI system knows only one target, the player: bots that fight each other need an extension there.

## `progress.js`
    export function create(mode, ctx) { return { points(reason, base, data) { return base; }, matchStart(match) {}, update(dt) {}, matchEnd(match, result) {} }; }
All optional. The returned object is `ctx.mode.progress.own`. `points` sees every score before it counts. `matchEnd` runs before the results screen, so add fields such as `xp`, `medals`, `best` to `result`. Listen to `ctx.events` for everything else. Kills with weapon `debug` come from tests: do not reward them.

## Tests
`node src/modes/test/run.mjs` plays matches without a browser. `node src/modes/test/browser.mjs [outDir]` checks the real game.
URL: `?autostart=1&mode=wellen&round=5&god=1&noai=1&skirmish=5` (`skirmish` starts free roam with the loose enemies of the AI system). Console: `__ARA.debug.round(8)`, `.killAll()`, `.god`.
While `ctx.debug.view` has pinned the camera, the match clock stands still.
