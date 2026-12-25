import './style.css';
import { createRecord } from './record.js';
import { createPlan } from './plan.js';
import { pauseScreen } from './pauseScreen.js';
import { deathScreen } from './deathScreen.js';
import { resultsScreen } from './resultsScreen.js';
// Pause, death and results. ui.modules.pause.record.log holds the course of the match, .plan(options) builds a site plan for other parts.
export function create(ui) {
  const { ctx } = ui, record = createRecord(ctx); let fallen = null;
  ui.screen('pause', pauseScreen(ui, record)); ui.screen('death', deathScreen(ui)); ui.screen('results', resultsScreen(ui, record));
  // A pause closes the death screen; it comes back when the game goes on and the player is still down.
  ui.on('player:death', (e) => { fallen = e ?? {}; }); ui.on('player:respawn', () => { fallen = null; }); ui.on('mode:start', () => { fallen = null; });
  ui.on('state', ({ state }) => { if (state === 'playing' && fallen && ctx.player?.alive === false) ui.open('death', fallen); });
  return { record, plan: (options) => createPlan(ui, options), update: (dt) => record.update(dt) };
}
