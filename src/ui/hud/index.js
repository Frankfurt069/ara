import './style.css';
import { ammoWidget } from './ammo.js';
import { vitalsWidget } from './vitals.js';
import { compassWidget } from './compass.js';
import { roundWidget } from './round.js';
import { hintWidget } from './hint.js';
// Ammunition, health and armour, compass, round and score. The widgets only read ctx; every value may be missing.
const PARTS = { ammo: ammoWidget, vitals: vitalsWidget, compass: compassWidget, round: roundWidget, hint: hintWidget };
export function create(ui) {
  const made = {};
  for (const [name, part] of Object.entries(PARTS)) { const w = part(); made[name] = ui.widget(name, { ...w, mount: w.mount.bind(w), update: w.update.bind(w) }); }
  return made;
}
