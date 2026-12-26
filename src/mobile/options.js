// The settings page on a phone: the same list as on the computer without what only fits a computer, plus touch.
import { TABS } from '../ui/settings/schema.js';
const GONE = new Set(['quality', 'autotune', 'fullscreen', 'mouseDpi', 'toggleAds']), DEF = { targetFps: 60, fov: 80, showFps: false };
const TEXT = {
  targetFps: 'Bilder pro Sekunde, die ARA anstrebt. 30 schont den Akku und hält das Handy kühler.',
  adsSensitivity: 'Faktor auf das Umsehen, solange du durch das Visier schaust.', invertY: 'Wischen nach oben senkt den Blick.',
  dynamicResolution: 'Senkt die Auflösung nur in schweren Momenten und hebt sie danach wieder an.',
};
const onOff = (path, label, text) => ({ path, label, type: 'switch', def: true, text, options: [[false, 'Aus'], [true, 'An']] });
export function phoneOptions() {
  if (TABS.phone) return; TABS.phone = true;
  for (const t of TABS) {
    for (const g of t.groups) { g.items = g.items.filter((i) => !GONE.has(i.path ?? i.id)); for (const i of g.items) { if (i.path in DEF) i.def = DEF[i.path]; if (TEXT[i.path]) i.text = TEXT[i.path]; if (i.path === 'targetFps') i.options = [30, 60].map((n) => [n, String(n)]); } }
    t.groups = t.groups.filter((g) => g.items.length);
  }
  const at = TABS.findIndex((t) => t.id === 'tasten'); if (at >= 0) TABS.splice(at, 1); const touch = TABS.find((t) => t.id === 'maus'); if (!touch) return; touch.label = 'Touch';
  const own = touch.groups.flatMap((g) => g.items).filter((i) => i.path !== 'sensitivity');
  const part = (path, label, min, max, text, def = 1) => ({ path, label, type: 'slider', min, max, step: 0.05, def, format: (v) => `${Math.round(v * 100)} %`, text });
  touch.groups = [
    { title: 'Umsehen', items: [{ path: 'phone.look', label: 'Empfindlichkeit', type: 'slider', min: 0.3, max: 3, step: 0.05, def: 1, format: (v) => v.toFixed(2).replace('.', ','), text: 'Wie weit sich dein Blick dreht, wenn du rechts wischst.' },
      ...own, part('phone.lookY', 'Senkrecht', 0.4, 1.6, 'Wie weit sich der Blick nach oben und unten bewegt, im Verhältnis zur Drehung.'), onOff('phone.swift', 'Schnelle Drehung', 'Ein schneller Wisch dreht weiter als ein langsamer. Aus: gleicher Weg, gleiche Drehung.')] },
    { title: 'Tasten', items: [{ id: 'phoneLayout', label: 'Lage der Tasten', type: 'action', action: 'Anordnen', text: 'Zieh jede Taste dorthin, wo sie für dich gut liegt, und ändere ihre Größe.', run: (ui) => ui.ctx.phone?.touch.layout.edit() },
      part('phone.size', 'Größe', 0.8, 1.3, 'Größe aller Tasten zusammen.'), part('phone.alpha', 'Deckkraft', 0.3, 1, 'Wie kräftig die Tasten im Spiel zu sehen sind.', 0.85),
      onOff('phone.fireLeft', 'Zweite Feuertaste', 'Eine weitere Feuertaste links oben, damit der rechte Daumen frei zielen kann.')] },
    { title: 'Hilfen', items: [onOff('phone.sprintLock', 'Sprint einrasten', 'Schieb den Stick bis zum Schloss und lass los: Du rennst weiter, bis du ihn wieder berührst.'),
      onOff('phone.assist', 'Zielhilfe', 'In der Nähe eines sichtbaren Gegners dreht sich der Blick langsamer und folgt ihm ein wenig.'), onOff('phone.haptics', 'Vibration', 'Kurzes Vibrieren beim Schießen und bei Treffern. iPhones unterstützen das im Browser nicht.')] }];
}
