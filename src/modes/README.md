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
Kills of the player are already counted and scored in `stats.js`.

## `tdm.js`: "Schichtwechsel", five against five
Own team "Frühschicht" (the player and four soldiers) against "Nachtschicht". `prep` 5 s (nobody can be hurt), `fight` (10 minutes at most, first to 50), `end` 5.5 s with the scoreboard, then the results. Respawn after 4 s.
- Two teams of soldiers: `ctx.ai.startSides({ goal })` / `endSides()`, see `src/ai/sides.js`. `ctx.ai.enemies` stays the list of the player's opponents, his comrades are in `ctx.ai.friends.enemies`. `soldier.team` is `own` or `foe`, `soldier.name` the name.
- Events: `bot:kill { killer, enemy, weapon, headshot, point }` when a soldier brings down a soldier; comrades use `ally:fire`, `ally:reload`, `ally:grenade`, `ally:callout` ... instead of `enemy:*`, so that nothing marks them as enemies. `kill` and `hit` stay the player's own.
- `hud.board`: `{ version, title (at the end), rows: [{ name, team, kills, deaths, assists, me, alive }] }` for the scoreboard (`src/ui/feed/board.js`: Tab, at the end, on a phone a tap on the map). `result.teams` and `result.board` hold the final state.
- `teamSpawns.js` uses all spawn points of a map for both teams: out of sight of every opponent, not closer than `layout.play.near`, near the own people. A new map needs nothing extra.
- Options for tests: `ui:start { mode: 'tdm', options: { limit, size, time } }`.

## Supplies in "Schichtdienst": `crate.js`
After every shift a crate stands near the player (model `public/models/equipment/supply/crate.glb`, built by `tools/assets/supply_crate.mjs`). It waits until it is opened with `interact`: full ammunition, grenades, armour and health. Between shifts only 40 % of the ammunition arrives by itself. The break lasts 20 s, away from the crate the same key ends it.
`hud.marks`: `[{ pos, label, on }]` places shown in the picture with their distance (`src/ui/feed/marks.js`), any mode may use it. On a phone `hud.hint` is a button.

## `career.js` and `progress.js`: experience, levels, tasks
`career.js` holds the rules and the record in the browser (`ara.career.v1`): 60 levels, 12 ranks, 12 tasks with 3 or 4 steps, figures per weapon. Nothing is locked behind a level.
`progress.js` counts during the match and saves at the end, when the player leaves and when the page closes. Experience = points of the match times difficulty (0.8 to 1.5), plus finishing, winning and shifts. `result.xp = { gained, match, before, after }`, `result.tasks`. Interface: `ctx.mode.progress.own.{career, tasks(), next(n), level}`, event `career:task`. Kills with weapon `debug` do not count.
The hooks a progress file may have: `points(reason, base, data)`, `matchStart(match)`, `update(dt)`, `matchEnd(match, result)`, all optional. Screens: `src/ui/career` (rank plate in the menu, "Dienstakte", gain in the results).

## Tests
`node src/modes/test/run.mjs` plays matches without a browser. `node src/modes/test/shifts.mjs map=all` plays shifts on the real maps with a stand-in and checks crates and that nobody stands around. `node src/modes/test/team.mjs map=all` plays whole team matches on the real maps in seconds and checks spawns, balance and score; `teamshots.mjs` takes pictures in the real game; `node src/ai/test/sides.mjs` tests soldiers against soldiers alone. `node src/modes/test/browser.mjs [outDir]` checks the real game.
URL: `?autostart=1&mode=wellen&round=5&god=1&noai=1&skirmish=5` (`skirmish` starts free roam with the loose enemies of the AI system). Console: `__ARA.debug.round(8)`, `.killAll()`, `.god`.
While `ctx.debug.view` has pinned the camera, the match clock stands still.
