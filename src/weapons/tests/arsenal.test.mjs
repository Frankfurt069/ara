// node --test src/weapons/tests/arsenal.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { WEAPONS, ATTACHMENTS, CATEGORIES, FINISHES, resolveStats, useSight, zoomFor } from '../data.js'; import { ALIASES } from '../attachments/catalog.js'; import { fit, repair, carried, finishOf } from '../attachments/loadout.js'; import { Machine } from '../machine.js'; import { falloff } from '../ballistics.js';
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]])), IGNORE = /^(equipped|sights|sight$|fitted|attachments|nodes|shape)/;
// -1: lower helps the player, 1: higher helps
const GOOD = [[/^(adsTime|sprintOut|reload\..*|recoil\.(pitch|yaw|ads)|spread\.(hip|ads|move|air|bloom))$/, -1], [/^(mobility|mag|reserve|falloff\..*)$/, 1]];
const machine = (list, out = {}) => { const m = new Machine({ shot() {}, empty() {}, phase() {}, switched() {}, melee() {}, thrown() {}, ...out }); m.setLoadout(list); return m; }, idle = { fire: false, firePressed: false, slot: -1, cycle: 0 }, run = (m, s, i = {}) => { for (let t = 0; t < s; t += 1 / 120) m.tick(1 / 120, { ...idle, ...i }, { sprinting: false }); };
test('ten weapons with complete data', () => {
  assert.deepEqual(Object.keys(WEAPONS), ['falk7', 'wespe9', 'brecher12', 'lanze338', 'amboss6', 'dorn45', 'keiler762', 'natter57', 'marder308', 'hammer44']); assert.equal(Object.keys(FINISHES).length, 3);
  for (const [id, w] of Object.entries(WEAPONS)) { for (const k of ['name', 'class', 'slot', 'rpm', 'damage', 'falloff', 'mag', 'big', 'fit', 'irons', 'fitted', 'view', 'nodes', 'shape']) assert.ok(w[k] !== undefined, `${id}.${k}`); for (const s of ['optic', 'rear', 'front', 'canted', 'muzzle', 'barrel', 'under', 'side', 'mag', 'stock', 'grip']) assert.equal(w.nodes[`sock_${s}`]?.length, 3, `${id} sock_${s}`); assert.ok(w.big >= w.mag); assert.deepEqual(fit(id, w.fitted), resolveStats(id, w.fitted).equipped); for (const a of w.fitted) assert.ok(w.attachments.includes(a), a); }
});
test('every attachment helps somewhere, costs something and never touches the tables', () => {
  const before = JSON.stringify(WEAPONS), used = new Set(); for (const id in WEAPONS) for (const a of WEAPONS[id].attachments) {
    used.add(a); const d = ATTACHMENTS[a]; assert.ok(d && CATEGORIES[d.kind] && d.plus && d.minus, a); if (a === 'kimme') continue; const base = Object.fromEntries(flat(resolveStats(id))), next = flat(resolveStats(id, [a])); let up = d.sight || d.set ? 1 : 0, down = d.set?.laser ? 1 : 0;
    for (const [k, v] of next) { if (IGNORE.test(k) || typeof v !== 'number' || v === base[k]) continue; const g = GOOD.find(([re]) => re.test(k)); if (g) (v - base[k]) * g[1] > 0 ? up++ : down++; } assert.ok(up, `${id} ${a} helps`); assert.ok(down, `${id} ${a} costs`);
  }
  assert.equal(used.size, Object.keys(ATTACHMENTS).length); assert.equal(Object.keys(ATTACHMENTS).length, 21); assert.equal(JSON.stringify(WEAPONS), before);
});
test('one part per kind, open sights when the rail is empty, unknown and old ids', () => {
  assert.deepEqual(resolveStats('falk7').equipped, ['kimme']); assert.deepEqual(resolveStats('falk7', ['punkt', 'ring', 'fern8', 'quatsch', 'lang']).equipped, ['punkt', 'lang']); assert.deepEqual(fit('falk7', ['schalldaempfer', 'grossmagazin']), ['kimme', 'daempfer', 'gross']); assert.deepEqual(fit('falk7'), ['punkt']); assert.deepEqual(fit('falk7', []), ['kimme']);
  assert.deepEqual(fit('falk7', { muzzle: 'bremse' }), ['kimme', 'bremse']); for (const a of Object.values(ALIASES)) assert.ok(ATTACHMENTS[a], a); assert.equal(resolveStats('falk7', ['daempfer']).suppressed, true); assert.equal(resolveStats('amboss6', ['gross']).mag, 150);
});
test('saved settings are repaired and kept', () => {
  const s = { loadout: { primary: 'gibtsnicht', secondary: 'falk7', attachments: { falk7: ['langlauf'], wespe9: [] }, finish: { falk7: 'sand', wespe9: 'gold' } } }; repair(s); assert.equal(s.loadout.primary, 'falk7'); assert.equal(s.loadout.secondary, 'dorn45'); assert.deepEqual(s.loadout.attachments.falk7, ['kimme', 'lang']); assert.deepEqual(s.loadout.attachments.lanze338, ['fern8', 'zweibein']); assert.equal(finishOf(s, 'falk7'), 'sand'); assert.equal(finishOf(s, 'wespe9'), 'werk');
  const once = JSON.stringify(s); repair(s); assert.equal(JSON.stringify(s), once); assert.deepEqual(carried(s).map((e) => e.id), ['falk7', 'dorn45']); assert.deepEqual(Object.keys(repair({}).attachments), Object.keys(WEAPONS));
});
test('sights: magnification, steps, canted sight', () => {
  assert.equal(zoomFor(1), 1); const s = resolveStats('falk7', ['stufe6', 'schraeg']); assert.deepEqual(s.sights.map((g) => [g.id, g.mag]), [['stufe6', 1], ['stufe6', 6], ['schraeg', 1]]); assert.equal(s.view.zoom, 0.8); useSight(s, 1); assert.ok(Math.abs(Math.tan((s.view.zoom * Math.PI) / 4) - 1 / 6) < 1e-9); useSight(s, 3); assert.equal(s.sight, 0); useSight(s, -1); assert.equal(s.sight, 2); assert.equal(s.sights[2].tilt, true); assert.equal(WEAPONS.falk7.view.zoom, 0.8);
  let seen = null; const m = machine([{ id: 'falk7', attachments: ['stufe6'] }, 'dorn45'], { sight: (g) => { seen = g; } }); run(m, 1.2); run(m, 0.6, { ads: true }); m.tick(1 / 120, { ...idle, ads: true, cycle: 1 }, { sprinting: false }); assert.equal(seen.mag, 6); assert.equal(m.pending, -1); run(m, 0.6); m.tick(1 / 120, { ...idle, cycle: 1 }, { sprinting: false }); assert.equal(m.action, 'lower');
});
test('refit during a match neither makes nor loses rounds', () => {
  const m = machine([{ id: 'falk7', attachments: ['gross'] }, 'dorn45']); run(m, 1.2); const c = m.current; assert.equal(c.ammo, 40); const all = c.ammo + c.reserve; m.startReload(); assert.equal(m.refit('falk7', []), true); assert.equal(m.action, 'raise' === m.action ? 'raise' : 'idle'); assert.equal(c.ammo, 31); assert.equal(c.ammo + c.reserve, all); assert.equal(m.refit('falk7', []), false); assert.equal(m.refit('wespe9', []), false);
});
test('balance: time to kill stays in a narrow band', () => {
  const ttk = (id, d) => { const s = resolveStats(id, WEAPONS[id].fitted), per = s.damage * s.pellets * falloff(s.falloff, d); return (Math.ceil(100 / per - 1e-6) - 1) * s.interval; };
  for (const id of ['falk7', 'wespe9', 'amboss6', 'keiler762', 'natter57', 'marder308']) assert.ok(ttk(id, 10) > 0.15 && ttk(id, 10) < 0.32, `${id} ${ttk(id, 10)}`); assert.ok(ttk('wespe9', 40) > ttk('falk7', 40)); assert.ok(ttk('natter57', 40) > ttk('falk7', 40)); assert.ok(ttk('marder308', 65) < ttk('keiler762', 65)); assert.ok(ttk('hammer44', 10) < 0.45);
});
