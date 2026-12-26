// The badge: a notched plate like a grain of salt, the level in it, one to five bars below for the steps inside a rank. Enamel, steel and brass follow each other.
const METAL = [['#12756f', '#0b4f4b', '#f4f8f6', '#7fdccf'], ['#c4d0cd', '#8b9c99', '#0a1719', '#12272a'], ['#d9a441', '#9a6a1c', '#1a1206', '#3a270a']];
let made = 0;
export function emblem({ s }, { level, tier }) {
  const [a, b, ink, bar] = METAL[Math.min(2, Math.floor(tier / 4))], id = `rank-${++made}`, bars = ((level - 1) % 5) + 1, rim = 1 + (tier % 4), w = 5, x0 = 32 - (bars * w + (bars - 1) * 2) / 2;
  const plate = (o) => `M${4 + o} ${4 + o}H${48 - o * 0.4}V${16 + o * 0.4}H${60 - o}V${60 - o}H${4 + o}z`;
  return s('svg', { viewBox: '0 0 64 64', class: 'emblem', role: 'img', 'aria-label': `Stufe ${level}` },
    s('defs', {}, s('linearGradient', { id, x1: 0, y1: 0, x2: 0.7, y2: 1 }, s('stop', { offset: 0, 'stop-color': a }), s('stop', { offset: 1, 'stop-color': b }))),
    s('path', { d: plate(0), fill: `url(#${id})` }), s('path', { d: plate(2.4), fill: 'none', stroke: bar, 'stroke-width': 0.7 * rim, opacity: 0.75 }),
    s('text', { x: 32, y: 41, 'text-anchor': 'middle', fill: ink, class: 'emblem__no' }, String(level)),
    s('path', { d: Array.from({ length: bars }, (_, i) => `M${x0 + i * (w + 2)} 48h${w}v3.4h-${w}z`).join(''), fill: bar }));
}
