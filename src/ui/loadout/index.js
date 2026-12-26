import './style.css';
import { createView } from './view.js';
import { finishOf } from '../../weapons/attachments/index.js';
import { exists, isPrimary, clean, toggle } from './stats.js';
// Screen "loadout": weapon rack on the left, the chosen weapon on a turntable in the middle, data sheet on the right, attachments below.
// The choice is stored in settings.loadout = { primary, secondary, attachments: { weaponId: [attachmentId] } } and is used by the next ui:start.
export function create(ui) {
  const kit = {
    get carried() { const l = ui.prefs.loadout; return { primary: exists(l.primary) && isPrimary(l.primary) ? l.primary : 'falk7', secondary: exists(l.secondary) && !isPrimary(l.secondary) ? l.secondary : 'dorn45' }; },
    parts: (id) => clean(id, ui.prefs.loadout.attachments?.[id]),
    carry(id) { const key = isPrimary(id) ? 'primary' : 'secondary'; if (ui.prefs.loadout[key] !== id) ui.prefs.commit((s) => { s.loadout = { ...s.loadout, [key]: id }; }); },
    toggle(id, part) { const list = toggle(id, kit.parts(id), part); ui.prefs.commit((s) => { s.loadout = { ...s.loadout, attachments: { ...s.loadout.attachments, [id]: list } }; }); return list; },
  };
  kit.finish = (id) => finishOf(ctxSettings(), id); const ctxSettings = () => ({ loadout: ui.prefs.loadout });
  kit.paint = (id, f) => ui.prefs.commit((s) => { s.loadout = { ...s.loadout, finish: { ...s.loadout.finish, [id]: f } }; });
  const view = createView(ui, kit);
  ui.screen('loadout', view);
  return { kit, get scene() { return view.scene; } };
}
