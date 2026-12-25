// The magazine as a row of cartridges in profile, drawn as one path. Units: 1/16 rem, so edges sit on whole pixels at 1080p and 2160p.
const WIDTH = 256, H = 24;
const SHAPES = { falk7: 'rifle', amboss6: 'rifle', lanze338: 'long', wespe9: 'round', dorn45: 'round', brecher12: 'shell' };
const LIMIT = { rifle: 11, long: 12, round: 12, shell: 16 };
const outline = {
  // case, shoulder, pointed bullet
  rifle: (x, w) => `M${x} ${H}V10l${w * 0.18} -2.5V6Q${x + w * 0.24} 2 ${x + w / 2} 0Q${x + w * 0.76} 2 ${x + w * 0.82} 6V7.5L${x + w} 10V${H}z`,
  long: (x, w) => `M${x} ${H}V11l${w * 0.22} -3V6Q${x + w * 0.28} 2 ${x + w / 2} 0Q${x + w * 0.72} 2 ${x + w * 0.78} 6V8L${x + w} 11V${H}z`,
  round: (x, w) => `M${x} ${H}V11Q${x} 5 ${x + w / 2} 5Q${x + w} 5 ${x + w} 11V${H}z`,
  // hull and brass base
  shell: (x, w) => `M${x} 16V3l2-2h${w - 4}l2 2V16zM${x} 18h${w}V${H}h${-w}z`,
};
/** -> { width, path, per } for a magazine of n rounds; per = rounds behind one cartridge. */
export function drawMagazine(id, n) {
  const kind = SHAPES[id] ?? 'rifle', per = n > 50 ? 5 : 1, count = Math.max(1, Math.ceil(n / per));
  const pitch = Math.max(3, Math.min(LIMIT[kind], Math.floor(WIDTH / count))), gap = per > 1 ? 4 : pitch > 12 ? 3 : pitch > 5 ? 2 : 1, w = pitch - gap; let path = '';
  for (let i = 0; i < count; i++) path += outline[kind](gap + i * pitch, w);
  return { width: count * pitch, height: H, path, per };
}
