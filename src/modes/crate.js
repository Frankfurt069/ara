// The supply crate of "Schichtdienst": one per shift, somewhere near the player, marked in the picture (hud.marks). It waits until somebody opens it.
import * as THREE from 'three';

const URL = 'models/equipment/supply/crate.glb', REACH = 2.1, NEAR = 7, FAR = 20, OPEN = -1.95, HINGE = [0, 0.405, -0.235];
const spot = new THREE.Vector3(), probe = new THREE.Vector3(), eye = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

export function createCrate(match) {
  const { ctx } = match, { world } = ctx, group = new THREE.Group(), lid = new THREE.Group(), mark = { pos: new THREE.Vector3(), label: 'Nachschub', kind: 'supply', on: false };
  let ready = false, load = null, state = 'none', turn = 0, gone = 0;
  group.name = 'supply crate'; group.visible = false; lid.position.set(...HINGE); group.add(lid); ctx.scene?.add(group); match.hud.marks = [mark];
  ctx.assets?.gltf?.(URL)?.then((gltf) => {
    if (match.closed) return; const copy = gltf.scene.clone(true); copy.updateMatrixWorld(true);
    for (const node of [...copy.children]) { const name = node.name, own = name === 'lid' || name === 'latch'; if (own) { node.position.sub(lid.position); lid.add(node); } else group.add(node); if (name === 'load') { load = node; load.position.set(-0.22, 0.13, 0.02); const second = load.clone(); second.position.x = 0.12; second.rotation.y += 0.12; group.add(second); } }
    group.traverse((o) => { if (o.isMesh) { if (/kiste/.test(o.material.name)) o.material.color.setRGB(0.5, 0.62, 0.42); o.castShadow = !ctx.mobile; o.receiveShadow = true; } }); ready = true;
  }, () => {});

  /** Level, free all round, on the way of the player and at first out of his sight, so that nothing appears in front of his eyes. */
  function place() {
    const nav = world?.nav, p = ctx.player; if (!nav?.nearest || !p?.pos) return false; let best = null, score = -Infinity;
    eye.set(p.pos.x, p.pos.y + 1.6, p.pos.z); const look = { x: -Math.sin(p.yaw ?? 0), z: -Math.cos(p.yaw ?? 0) };
    for (let i = 0; i < 70 && !(i > 26 && best); i++) { const tight = i > 26; // narrow maps: less room is fine then
      const a = match.random() * Math.PI * 2, r = NEAR + (FAR - NEAR) * match.random() * (tight ? 1.4 : 1); probe.set(p.pos.x + Math.cos(a) * r, p.pos.y, p.pos.z + Math.sin(a) * r);
      const at = nav.nearest(probe, 1.2); if (!at || Math.hypot(at.x - p.pos.x, at.z - p.pos.z) < NEAR - 1) continue; spot.copy(at);
      let room = 0; for (let k = 0; k < 8; k++) { probe.set(spot.x + Math.cos(k * 0.785) * 0.8, spot.y, spot.z + Math.sin(k * 0.785) * 0.8); if (nav.isFree?.(probe) !== false) room++; } if (room < (tight ? 5 : 8)) continue;
      const way = nav.findPath?.(p.pos, spot); if (way && !way.length) continue; let length = 0, last = p.pos; for (const w of way ?? [spot]) { length += last.distanceTo(w); last = w; } if (length > (tight ? 50 : 34)) continue;
      const seen = (look.x * (spot.x - p.pos.x) + look.z * (spot.z - p.pos.z)) / r > 0.35 && match.spawns.sees(p.pos, spot), s = -length * 0.5 - (seen ? 14 : 0) + match.random() * 5; if (s > score) { score = s; best = spot.clone(); }
    }
    if (!best) return false; probe.copy(best); probe.y += 1; const floor = world.raycast?.(probe, DOWN, 2.5); if (floor?.point) best.y = floor.point.y;
    group.position.copy(best); group.rotation.y = Math.floor(match.random() * 4) * (Math.PI / 2) + (match.random() - 0.5) * 0.5; return true;
  }
  const close = () => { const p = ctx.player; return state === 'full' && p?.alive !== false && Math.abs(p.pos.y - group.position.y) < 1.4 && Math.hypot(p.pos.x - group.position.x, p.pos.z - group.position.z) < REACH; };

  return {
    group, get state() { return state; }, get near() { return close(); },
    /** A fresh crate for the next shift; an unused one stays where it is. -> true when there is a new one */
    bring() { if (state === 'full') return false; if (!place()) return false; state = 'full'; turn = 0; lid.rotation.x = 0; group.visible = true; mark.on = true; mark.pos.copy(group.position); mark.pos.y += 1.05; return true; },
    /** Everything is filled up, the player is patched up. */
    open() {
      if (!close()) return false; state = 'open'; mark.on = false; gone = match.time + 14; const p = ctx.player;
      match.resupply(1, { grenades: 9, armor: 999 }); if (Number.isFinite(p.health)) p.health = Math.max(p.health, p.maxHealth ?? 100);
      ctx.audio?.play?.('impact.wood', { pos: group.position.clone(), volume: 0.8 }); ctx.audio?.play?.('impact.metal', { pos: group.position.clone(), volume: 0.35, delay: 0.18 });
      ctx.events.emit('mode:crate', { pos: group.position }); return true;
    },
    update(dt) {
      if (state === 'full') mark.on = !close();
      if (state !== 'open') return; if (turn < 1) { turn = Math.min(1, turn + dt * 2.6); lid.rotation.x = OPEN * (1 - (1 - turn) ** 3); }
      if (match.time > gone && !match.spawns.sees(ctx.player.pos, group.position)) { state = 'none'; group.visible = false; }
    },
    remove() { group.removeFromParent(); match.hud.marks = null; }, get ready() { return ready; },
  };
}
