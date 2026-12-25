// Stand-in meshes built from data.js "shape" until public/models/weapons/<id>/<id>.glb exists. Same node names as docs/ARSENAL.md, including the
// std_* parts that attachments replace. Not a quality reference.
import * as THREE from 'three';
import { plain } from './attachments/materials.js';
import { box, turned, mesh } from './attachments/standins.js';
export function buildPlaceholder(def, assets) {
  const m = { metal: plain(assets, 'metal'), polymer: plain(assets, 'polymer'), steel: plain(assets, 'steel') }, s = def.shape, n = def.nodes, root = new THREE.Group(), [bw, bh, bl] = s.body, y = n.bolt[1], front = s.front ?? (s.pistol ? -0.13 : -bl * 0.62), back = front + bl, metal = [], poly = [];
  const add = (name, geos, mat, at = [0, 0, 0], parent = root) => { const o = mesh(name, geos.filter(Boolean), mat); o.position.set(...at); parent.add(o); return o; }, group = (name, at) => { const g = new THREE.Group(); g.name = name; g.position.set(...at); root.add(g); return g; };
  poly.push(box(0.03, 0.105, 0.045, 0, -0.03, 0.012, -0.28, 0.01)); const rail = n.sock_optic[1], [mx, my, mz] = n.muzzle, seat = n.sock_barrel[2];
  if (s.revolver) {
    metal.push(box(0.022, 0.012, 0.13, 0, my + 0.012, -0.045), box(0.024, 0.05, 0.03, 0, 0.055, 0.005), box(0.02, 0.012, 0.09, 0, 0.032, -0.035)); add('std_barrel', [turned([[seat + 0.005, 0.0105], [mz, 0.0105]], 0, my, 0.0055), box(0.014, 0.012, seat - mz, 0, my - 0.015, (seat + mz) / 2), box(0.01, 0.006, seat - mz, 0, my + 0.012, (seat + mz) / 2)], m.steel);
    add('cylinder', [turned([[0.02, 0.0205], [-0.02, 0.0205], [-0.022, 0.018]])], m.steel, n.cylinder); add('hammer', [box(0.007, 0.022, 0.012, 0, 0.008, 0.012, -0.4)], m.metal, n.bolt);
  } else if (s.pistol) { metal.push(box(bw * 0.9, 0.02, bl * 0.8, 0, 0.038, -0.05)); add('std_barrel', [turned([[mz + 0.03, 0.007], [mz, 0.007]], 0, my, 0.0055)], m.steel); }
  else {
    metal.push(box(bw, bh, bl, 0, y - 0.005, front + bl / 2, 0, 0.007)); const len = s.guard ? s.guard : 0, ribs = Math.floor((bl + len) / 0.02); // rail with ribs
    metal.push(box(bw * 0.36, rail - y - bh / 2 + 0.002, bl + len, 0, (rail + y + bh / 2) / 2 - 0.004, back - (bl + len) / 2)); for (let i = 0; i < ribs; i++) metal.push(box(0.021, 0.004, 0.01, 0, rail - 0.002, back - 0.01 - i * 0.02, 0, 0.0008));
    if (len) { const g = [box(bw * 0.95, bh * 0.75, len, 0, y - 0.006, 0, 0, 0.012)]; if (def.action === 'pump') { const p = group('pump', [0, 0, front - len / 2]); add('pump_body', g, m.polymer, [0, 0, 0], p); } else { g[0].translate(0, 0, front - len / 2); poly.push(g[0]); } }
    if (s.stock) add('std_stock', [box(0.034, 0.05, s.stock, 0, 0, s.stock / 2, 0, 0.012), box(0.036, 0.11, 0.03, 0, -0.018, s.stock, 0, 0.01)], m.polymer, n.sock_stock);
    add('std_barrel', [turned([[seat + 0.02, 0.0125], [seat - 0.03, 0.0115], [seat - 0.032, 0.0095], [mz, 0.0095]], 0, my, 0.004)], m.steel); add('std_muzzle', [turned([[mz + 0.048, 0.0125], [mz, 0.0125]], 0, my, 0.0055), box(0.0265, 0.003, 0.028, 0, my, mz + 0.02), box(0.003, 0.0265, 0.028, 0, my, mz + 0.02)], m.steel);
  }
  metal.push(box(0.006, 0.006, 0.05, 0, 0.012, -0.045, 0, 0.002)); add('body', metal, m.metal); add('grip', poly, m.polymer);
  if (!s.revolver) add('bolt', [s.pistol ? box(bw, bh, bl, 0, 0, -0.005) : box(0.012, 0.018, 0.06, bw / 2, 0, 0)], m.metal, n.bolt); add('trigger', [box(0.007, 0.024, 0.006, 0, -0.008, 0, 0.25, 0.002)], m.metal, n.trigger);
  if (s.mag) add('std_magazine', [s.magFlat ? box(...s.mag, 0, 0.004) : box(...s.mag, 0, s.pistol ? 0 : -s.mag[1] / 2 + 0.02, 0, s.pistol ? -0.28 : 0.1, 0.005)], s.magFlat ? m.polymer : m.metal, [0, 0, 0], group('magazine', n.magazine));
  if (def.irons === 'own') { // open sights that belong to the weapon
    const ay = n.aim[1], z0 = s.pistol ? (s.revolver ? 0.012 : 0.02) : n.sock_rear[2], zf = s.pistol ? mz + 0.012 : n.sock_front[2], base = s.pistol ? (s.revolver ? my + 0.014 : y + bh / 2) : rail, h = ay - base; add('sight', [box(0.004, h, 0.008, -0.009, base + h / 2, z0, 0, 0.001), box(0.004, h, 0.008, 0.009, base + h / 2, z0, 0, 0.001), box(0.003, h, 0.004, 0, base + h / 2, zf, 0, 0.001)], m.metal);
  }
  return root;
}
