import * as THREE from 'three';
// Stand-in barrels, pallets, sacks, crates, gas bottles and cable drums at the places given in layout.props.
export function build(ctx, L) {
  const b = ctx.map.builder(), rnd = ctx.map.random('industrial'), part = 'props_industrial', put = (kind, f) => L.propsOf(part, kind).forEach((p) => f(p, ctx.map.place(p)));
  const barrel = [[0, 0], [0.28, 0], [0.295, 0.02], [0.285, 0.05], [0.285, 0.27], [0.3, 0.29], [0.285, 0.31], [0.285, 0.57], [0.3, 0.59], [0.285, 0.61], [0.285, 0.85], [0.297, 0.88], [0.28, 0.89], [0.27, 0.86], [0, 0.86]];
  put('barrels', (p) => { for (let i = 0; i < 4; i++) b.lathe(['paintTeal', 'rust', 'paintOchre', 'rust'][i], p.x + (i % 2 - 0.5) * 0.66 + rnd(-0.04, 0.04), L.groundY(p.x, p.z), p.z + ((i >> 1) - 0.5) * 0.66, barrel, { rotY: rnd(0, 6) }); });
  const pallet = (matrix, y) => { for (let i = 0; i < 6; i++) b.box('wood', 0, y + 0.115, i * 0.21 - 0.525, 1.2, 0.024, 0.14, { bevel: 0.006, matrix, collide: false }); for (const k of [-0.5, 0, 0.5]) b.box('woodDark', k, y, 0, 0.1, 0.115, 1.15, { bevel: 0.006, matrix, collide: false }); };
  const stack = (p, h) => b.colliderBox(p.x, L.groundY(p.x, p.z), p.z, 1.2, h, 1.15, 'wood', { rotY: p.rot });
  put('pallets', (p, m) => { for (let i = 0; i < p.n; i++) pallet(m, i * 0.14); stack(p, p.n * 0.14); });
  put('sacks', (p, m) => { for (let i = 0; i < p.n; i++) pallet(m, i * 0.14); const y = p.n * 0.14; stack(p, y); for (let i = 0; i < 9; i++) b.box('salt', (i % 3 - 1) * 0.38, y + Math.floor(i / 3) * 0.2, rnd(-0.05, 0.05), 0.36, 0.2, 0.85, { bevel: 0.09, rotY: rnd(-0.1, 0.1), matrix: m }); });
  put('crate', (p, matrix) => { const s = p.size ?? 1.15; b.box('wood', 0, 0.03, 0, s, s - 0.06, s, { bevel: 0.015, matrix, collide: false }); b.collider(new THREE.BoxGeometry(s, s, s).translate(0, s / 2, 0), ctx.map.materials.surface('wood'), { matrix }); for (const k of [0, s - 0.1]) b.box('woodDark', 0, k, 0, s + 0.05, 0.1, s + 0.05, { bevel: 0.012, collide: false, matrix }); });
  const bottle = [[0, 0], [0.11, 0], [0.115, 0.02], [0.115, 1.25], [0.09, 1.38], [0.035, 1.46], [0.035, 1.52], [0.05, 1.53], [0.05, 1.63], [0, 1.65]];
  put('gas', (p) => { for (let i = 0; i < 4; i++) { const d = (i - 1.5) * 0.28; b.lathe(['paintRed', 'paintGrey', 'paintRed', 'paintOchre'][i], p.x + Math.cos(p.rot) * d, L.groundY(p.x, p.z), p.z - Math.sin(p.rot) * d, bottle, { seg: 24 }); } });
  put('drum', (p, matrix) => { for (const s of [-1, 1]) b.cyl('wood', [0, 0.75, s * 0.38], [0, 0.75, s * 0.44], 0.75, { seg: 40, matrix }); b.cyl('woodDark', [0, 0.75, -0.38], [0, 0.75, 0.38], 0.4, { seg: 32, matrix }); });
  return b.result();
}
