// Names over the shops, words painted on the walls, street plates. All of them share one picture (tools/maps/gerbergasse/signs.py) and one draw call.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
export const CELLS = [['Apotheke', 'Eisenwaren', 'Schuhmacher', 'Bäckerei', 'Färberei', 'Fuhrhalterei', 'Gasthaus Zum Krug', 'Sattlerei', 'Böttcherei', 'Lohgerberei'], ['Gerbergasse', 'Brunnenplatz', 'Westgasse', 'Ostgasse', 'Küfergang', 'Lohgasse', 'Zum Graben', '7', '12', '4']];
const GOLD = [0.78, 0.56, 0.22], DARK = [0.16, 0.1, 0.07], PALE = [0.8, 0.76, 0.66], H = Math.PI / 2;
// Words on the houses with rooms, and the plates: [text, x, y, z, turn, width, colour]. The faces of the walls lie 0.2 m outside their footprint.
const FIXED = [
  ['Gasthaus Zum Krug', -15, 3.92, -14.72, Math.PI, 5.4, DARK], ['Gasthaus Zum Krug', -8.78, 3.92, -4.6, H, 5.4, DARK], ['Sattlerei', 6, 3.72, -7.78, 0, 3.2, DARK], ['Sattlerei', 6, 3.72, -14.72, Math.PI, 3.2, DARK], ['Böttcherei', -10.1, 3.86, 5.78, Math.PI, 3.6, DARK], ['Lohgerberei', 9.76, 3.22, 1.3 + 2.6, -H, 3, PALE],
  ['Gerbergasse', -23.22, 2.9, -13.8, -H, 1.7], ['Westgasse', -23.22, 2.9, 1.4, -H, 1.7], ['Brunnenplatz', -8.78, 2.75, -7.9, H, 1.7], ['Ostgasse', 23.22, 2.75, -4.4, H, 1.7], ['Küfergang', -22.6, 2.9, 2.22, 0, 1.7], ['Lohgasse', 10.6, 2.9, -5.22, Math.PI, 1.7],
];
export async function nameBoards(ctx, boards) {
  const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  const quad = (m, wide, name, tint, tall) => { const s = CELLS.findIndex((l) => l.includes(name)); if (s < 0) return; const row = CELLS[s].indexOf(name), part = s ? 0.56 : 1, w = wide / 2, h = tall ? Math.min(tall / 2, wide / 16) : wide / (part * 16), k = tall ? h * 8 : w, u0 = (s + 0.5 - part / 2) / 2, u1 = (s + 0.5 + part / 2) / 2, v0 = 1 - (row + 1) / 10, v1 = 1 - row / 10; n.set(0, 0, 1).transformDirection(m); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * k, y * h, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(x < 0 ? u0 : u1, y < 0 ? v0 : v1); col.push(...(tint ?? [1, 1, 1])); } };
  for (const s of boards) quad(s.m, s.wide, s.name, GOLD, s.tall); for (const [name, x, y, z, turn, wide, tint] of FIXED) quad(pose(x, y, z, 0, turn, 0), wide, name, tint); if (!pos.length) return [];
  const g = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, c));
  const m = new THREE.MeshStandardMaterial({ map: ctx.assets.texture('maps/gerbergasse/signs.webp', { srgb: true }), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'alt lettering';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'lettering'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; return [mesh];
}
