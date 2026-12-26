// Plain shapes for phones: the map builder makes boxes without rounded edges and pipes with fewer sides. Collision stays the same.
import { Builder } from '../map/builder.js';
export function plainShapes() {
  const p = Builder.prototype, { box, cyl, lathe } = p; if (!box || p.plain) return; p.plain = true;
  p.box = function (mat, x, y, z, w, h, d, o = {}) { return box.call(this, mat, x, y, z, w, h, d, { ...o, bevel: 0 }); };
  p.cyl = function (mat, a, b, r, o = {}) { return cyl.call(this, mat, a, b, r, { ...o, seg: Math.min(o.seg ?? 20, r < 0.03 ? 5 : r < 0.12 ? 7 : 12) }); };
  p.lathe = function (mat, x, y, z, profile, o = {}) { return lathe.call(this, mat, x, y, z, profile, { ...o, seg: Math.min(o.seg ?? 32, 14) }); };
}
