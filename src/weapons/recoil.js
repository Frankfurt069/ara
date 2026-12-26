// Hook "recoil": kick of the weapon, kick of the view, and the bolt that runs with every shot.
//   view     ctx.player.addRecoil, the only part that moves the aim. Pattern and strength come from data.js.
//   weapon   straight back into the shoulder and up, turned about the shoulder at the hip and about the eye point while aiming, so that the sight hops
//            but comes back to the point the bullets go to. A second, slow spring is the shoulder giving way during long bursts.
// Extras: w.hooks.recoil.open is true while the bolt is held back by an empty magazine; bolt travel: HEFT in hands/moves.js.
import * as THREE from 'three';
import { movesOf, Spring, turnAbout, ease } from './hands/moves.js';
const RAD = Math.PI / 180, { lerp } = THREE.MathUtils;
export function create(w, ctx) {
  const moves = movesOf(w, ctx), z = new Spring(31, 0.78), y = new Spring(30, 0.76), rx = new Spring(27, 0.74), ry = new Spring(24, 0.76), rz = new Spring(22, 0.74), give = new Spring(9, 0.95), all = [z, y, rx, ry, rz, give], pivot = new THREE.Vector3();
  let hand = 1, held = false;
  const clear = () => { for (const s of all) s.clear(); held = false; };
  return {
    get open() { return held; },
    on(name, i) {
      if (name === 'reset' || name === 'switch') { clear(); return; } if (name === 'empty') { moves.settle.rx.kick(-0.004); moves.settle.y.kick(-0.0008); return; }
      if (name === 'phase' && (i === 'bolt' || i === 'forward' || i === 'end')) held = false;
      if (name !== 'shot') return;
      const st = w.current.stats, c = st.recoil, p = c.pattern[i < c.pattern.length ? i : i % c.pattern.length], ads = w.machine.ads, k = 1 + (c.ads - 1) * ads, chance = Math.random() - 0.5;
      // The player's camera spring peaks at about 0.045 s times the angular velocity it is given.
      ctx.player?.addRecoil?.((c.pitch * p[1] * k * RAD) / 0.045, ((c.yaw * p[0] + chance * c.yaw * 0.5) * k * RAD) / 0.045);
      const { feel } = moves, pistol = feel.carry === 'pistol', force = Math.sqrt(c.pitch), quick = 1 / Math.sqrt(Math.sqrt(feel.heavy)), wild = 0.85 + Math.random() * 0.3; hand = -hand;
      z.w = 31 * quick; y.w = 30 * quick; rx.w = (pistol ? 21 : 27) * quick; rz.w = 22 * quick;
      z.kick((0.007 + 0.014 * force) * wild * (pistol ? 0.8 : 1)); rx.kick((pistol ? 0.03 + 0.055 * c.pitch : 0.008 + 0.032 * force) * wild * Math.max(0.7, p[1])); y.kick((0.0012 + 0.0022 * force) * wild);
      ry.kick(-(c.yaw * p[0] * 0.03 + chance * (0.008 + 0.014 * force))); rz.kick(hand * (0.006 + 0.013 * force) * (0.5 + Math.random() * 0.8)); give.v += (0.028 + 0.045 * force) * quick; // the shoulder
      held = feel.open && w.current.ammo === 0;
    },
    update(dt) {
      const m = w.machine, st = w.current.stats, aim = w.hooks?.ads?.amount ?? ease(m.ads), local = w.rig.model.local, { feel } = moves, mag = Math.max(1, w.sight?.mag ?? 1), still = 1 / Math.sqrt(mag), t = lerp(1, mag > 1 ? 0.5 : 0.62, aim), r = lerp(1, 0.1 * still, aim); if (m.action === 'raise' && m.kind === 'first' && feel.open) held = m.mark < m.marks.length; else if (w.current.ammo > 0) held = false; // first draw: the bolt waits behind the full magazine
      if (feel.carry === 'pistol') pivot.set(0, -0.035, 0.04); else pivot.copy(local.butt.pos).multiplyScalar(0.8); pivot.lerp(local.aim.pos, aim);
      turnAbout(w.rig.layers.recoil, pivot, 0, y.step(0, dt) * lerp(-0.6, 0.55, aim), (z.step(0, dt) + give.step(0, dt) * 0.35) * t, rx.step(0, dt) * r, ry.step(0, dt) * r, rz.step(0, dt) * lerp(1, 0.4 * still, aim));
      // Bolt: thrown back in a third of its time, pushed forward by the spring in the rest.
      if (!st.cycle && feel.bolt) { const time = Math.min(0.085, st.interval * 0.86), u = m.sinceShot / time, back = u >= 1 ? 0 : u < 0.36 ? Math.sin((u / 0.36) * Math.PI / 2) : 1 - ((u - 0.36) / 0.64) ** 1.5; w.rig.parts.bolt.position.z += feel.bolt * (held && u > 0.36 ? 0.94 : back); }
      moves.hands(dt);
    },
  };
}
