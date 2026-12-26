// Models of the frag grenade SG-4 and the smoke canister RG-2.  Made by tools/equipment/grenades.py; both share one texture set, so one material.
//   await loadGrenades(ctx)                       in create() or on the loading screen; afterwards everything below is there at once
//   const g = createGrenade(ctx, 'frag')          for the hand: full detail, 4 draws, lever and pin in place
//   const g = createGrenade(ctx, 'smoke', { view: 'world' })              thrown or lying: light, 1 draw, pin and lever gone.  armed: false = still secured (3 draws)
//   const l = createLever(ctx, 'frag')            the lever alone, turning about its middle: flies off after the throw
//   g.root            add it to a scene. Metres, +Y is the top, origin in the middle of the body, lever towards +Z, ring towards +X
//   g.parts           body, lever, pin, ring      Object3D, always there, pivots where the parts turn
//   g.points          hand_l, hand_r (palm on the body: -Z along the forearm, +Y out of the back of the hand), pull (middle of the ring, child of ring),
//                     fuse (top), vent, vent_base (where the smoke leaves; on frag the top and the bottom)
//   g.pull(k)         0 = pin in, 1 = pin out and hidden       g.release(k)   0 = lever pressed, 1 = open and hidden       g.reset(armed?)
//   g.size            { radius, half }: radius of the body, half its height in metres, for bouncing and rolling
// Nothing here allocates after creation. Copies share geometry and material; do not dispose them.
import * as THREE from 'three';
import { dress, plain } from '../attachments/materials.js';
const DIR = 'models/equipment/grenades/', KINDS = ['frag', 'smoke'];
export const SIZE = { frag: { radius: 0.0306, half: 0.0362 }, smoke: { radius: 0.0312, half: 0.055 } };
const PARTS = ['body', 'lever', 'pin', 'ring'], POINTS = ['hand_l', 'hand_r', 'pull', 'fuse', 'vent', 'vent_base'], X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
const books = new WeakMap(), clamp = (k) => (k < 0 ? 0 : k > 1 ? 1 : k), smooth = (k) => k * k * (3 - 2 * k);
const book = (ctx) => { let b = books.get(ctx); if (!b) books.set(ctx, (b = { first: {}, world: {}, job: null })); return b; };

/** Loads both grenades in both versions and hands their pictures to the card. Never rejects: what is missing is replaced by a plain body. */
export function loadGrenades(ctx) {
  const b = book(ctx), file = { dir: DIR, sets: { main: ctx.settings?.quality === 'ultra' ? 4096 : 2048 } }; // 2K is 6 pixels per mm, enough for the hand; 4K only for ultra
  return (b.job ??= Promise.all(['first', 'world'].flatMap((view) => KINDS.map(async (kind) => {
    const far = view === 'world', url = `${DIR}${kind}${far ? '.tp' : ''}.glb`;
    try {
      const root = (await ctx.assets.gltf(url)).scene.clone(true); await dress(ctx, root, file, { id: 'grenades', third: far });
      root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = far; o.frustumCulled = far; o.material.userData.third = true; }); // `third`: trim() keeps the pictures on the card
      b[view][kind] = root;
    } catch (e) { console.error(`[equipment] ${url}`, e); ctx.errors?.push({ name: `equipment/${kind}`, message: String(e?.message ?? e) }); }
  }))).then(() => b)); }

function standIn(ctx, kind) {
  const { radius: r, half: h } = SIZE[kind], root = new THREE.Group(), geometry = kind === 'frag' ? new THREE.SphereGeometry(r, 32, 20).scale(1, h / r, 1) : new THREE.CylinderGeometry(r, r, h * 2, 40);
  const m = new THREE.Mesh(geometry, plain(ctx.assets, 'polymer')); m.castShadow = true; root.add(m); return root;
}
class Grenade {
  constructor(ctx, kind, view, armed) {
    const b = book(ctx), root = (b[view][kind] ??= standIn(ctx, kind)).clone(true), find = (n) => root.getObjectByName(n) ?? null; this.kind = kind; this.view = view; this.armed = armed; this.size = SIZE[kind]; this.root = root; root.name = `grenade ${kind}`; this.parts = {}; this.points = {};
    for (const n of PARTS) this.parts[n] = find(n) ?? this.#empty(root, n, 0); const { half } = this.size; for (const n of POINTS) this.points[n] = find(n) ?? this.#empty(this.parts.body, n, n === 'vent_base' ? -half : n === 'vent' || n === 'fuse' ? half : 0);
    this.rest = PARTS.map((n) => ({ o: this.parts[n], pos: this.parts[n].position.clone(), quat: this.parts[n].quaternion.clone() })); this.reset();
  }
  #empty(parent, name, y) { const o = new THREE.Object3D(); o.name = name; o.position.y = y; parent.add(o); return o; }
  /** armed true: secured, with pin and lever. false: as it flies. Without a value as it was created. */
  reset(armed = this.armed) { for (const { o, pos, quat } of this.rest) { o.position.copy(pos); o.quaternion.copy(quat); o.visible = true; } this.parts.pin.visible = this.parts.lever.visible = armed; }
  /** The pin leaves its hole to the right with a slight turn; the ring lifts first. */
  pull(k) {
    k = clamp(k); const { pin, ring } = this.parts, p = this.rest[2], r = this.rest[3], out = smooth(clamp((k - 0.2) / 0.8)); pin.visible = k < 1;
    ring.quaternion.copy(r.quat).multiply(q.setFromAxisAngle(Z, 0.75 * smooth(clamp(k / 0.35)))); pin.position.copy(p.pos); pin.position.x += 0.045 * out; pin.quaternion.copy(p.quat).multiply(q.setFromAxisAngle(X, 0.5 * out));
  }
  /** The lever swings open about its hinge at the front. Continue with createLever() once it is off. */
  release(k) { k = clamp(k); const { lever } = this.parts, l = this.rest[1]; lever.visible = k < 1; lever.quaternion.copy(l.quat).multiply(q.setFromAxisAngle(X, -1.9 * k)); }
}
export const createGrenade = (ctx, kind = 'frag', { view = 'first', armed = view === 'first' } = {}) => new Grenade(ctx, KINDS.includes(kind) ? kind : 'frag', view, armed);

/** Object3D with the lever alone; its origin is the middle of the lever, its length lies along Y. */
export function createLever(ctx, kind = 'frag', view = 'world') {
  const root = new THREE.Group(), src = book(ctx)[view][kind]?.getObjectByName('lever'); root.name = `lever ${kind}`; if (!src) return root;
  const lever = src.clone(true), box = new THREE.Box3(); lever.position.set(0, 0, 0); lever.quaternion.identity(); lever.visible = true; lever.updateMatrixWorld(true); box.setFromObject(lever).getCenter(lever.position).negate(); root.add(lever); return root;
}
