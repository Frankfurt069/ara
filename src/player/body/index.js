// The player's own body: legs, hips, boots and lower vest when looking down, and a full shadow with the weapon. See README.md.
import * as THREE from 'three';
import { Rig } from '../../characters/rig.js';
import { poseArms } from '../../characters/poseArms.js';
import { equip } from '../../characters/weaponProp.js';
import { lower, metres, sunOnly, shadowBody } from './shape.js';
import { matchSleeves } from './camo.js';
import { createFeet, wrap } from './feet.js';
const { clamp, lerp, damp, smoothstep, degToRad } = THREE.MathUtils, V = THREE.Vector3;

const SCALE = 0.955;            // the soldier is 1.88 m tall, the eye of the player sits at 1.66 m
const TOP = 1.42;               // upper edge of the visible vest, rest pose
const EYE = new V(0, 1.745, -0.13); // the eye in the rest pose
// Lean of the trunk per stance, radians: forward is positive. It also decides how far the hips are behind (or, in a slide, in front of) the eye.
const UP = new V(0, 1, 0);
const bare = ({ geometry: s }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', s.attributes.position); g.setIndex(s.index); g.boundingSphere = s.boundingSphere; return g; }; // own range of triangles, same data
const LEAN = { stand: 0.07, crouch: 0.6, slide: -0.5, prone: 1.22 };

export async function create(ctx, p) {
  if ((ctx.safeLevel > 1 && !ctx.mobile) || ctx.params?.has('nobody')) return null;
  const chars = ctx.characters, lib = chars?.library; if (!lib) return null;
  const kit = await lib.prepare('wache'), sun = !ctx.mobile && ctx.settings.quality !== 'low' && ctx.renderer.shadowMap.enabled, world = ctx.world;
  const parts = kit.parts.filter((x) => ['uniform', 'boots', 'gear'].includes(x.slot)).map((x) => ({ ...x, meshes: x.meshes.map((m) => metres(m, kit.rootBone)).map((m) => ({ ...m, geometry: lower(m.geometry, m.bones, TOP, x.slot === 'gear') })) }));
  for (const x of parts) if (x.slot === 'uniform') for (const m of x.meshes) try { m.material = await matchSleeves(ctx, m.material); } catch (e) { console.warn('[body] cloth', e); }
  const root = new THREE.Group(), model = new THREE.Group(); root.name = 'self'; model.scale.setScalar(SCALE); root.add(model);
  const { bones, meshes } = lib.instantiate({ ...kit, parts }, model); for (const m of meshes) { m.name = `self ${m.name}`; m.castShadow = false; m.frustumCulled = false; }
  ctx.scene.add(root); const rig = new Rig(model, bones), socket = new THREE.Group(); model.add(socket);
  // What poseArms.js and equip() expect of a soldier.
  socket.add = (o) => { const list = []; o.traverse((m) => { if (m.isMesh) list.push(m); }); for (const m of list) m.geometry = bare(m), sunOnly(m); return THREE.Group.prototype.add.call(socket, o); };
  const c = { rig, model, socket, bones, motion: { aimPitch: 0, aimYaw: 0, ready: 1, firing: false }, motionState: { kick: 0, shot: 0, flinch: 0, flinchSide: 1, reload: 0 } };
  let caster = null; if (sun) try { caster = await shadowBody(ctx, bones, model); } catch (e) { console.warn('[body] shadow', e); }

  const flat = { raycast: () => null }, feet = createFeet(p, world?.raycast ? world : flat), hipRest = rig.rest.pelvis.mp, legs = { l: rig.rest.foot_l.mp, r: rig.rest.foot_r.mp }, reach = rig.legLength * SCALE;
  const ball = { l: new V().subVectors(rig.rest.ball_l.mp, rig.rest.foot_l.mp).multiplyScalar(SCALE), r: new V().subVectors(rig.rest.ball_r.mp, rig.rest.foot_r.mp).multiplyScalar(SCALE) }, roll = new V(), q2 = new THREE.Quaternion();
  const b = { yaw: 0, cs: 1, sn: 0, width: 0.13, split: 0.1, centre: 0, free: null, pose: null, rate: 14, toe: 0 };
  let lean = LEAN.stand, back = 0.08, aim = 0, hipY = 0.9, hipZ = 0, fell = 0, sink = 0, shown = false, off = false;
  const q = new THREE.Quaternion(), qf = new THREE.Quaternion(), e = new THREE.Euler(), eye = new V(), at = new V(), t = new V(), pole = new V();

  // Free poses: target of the ankle in body axes (x right, y above the feet, z back); returns the pitch of the foot (negative: heel up).
  const POSES = {
    slide(f, o) { if (f.side > 0) { o.set(0.1, 0.01, hipZ - reach * 0.9); return 0.62; } o.set(-0.17, 0, hipZ - reach * 0.44); return 0; },
    air(f, o) { const up = clamp(p.vel.y / 5, -1, 1), run = clamp(Math.hypot(p.vel.x, p.vel.z) / 6, 0, 1); if (f.side > 0) { o.set(0.12, hipY - reach * (0.86 - 0.16 * up), hipZ - 0.1 - 0.2 * run); return -0.15; } o.set(-0.12, hipY - reach * (0.9 - 0.12 * up), hipZ + 0.08 + 0.3 * run); return -0.7; },
    mantle(f, o) { const u = p.mantle?.progress ?? 0.5, vault = p.mantle?.kind === 'vault' || p.mantle?.kind === 'over', k = Math.sin(Math.PI * clamp(f.side > 0 ? u * 1.25 : u * 1.25 - 0.25, 0, 1)); o.set(f.side * (vault ? 0.2 : 0.14), hipY - reach * (0.96 - 0.45 * k), hipZ + 0.1 - 0.36 * k); return -0.5 * (1 - k); },
    prone(f, o, s) { const w = Math.sin(s.crawl * 2 + (f.side > 0 ? 0 : Math.PI)) * clamp(Math.hypot(p.vel.x, p.vel.z), 0, 1); o.set(f.side * (0.2 + 0.05 * Math.max(0, w)), 0.02, hipZ + reach * (0.9 - 0.14 * Math.max(0, w))); return -1.25; },
  };
  ctx.events.on('player:step', () => feet.onStep()); ctx.events.on('player:land', ({ speed }) => { fell = Math.min(1, speed / 9); });
  ctx.events.on('player:respawn', () => { b.yaw = p.yaw; axes(); lean = LEAN.stand; feet.reset(b); });
  ctx.events.on('weapon:fire', () => { c.motionState.kick = 1; }); ctx.events.on('weapon:reload', ({ phase }) => { if (!phase || phase === 'start') c.motionState.reload = 2.1; });
  const axes = () => { b.cs = Math.cos(b.yaw); b.sn = Math.sin(b.yaw); };
  b.yaw = p.yaw; axes(); feet.reset(b);

  function turnBody(dt) {
    const speed = Math.hypot(p.vel.x, p.vel.z); let want = b.yaw, rate = 9; const off = wrap(p.yaw - b.yaw);
    if (b.free === 'slide' && speed > 1) { want = p.yaw + clamp(wrap(Math.atan2(-p.vel.x, -p.vel.z) - p.yaw), -1.1, 1.1); rate = 14; }
    else if (b.free) want = p.yaw;
    else if (speed > 0.6) { let d = wrap(Math.atan2(-p.vel.x, -p.vel.z) - p.yaw); if (d > 1.75) d -= Math.PI; else if (d < -1.75) d += Math.PI; want = p.yaw + clamp(d, -1.4, 1.4) * 0.55; }
    else if (Math.abs(off) > 0.62 || b.turning) { want = p.yaw; b.turning = Math.abs(off) > 0.06; rate = 7; }
    b.yaw = b.yaw + wrap(want - b.yaw) * (1 - Math.exp(-rate * dt)); const rest = wrap(p.yaw - b.yaw); if (Math.abs(rest) > 1.15) b.yaw = p.yaw - Math.sign(rest) * 1.15; axes();
  }

  function pose(dt) {
    const pitch = clamp(p.pitch, -1.45, 1.3), L = lean;
    c.motion.aimPitch = clamp(pitch, -1.2, 1.2); c.motion.aimYaw = clamp(wrap(p.yaw - b.yaw), -0.9, 0.9); c.motion.ready = damp(c.motion.ready, p.sprinting && !p.adsAmount ? 0 : 1, 9, dt);
    const pa = c.motion.aimPitch * 0.3, ya = c.motion.aimYaw, sway = feet.moving * Math.sin(feet.phase * Math.PI * 2) * lerp(0.05, 0.14, feet.run), arms = !!caster && !!c.weaponPoints;
    root.position.copy(p.pos); root.rotation.y = b.yaw; root.updateMatrixWorld(true);
    rig.reset(); // the lean is shared between hips and spine; what poseArms.js adds for the aim is taken out again, so the hips stay below the eye
    rig.turn('pelvis', -0.62 * L, sway, 0); rig.turn('spine_01', -0.2 * L, ya * 0.35 - sway, 0); rig.turn('spine_02', -0.1 * L - (arms ? pa : 0), arms ? 0.1 : ya * 0.3, 0); rig.turn('spine_03', -0.08 * L - (arms ? pa : 0), arms ? 0.12 : ya * 0.3, 0);
    rig.turn('neck_01', 0.35 * L + pitch * 0.25, 0, 0); rig.turn('head', 0.5 * L + pitch * 0.35, 0, 0);
    socket.position.set(0, 1.4, -0.3); rig.refresh();
    if (arms) try { poseArms(c, dt); } catch (err) { console.warn('[body] arms', err); c.weaponPoints = null; }
    // Hang the body below the eye: measure where the eye of this pose is and move the hips by the difference.
    rig.refresh(); const f = rig.rest.spine_03; eye.copy(EYE).sub(f.mp).applyQuaternion(q.copy(f.mq).invert()).applyMatrix4(bones.spine_03.matrixWorld);
    at.set(p.eye.x, p.eye.y, p.eye.z); at.x += Math.sin(p.yaw) * back; at.z += Math.cos(p.yaw) * back; at.y -= 0.02 + feet.moving * lerp(0.05, 0.1, feet.run); t.subVectors(at, eye).applyQuaternion(q.setFromAxisAngle(UP, -b.yaw)).divideScalar(SCALE);
    
    let low = 0; if (!b.free) for (const f of feet.feet) { // the hips sink as far as the legs need to stand on the ground
      const near = f.u < 0 ? 1 : smoothstep(f.u, 0.6, 1); if (!near) continue; const up = Math.max(0, -f.pitch), dz = Math.cos(b.yaw) * (f.pos.z - p.pos.z) + Math.sin(b.yaw) * (f.pos.x - p.pos.x) - (hipRest.z + t.z) * SCALE - Math.sin(Math.min(1, up)) * 0.05, dx = Math.cos(b.yaw) * (f.pos.x - p.pos.x) - Math.sin(b.yaw) * (f.pos.z - p.pos.z) - (hipRest.x + t.x + rig.rest[`thigh_${f.k}`].mp.x) * SCALE;
      const top = f.groundY - p.pos.y + legs[f.k].y * SCALE + Math.sin(Math.min(1.2, up)) * 0.13 + Math.sqrt(Math.max(0.04, (reach * 0.985) ** 2 - dx * dx - dz * dz)), is = (rig.rest[`thigh_${f.k}`].mp.y + t.y) * SCALE; low = Math.max(low, (is - top) * near);
    }
    sink = low > sink ? damp(sink, Math.min(low, 0.24), 60, dt) : damp(sink, low, 9, dt); t.y -= sink / SCALE;
    const y = Math.max(0.15, hipRest.y + t.y); t.y = y - hipRest.y; rig.move('pelvis', t.x, t.y, t.z); socket.position.add(t); rig.refresh();
    hipY = y * SCALE; hipZ = (hipRest.z + t.z) * SCALE; // The upper edge of the vest stays just outside the picture, however far one looks down.
    back = damp(back, 0.07 + 0.36 * Math.tan(Math.max(0, degToRad(ctx.camera.fov) / 2 - pitch - Math.PI / 2 + 0.03)), 12, dt);
  }
    function poseFeet() {
    q.setFromAxisAngle(UP, b.yaw);
    for (const f of feet.feet) {
      const rest = legs[f.k], s = f.side, up = Math.max(0, -f.pitch);
      t.set(f.pos.x, f.groundY + f.lift + rest.y * SCALE, f.pos.z);
      if (up > 0 && b.free !== 'prone') { // the foot rolls over its ball, which stays where it is
        roll.copy(ball[f.k]); t.add(roll.applyQuaternion(q2.setFromEuler(e.set(0, f.yaw, 0)))); roll.copy(ball[f.k]).applyQuaternion(q2.setFromEuler(e.set(f.pitch, f.yaw, 0, 'YXZ'))); t.sub(roll);
      }
      if (b.free === 'prone') pole.set(s * 0.6, -0.5, -0.5); else if (b.free === 'slide') pole.set(s * 0.18, 1, -0.45); else pole.set(s * (0.1 + 0.25 * clamp(lean, 0, 0.6)), 0.12, -1); pole.applyQuaternion(q);
      rig.ik(`thigh_${f.k}`, `calf_${f.k}`, `foot_${f.k}`, t, pole);
      qf.setFromEuler(e.set(f.pitch, f.yaw, 0, 'YXZ')).multiply(rig.rest[`foot_${f.k}`].mq); rig.setWorldQuat(`foot_${f.k}`, qf); if (up > 0) rig.turn(`ball_${f.k}`, Math.min(0.8, up * 0.9), 0, 0); 
    }
  }
  // Shadow of the weapon in the hand, from the light model the soldiers carry.
  function arm() {
    const id = ctx.weapons?.current?.id ?? ctx.weapons?.current; if (typeof id === 'string' && id !== c.weaponId) equip(ctx, c, id);
  }

  function update(dt) {
    if (off) return; const on = (ctx.state === 'playing' || ctx.state === 'paused' || ctx.state === 'over') && !ctx.debug?.pinned && !ctx.spectating;
    root.visible = on; if (!on || ctx.state === 'paused' || !(dt > 0)) return;
    try {
      b.free = p.mantling ? 'mantle' : p.stance === 'slide' ? 'slide' : p.stance === 'prone' ? 'prone' : p.grounded ? null : 'air'; b.pose = POSES[b.free] ?? null; b.rate = b.free === 'air' ? 10 : 15; turnBody(dt);
      const crouch = p.stance === 'crouch', run = feet.run, want = b.free === 'mantle' ? 0.35 : b.free === 'air' ? 0.12 : p.stance === 'stand' ? LEAN.stand + (0.07 * feet.moving + 0.13 * run) * (p.vel.x * b.sn + p.vel.z * b.cs > 0 ? -0.5 : 1) + 0.25 * fell : LEAN[p.stance] ?? 0.1;
      fell = damp(fell, 0, 7, dt); lean = damp(lean, want, b.free === 'prone' || lean > 0.8 ? 7 : 12, dt);
      b.width = crouch ? 0.17 : 0.125; b.split = crouch ? 0.24 : 0.09; b.centre = lerp(crouch ? hipZ * 0.55 : hipZ * 0.3 - 0.04, hipZ * 0.9 - 0.02, feet.moving); b.heel = p.vel.x * b.sn + p.vel.z * b.cs > 0.5 ? 0.35 : 1; // the feet carry the hips, not the eye b.toe = crouch ? -0.55 : 0;
      feet.update(dt, b);
      // Only drawn when it can be in the picture: the lower edge of the view has to reach the legs.
      const edge = degToRad(ctx.camera.fov) / 2 - p.pitch, see = p.alive !== false && (b.free === 'slide' ? edge > 0.3 : edge > (p.stance === 'stand' && !b.free ? 0.85 : 0.68)); shown = see;
      for (const m of meshes) m.visible = see; if (caster) { arm(); if (socket.visible !== !ctx.weapons?.hidden) socket.visible = !ctx.weapons?.hidden; }
      if (see || caster) { pose(dt); poseFeet(); }
    } catch (err) { off = true; root.visible = false; console.error('[player body]', err); ctx.errors?.push({ name: 'player/body', message: String(err?.stack || err) }); }
  }
  return { root, rig, feet, meshes, body: b, socket, get visible() { return shown; }, get shadow() { return caster; }, update };
}
