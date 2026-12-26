// Hook "reload": what the hands do with the weapon. Reloading, pump and bolt here; melee, weapon change, inspecting and armour plates in hands/melee.js.
// Movements are clips (hands/clips.js explains how they are written). Times and ammunition belong to machine.js; the marks of a clip drive the sounds.
//   weapons.hooks.reload.clips[id][kind]    kinds: tactical empty shellstart shell shellend shellendempty pump bolt
//   weapons.hooks.reload.fresh              true while the new magazine is in the hand but not counted yet: windows and belts should show full
// A weapon with its own arms/<id>/anim.js can use the same player; whatever that file leaves out (update returns false) is done here.
import * as THREE from 'three';
import { clip, clipsOf, off, at, palm, near, hold, inHand, onGun, GRIP } from './hands/clips.js';
import { createActs } from './hands/melee.js';

const MAG = hold('magazine'), add = (a, b) => a.map((x, i) => x + (b[i] ?? 0));
/** Straight out of the well: s metres along the way, with a side step and a turn. */
const along = (o, s, x = 0, turn = [0, 0, 0]) => off(o.axis[0] * s + x, o.axis[1] * s, o.axis[2] * s, ...turn);
/** Change of a box magazine. t: out, pouch (hand is at the vest), seat (new one is home); fall: the old one drops by itself. Returns the keys up to the moment the new one sits. */
function swap(o, t, fall) {
  const { out, pouch, seat } = t, P = o.pouch ?? at(-0.15, -0.5, -0.24, 28, 12, -24), rock = o.rock ?? 0, lead = seat - out, begin = t.begin ?? 0;
  const mag = [[begin, off()], [out, off()]];
  if (fall) mag.push([out + 0.001, null], [pouch, P]); else mag.push([out + lead * 0.07, along(o, 0.03, 0, [rock, 0, 0])], [out + lead * 0.17, along(o, 0.15, -0.015, [rock + 6, 0, -5])], [pouch, P]);
  mag.push([pouch + lead * 0.1, P], [seat - lead * 0.24, along(o, 0.15, -0.012, [rock + 9, 4, -7])], [seat - lead * 0.13, along(o, o.rock ? 0.028 : 0.082, 0, [rock, 0, 0])], [seat - lead * 0.045, along(o, 0.014, 0, [rock * 0.55, 0, 0])], [seat, off()]);
  const l = [[begin, GRIP]]; if (fall) l.push([out - 0.02, near([-0.1, -0.02, -0.16], [0.2, 0.1, -1], [-0.8, -0.6, 0], 'open', 0.8)], [pouch, MAG]); else l.push([out - lead * 0.06, MAG]); l.push([seat + 0.015, MAG]);
  return { mag, l };
}
/** The whole reload of a weapon with a box magazine. o.tilt: how it is held meanwhile; end(o, seat): what follows an empty one. */
function boxed(o) {
  const T = o.tilt, H = o.head ?? [-1.3, 1.1, 1.4], less = (k) => T.map((x) => x * k), t1 = { out: 0.19, pouch: 0.4, seat: 0.645, ...o.t1 }, t2 = { out: 0.13, pouch: 0.27, seat: 0.5, ...o.t2 };
  const held = (t, fall) => { const lead = t.seat - t.out; return [[t.out - 0.045, ...T], [t.out + 0.02, ...add(T, fall ? [0.006, 0.012, 0, 3, -2, -9] : [-0.004, -0.013, 0, -2, 1, -3])], [t.pouch, ...add(T, [0.008, -0.004, 0.006, 3, -2, 5])], [t.seat - lead * 0.12, ...add(T, [0, -0.006, 0, 1, 0, -2])], [t.seat, ...add(T, [0, 0.008, 0, 2.5, 0, 1])]]; };
  const gaze = (t) => [[0, 0, 0, 0], [t.out, ...H], [t.pouch, H[0] - 0.7, H[1] + 0.6, H[2]], [t.seat - 0.03, H[0], H[1] * 0.6, H[2] * 0.7]], jolts = (t) => [[t.out, -0.002, -0.008, -0.012], [t.seat, 0.0045, 0.017, 0.008]];
  const a = swap(o, t1, false), b = swap(o, t2, o.drop !== false), e = o.end(o, t2.seat, T);
  return {
    tactical: clip({
      marks: [['mag_out', t1.out], ['mag_in', t1.seat]], jolts: jolts(t1), gun: [[0, 0, 0, 0, 0, 0, 0], ...held(t1, false), [t1.seat + 0.09, ...less(0.75)], [0.92, 0.002, -0.004, 0, -1.2, 0.5, 1.5], [1, 0, 0, 0, 0, 0, 0]], head: [...gaze(t1), [0.9, 0.15, 0, -0.2], [1, 0, 0, 0]],
      parts: { magazine: [...a.mag, [1, off()]], ...o.press?.(t1.out) }, l: [...a.l, [t1.seat + 0.13, o.way ?? near([-0.075, -0.035, -0.24], [0.35, 0.15, -1], [-0.6, -0.8, 0], 'relaxed', 0.7)], [t1.seat + 0.235, GRIP], [1, GRIP]],
    }),
    empty: clip({
      marks: [['mag_out', t2.out], ['mag_in', t2.seat], ...e.marks], jolts: [...jolts(t2), ...(e.jolts ?? [])], drop: o.drop === false ? undefined : t2.out, gun: [[0, 0, 0, 0, 0, 0, 0], ...held(t2, o.drop !== false), ...e.gun, [1, 0, 0, 0, 0, 0, 0]], head: [...gaze(t2), ...e.head, [1, 0, 0, 0]],
      parts: { magazine: [...b.mag, [1, off()]], ...o.press?.(t2.out), ...e.parts }, l: [...b.l, ...e.l, [1, GRIP]], r: e.r,
    }),
  };
}
const HOME = [0.94, 0.002, -0.005, 0.001, -1.5, 0.6, 1.8], CALM = [0.93, 0.2, 0, -0.2];

// ---------------------------------------------------------------- what follows an empty magazine
/** Left thumb on the bolt catch. The bolt itself runs home in recoil.js at the mark `bolt`. */
const byCatch = (z) => (o, s, T) => {
  const press = 0.735, C = near([-0.046, 0.043, z + 0.026], [0.12, 0.35, -1], [-0.95, 0.15, 0], 'open', 0.9), D = near([-0.036, 0.047, z + 0.022], [0.16, 0.35, -1], [-0.95, 0.15, 0], 'open', 0.9);
  return { marks: [['bolt', press]], jolts: [[press, 0.002, -0.022, -0.016]], gun: [[s + 0.1, ...add(T, [0.006, 0.006, 0, -1, -3, 8])], [press - 0.02, ...add(T, [0.004, 0.006, 0, 0, -3, 10])], [press + 0.03, ...add(T, [0.01, 0.002, 0.004, -2, -4, 6])], [...HOME]], head: [[press, -0.9, 0.5, 0.6], [...CALM]], l: [[s + 0.12, C], [press - 0.025, C], [press, D], [press + 0.03, C], [0.93, GRIP]] };
};
/** A handle pulled back and let go. part, side, travel in metres; tilt while it happens. */
const byHandle = ({ part, side, travel, tilt, pull = 0.76, take = 0.66, way = 0.095, more, mark = 'bolt' }) => (o, s) => {
  const go = pull + 0.035, held = hold(part), parts = { [part]: [[0, off()], [take + 0.01, off()], [pull, off(0, 0, travel)], [go, off(0, 0, travel)], [go + 0.022, off()], [1, off()]], ...more?.(take, pull, go) }, hand = [[take, held], [go, held], [go + 0.05, near([side === 'l' ? -way : way, 0.09, 0.09], [side === 'l' ? 0.4 : -0.4, -0.1, -1], [side === 'l' ? -0.8 : 0.8, 0.6, 0], 'open', 0.8)], [0.95, GRIP]];
  const out = { marks: [[mark, go]], jolts: [[pull, -0.001, 0.012, 0.01], [go + 0.02, 0.002, -0.024, -0.012]], parts, gun: [[take, ...tilt], [pull, ...add(tilt, [0, -0.004, 0.022, 3.5, 0, 2])], [go + 0.03, ...add(tilt, [0, 0, -0.012, -2, 0, 0])], [0.965, 0, -0.004, 0, -1, 0.4, 1.2]], head: [[pull, -0.5, side === 'l' ? 0.6 : -0.5, side === 'l' ? 0.8 : -1], [...CALM]], l: side === 'l' ? hand : [[s + 0.14, GRIP]] };
  if (side === 'r') out.r = [[0, GRIP], [s + 0.04, GRIP], ...hand, [1, GRIP]]; return out;
};

// ---------------------------------------------------------------- the weapons
const RIFLE = [-0.055, 0.062, 0.012, 17, 9, -26], tap = (n, x, y, z) => (t) => ({ [n]: [[0, off()], [t - 0.03, off()], [t - 0.005, off(x, y, z)], [t + 0.04, off()], [1, off()]] });
const straight = [0, -1, 0];
const CLIPS = {
  falk7: boxed({ axis: straight, tilt: RIFLE, end: byCatch(-0.081), press: tap('release', -0.002, 0, 0) }),
  marder308: boxed({ axis: straight, tilt: [-0.055, 0.06, 0.014, 16, 9, -25], end: byCatch(-0.083), press: tap('release', -0.002, 0, 0) }),
  keiler762: boxed({ axis: [0, -0.97, -0.24], rock: 20, tilt: [-0.05, 0.06, 0.015, 16, 9, -24], drop: false, t2: { out: 0.14, pouch: 0.31, seat: 0.52 }, end: byHandle({ part: 'bolt', side: 'r', travel: 0.09, tilt: [-0.035, 0.035, 0.0, 8, 10, 22], take: 0.7, pull: 0.785 }) }),
  wespe9: null, lanze338: null, natter57: null, dorn45: null, amboss6: null, brecher12: null, hammer44: null,
};
export { CLIPS };
export function create(w, ctx) {
  const k = clipsOf(w, ctx), acts = createActs(w, ctx, k), m = w.machine;
  return {
    clips: CLIPS, player: k, acts, get fresh() { return false; },
    phases(id, kind) { return CLIPS[id]?.[kind]?.marks; },
    on(name, a, b) { if (name === 'switch' || name === 'reset') k.clear(); acts.on(name, a, b); },
    update(dt) {
      const c = m.action === 'reload' ? CLIPS[m.current.id]?.[m.stage ? 'shell' + (m.stage === 'shell' ? '' : m.stage) + (m.stage === 'end' && m.wasEmpty ? 'empty' : '') : m.kind] : m.action === 'cycle' ? CLIPS[m.current.id]?.[m.current.stats.action ?? 'bolt'] : null;
      if (c) k.play(c, m.progress, dt); else if (!acts.update(dt)) k.rest(dt);
    },
  };
}
