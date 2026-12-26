// One assembled weapon: model, sockets, attachments, finish. The same class serves the first-person view, soldiers and the loadout screen.
//   const w = await buildWeapon(ctx, 'falk7', { attachments, finish, view: 'first' | 'third' | 'menu' })
//   w.root                   add it to a scene; origin at the grip, -Z forward
//   await w.equip(ids)       other attachments, at once for everything already loaded         await w.setFinish('sand')
//   w.parts.<node>           moving parts and empties, always present; rest pose in userData.rest     w.local.<node> = { pos, quat } in model space
//   w.points()               { hand_r, hand_l, muzzle, butt } in model space, for soldiers
//   w.anchor(kind)           place of a category in model space, for labels in the menu
// Nodes that depend on attachments (aim, muzzle, hand_l, butt) are moved, so reading them by name always gives the right place.
import * as THREE from 'three';
import { WEAPONS, ATTACHMENTS, CATEGORIES, TUNING } from '../data.js';
import { loadRegistry, weaponFile, partFile, arm, kit } from './registry.js';
import { dress } from './materials.js';
import { fit } from './loadout.js';
import { standInAct, tint } from './standins.js';
import { derive, derives } from './derive.js';
import { buildPlaceholder } from '../placeholder.js';
export const PARTS = ['body', 'magazine', 'bolt', 'trigger', 'sight', 'muzzle', 'ejection', 'hand_r', 'hand_l', 'aim', 'butt', 'charge', 'pump', 'cylinder', 'crane', 'hammer', 'cover', 'belt', 'safety', 'catch', 'release', 'dustcover'];
export const SOCKETS = ['optic', 'rear', 'front', 'canted', 'muzzle', 'barrel', 'under', 'side', 'mag', 'stock', 'grip'];
const ORDER = ['barrel', 'muzzle', 'stock', 'magazine', 'under', 'side', 'optic', 'canted'], CARRIED = ['aim', 'muzzle', 'hand_l', 'butt', 'sock_muzzle', 'sock_front']; // nodes an attachment may move
const m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), s1 = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Quaternion();
const keep = (o) => { o.userData.rest = { pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() }; }, home = (o) => { const r = o.userData.rest; o.position.copy(r.pos); o.quaternion.copy(r.quat); o.scale.copy(r.scale); };
export class Weapon {
  constructor(ctx, id, root, { placeholder = false, view = 'first', file = null } = {}) {
    this.ctx = ctx; this.id = id; this.root = root; this.placeholder = placeholder; this.view = view; this.file = file; this.data = WEAPONS[id]; this.equipped = []; this.finish = 'werk'; this.mounted = new Map(); this.loading = new Map(); this.parts = {}; this.sockets = {}; this.local = {}; this.sights = {}; this.job = 0; this.scoped = false; this.through = null;
    const by = {}; root.traverse((o) => { if (o.name) by[o.name] ??= o; this.#mesh(o); }); this.by = by; const at = { ...this.data.nodes, ...TUNING[id]?.nodes };
    const node = (n, parent = root) => (by[n] ??= (() => { const e = new THREE.Object3D(); e.name = n; e.position.set(...(at[n] ?? [0, 0, 0])); if (n === 'sock_side' && this.data.fit.side === 'rail') e.rotation.z = -Math.PI / 2; root.add(e); if (parent !== root) { root.updateWorldMatrix(true, true); parent.attach(e); } return e; })());
    for (const n of PARTS) this.parts[n] = node(n); for (const n of SOCKETS) this.sockets[n] = node(`sock_${n}`, n === 'mag' ? this.parts.magazine : n === 'optic' && this.data.fit.optic === 'mini' && this.data.shape.pistol && !this.data.shape.revolver ? this.parts.bolt : n === 'under' && by.pump?.children.length ? by.pump : root);
    for (const n of new Set([...PARTS.map((n) => this.parts[n]), ...CARRIED.map((n) => by[n])])) keep(n); this.base = Object.fromEntries(CARRIED.map((n) => [n, by[n].userData.rest])); this.own = view === 'third' ? null : arm(id).create?.(this, ctx); this.layout();
  }
  #mesh(o) { if (!o.isMesh) return; if (this.view === 'first') { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; } else o.castShadow = o.receiveShadow = true; }
  rest() { for (const n of PARTS) home(this.parts[n]); }
  /** Place of a node in model space on the bare weapon, whatever is mounted. */
  baseOf(n) { const o = this.by[n], p = this.base[n].pos.clone(); o.parent.updateWorldMatrix(true, false); return this.root.worldToLocal(o.parent.localToWorld(p)); }
  /** Position and rotation of any node below root in model space. */
  place(o) { this.root.updateWorldMatrix(true, true); const p = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }; m4.copy(this.root.matrixWorld).invert().multiply(o.matrixWorld).decompose(p.pos, p.quat, s1); return p; }
  // The head stays at the stock, so window sights are seen from the eye point of the weapon; a scope brings its own distance.
  #eye(p, a) { if (this.view === 'first' && Math.max(...ATTACHMENTS[a].sight.steps) === 1) p.pos.z = Math.max(p.pos.z, this.iron.pos.z); return p; }
  #move(name, from, a) { const o = this.by[name], p = this.place(from); if (name === 'aim') this.#eye(p, a); o.parent.updateWorldMatrix(true, false); m4.compose(p.pos, p.quat, s1.set(1, 1, 1)).premultiply(this.root.matrixWorld).premultiply(inv.copy(o.parent.matrixWorld).invert()).decompose(o.position, o.quaternion, o.scale); keep(o); }

  /** Shows these attachments, the factory fit when nothing was ever chosen. Already loaded ones appear at once; resolves when everything is there. */
  equip(list = this.equipped.length ? this.equipped : this.data.fitted) {
    const next = fit(this.id, list), job = ++this.job; this.equipped = next; const wanted = this.#folded() ? [...next, 'kimme'] : next, missing = wanted.filter((a) => !this.mounted.has(a)); for (const a of missing) this.#stand(a); this.layout();
    return Promise.all(missing.map((a) => this.#load(a))).then((r) => { if (job === this.job && r.some(Boolean)) this.layout(); return this; });
  }
  /** Hangs every possible stand-in on the weapon, hidden. The loadout screen of the first version switches them by name (att_<id>). */
  prepare() { for (const a of this.data.attachments) if (!this.mounted.has(a)) this.#stand(a); this.layout(); return this; }
  // Red dots leave the open sights folded down on the rail behind them.
  #folded() { return this.data.irons === 'rail' && this.equipped.some((a) => ATTACHMENTS[a].sight?.folds); }
  #stand(a) { if (!derives(this, a) && !partFile(this.id, a, this.view === 'third')) this.#put(a, new THREE.Group()); }
  #noModel(a) { return a === 'kimme' && this.data.irons === 'own'; }
  async #load(a) {
    const third = this.view === 'third', file = partFile(this.id, a, third); if (!file?.own && derives(this, a)) { this.#put(a, derive(this, a), { dir: this.file.dir, sets: this.file.sets, own: true }); return true; } if (!file || this.#noModel(a)) return false; if (this.loading.has(a)) return this.loading.get(a);
    const job = (async () => {
      try {
        const gltf = await this.ctx.assets.gltf(file.url), o = gltf.scene.clone(true); await dress(this.ctx, o, file, { id: this.id, finish: this.finish, third }); this.#put(a, o, file); return true;
      } catch (e) { console.warn(`[weapons] ${file.url}: ${e?.message ?? e}, left out for now`); this.#put(a, new THREE.Group()); setTimeout(() => { if (this.equipped.includes(a) && this.root.parent) { this.#drop(a); this.equip(this.equipped); } }, 6000); return true; } finally { this.loading.delete(a); }
    })(); this.loading.set(a, job); return job;
  }
  #put(a, content, file = null) {
    const d = ATTACHMENTS[a], cat = CATEGORIES[d.kind], g = new THREE.Group(), size = this.data.fit[d.kind], old = this.mounted.get(a); g.name = `att_${a}`; g.visible = false; if (old) this.#drop(a);
    const sizes = []; content.traverse((o) => { if (/^fit_(?!.*_mesh)/.test(o.name)) sizes.push(o); this.#mesh(o); }); const right = sizes.find((o) => o.name === `fit_${size}`) ?? (sizes.length ? sizes[0] : null); for (const o of sizes) if (o !== right) o.removeFromParent();
    // Names are unique in a glTF file, so nodes of a size end in it: aim_mini, muzzle_s.
    g.add(content); const by = {}, end = right ? right.name.slice(3) : null; g.traverse((o) => { if (o === g || !o.name) return; const n = end && o !== right && o.name.endsWith(end) ? o.name.slice(0, -end.length) : o.name; by[n] ??= o; });
    const part = { id: a, kind: d.kind, view: this.view, weapon: this, node: g, by, file, extra: [], find: (n) => by[n] ?? null }, socket = this.sockets[a === 'kimme' ? 'rear' : cat.socket]; socket.add(g); const seat = file && !file.own && kit(a).seat?.[this.id]; if (seat === null) content.clear(); else if (seat) { if (seat.pos) g.position.set(...seat.pos); if (seat.rot) g.rotation.set(...seat.rot); if (seat.scale) g.scale.set(...seat.scale); }
    if (by.front && a === 'kimme') { const f = new THREE.Group(); f.name = g.name; f.visible = false; f.add(by.front); by.front.position.set(0, 0, 0); this.sockets.front.add(f); part.extra.push(f); }
    // Names inside an attachment must not hide the nodes of the weapon.
    for (const n in by) { by[n].userData.node = n; by[n].name = `${a}:${n}`; } const make = kit(a).create; if (make && this.view !== 'third' && file) try { part.act = make(part, this.ctx); } catch (e) { console.error(`[attachment ${a}]`, e); }
    this.mounted.set(a, part); if (!file && this.view !== 'third') part.act = standInAct(part, this.ctx);
  }
  #drop(a) { const p = this.mounted.get(a); if (!p) return; p.act?.dispose?.(); p.node.removeFromParent(); for (const e of p.extra) e.removeFromParent(); this.mounted.delete(a); }

  /** Shows what is equipped, hides the parts it replaces and moves aim, muzzle and hands. */
  layout() {
    if (this.through) this.#veil(null); this.rest(); for (const n of CARRIED) { const o = this.by[n], r = this.base[n]; o.position.copy(r.pos); o.quaternion.copy(r.quat); o.scale.copy(r.scale); keep(o); }
    this.iron = this.place(this.parts.aim); this.sights = {}; const folded = this.#folded(), on = new Set(this.equipped);
    for (const [a, p] of this.mounted) { const show = on.has(a) || (a === 'kimme' && folded); p.node.visible = show; for (const e of p.extra) e.visible = show; if (a === 'kimme') { for (const n of ['flip_rear', 'flip_front']) if (p.by[n]) p.by[n].rotation.x = on.has(a) ? 0 : (n === 'flip_rear' ? 1 : -1) * Math.PI / 2; } }
    for (const kind of ORDER) {
      const a = this.equipped.find((x) => ATTACHMENTS[x].kind === kind), p = this.mounted.get(a), std = this.by[`std_${kind}`]; if (std && kind !== 'optic') std.visible = !p || (!!p.file && !!kit(a).keeps); if (!p) continue;
      for (const n of CARRIED) { const o = p.by[n]; if (!o || (n === 'aim' && kind === 'canted')) continue; this.#move(n, o, a); }
      if (kind === 'optic') { const f = this.place(this.parts.aim); f.quat.copy(UP); this.sights[a] = f; } else if (kind === 'canted' && p.by.aim) { this.sights[a] = this.#eye(this.place(p.by.aim), a); }
    }
    this.#carryMuzzle(); if (this.by.std_optic) this.by.std_optic.visible = !this.equipped.some((a) => ATTACHMENTS[a].kind === 'optic' && a !== 'kimme');
    for (const n of PARTS) this.local[n] = this.place(this.parts[n]); this.main = this.sights[this.equipped.find((a) => ATTACHMENTS[a].kind === 'optic')] ?? { pos: this.local.aim.pos.clone(), quat: new THREE.Quaternion() }; this.local.aim = { pos: this.main.pos.clone(), quat: this.main.quat.clone() };
  }
  // The factory muzzle device sits at the end of whatever barrel is mounted.
  #carryMuzzle() { const o = this.by.std_muzzle; if (!o || !this.by.std_barrel) return; o.userData.home ??= o.position.clone(); o.position.copy(o.userData.home).add(this.place(this.by.sock_muzzle).pos.sub(this.baseOf('sock_muzzle'))); }
  async setFinish(finish) {
    if (finish === this.finish) return this; this.finish = finish; const third = this.view === 'third', jobs = []; if (this.file) jobs.push(dress(this.ctx, this.root, this.file, { id: this.id, finish, third })); else tint(this.ctx.assets, this.root, finish);
    for (const p of this.mounted.values()) if (p.file?.own) jobs.push(dress(this.ctx, p.node, p.file, { id: this.id, finish, third })); else if (!p.file && ['barrel', 'magazine', 'stock'].includes(p.kind)) tint(this.ctx.assets, p.node, finish); await Promise.all(jobs); return this;
  }
  /** Lights, lasers, lenses. s = { ads 0..1, sight (entry of stats.sights), on } */
  update(dt, s) { let through = null; for (const [a, p] of this.mounted) if (p.act?.update && p.node.visible) { STATE.ads = s.ads; STATE.mag = s.sight?.mag ?? 1; STATE.active = s.sight?.id === a; STATE.on = s.on !== false; p.act.update(dt, STATE); if (p.act.inside) through = p; } this.own?.update?.(dt, s); if (through !== this.through) this.#veil(through); }
  /** While the eye is at a magnifying scope only that scope is drawn; this.scoped tells the arms to do the same. */
  #veil(part) { this.through = part; this.scoped = !!part; const only = part?.node; this.root.traverse((o) => { if (o.isMesh) o.layers.mask = only ? 0 : 1; }); only?.traverse((o) => { o.layers.mask = 1; }); }
  points() { const l = this.local; return { hand_r: l.hand_r.pos.clone(), hand_l: l.hand_l.pos.clone(), muzzle: l.muzzle.pos.clone(), butt: l.butt.pos.clone() }; }
  anchor(kind) { const a = this.equipped.find((x) => ATTACHMENTS[x].kind === kind), p = a && this.mounted.get(a); if (p && p.node.children.length) { const b = new THREE.Box3().setFromObject(p.node); if (!b.isEmpty()) return this.root.worldToLocal(b.getCenter(new THREE.Vector3())); } return this.place(this.sockets[CATEGORIES[kind]?.socket ?? 'grip']).pos; }
  dispose() { for (const a of [...this.mounted.keys()]) this.#drop(a); this.own?.dispose?.(); this.root.removeFromParent(); }
}
const STATE = { ads: 0, mag: 1, active: false, on: true };
/** Only the nodes of a weapon, without waiting: something to animate while the model is on its way. Nothing of it is ever drawn. */
export const quickWeapon = (ctx, id, view = 'first') => { const root = buildPlaceholder(WEAPONS[id], ctx.assets), solid = []; root.traverse((o) => o.isMesh && solid.push(o)); for (const o of solid) o.layers.disableAll(); return new Weapon(ctx, id, root, { placeholder: true, view }); };
export async function buildWeapon(ctx, id, { attachments, finish = 'werk', view = 'first' } = {}) {
  await loadRegistry(ctx.errors); const third = view === 'third', file = weaponFile(id, third); let w = null;
  if (file) try { const root = (await ctx.assets.gltf(file.url)).scene.clone(true); await dress(ctx, root, file, { id, finish, third }); w = new Weapon(ctx, id, root, { view, file }); w.finish = finish; } catch (e) { console.warn(`[weapons] ${file.url}: ${e?.message ?? e}, not drawn for now`); }
  w ??= quickWeapon(ctx, id, view); if (w.finish !== finish) await w.setFinish(finish); await w.equip(attachments); return w;
}
