// Simple shapes for attachments whose GLB does not exist yet. They show the exact conventions of docs/ARSENAL.md (origin, axes, node names),
// so a finished model can replace them one to one. Not a quality reference.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plain, walk } from './materials.js';
import { makeShade, createOptic, DRAW } from './optic.js';
const flat = (g) => (g.index ? g.toNonIndexed() : g);
export const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, r = 0.0025) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); if (rx) g.rotateX(rx); g.translate(x, y, z); return flat(g); };
/** Turned part along Z. profile = [[z, radius], ...]; inner = radius of the bore, 0 for solid ends. */
export const turned = (profile, x = 0, y = 0, inner = 0) => {
  const p = profile.slice().sort((a, b) => a[0] - b[0]).map(([z, r]) => new THREE.Vector2(r, z)), hole = inner || 1e-5, pts = [new THREE.Vector2(hole, p[0].y), ...p, new THREE.Vector2(hole, p.at(-1).y)]; if (inner) pts.push(new THREE.Vector2(inner, p[0].y));
  const out = []; for (let i = 0; i < pts.length - 1; i++) if (pts[i].distanceToSquared(pts[i + 1]) > 1e-12) out.push(flat(new THREE.LatheGeometry([pts[i], pts[i + 1]], 48))); // one ring per piece keeps the edges sharp
  const g = mergeGeometries(out); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return g;
};
export const mesh = (name, geos, material) => { const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], material); m.name = name; return m; };
export const empty = (name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); return o; };
const disc = (name, r, y, z, material) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), material); m.name = name; m.position.set(0, y, z); return m; };
const AXIS = 0.038, dark = new THREE.MeshBasicMaterial({ name: 'reticle stand-in', transparent: true, opacity: 0 });
const lens = () => (lens.m ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x0c2b2e, roughness: 0.03, transparent: true, opacity: 0.16, envMapIntensity: 2.6, depthWrite: false }), { name: 'weapon glass' }));

function red(metal, w, h, len, r, axis = AXIS) { // window sight: frame, glass, reticle
  const o = new THREE.Group(), t = 0.0032, cy = axis, z = -len / 2 + 0.004; o.add(mesh('housing', [box(0.024, 0.009, len * 0.7, 0, 0.0045, 0), box(w * 0.55, cy - h / 2, len * 0.45, 0, (cy - h / 2) / 2, 0), box(w + t * 2, 0.007, len, 0, cy - h / 2 - 0.003, 0), box(t, h, 0.012, -w / 2 - t / 2, cy, z), box(t, h, 0.012, w / 2 + t / 2, cy, z), box(w + t * 2, t, 0.014, 0, cy + h / 2 + t / 2, z)], metal));
  const g = new THREE.PlaneGeometry(w, h), glass = new THREE.Mesh(g, lens()), mark = new THREE.Mesh(g, dark); glass.name = 'lens_front'; mark.name = 'reticle'; glass.position.set(0, cy, z); mark.position.set(0, cy, z + 0.001); o.add(glass, mark, empty('aim', 0, cy, r)); return o;
}
function scope(metal, { len, eyeR, bellR, tubeR, relief, axis = AXIS }) { // rear end towards +Z
  const o = new THREE.Group(), back = len * 0.42, front = back - len; const tube = mesh('tube', [turned([[back - 0.012, eyeR + 0.0034], [back - 0.03, eyeR + 0.003], [back - 0.05, tubeR], [front + 0.07, tubeR], [front + 0.045, bellR + 0.002], [front, bellR + 0.002]], 0, axis, tubeR - 0.002), turned([[0.012, 0.011], [-0.012, 0.011]].map(([z, r]) => [z + len * 0.02, r]), 0, axis + tubeR + 0.004), box(0.02, axis - tubeR + 0.004, 0.016, 0, (axis - tubeR) / 2, 0.035), box(0.02, axis - tubeR + 0.004, 0.016, 0, (axis - tubeR) / 2, -0.035), box(0.026, 0.008, 0.1, 0, 0.004, 0)], metal);
  tube.add(disc('lens_front', bellR, axis, front + 0.004, lens())); o.add(tube, mesh('ocular', [turned([[back, eyeR + 0.002], [back - 0.004, eyeR + 0.0035], [back - 0.012, eyeR + 0.0035]], 0, axis, eyeR)], metal)); tube.children[0].rotation.y = Math.PI;
  const mark = new THREE.Mesh(new THREE.CircleGeometry(eyeR, 64), dark); mark.name = 'reticle'; mark.position.set(0, axis, back - 0.012); const shade = makeShade(eyeR, back + 0.001); shade.position.y = axis; o.add(mark, shade, empty('aim', 0, axis, back + relief)); return o;
}
const barrelled = (geos, metal, end) => { const o = new THREE.Group(); o.add(mesh('housing', geos, metal), empty('muzzle', 0, 0, end)); return o; };
const SIZE = { s: 0.85, m: 1, l: 1.25 };
/** Every maker gets (materials, weapon data) and returns a group in the frame of its socket. */
const MAKERS = {
  kimme({ metal }) { const o = new THREE.Group(), f = new THREE.Group(); f.name = 'front'; o.add(mesh('flip_rear', [box(0.024, 0.008, 0.018, 0, 0.004), box(0.003, 0.028, 0.006, -0.008, 0.021), box(0.003, 0.028, 0.006, 0.008, 0.021), turned([[0.002, 0.0085], [-0.002, 0.0085]], 0, AXIS, 0.0035)], metal), empty('aim', 0, AXIS, 0.05)); f.add(mesh('flip_front', [box(0.024, 0.008, 0.018, 0, 0.004), box(0.0025, 0.034, 0.004, 0, 0.021, 0, 0, 0.001), box(0.003, 0.034, 0.008, -0.01, 0.024), box(0.003, 0.034, 0.008, 0.01, 0.024)], metal)); o.add(f); return o; },
  punkt: ({ metal }, w) => (w.fit.optic === 'mini' ? red(metal, 0.022, 0.017, 0.042, 0.3, 0.017) : red(metal, 0.026, 0.024, 0.06, 0.1)),
  ring: ({ metal }) => red(metal, 0.034, 0.028, 0.085, 0.1), prisma3: ({ metal }) => scope(metal, { len: 0.1, eyeR: 0.0165, bellR: 0.016, tubeR: 0.019, relief: 0.068 }), stufe6: ({ metal }) => scope(metal, { len: 0.255, eyeR: 0.0195, bellR: 0.0155, tubeR: 0.0165, relief: 0.09 }), fern8: ({ metal }) => scope(metal, { len: 0.31, eyeR: 0.0195, bellR: 0.026, tubeR: 0.015, relief: 0.09 }),
  schraeg({ metal }) { const o = new THREE.Group(), s = red(metal, 0.022, 0.017, 0.042, 0.16, 0.017); s.position.set(0.024, 0.012, 0); s.rotation.z = -Math.PI / 4; o.add(mesh('housing', [box(0.034, 0.01, 0.03, 0.009, 0.006)], metal), s); return o; },
  daempfer({ steel }, w) { const k = SIZE[w.fit.muzzle], l = 0.17 * (k > 1 ? 1.15 : k); return barrelled([turned([[0.006, 0.013 * k], [0, 0.0195 * k], [-l + 0.004, 0.0195 * k], [-l, 0.017 * k]], 0, 0, 0.0055 * k)], steel, -l); },
  bremse({ steel }, w) { const k = SIZE[w.fit.muzzle], r = 0.0125 * k, l = 0.058 * k; return barrelled([turned([[0, r], [-l * 0.32, r], [-l * 0.34, r * 0.72], [-l * 0.5, r * 0.72], [-l * 0.52, r], [-l * 0.64, r], [-l * 0.66, r * 0.72], [-l * 0.82, r * 0.72], [-l * 0.84, r], [-l, r]], 0, 0, 0.0045 * k)], steel, -l); },
  kompensator({ steel }, w) { const k = SIZE[w.fit.muzzle], r = 0.0118 * k, l = 0.05 * k; return barrelled([turned([[0, r], [-l * 0.2, r], [-l * 0.22, r * 0.88], [-l + 0.002, r * 0.88], [-l, r * 0.8]], 0, 0, 0.0045 * k), box(r * 0.9, 0.0025, l * 0.5, 0, r * 0.92, -l * 0.6)], steel, -l); },
  griff_senkrecht: ({ polymer }) => { const o = new THREE.Group(); o.add(mesh('housing', [box(0.028, 0.012, 0.045, 0, -0.006), box(0.03, 0.082, 0.034, 0, -0.05, 0, 0, 0.012)], polymer), empty('hand_l', 0, -0.045, 0)); return o; },
  griff_schraeg: ({ polymer }) => { const o = new THREE.Group(); o.add(mesh('housing', [box(0.028, 0.01, 0.09, 0, -0.005), box(0.028, 0.03, 0.085, 0, -0.022, 0.004, 0.42, 0.01)], polymer), empty('hand_l', 0, -0.024, 0.01)); return o; },
  zweibein({ steel, metal }) { const o = new THREE.Group(); o.add(mesh('housing', [box(0.03, 0.02, 0.034, 0, -0.01)], metal)); for (const [n, s] of [['leg_l', -1], ['leg_r', 1]]) { const l = mesh(n, [turned([[0.004, 0.0065], [-0.1, 0.0065], [-0.102, 0.0045], [-0.17, 0.0045], [-0.172, 0.008], [-0.186, 0.008]])], steel); l.position.set(s * 0.016, -0.016, 0); o.add(l); } return o; },
  laser({ metal }, w) { const o = new THREE.Group(), m = w.fit.side === 'mini', s = m ? -1 : 1; o.add(mesh('housing', [box(0.026, 0.022, 0.056, 0, s * 0.012)], metal), empty('beam', 0, s * 0.013, -0.029)); return o; },
  lampe({ metal }, w) { const o = new THREE.Group(), m = w.fit.side === 'mini', s = m ? -1 : 1, y = s * 0.018, l = m ? 0.05 : 0.1; o.add(mesh('housing', [box(0.02, 0.01, 0.03, 0, s * 0.005), turned([[l * 0.45, 0.0115], [-l * 0.2, 0.0115], [-l * 0.35, 0.0145], [-l * 0.55, 0.0145]], 0, y, 0)], metal), empty('beam', 0, y, -l * 0.56)); return o; },
  gross({ metal }, w) { return magazine(w, metal, 1.38); }, schnell({ metal, polymer }, w) { const g = magazine(w, metal, 1), s = w.shape.mag; if (s && !w.shape.magFlat && !w.shape.pistol) g.add(mesh('pull', [box(s[0] * 1.5, 0.03, s[2] * 0.7, 0, -s[1] + 0.012, 0, 0, 0.01)], polymer)); return g; },
  leicht({ polymer, steel }, w) { const l = w.shape.stock || 0.2, o = new THREE.Group(); o.add(mesh('housing', [turned([[0, 0.0145], [l * 0.75, 0.0145]])], steel), mesh('plate', [box(0.03, 0.012, l * 0.62, 0, 0.018, l * 0.62), box(0.03, 0.012, l * 0.55, 0, -0.05, l * 0.66, 0.35), box(0.032, 0.115, 0.018, 0, -0.03, l)], polymer), empty('butt', 0, -0.03, l + 0.01)); return o; },
  schwer({ polymer }, w) { const l = (w.shape.stock || 0.2) * 1.04, o = new THREE.Group(); o.add(mesh('housing', [box(0.036, 0.06, l * 0.92, 0, -0.008, l / 2, 0, 0.012), box(0.03, 0.022, l * 0.5, 0, 0.036, l * 0.62, 0, 0.009), box(0.04, 0.135, 0.032, 0, -0.03, l, 0, 0.01)], polymer), empty('butt', 0, -0.03, l + 0.016)); return o; },
  kurz: ({ steel }, w) => barrel(w, steel, 0.72), lang: ({ steel }, w) => barrel(w, steel, 1.22),
};
function magazine(w, material, k) { const s = w.shape.mag, o = new THREE.Group(); if (!s) return o; if (w.shape.magFlat) { o.add(mesh('housing', [box(s[0], s[1] * (k > 1 ? 1.35 : 1), s[2], 0, 0.004)], material)); return o; } const h = s[1] * k; o.add(mesh('housing', [box(s[0], h, s[2], 0, w.shape.pistol ? -(h - s[1]) / 2 : -h / 2 + 0.02, w.shape.pistol ? (h - s[1]) * 0.12 : 0, w.shape.pistol ? -0.28 : 0.1, 0.005)], material)); return o; }
/** Barrel from its seat to the muzzle; the length is a share of the free length of the standard barrel. */
function barrel(w, material, k) { const n = w.nodes, l = (n.sock_barrel[2] - n.muzzle[2]) * k, o = new THREE.Group(); o.add(mesh('housing', [turned([[0.01, 0.0135], [-l * 0.3, 0.0125], [-l * 0.32, 0.0098], [-l, 0.0092]], 0, 0, 0.004)], material), empty('sock_muzzle', 0, 0, -l), empty('muzzle', 0, 0, -l)); return o; }
const made = new Map();
export function standIn(assets, a, weapon, finish) {
  const key = `${a}|${weapon.name}`; if (!made.has(key)) made.set(key, MAKERS[a] ? MAKERS[a]({ metal: plain(assets, 'metal'), polymer: plain(assets, 'polymer'), steel: plain(assets, 'steel') }, weapon) : new THREE.Group());
  const o = made.get(key).clone(true); tint(assets, o, ['gross', 'schnell', 'leicht', 'schwer', 'kurz', 'lang'].includes(a) ? finish : 'werk'); return o;
}
export function tint(assets, root, finish) { walk(root, (o) => { const k = o.material?.userData.standIn; if (k) o.material = plain(assets, k, finish); }); }
const MARKS = { punkt: { draw: DRAW.punkt, extent: 0.005 }, schraeg: { draw: DRAW.punkt, extent: 0.005 }, ring: { draw: DRAW.ring, extent: 0.0165, gain: 4 }, prisma3: { draw: DRAW.winkel, extent: 0.045, mag: 3, size: 1024, gain: 4 }, stufe6: { draw: DRAW.strich, extent: 0.075, mag: 6, size: 1024, gain: 3 }, fern8: { draw: DRAW.strich, extent: 0.06, mag: 8, size: 1024, color: 0x000000, gain: 1, blend: THREE.NormalBlending } };
export const standInAct = (part, ctx) => (MARKS[part.id] ? createOptic(part, ctx, MARKS[part.id]) : null);
