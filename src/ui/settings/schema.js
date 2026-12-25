// All options as data. The page, the defaults, the checks of stored values and the reset work from this list.
//   type     choice (options [value, label]), switch, slider, action
//   path     place in ctx.settings; def is the default (same numbers as src/core/settings.js)
//   off(s)   returns a reason while the option has no effect, else a falsy value
//   preview  what the right side shows: view (the map with field of view and mouse), hud, perf, keys
//   late     apply when the slider is let go, because the option moves the slider itself
import { TIERS } from '../../core/tiers.js';
const percent = (v) => `${Math.round(v * 100)} %`, comma = (n, d) => n.toFixed(d).replace('.', ',');
const part = (path, label, def, text, more) => ({ path, label, type: 'slider', min: 0, max: 1, step: 0.05, def, text, format: percent, scale: 100, ...more });
const flag = (path, label, def, text, more) => ({ path, label, type: 'switch', def, text, options: [[false, 'Aus'], [true, 'An']], ...more });
const isUltra = (s) => s.quality === 'ultra';

/** Radians per mouse count at sensitivity 1, as in CAMERA.countToRad of src/player/camera.js. */
export const COUNT = 0.0021;
export const turnLength = (sensitivity, dpi) => ((2 * Math.PI) / (COUNT * sensitivity) / dpi) * 2.54;

function pictureSize(s) {
  const t = TIERS[s.quality] ?? TIERS.high, dpr = devicePixelRatio || 1, used = t.native ? dpr : dpr * Math.min(1, s.renderScale ?? 1), w = innerWidth * used, h = innerHeight * used, k = Math.min(1, Math.sqrt(t.maxPixels / (w * h)));
  return `${Math.round(w * k)} × ${Math.round(h * k)}`;
}
const LIGHT = { low: 'ohne', medium: 'einfach', high: 'fein', ultra: 'volle Auflösung' };

export const TABS = [
  { id: 'grafik', label: 'Grafik', groups: [
    { title: 'Leistung', items: [
      { path: 'quality', label: 'Qualität', type: 'choice', def: 'high', preview: 'perf', options: [['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch'], ['ultra', 'Ultra 4K']],
        text: (s) => ({ low: 'Für ältere Rechner. Kleine Texturen, einfache Schatten.', medium: 'Ausgewogen für Full HD.', high: 'Volle Beleuchtung und 2K-Texturen. Auf 4K-Bildschirmen passt sich die Auflösung dem Ziel an.', ultra: 'Jedes Pixel in voller Auflösung mit 4K-Texturen. Braucht eine sehr schnelle Grafikkarte mit viel Speicher.' })[s.quality],
        facts: (s) => { const t = TIERS[s.quality] ?? TIERS.high; return [['Größtes Bild', pictureSize(s)], ['Texturen', `bis ${t.textureSize} px`], ['Schatten', `${t.shadow.size} px`], ['Umgebungsschatten', LIGHT[t.name]]]; } },
      { path: 'targetFps', label: 'Ziel-Bildrate', type: 'choice', def: 120, preview: 'perf', options: [60, 90, 120, 144, 165, 240].map((n) => [n, String(n)]), off: (s) => (isUltra(s) ? 'Ultra 4K hält immer die volle Auflösung, das Ziel wirkt dort nicht.' : !s.dynamicResolution && 'Wirkt nur mit dynamischer Auflösung.'),
        text: 'Bilder pro Sekunde, die ARA anstrebt. Wird es knapp, sinkt kurz die Auflösung statt der Bildrate. Mehr als dein Bildschirm anzeigen kann, bringt nichts.' },
      flag('dynamicResolution', 'Dynamische Auflösung', true, 'Senkt die Auflösung nur in schweren Momenten und hebt sie danach wieder an. Schrift und Anzeigen bleiben scharf.', { preview: 'perf', off: (s) => isUltra(s) && 'Ultra 4K rendert immer in voller Auflösung.' }),
      part('renderScale', 'Auflösung', 1, 'Obergrenze für das Spielbild im Verhältnis zu deinem Bildschirm.', { min: 0.5, preview: 'perf', late: true, off: (s) => isUltra(s) && 'Ultra 4K rendert immer in voller Auflösung.', facts: (s) => [['Größtes Bild', pictureSize(s)]] }),
      { id: 'autotune', label: 'Passende Qualität finden', type: 'action', action: 'Messen', preview: 'perf', text: 'Misst einige Sekunden, was dein Rechner schafft, und wählt Niedrig, Mittel oder Hoch passend zur Ziel-Bildrate. Ultra 4K schaltest du selbst ein.' },
    ] },
    { title: 'Bild', items: [
      { path: 'fov', label: 'Sichtfeld', type: 'slider', min: 60, max: 120, step: 1, def: 90, preview: 'view', format: (v) => `${v}°`, text: 'Waagerechter Blickwinkel bei 16:9. Ein großer Wert zeigt mehr am Rand, Ziele wirken dafür kleiner.' },
      part('brightness', 'Helligkeit', 1, 'Stelle sie so ein, dass du in dunklen Hallen noch Umrisse erkennst.', { min: 0.6, max: 1.6 }),
      flag('fullscreen', 'Vollbild', false, 'Nutzt den ganzen Bildschirm und verkürzt meist die Verzögerung.', { live: true }),
      flag('showFps', 'Bildrate anzeigen', true, 'Kleine Anzeige oben rechts im Spiel: Bilder pro Sekunde und Zeit pro Bild.', { preview: 'perf' }),
    ] } ] },
  { id: 'maus', label: 'Maus', groups: [
    { title: 'Maus', items: [
      { path: 'sensitivity', label: 'Empfindlichkeit', type: 'slider', min: 0.05, max: 6, step: 0.01, log: true, def: 1, preview: 'view', format: (v) => comma(v, 2), text: 'Wie weit sich dein Blick mit der Maus dreht. Die Bewegung kommt ungeglättet und ohne Beschleunigung an.', facts: (s) => [['Volle Drehung', `${comma(turnLength(s.sensitivity, s.mouseDpi), 1)} cm`], ['Viertel Drehung', `${comma(turnLength(s.sensitivity, s.mouseDpi) / 4, 1)} cm`]] },
      { path: 'adsSensitivity', label: 'Empfindlichkeit beim Zielen', type: 'slider', min: 0.2, max: 2, step: 0.01, def: 0.8, preview: 'view', zoom: true, format: (v) => comma(v, 2), text: 'Faktor auf die Empfindlichkeit, solange du durch das Visier schaust.' },
      { path: 'mouseDpi', label: 'Auflösung deiner Maus', type: 'slider', min: 200, max: 6400, step: 50, log: true, def: 800, preview: 'view', format: (v) => `${v} DPI`, text: 'Nur für die Umrechnung in Zentimeter. Den Wert findest du in der Software deiner Maus.', facts: (s) => [['Volle Drehung', `${comma(turnLength(s.sensitivity, s.mouseDpi), 1)} cm`]] },
      flag('invertY', 'Senkrechte Achse umkehren', false, 'Maus nach vorn senkt den Blick, wie bei einem Steuerknüppel.', { preview: 'view' }),
    ] },
    { title: 'Zielen', items: [{ path: 'toggleAds', label: 'Visier', type: 'switch', def: false, options: [[false, 'Halten'], [true, 'Umschalten']], text: (s) => (s.toggleAds ? 'Einmal drücken zum Zielen, noch einmal zum Absetzen. Schont die Hand.' : 'Du zielst, solange du die Taste hältst.') }] } ] },
  { id: 'tasten', label: 'Tasten', groups: [] },
  { id: 'ton', label: 'Ton', groups: [
    { title: 'Lautstärke', items: [
      part('volume.master', 'Gesamt', 0.8, 'Regelt alles zusammen.', { step: 0.01, sound: true }), part('volume.sfx', 'Effekte', 1, 'Waffen, Schritte, Einschläge, Umgebung und Menü.', { step: 0.01, sound: true }),
      part('volume.music', 'Musik', 0.5, 'Musik im Menü und im Gefecht. Auf 0 % hörst du nur das Salzwerk.', { step: 0.01 }), part('volume.voice', 'Stimmen', 1, 'Rufe und Atem von dir und den Gegnern.', { step: 0.01 }),
    ] },
    { title: 'Ausgabe', items: [flag('monoAudio', 'Mono', false, 'Legt beide Kanäle zusammen, zum Beispiel wenn du auf einem Ohr schlecht hörst. Die Richtung von Schritten ist dann nicht mehr zu hören.', { sound: true })] } ] },
  { id: 'spiel', label: 'Spiel', groups: [
    { title: 'Einsatz', items: [
      { path: 'difficulty', label: 'Gegner', type: 'choice', def: 'soldat', options: [['rekrut', 'Rekrut'], ['soldat', 'Soldat'], ['veteran', 'Veteran'], ['elite', 'Elite']], text: (s) => ({ rekrut: 'Gegner reagieren langsam und treffen selten.', soldat: 'Gegner nutzen Deckung und treffen, wenn du stehen bleibst.', veteran: 'Gegner reagieren schnell und greifen gemeinsam an.', elite: 'Kaum Zeit für Fehler. Jeder offene Weg ist gefährlich.' })[s.difficulty] },
      flag('blood', 'Blut', true, 'Aus zeigt bei Treffern kein Blut, weder in der Luft noch an Wänden.'),
    ] },
    { title: 'Anzeige', items: [
      flag('crosshair', 'Fadenkreuz', true, 'Fadenkreuz beim Schießen aus der Hüfte.', { preview: 'hud' }),
      part('ui.hudOpacity', 'Deckkraft der Anzeigen', 1, 'Wie kräftig Munition, Karte und Hinweise im Spiel erscheinen.', { min: 0.3, preview: 'hud' }),
    ] } ] },
  { id: 'zugang', label: 'Barrierefreiheit', groups: [
    { title: 'Sehen', items: [
      part('ui.scale', 'Größe von Schrift und Anzeigen', 1, 'Vergrößert Menüs und Anzeigen im Spiel.', { min: 0.8, max: 1.3, late: true, preview: 'hud' }),
      { path: 'ui.colorVision', label: 'Farben für Freund und Feind', type: 'choice', def: 'normal', preview: 'hud', options: [['normal', 'Standard'], ['rotgruen', 'Rot-Grün'], ['blaugelb', 'Blau-Gelb']], text: (s) => ({ normal: 'Türkis für eigene Zeichen, Rost für Gegner.', rotgruen: 'Blau und Gelb, gut zu trennen bei Rot-Grün-Schwäche.', blaugelb: 'Grün und Rosa, gut zu trennen bei Blau-Gelb-Schwäche.' })[s.ui.colorVision] },
      flag('ui.contrast', 'Hoher Kontrast', false, 'Dunklere Flächen und hellere Schrift, auch über dem Spielbild.', { preview: 'hud' }),
    ] },
    { title: 'Bewegung', items: [
      part('cameraShake', 'Kamerawackeln', 1, 'Erschütterung durch Explosionen, Treffer und Rückstoß. Das Zielen bleibt gleich.'),
      part('viewBob', 'Wippen beim Laufen', 1, 'Bewegung des Kopfes beim Gehen und Sprinten. Bei Übelkeit auf 0 % stellen.'),
      { path: 'ui.reducedMotion', label: 'Bewegung in Menüs', type: 'switch', def: false, system: true, options: [[true, 'Wenig'], [false, 'Normal']], text: 'Wenig schaltet Übergänge ab und hält die Kamera im Hauptmenü an.' },
    ] } ] },
];

export const get = (s, path) => path.split('.').reduce((o, k) => o?.[k], s);
export function set(s, path, value) { const keys = path.split('.'), last = keys.pop(); let o = s; for (const k of keys) o = o[k] ??= {}; o[last] = value; }
export const itemsOf = (tab) => tab.groups.flatMap((g) => g.items);
/** Brings a value into the range and onto the step of its option; anything unusable becomes the default. */
export function clean(item, v) {
  if (item.type === 'slider') { v = typeof v === 'number' ? v : NaN; if (!Number.isFinite(v)) return item.def; const x = Math.round(v / item.step) * item.step; return +Math.min(item.max, Math.max(item.min, x)).toFixed(4); }
  return item.options.some(([o]) => o === v) ? v : item.def;
}
