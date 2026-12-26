// The sample hall of the Salzwerk: every model, every thing and every material on one plain floor, under the sky and sun of the map. render.mjs --samples all|models|things|materials
import * as THREE from 'three';
import { createKit } from '/src/map/kit.js';
import { createEnvironment } from '/src/map/environment.js';
import { look } from '/src/map/maps/salzwerk/look.js';
import { bench, writing } from '/src/map/salzwerk/shapes.js';
import { models, INFO } from '/src/map/salzwerk/models.js';
import { NAMES } from '/src/map/salzwerk/materials.js';
import * as T from '/src/map/salzwerk/things.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export async function create(ctx, what) {
  const layout = { groundY: () => 0, views: {} }, root = new THREE.Group(); ctx.scene.add(root); const env = await createEnvironment(ctx, look), kit = createKit(ctx, layout); ctx = Object.assign(Object.create(ctx), { map: { ...kit, layout, look, env } });
  const b = bench(ctx, 'samples'), t = writing(ctx), objects = [], tag = (s, x, y, z, height = 0.05) => t.put(s, x, y, z, 'south', { height, style: 'paint', color: 0x101010 }); b.box('swConcrete', 0, -0.2, 0, 60, 0.2, 60);
  if (what === 'models' || what === 'all') {
    const m = models(ctx), ids = Object.keys(INFO).filter((id) => id !== 'crane').sort((p, q) => INFO[p].size[1] - INFO[q].size[1]), rows = 5, per = Math.ceil(ids.length / rows); m.put('crane', m.at(-1, 0, -11)); tag('crane', -1, 0.3, -7.6, 0.15);
    ids.forEach((id, i) => { const row = (i / per) | 0, x = (i % per) * 1.45 - (per - 1) * 0.72, z = 4 - row * 1.9, { size, origin } = INFO[id], y = origin === 'hang' ? size[1] + 0.2 : origin === 'wall' ? size[1] / 2 + 0.2 : 0; if (origin !== 'floor') b.box('swPlaster', x, 0, z - 0.2, 1, Math.max(0.6, size[1] + 0.4), 0.06); m.put(id, m.at(x, y, z + (origin === 'wall' ? -0.17 : 0.15))); tag(id, x, 0.05, z + 0.75, 0.07); }); objects.push(...await m.objects());
    layout.views.models_a = [[-4.6, 1.9, 7], [-4.2, 0.3, 0.5]]; layout.views.models_b = [[4.2, 1.9, 7], [3.8, 0.3, 0.5]]; layout.views.models_c = [[-4, 2.3, 1.2], [-3.8, 0.7, -4.5]]; layout.views.models_d = [[4, 2.3, 1.2], [3.8, 0.7, -4.5]]; layout.views.models_crane = [[0, 1.65, -1.5], [-1, 3, -11]];
  }
  if (what === 'things' || what === 'all') {
    const X = -24, at = (i, z = 0) => b.at(X + i * 1.5, 0, z), wall = (i, y) => b.at(X + i * 1.5, y, -0.95); b.box('swOffice', X + 6, 0, -1.05, 16, 2.8, 0.2);
    T.radiator(wall(0, 0.1), 12); T.gauge(wall(1, 1.5), 0.05, { at: 0.3 }); T.gauge(wall(1.2, 1.5), 0.08, { at: 0.7 }); T.wallSwitch(wall(1.5, 1.1), { up: 1.4 }); T.wallSwitch(wall(1.65, 1.1), { socket: true }); T.valve(b.at(X + 2.2, 0.6, 0), 0.08); b.cyl('swTeal', [X + 1.5, 0.6, 0], [X + 2, 0.6, 0], 0.08); b.cyl('swTeal', [X + 2.4, 0.6, 0], [X + 2.9, 0.6, 0], 0.08);
    T.filingCabinet(at(3, -0.55), { open: [2, 0.38] }); T.filingCabinet(b.at(X + 5.05, 0, -0.55), { mat: 'swGreen' }); T.swivelChair(at(4.2)); b.board('swVeneer', X + 8, 0.72, -0.4, 1.4, 0.03, 0.7); for (const s of [-1, 1]) b.board('swVeneer', X + 8 + s * 0.66, 0, -0.4, 0.03, 0.72, 0.66); T.telephone(b.at(X + 7.7, 0.75, -0.3, 0.3)); T.telephone(b.at(X + 8.3, 0.75, -0.3, -0.3), { mat: 'swOchre', off: true });
    b.board('swOak', X + 8, 1.5, -0.8, 1.6, 0.022, 0.3); T.fileRow(b.at(X + 7.25, 1.522, -0.95), 0.75); T.bookRow(b.at(X + 8.05, 1.522, -0.95), 0.7); T.tubeLight(b.at(X + 4, 2.7, -0.4), 1.26, { on: true }); b.hinge('swSteel', [X + 6, 1.4, -0.95]); T.doorHandle(b.at(X + 6.3, 1.4, -0.95));
    T.crate(b.at(X + 10, 0, -0.1, 0.1)); T.crate(b.at(X + 11.5, 0, 0, -0.2), 0.8, 0.6, 0.6, { mat: 'swCrateOld', open: 0.5 }); T.pallet(b.at(X + 11.5, 0, 1.5, 0.1)); T.cableDrum(b.at(X + 13.3, 0, 0, 0.3), 0.8, 0.9); T.bollard(b.at(X + 9.6, 0, 1.8), { rope: true }); T.ropeCoil(b.at(X + 8.4, 0, 1.7));
    b.at(X + 1, 0, 2).sheet('paintOchre', 0, 0, 0, 2.2, 1.4); b.sheet('galvanised', X + 3.6, 0, 2, 1.6, 1.4, { pitch: 0.076, deep: 0.018, round: true }); b.grating('galvanised', X + 5.7, 0.25, 2, 1.2, 1); b.cable('swRubber', [X + 0.2, 2.2, -0.9], [X + 6, 2.3, -0.9], 0.012, { sag: 0.2 }); t.put('SALZ 25 KG', X + 1, 0.8, 2.001, 'south', { height: 0.22, color: 0xe8e2d0 }); t.put('Nicht stürzen ↑', X + 10, 0.75, 0.53, 0.1, { height: 0.07 });
    layout.views.things_a = [[X + 2, 1.65, 3.4], [X + 2.4, 0.7, -1]]; layout.views.things_b = [[X + 7.4, 1.65, 2.2], [X + 7.3, 1, -1]]; layout.views.things_c = [[X + 11, 1.65, 3.8], [X + 11.2, 0.5, 0]]; layout.views.things_near = [[X + 9.75, 1.3, 1.25], [X + 9.9, 0.75, 0]]; layout.views.things_desk = [[X + 8, 1.35, 0.55], [X + 8, 0.95, -0.6]]; layout.views.things_valve = [[X + 1.95, 1.4, 0.95], [X + 1.9, 0.95, -0.6]];
  }
  if (what === 'materials' || what === 'all') {
    const all = [...NAMES.layered, ...NAMES.floors, ...NAMES.other, ...NAMES.enamel, ...NAMES.wood, ...NAMES.scans, ...NAMES.plain, 'paintTeal', 'paintOchre', 'rust', 'steel'], X = 12, floors = ['swLino', 'swParquet', 'swFloor', 'swChecker', ...NAMES.floors, 'swSalt'], per = 13; b.box('swShadow', X + 9, 0, -3.35, 24, 9, 0.1);
    all.forEach((name, i) => { const x = X + (i % per) * 1.5, y = 0.12 + ((i / per) | 0) * 1.7; if (NAMES.wood.includes(name)) for (let k = 0; k < 10; k++) b.board(name, x, y + k * 0.14, -3.2, 1.4, 0.136, 0.03); else b.box(name, x, y, -3.2, 1.4, 1.4, 0.1, { bevel: 0.01 }); b.box('swPaper', x, y - 0.11, -3.2, 1.4, 0.1, 0.1); tag(name, x, y - 0.06, -3.149, 0.085); });
    floors.forEach((name, i) => { const x = X - 0.5 + i * 2.6; b.box(name, x, -0.05, 2, 2.5, 0.08, 7, { bevel: 0 }); tag(name, x, 0.12, 5.4, 0.12); });
    layout.views.materials_a = [[X + 4.2, 1.9, 1.4], [X + 4.2, 1.8, -3]]; layout.views.materials_b = [[X + 13.8, 1.9, 1.4], [X + 13.8, 1.8, -3]]; layout.views.materials_c = [[X + 4.2, 5.4, 1.4], [X + 4.2, 5.4, -3]]; layout.views.materials_d = [[X + 13.8, 5.4, 1.4], [X + 13.8, 5.4, -3]]; layout.views.floors_a = [[X + 2.6, 1.65, 7.5], [X + 2.6, 0, 2.5]]; layout.views.floors_b = [[X + 14, 1.65, 7.5], [X + 14, 0, 2.5]];
  }
  objects.push(t.mesh('samples')); const r = b.done({ objects }); for (const [key, list] of r.batches) { const [mat, , , cast] = key.split('|'), m = new THREE.Mesh(mergeGeometries(list), kit.material(mat)); m.name = `static ${key}`; m.castShadow = cast === '1'; m.receiveShadow = true; root.add(m); } root.add(...objects);
  return { root, layout, parts: {}, sun: env.sun, sunDir: env.sunDir, spawns: { player: [] }, update() {} };
}
