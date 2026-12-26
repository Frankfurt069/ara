// Amboss 6: finished model. Sources and travel of the moving parts: tools/weapons/amboss6/README.md. Nodes and sockets come from the GLB.
import * as THREE from 'three';
const FIRST = 3, LAST = 11, FEED = 0.055; // free rounds of the belt; seconds the belt needs for one pitch
/** Folds the open sights down when an optic is mounted, feeds the belt by one round per shot and lets it run out with the ammunition. */
function create(weapon, ctx) {
  const by = weapon.by, rounds = [], flips = [by.leaf_rear, by.leaf_front].filter(Boolean); for (let i = FIRST; i <= LAST; i++) { const o = by[`round_${i}`]; if (o) rounds.push({ i, o, pos: o.position.clone(), quat: o.quaternion.clone() }); }
  const belt = by.belt_mesh, layout = weapon.layout.bind(weapon); let moved = false, left = -1;
  weapon.layout = () => { layout(); const optic = weapon.equipped.some((a) => a !== 'kimme' && weapon.mounted.get(a)?.kind === 'optic'); for (const f of flips) f.rotation.x = optic ? Math.PI / 2 : 0; };
  const show = (n) => { if (n === left) return; left = n; for (const r of rounds) r.o.visible = r.i < n; if (belt) belt.visible = n > 0; };
  return {
    update() {
      const w = ctx.weapons; if (weapon.view !== 'first' || !w?.machine || w.current?.id !== weapon.id) return;
      show(w.ammo); const t = w.machine.sinceShot / FEED; if (!(t < 1)) { if (moved) { moved = false; for (const r of rounds) { r.o.position.copy(r.pos); r.o.quaternion.copy(r.quat); } } return; }
      moved = true; const k = THREE.MathUtils.smoothstep(t, 0, 1); for (let n = 0; n < rounds.length - 1; n++) { const a = rounds[n], b = rounds[n + 1]; a.o.position.lerpVectors(b.pos, a.pos, k); a.o.quaternion.slerpQuaternions(b.quat, a.quat, k); }
    },
    dispose() { weapon.layout = layout; },
  };
}
export default { model: true, third: true, sets: { main: 4096 }, create };
