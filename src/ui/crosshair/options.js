// Player options live in settings.ui.crosshair; settings.crosshair (on/off) comes from the core. The settings screen can build its page from OPTIONS.
export const DEFAULTS = { style: 'waffe', color: 'salz', size: 1, thickness: 1, opacity: 1, dot: true, outline: true, dynamic: true, enemyTint: true, hitMarker: true, damageDirection: true };
export const COLORS = { salz: 'var(--salt)', petrol: '#4fe3d0', gelb: '#ffe14a', magenta: '#ff7ae0' };
export const OPTIONS = {
  style: { label: 'Form', values: { waffe: 'Passend zur Waffe', kreuz: 'Kreuz', winkel: 'Winkel', punkt: 'Nur Punkt' } },
  color: { label: 'Farbe', values: { salz: 'Salzweiß', petrol: 'Petrol', gelb: 'Gelb', magenta: 'Magenta' } },
  size: { label: 'Größe', min: 0.6, max: 2, step: 0.1 }, thickness: { label: 'Strichstärke', min: 0.5, max: 3, step: 0.5 }, opacity: { label: 'Deckkraft', min: 0.2, max: 1, step: 0.05 },
  dot: { label: 'Mittelpunkt' }, outline: { label: 'Dunkle Kontur' }, dynamic: { label: 'Zeigt die Streuung' }, enemyTint: { label: 'Färbt sich auf Gegnern' }, hitMarker: { label: 'Trefferanzeige' }, damageDirection: { label: 'Richtung von Treffern' },
};
export const optionsOf = (settings) => { const u = (settings.ui ??= {}); if (!u.crosshair || typeof u.crosshair !== 'object') u.crosshair = { ...DEFAULTS }; else for (const k in DEFAULTS) if (!(k in u.crosshair)) u.crosshair[k] = DEFAULTS[k]; return u.crosshair; };

// Lengths in rem. bars: up, right, down, left (0 = none). kick: how far a shot pushes the marks out.
export const SHAPES = {
  falk7: { kind: 'bars', bars: [0.625, 0.625, 0.625, 0.625], thick: 0.125, dot: 0.125, kick: 0.22 },
  wespe9: { kind: 'bars', bars: [0.4375, 0.4375, 0.4375, 0.4375], thick: 0.125, dot: 0.125, kick: 0.15 },
  amboss6: { kind: 'bars', bars: [0, 1, 0.625, 1], thick: 0.1875, dot: 0.125, kick: 0.2 },
  lanze338: { kind: 'bars', bars: [0.875, 0.875, 0.875, 0.875], thick: 0.125, dot: 0, kick: 0.9, alpha: 0.6 },
  dorn45: { kind: 'bars', bars: [0, 0.4375, 0.4375, 0.4375], thick: 0.125, dot: 0.125, kick: 0.34 },
  brecher12: { kind: 'corners', bars: [0.75, 0.75, 0.75, 0.75], thick: 0.125, dot: 0.125, kick: 0.6 },
};
const FORCED = { kreuz: { ...SHAPES.falk7 }, winkel: { ...SHAPES.brecher12, kick: 0.25 }, punkt: { kind: 'bars', bars: [0, 0, 0, 0], thick: 0.125, dot: 0.25, kick: 0, always: true } };
export const shapeFor = (id, options) => FORCED[options.style] ?? SHAPES[id] ?? SHAPES.falk7;
