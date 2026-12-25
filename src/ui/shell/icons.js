import { s } from './dom.js';
// 24 x 24, stroked with currentColor, mitred joints to match the notched plates. Add your own with addIcons({ name: 'path data' }).
const ICONS = {
  forward: 'M9 4l8 8-8 8', back: 'M15 4l-8 8 8 8', close: 'M5 5l14 14M19 5L5 19', check: 'M4 12.5l5 5L20 6.5', plus: 'M12 4v16M4 12h16', minus: 'M4 12h16',
  warning: 'M12 4L3 20h18zM12 10v5M12 17v1', gear: 'M9 3h6v3h3v3h3v6h-3v3h-3v3H9v-3H6v-3H3V9h3V6h3zM10 10h4v4h-4z', expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};
export const addIcons = (more) => Object.assign(ICONS, more);
export const icon = (name, cls = '') => s('svg', { viewBox: '0 0 24 24', class: `icon ${cls}`, 'aria-hidden': 'true' }, s('path', { d: ICONS[name] ?? '', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'miter' }));

// ARA mark: a hopper salt crystal seen from above, notched squares inside each other.
export const mark = (cls = '') => s('svg', { viewBox: '0 0 48 48', class: `mark ${cls}`, 'aria-hidden': 'true' },
  s('path', { d: 'M0 0h38v10h10v38H0z', fill: 'currentColor' }), s('path', { d: 'M8 10h22v8h10v22H8z', fill: 'var(--mark-a, var(--teal))' }), s('path', { d: 'M16 20h9v6h7v6H16z', fill: 'var(--mark-b, var(--ink))' }));
// Wordmark drawn as paths, so it does not depend on a font. A grain of salt sits under each open A.
const A = 'M0 56L21 0h18l21 56H44L30 17 16 56zM24 45h12v11H24z', R = 'M0 0h36l12 11v14l-9 9 13 22H35L24 36H15v20H0zM15 12v13h15l4-3.5v-6L30 12z';
export const wordmark = (cls = '') => s('svg', { viewBox: '0 0 182 56', class: `wordmark ${cls}`, role: 'img', 'aria-label': 'ARA', fill: 'currentColor', 'fill-rule': 'evenodd' },
  s('path', { d: A }), s('path', { d: R, transform: 'translate(66 0)' }), s('path', { d: A, transform: 'translate(122 0)' }));
