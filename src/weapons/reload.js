// Hook "reload": what the hands do with the weapon. Reloading, pump and bolt here; melee, weapon change, inspecting and armour plates in hands/melee.js.
// Movements are clips (hands/clips.js explains how they are written). Times and ammunition belong to machine.js; the marks of a clip drive the sounds.
//   weapons.hooks.reload.clips[id][kind]    kinds: tactical empty shellstart shell shellend shellendempty pump bolt
//   weapons.hooks.reload.fresh              true from the time `fresh` of the clip (new magazine in the hand) until it is counted: windows and belts should show full
// A weapon with its own arms/<id>/anim.js can use the same player; whatever that file leaves out (update returns false) is done here.
import * as THREE from 'three';
import { clip, clipsOf, off, at, palm, near, hold, pinchAt, pinched, onGun, GRIP } from './hands/clips.js';
import { createActs } from './hands/melee.js';

const MAG = hold('magazine'), add = (a, b) => a.map((x, i) => x + (b[i] ?? 0));
/** Straight out of the well: s metres along the way, with a side step and a turn. */
const along = (o, s, x = 0, turn = [0, 0, 0]) => off(o.axis[0] * s + x, o.axis[1] * s, o.axis[2] * s, ...turn);
/** Change of a box magazine. t: out, pouch (hand is at the vest, just below the picture: deeper down the hand and the magazine would be gone for a third of the reload), seat (new one is home); fall: the old one drops by itself.
 *  The new one is shown beside the well, tilted, before it goes in. Returns the keys up to the moment it sits. */
function swap(o, t, fall) {
  const { out, pouch, seat } = t, P = o.paths?.pouch ?? o.pouch ?? at(-0.15, -0.29, -0.24, 28, 12, -24), rock = o.rock ?? 0, W = o.paths, reach = o.close ?? 1, lead = seat - out, begin = t.begin ?? 0;
  const mag = [[begin, off()], [out, off()]];
  if (fall) mag.push([out + 0.001, null], [pouch, P]); else mag.push([out + lead * 0.07, W?.out[0] ?? along(o, 0.03, 0, [rock, 0, 0])], [out + lead * 0.19, W?.out[1] ?? along(o, 0.15, -0.015, [rock + 6, 0, -5])], [pouch, P]);
  mag.push([pouch + lead * 0.03, P], [seat - lead * 0.43, W?.show ?? o.show ?? along(o, 0.17, -0.055, [rock + 15, 14, -20])], [seat - lead * 0.27, W?.into[0] ?? along(o, 0.13 * reach, -0.012, [rock + 9, 4, -7])], [seat - lead * 0.15, W?.into[1] ?? along(o, o.rock ? 0.028 : 0.08 * reach, 0, [rock, 0, 0])], [seat - lead * 0.05, W?.into[2] ?? along(o, 0.012, 0, [rock * 0.5, 0, 0])], [seat, off()]);
  const l = [[begin, GRIP]]; if (fall) l.push([out - 0.02, near([-0.1, -0.02, -0.16], [0.2, 0.1, -1], [-0.8, -0.6, 0], 'open', 0.8)], [pouch, MAG]); else l.push([out - lead * 0.06, MAG]); l.push([seat + 0.015, MAG]);
  return { mag, l };
}
/** The whole reload of a weapon with a box magazine. o.tilt: how it is held meanwhile; end(o, seat): what follows an empty one. */
function boxed(o) {
  const T = o.tilt, H = o.head ?? [-1.3, 1.1, 1.4], less = (k) => T.map((x) => x * k), t1 = { out: 0.19, pouch: 0.38, seat: 0.645, ...o.t1 }, t2 = { out: 0.13, pouch: 0.27, seat: 0.5, ...o.t2 };
  const held = (t, fall) => { const lead = t.seat - t.out; return [[t.out - 0.045, ...T], [t.out + 0.02, ...add(T, fall ? [0.006, 0.012, 0, 3, -2, -9] : [-0.004, -0.013, 0, -2, 1, -3])], [t.pouch, ...add(T, [0.008, -0.004, 0.006, 3, -2, 5])], [t.seat - lead * 0.12, ...add(T, [0, -0.006, 0, 1, 0, -2])], [t.seat, ...add(T, [0, 0.008, 0, 2.5, 0, 1])]]; };
  const gaze = (t) => [[0, 0, 0, 0], [t.out, ...H], [t.pouch, H[0] - 0.7, H[1] + 0.6, H[2]], [t.seat - 0.03, H[0], H[1] * 0.6, H[2] * 0.7]], jolts = (t) => [[t.out, -0.002, -0.008, -0.012], [t.seat, 0.0045, 0.017, 0.008]];
  const f = o.first, a = swap(o, t1, !!o.fall), b = swap(o, t2, o.drop !== false), e = o.end(o, t2.seat, T); if (f) b.l.splice(0, 1, ...f.l);
  return {
    tactical: clip({
      fresh: t1.pouch, marks: [['mag_out', t1.out], ['mag_in', t1.seat]], jolts: jolts(t1), drop: o.fall ? t1.out : undefined, gun: [[0, 0, 0, 0, 0, 0, 0], ...held(t1, !!o.fall), [t1.seat + 0.09, ...less(0.75)], [0.92, 0.002, -0.004, 0, -1.2, 0.5, 1.5], [1, 0, 0, 0, 0, 0, 0]], head: [...gaze(t1), [0.9, 0.15, 0, -0.2], [1, 0, 0, 0]],
      parts: { magazine: [...a.mag, [1, off()]], ...o.press?.(t1.out) }, l: [...a.l, [t1.seat + 0.13, o.way ?? near([-0.075, -0.035, -0.24], [0.35, 0.15, -1], [-0.6, -0.8, 0], 'relaxed', 0.7)], [t1.seat + 0.235, GRIP], [1, GRIP]],
    }),
    empty: clip({ fresh: t2.pouch,
      marks: [...(f?.marks ?? []), ['mag_out', t2.out], ['mag_in', t2.seat], ...e.marks], jolts: [...(f?.jolts ?? []), ...jolts(t2), ...(e.jolts ?? [])], drop: o.drop === false ? undefined : t2.out, gun: [[0, 0, 0, 0, 0, 0, 0], ...(f?.gun ?? []), ...held(t2, o.drop !== false), ...e.gun, [1, 0, 0, 0, 0, 0, 0]], head: [...gaze(t2), ...e.head, [1, 0, 0, 0]],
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

// ---------------------------------------------------------------- the others: belt, tube, cylinder
const ZERO = [0, 0, 0, 0, 0, 0, 0], REST = [1, 0, 0, 0, 0, 0, 0], STILL = [0, 0, 0, 0], KNOB = hold('charge'), TURNED = off(0, 0, 0, 0, 0, 54), BACK = off(0, 0, 0.118), VEST = palm([-0.17, -0.44, -0.2], [0.2, -0.45, -1], [-0.8, 0.6, 0], 'pinch');
const steps = (name, rows) => ({ [name]: [[0, off()], ...rows, [1, off()]] });
/** Machine gun: cover up, box off, box on, belt in, cover down. s: scale of the times, so that the empty one has room for the charging handle. */
function belt() {
  const T = [-0.075, 0.02, -0.03, 6, 12, -10], LID = hold('cover'), OPEN = off(0, 0, 0, -72), P = at(-0.22, -0.36, -0.28, 10, 10, -12), one = (f, more) => {
    const t = (x) => x * f, lid = near([-0.06, 0.19, -0.2], [0.5, -0.3, -0.8], [-0.5, 0.75, 0.2], 'open'), feed = near([-0.075, 0.115, -0.15], [0.75, -0.35, -0.6], [-0.4, 0.85, -0.1], 'pinch'), flat = near([-0.03, 0.185, -0.1], [0.45, -0.45, -0.8], [-0.35, 0.85, -0.2], 'flat'), down = near([-0.025, 0.145, -0.09], [0.45, -0.45, -0.8], [-0.35, 0.85, -0.2], 'flat');
    return clip({ fresh: t(0.42), marks: [['cover_open', t(0.13)], ['mag_out', t(0.29)], ['mag_in', t(0.56)], ['belt', t(0.71)], ['cover_close', t(0.85)], ...more.marks], jolts: [[t(0.2), 0.002, 0.01, 0.01], [t(0.29), -0.003, -0.01, -0.014], [t(0.56), 0.005, 0.016, 0.018], [t(0.85), -0.005, -0.02, 0.01], ...(more.jolts ?? [])],
      gun: [ZERO, [t(0.09), ...T.map((x) => x * 0.8)], [t(0.2), ...add(T, [0, -0.016, 0.0, 2, 0, 3])], [t(0.29), ...add(T, [0.01, 0.03, 0, 6, 0, -8])], [t(0.42), ...add(T, [0.012, 0.024, 0, 7, -2, -4])], [t(0.55), ...add(T, [0.01, 0.026, 0, 5, 0, -9])], [t(0.6), ...add(T, [0.004, 0.024, 0, 5, 0, -5])], [t(0.72), ...add(T, [0, -0.02, 0, 2, 2, 5])], [t(0.86), ...add(T, [0.01, -0.036, 0.0, -1, 0, 4])], ...more.gun, REST],
      head: [STILL, [t(0.15), -0.9, 0.8, 0.8], [t(0.3), -1.6, 1.4, 1.6], [t(0.42), -2, 2, 1.8], [t(0.56), -1.6, 1.2, 1.4], [t(0.72), -1.9, 0.5, -0.8], [t(0.86), -1.2, 0.3, 0.3], ...more.head, [1, 0, 0, 0]],
      parts: { cover: [[0, off()], [t(0.12), off()], [t(0.2), OPEN], [t(0.78), OPEN], [t(0.85), off()], [1, off()]], magazine: [[0, off()], [t(0.29), off()], [t(0.32), off(-0.012, -0.03, 0, 0, 0, 5)], [t(0.35), off(-0.05, -0.12, -0.02, 6, 6, 9)], [t(0.41), P], [t(0.43), P], [t(0.48), off(-0.075, -0.125, -0.02, 7, 8, 12)], [t(0.515), off(-0.045, -0.1, -0.015, 5, 5, 8)], [t(0.545), off(-0.008, -0.022, 0, 0, 0, 3)], [t(0.56), off()], [1, off()]],
        belt: [[0, off()], [t(0.27), off()], [t(0.285), null], [t(0.62), off(-0.045, 0.02, 0, 0, 0, 38)], [t(0.665), off(-0.018, 0.022, 0, 0, 0, 16)], [t(0.71), off()], [1, off()]], ...more.parts },
      l: [[0, GRIP], [t(0.105), LID], [t(0.15), LID], [t(0.195), near([-0.14, 0.12, -0.15], [0.5, -0.1, -0.85], [-0.75, 0.6, 0], 'open')], [t(0.275), MAG], [t(0.575), MAG], [t(0.625), add3(feed, -0.045, 0.02, 0)], [t(0.665), add3(feed, -0.018, 0.022, 0)], [t(0.71), feed], [t(0.735), feed], [t(0.765), lid], [t(0.79), flat], [t(0.85), down], [t(0.875), down], [Math.min(0.97, t(0.875) + 0.09), GRIP], [1, GRIP]], r: more.r });
  };
  return { tactical: one(1, { marks: [], gun: [[0.96, 0, -0.006, 0, -1, 0.5, 1]], head: [] }),
    empty: one(0.9, { marks: [['bolt', 0.905]], jolts: [[0.875, 0, 0.012, 0.012], [0.92, 0.001, -0.02, -0.01]], gun: [[0.83, -0.04, 0.02, 0, 4, 7, 14], [0.875, -0.04, 0.016, 0.025, 7, 7, 16], [0.915, -0.03, 0.014, 0, 4, 5, 12], [0.975, 0, -0.005, 0, -1, 0.4, 1]], head: [[0.88, -0.4, -0.5, -1]], parts: steps('charge', [[0.835, off()], [0.878, off(0, 0, 0.108)], [0.905, off(0, 0, 0.108)], [0.93, off()]]), r: [[0, GRIP], [0.755, GRIP], [0.828, KNOB], [0.925, KNOB], [0.985, GRIP], [1, GRIP]] }) };
}
const add3 = (h, x, y, z) => ({ ...h, pos: h.pos.clone().add(new THREE.Vector3(x, y, z)) });
/** Pump gun: shells one by one from below, pushed forward into the tube with the thumb. */
function tube() {
  const T = [-0.045, 0.085, 0.02, 16, 12, -58], PUMP = hold('pump'), way = [[0.5, 0.5, -0.75], [-0.75, -0.6, -0.3]], below = pinchAt([-0.03, -0.045, -0.13], ...way), port = pinchAt([-0.006, 0.006, -0.145], ...way), push = pinchAt([-0.004, 0.022, -0.185], ...way), AT = pinched(port, [0, 0, 0.018]);
  const rack = (a, b, c, d) => ({ pump: [[0, off()], [a, off()], [b, off(0, 0, 0.095)], [c, off(0, 0, 0.095)], [d, off()], [1, off()]], bolt: [[0, off()], [a, off()], [b, off(0, 0, 0.095)], [c, off(0, 0, 0.095)], [d, off()], [1, off()]], lifter: [[0, off()], [c, off()], [d, off(0, 0, 0, 9)], [1, off()]] });
  const back = [0, -0.4, 0.4, 0.5];
  return {
    pump: clip({ marks: [['pump', 0.27], ['eject', 0.36], ['forward', 0.6]], jolts: [[0.34, 0, 0.018, 0.012, 0.35], [0.61, 0.001, -0.02, -0.012, 0.35]], gun: [ZERO, [0.14, -0.004, 0.002, 0.002, 1.5, 0.5, -2], [0.36, -0.008, -0.004, 0.022, 6, 1.5, -5], [0.6, -0.006, 0, -0.008, 1, 1, 2.5], [0.8, 0, -0.001, 0.001, -0.5, 0, 0.5], REST], head: [STILL, [0.36, 0.7, 0.2, -0.7], [0.62, -0.5, 0, 0.4], [1, 0, 0, 0]], l: [[0, GRIP], [0.11, PUMP], [0.7, PUMP], [0.92, GRIP], [1, GRIP]], parts: rack(0.13, 0.34, 0.42, 0.61) }),
    shellstart: clip({ gun: [ZERO, [1, ...T]], head: [STILL, [1, -1.5, 1.2, 1.6]], l: [[0, GRIP], [0.2, near([-0.09, 0.0, -0.34], [0.3, 0.1, -1], [-0.75, -0.6, 0], 'open')], [1, VEST]] }),
    shell: clip({ marks: [['shell', 0.55]], jolts: [[0.57, 0.0022, 0.009, 0.006, 0.35]], gun: [[0, ...T], [0.42, ...add(T, [0, -0.004, 0, 0.5, 0, 1])], [0.6, ...add(T, [0, 0.005, -0.004, 2, 0, -2])], [1, ...T]], head: [[0, -1.5, 1.2, 1.6], [0.55, -1.8, 0.8, 1.3], [1, -1.5, 1.2, 1.6]],
      l: [[0, VEST], [0.32, below], [0.44, port], [0.58, push], [0.63, push], [1, VEST]], things: { shell: [[0, AT], [0.44, AT], [0.52, onGun(0, 0.036, -0.185, 3)], [0.585, onGun(0, 0.044, -0.24)], [0.59, null]] }, parts: { lifter: [[0, off()], [0.42, off()], [0.52, off(0, 0, 0, 9)], [0.6, off(0, 0, 0, 7)], [0.72, off()], [1, off()]] } }),
    shellend: clip({ gun: [[0, ...T], [0.75, 0.002, -0.006, 0, -1.5, 0.5, 2], REST], head: [[0, -1.5, 1.2, 1.6], [0.8, 0.2, 0, -0.2], [1, 0, 0, 0]], l: [[0, VEST], [0.8, GRIP], [1, GRIP]] }),
    shellendempty: clip({ marks: [['pump', 0.42], ['forward', 0.64]], jolts: [[0.46, 0, 0.018, 0.012], [0.64, 0.001, -0.022, -0.012]], gun: [[0, ...T], [0.36, -0.03, 0.03, 0, 8, 5, -8], [0.48, -0.03, 0.026, 0.024, 13, 5, -11], [0.64, -0.026, 0.026, -0.006, 6, 4, -2], [0.88, 0, -0.005, 0, -1, 0, 1], REST], head: [[0, -1.5, 1.2, 1.6], [0.48, ...back.slice(1)], [0.8, 0.2, 0, -0.2], [1, 0, 0, 0]], l: [[0, VEST], [0.32, PUMP], [0.7, PUMP], [0.88, GRIP], [1, GRIP]], parts: rack(0.35, 0.47, 0.52, 0.64) }),
  };
}
/** Revolver: cylinder out to the left, muzzle up and the rod down, six new rounds from the loader, closed with the thumb. */
function revolver() {
  const OPEN = off(0, 0, 0, 0, 0, 100), CYL = hold('cylinder'), way = [[0.35, -0.45, -0.85], [-0.55, 0.75, -0.25]], ring = [-0.0315, 0.0384], before = pinchAt([ring[0] - 0.004, ring[1] + 0.01, 0.075], ...way), into = pinchAt([...ring, -0.008], ...way), away = pinchAt([ring[0] - 0.015, ring[1] + 0.03, 0.03], ...way, 'open'), LOADER = pinched(into, [0, 0, 0.02]), one = clip({
    marks: [['open', 0.13], ['eject', 0.29], ['mag_in', 0.63], ['close', 0.82]], jolts: [[0.13, 0, 0.006, 0.02], [0.29, -0.006, -0.02, 0], [0.63, -0.004, -0.014, 0.006], [0.82, 0.002, 0.008, -0.022]],
    gun: [ZERO, [0.12, -0.045, 0.045, 0.03, 12, 8, 10], [0.2, -0.05, 0.03, 0.0, 40, 8, 6], [0.27, -0.05, -0.005, -0.02, 60, 4, 4], [0.31, -0.05, -0.022, -0.02, 57, 4, 4], [0.48, -0.06, 0.05, -0.03, 4, 14, 10], [0.63, -0.06, 0.046, -0.03, -1, 16, 12], [0.72, -0.05, 0.036, -0.01, 4, 12, 8], [0.82, -0.04, 0.03, 0.02, 9, 8, -4], [0.94, 0.002, -0.006, 0.002, -1.5, 0.5, 1.5], REST],
    head: [STILL, [0.14, -1, 0.9, 0.6], [0.28, -0.4, 1.2, 1.4], [0.48, -2.4, 1.2, 0.6], [0.64, -2.8, 1, 0.2], [0.82, -1, 0.4, 0.8], [0.94, 0.2, 0, -0.2], [1, 0, 0, 0]],
    parts: { ...steps('release', [[0.08, off()], [0.11, off(0, 0, -0.003)], [0.17, off()]]), crane: [[0, off()], [0.115, off()], [0.175, OPEN], [0.75, OPEN], [0.82, off()], [1, off()]],
      ejector: [[0, off()], [0.262, off()], [0.29, off(0, 0, 0.024)], [0.32, off(0, 0, 0.024)], [0.36, off()], [1, off()]], rounds: [[0, off()], [0.262, off()], [0.29, off(0, 0, 0.024)], [0.291, null], [0.63, off()], [1, off()]] },
    l: [[0, GRIP], [0.12, CYL], [0.31, CYL], [0.4, VEST], [0.44, VEST], [0.55, before], [0.63, into], [0.66, into], [0.69, away], [0.745, CYL], [0.825, CYL], [0.93, GRIP], [1, GRIP]],
    things: { rounds: [[0.4, LOADER], [0.63, LOADER], [0.655, null]], loader: [[0.4, LOADER], [0.63, LOADER], [0.655, onGun(...ring, -0.0285)], [0.69, onGun(ring[0], ring[1] - 0.012, -0.004, 24)], [0.74, onGun(-0.045, -0.13, 0.06, 80, 20, 30)], [0.78, onGun(-0.055, -0.34, 0.09, 150, 40, 60)], [0.79, null]] },
  });
  return { tactical: one, empty: one };
}

// ---------------------------------------------------------------- the weapons
const RIFLE = [-0.055, 0.062, 0.012, 17, 9, -26], tap = (n, x, y, z) => (t) => ({ [n]: [[0, off()], [t - 0.03, off()], [t - 0.005, off(x, y, z)], [t + 0.04, off()], [1, off()]] });
const straight = [0, -1, 0];
const CLIPS = {
  falk7: boxed({ axis: straight, tilt: RIFLE, end: byCatch(-0.081), press: tap('release', -0.002, 0, 0) }),
  marder308: boxed({ axis: straight, tilt: [-0.055, 0.06, 0.014, 16, 9, -25], end: byCatch(-0.083), press: tap('release', -0.002, 0, 0) }),
  keiler762: boxed({ axis: [0, -0.97, -0.24], rock: 20, tilt: [-0.05, 0.06, 0.015, 16, 9, -24], drop: false, t2: { out: 0.14, pouch: 0.31, seat: 0.52 }, end: byHandle({ part: 'bolt', side: 'r', travel: 0.09, tilt: [-0.045, 0.006, -0.03, 7, 9, 20], take: 0.7, pull: 0.785 }) }),
  // Pull and hook the handle first, slap it down at the end. The bolt waits behind it.
  wespe9: boxed({ axis: [0, -0.985, -0.17], tilt: [-0.05, 0.062, 0.0, 15, 6, -24], t2: { begin: 0.17, out: 0.27, pouch: 0.385, seat: 0.6 },
    first: { marks: [['bolt', 0.13]], jolts: [[0.13, -0.001, 0.012, 0.012]], gun: [[0.08, -0.03, -0.022, -0.03, 4, 5, -8], [0.135, -0.03, -0.026, -0.012, 8, 5, -4]], l: [[0, GRIP], [0.075, hold('charge')], [0.17, hold('charge')]] },
    end: () => ({ marks: [['forward', 0.8]], jolts: [[0.8, -0.004, -0.024, 0.02]], gun: [[0.71, -0.03, -0.02, -0.03, 4, 5, -8], [0.79, -0.03, -0.016, -0.03, 6, 5, -6], [0.825, -0.032, -0.032, -0.024, 1, 3, 0], HOME], head: [[0.8, -1, 0.8, 0.8], CALM],
      l: [[0.73, near([-0.075, 0.165, -0.225], [0.55, -0.25, -0.8], [-0.6, 0.75, -0.2], 'flat')], [0.765, near([-0.075, 0.17, -0.225], [0.55, -0.22, -0.8], [-0.6, 0.75, -0.2], 'flat')], [0.805, near([-0.06, 0.1, -0.225], [0.5, -0.45, -0.75], [-0.75, 0.6, -0.2], 'flat')], [0.93, GRIP]],
      parts: { charge: [[0, off()], [0.08, off()], [0.13, off(0, 0, 0.048)], [0.155, off(0, 0, 0.048, 0, 0, -30)], [0.795, off(0, 0, 0.048, 0, 0, -30)], [0.803, off(0, 0, 0.046)], [0.82, off()], [1, off()]], bolt: [[0, off()], [0.08, off()], [0.13, off(0, 0, 0.045)], [0.803, off(0, 0, 0.045)], [0.82, off()], [1, off()]] } }) }),
  // Right hand opens the bolt, left hand changes the magazine, right hand closes it on a fresh round.
  lanze338: { ...boxed({ axis: straight, tilt: [-0.05, 0.05, 0.02, 14, 8, -20], pouch: at(-0.16, -0.31, -0.24, 20, 12, -20), drop: false, t2: { begin: 0.2, out: 0.31, pouch: 0.44, seat: 0.62 },
    first: { marks: [['bolt', 0.075], ['eject', 0.125]], jolts: [[0.13, 0, 0.012, 0.012]], gun: [[0.06, -0.025, 0.02, 0.01, 6, 5, 12], [0.12, -0.058, 0.026, -0.046, 7, 5, 11], [0.155, -0.056, 0.026, -0.044, 7, 5, 10], [0.21, -0.035, 0.022, 0.005, 8, 5, 2]], l: [[0, GRIP], [0.2, GRIP]] },
    end: () => ({ marks: [['forward', 0.8]], jolts: [[0.8, 0.001, -0.02, -0.008], [0.84, -0.002, 0.004, -0.02]], gun: [[0.72, -0.056, 0.027, -0.044, 6, 5, 9], [0.755, -0.056, 0.026, -0.044, 5, 5, 10], [0.805, -0.03, 0.018, -0.02, 4, 5, 10], [0.86, -0.02, 0.01, 0, 3, 3, 7], [0.96, 0, -0.004, 0, -1, 0.4, 0.8]], head: [[0.78, -0.6, -0.4, -0.9], CALM],
      l: [[0.74, GRIP]], r: [[0, GRIP], [0.055, KNOB], [0.15, KNOB], [0.24, GRIP], [0.66, GRIP], [0.73, KNOB], [0.86, KNOB], [0.95, GRIP], [1, GRIP]],
      parts: { charge: [[0, off()], [0.058, off()], [0.088, TURNED], [0.81, TURNED], [0.845, off()], [1, off()]], bolt: [[0, off()], [0.088, off()], [0.13, BACK], [0.75, BACK], [0.805, off()], [1, off()]] } }) }),
    // The gun goes away from the eye while the bolt comes back, so that the hand on the knob stays in the picture.
    bolt: clip({ calm: 1, marks: [['bolt', 0.17], ['eject', 0.36], ['forward', 0.6]], jolts: [[0.36, 0, 0.01, 0.01, 0.3], [0.6, 0, -0.012, -0.006, 0.3], [0.7, -0.001, 0, -0.012, 0.3]], gun: [ZERO, [0.16, -0.022, 0.012, -0.012, 2, 2, 6], [0.38, -0.058, 0.026, -0.046, 5, 4, 10], [0.45, -0.058, 0.025, -0.048, 4.6, 4, 10], [0.6, -0.028, 0.012, -0.024, 1.5, 2, 8], [0.72, -0.014, 0.004, -0.004, 1, 1, 3], REST], head: [[0, 0, 0, 0], [0.38, 0.5, -0.4, -1], [0.62, -0.4, -0.2, -0.6], [1, 0, 0, 0]],
      r: [[0, GRIP], [0.14, KNOB], [0.74, KNOB], [0.94, GRIP], [1, GRIP]], parts: { charge: [[0, off()], [0.15, off()], [0.225, TURNED], [0.61, TURNED], [0.7, off()], [1, off()]], bolt: [[0, off()], [0.225, off()], [0.37, BACK], [0.44, BACK], [0.605, off()], [1, off()]] } }) },
  // The magazine lies on top: rear end up, out over the shoulder, the new one in front first and pressed down.
  natter57: boxed({ axis: [0, 0.5, 0.86], tilt: [-0.075, -0.025, -0.13, -2, 13, 12], t1: { out: 0.18, pouch: 0.345, seat: 0.645 }, t2: { out: 0.15, pouch: 0.29, seat: 0.55 }, drop: false, head: [-1.2, 0.8, -0.8], press: tap('release', 0, 0, 0.003),
    paths: { out: [off(0, 0.012, 0.01, -7), off(-0.02, 0.055, 0.085, -14, 6, 8)], pouch: at(-0.22, -0.40, -0.18, -28, 38, 24), show: off(-0.05, 0.065, 0.045, -18, 12, 14), into: [off(-0.02, 0.06, 0.07, -16, 6, 8), off(0, 0.013, 0.012, -8), off(0, 0.004, 0.001, -2.4)] },
    end: byHandle({ part: 'charge', side: 'l', travel: 0.056, tilt: [-0.035, -0.004, -0.03, 5, 8, -6], take: 0.71, pull: 0.79, more: (a, b, c) => ({ bolt: [[0, off()], [a + 0.01, off()], [b, off(0, 0, 0.042)], [c, off(0, 0, 0.042)], [c + 0.022, off()], [1, off()]] }) }) }),
  // Pistol: the old magazine always falls, the slide is let go over the top.
  dorn45: boxed({ axis: [0, -0.953, 0.303], tilt: [-0.052, 0.088, 0.022, 21, 16, -24], fall: true, pouch: at(-0.13, -0.26, -0.24, 30, 14, -20), show: off(-0.085, -0.055, -0.01, 14, 14, -22), close: 0.62, t1: { out: 0.14, pouch: 0.35, seat: 0.62 }, t2: { out: 0.13, pouch: 0.31, seat: 0.55 }, way: near([-0.075, -0.09, -0.02], [0.3, 0.3, -1], [-0.8, -0.6, 0], 'open', 0.7), press: tap('release', -0.0015, 0, 0),
    end: byHandle({ part: 'bolt', side: 'l', travel: 0.005, tilt: [-0.055, 0.01, 0.0, 5, 14, -10], take: 0.72, pull: 0.79, way: 0.075 }) }),
  amboss6: belt(), brecher12: tube(), hammer44: revolver(),
};
export { CLIPS };
/** First draw: the end of the reload of an empty weapon, from the moment the magazine (belt, shells) is in. [clip, time in it] */
const FIRST = { falk7: ['empty', 0.6], marder308: ['empty', 0.6], keiler762: ['empty', 0.6], wespe9: ['empty', 0.66], lanze338: ['empty', 0.68], natter57: ['empty', 0.63], dorn45: ['empty', 0.62], amboss6: ['empty', 0.775], brecher12: ['shellendempty', 0.26], hammer44: ['tactical', 0.75] };
const lengthOf = (st, kind) => (kind === 'shellendempty' ? st.reload.shells.endEmpty : st.reload[kind]), LEAD = 0.7; // share of the raise after which the hands begin

// ---------------------------------------------------------------- ammunition in the hand. Plain materials with one shader for all of it.
const metal = (name, color, roughness, metalness = 1) => new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
const turned = (points, n) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(-Math.PI / 2); // front towards -Z
const bodyOf = (...list) => { const g = new THREE.Group(); for (const [geometry, material] of list) { const o = new THREE.Mesh(geometry, material); o.frustumCulled = false; g.add(o); } return g; };
/** 12 gauge shell, 65 mm, folded crimp. Origin in the middle. Millimetres in the tables. */
function shellModel(small) {
  const mm = (l) => l.map(([r, y]) => [r / 1000, (y - 32) / 1000]), n = small ? 24 : 64, hull = turned(mm([[10.1, 16], [10.18, 17], [10.15, 40], [10.1, 61], [9.9, 62.6], [9.2, 63.8], [8.2, 64.3], [7.2, 63.9], [6.4, 62.6], [4, 61.6], [0, 61.2]]), n), p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y), a = Math.atan2(y, x); if (r > 1e-5 && z < -0.0288) { const fold = Math.cos(a * 6) * 0.00055 * Math.min(1, r / 0.004) * Math.min(1, Math.max(0, (0.0092 - r) / 0.002)); p.setZ(i, z - fold); } else if (r > 0.0095) { const rib = 1 + 0.008 * Math.max(0, Math.cos(a * 32)) * (small ? 0 : 1); p.setXY(i, x * rib, y * rib); } } hull.computeVertexNormals();
  const head = turned(mm([[0, 0.6], [3, 0.6], [3.1, 0.3], [3.4, 0], [9.8, 0], [10.9, 0.3], [11.15, 0.9], [11.1, 1.6], [10.7, 1.9], [10.3, 2.3], [10.28, 3], [10.32, 15], [10.45, 15.6], [10.42, 16.2], [10.1, 16.4]]), n), primer = turned(mm([[0, 0.12], [2.2, 0.14], [2.8, 0.35], [2.95, 0.7]]), n / 2);
  return bodyOf([hull, metal('shell hull', 0x8f1713, 0.42, 0)], [head, metal('shell brass', 0xc79a4c, 0.27)], [primer, metal('shell primer', 0xb7a78a, 0.3)]);
}
/** Loader with six .44 rounds, 13.9 mm around the middle, one at the top. Origin at the rear face of the cylinder: the bullets lie in front of it. */
function loaderModel(small) {
  const n = small ? 16 : 36, mm = (l) => l.map(([r, y]) => [r / 1000, y / 1000]), brass = metal('round brass', 0xc79a4c, 0.27), lead = metal('round jacket', 0xa8623c, 0.32), black = metal('loader polymer', 0x15171a, 0.55, 0), alu = metal('loader knob', 0x8d9296, 0.38), rounds = new THREE.Group();
  const cased = turned(mm([[0, -1.5], [6.2, -1.5], [6.52, -1.2], [6.52, -0.3], [6, 0.1], [5.8, 0.6], [5.8, 30.6], [5.6, 31.2]]), n), tip = turned(mm([[5.5, 31], [5.45, 33.5], [5.1, 36], [4.2, 38.4], [2.9, 39.6], [0, 39.8]]), n);
  for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + (i * Math.PI) / 3, b = bodyOf([cased, brass], [tip, lead]); b.position.set(Math.cos(a) * 0.0139, Math.sin(a) * 0.0139, 0); rounds.add(b); }
  const disc = turned(mm([[0, -11], [17, -11], [19.6, -10.4], [20.4, -9.4], [20.4, -3.6], [19.6, -2.4], [18.6, -2], [0, -2]]), n * 2), knob = turned(mm([[0, -27], [7.6, -27], [8.6, -26.2], [8.8, -25], [8.8, -14.5], [8, -13.4], [6, -12.6], [6, -11]]), n * 2), k = knob.attributes.position; if (!small) for (let i = 0; i < k.count; i++) { const x = k.getX(i), y = k.getY(i), r = Math.hypot(x, y); if (r > 0.0085) { const f = 1 + 0.03 * Math.cos(Math.atan2(y, x) * 24); k.setXY(i, x * f, y * f); } } knob.computeVertexNormals(); return { rounds, loader: bodyOf([disc, black], [knob, alu]) };
}
export function create(w, ctx) {
  const k = clipsOf(w, ctx), acts = createActs(w, ctx, k), m = w.machine, small = ctx.mobile || ctx.settings.quality === 'low'; k.thing('shell', shellModel(small)); for (const [name, o] of Object.entries(loaderModel(small))) k.thing(name, o);
  return {
    clips: CLIPS, player: k, acts, get fresh() { if (m.action !== 'reload' || m.stage || m.committed) return false; return m.progress >= (CLIPS[m.current.id]?.[m.kind]?.fresh ?? 9); },
    phases(id, kind) { return CLIPS[id]?.[kind]?.marks; },
    /** What machine.js asks for before the first raise of a life: how long it takes and when which sound is due. */
    first(id, st) {
      const f = FIRST[id], c = f && CLIPS[id]?.[f[0]]; if (!c) return null; const at = f[1], long = lengthOf(st, f[0]), lead = st.raise * LEAD, duration = lead + (1 - at) * long;
      return { duration, marks: c.marks.filter((e) => e[1] > at).map((e) => [e[0], (lead + (e[1] - at) * long) / duration]) };
    },
    on(name, a, b) { if (name === 'switch' || name === 'reset') k.clear(); acts.on(name, a, b); },
    update(dt) {
      const c = m.action === 'reload' ? CLIPS[m.current.id]?.[m.stage ? 'shell' + (m.stage === 'shell' ? '' : m.stage) + (m.stage === 'end' && m.wasEmpty ? 'empty' : '') : m.kind] : m.action === 'cycle' ? CLIPS[m.current.id]?.[m.current.stats.action ?? 'bolt'] : null;
      if (m.action === 'raise' && m.kind === 'first' && FIRST[m.current.id]) {
        const [kind, at] = FIRST[m.current.id], st = m.current.stats, t = m.t - st.raise * LEAD; if (t > 0) { k.play(CLIPS[m.current.id][kind], Math.min(1, at + t / lengthOf(st, kind)), dt, { blendIn: 0.2 }); return; }
      }
      if (c) k.play(c, m.progress, dt); else if (!acts.update(dt)) k.rest(dt);
    },
  };
}
