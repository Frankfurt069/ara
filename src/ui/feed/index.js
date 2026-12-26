import './style.css';
import { killfeedWidget } from './killfeed.js';
import { popupsWidget } from './popups.js';
import { announceWidget } from './announce.js';
import { minimapWidget } from './minimap.js';
import { boardWidget } from './board.js';
import { tagsWidget } from './tags.js';
import { marksWidget } from './marks.js';
// Kill feed, points, announcements, the minimap, and for team modes the scoreboard and the names over comrades. They listen to events and read ctx; nothing here changes the game.
const PARTS = { killfeed: killfeedWidget, points: popupsWidget, announce: announceWidget, minimap: minimapWidget, tags: tagsWidget, marks: marksWidget, board: boardWidget };
export function create(ui) {
  const made = {}, parts = {};
  for (const [name, part] of Object.entries(PARTS)) { const w = (parts[name] = part()); made[name] = ui.widget(name, { ...w, mount: w.mount.bind(w), update: w.update.bind(w) }); }
  // The plan is drawn while the loading screen is still up, not in the first moment of a match.
  let warm = false; made.update = () => { if (!warm && ui.ctx.world) { warm = true; parts.minimap.layout(); } };
  return made;
}
