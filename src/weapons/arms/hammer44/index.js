// Hammer 44: finished model. Sources: tools/weapons/hammer44. Nodes besides the usual ones: crane (parent of cylinder), ejector, rounds > bullets, hammer, release, std_barrel, std_muzzle (barrel nut), std_optic (filler screws).
// The lock work: the hammer falls with the shot; while the thumb pulls it back again the cylinder turns on by one chamber. It stays down when all six are fired and while the cylinder is open.
const COCKED = 0.75, STEP = Math.PI / 3, FALL = 0.018, BACK = 0.1, READY = 0.25, smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
function create(weapon, ctx) {
  const { hammer, cylinder } = weapon.parts, bullets = weapon.by.bullets ?? null; if (weapon.view !== 'first' || !hammer || !cylinder) return {}; let was = 1;
  return {
    update() {
      const m = ctx.weapons?.machine, c = m?.slots.find((s) => s.id === weapon.id); if (!c) return; const mine = m.current === c, p = m.progress, t = mine ? m.sinceShot : 9; let pull = 1;
      if (mine && m.action === 'reload') pull = p < 0.05 ? was * (1 - smooth(p / 0.05)) : smooth((p - 0.85) / 0.06); // let down first, cocked again after the cylinder is shut
      else if (mine && m.kind === 'first') pull = smooth((p - 0.8) / 0.12);
      else { const back = smooth((t - BACK) / (READY - BACK)); pull = c.ammo > 0 ? (t < FALL ? 1 - t / FALL : back) : t < FALL ? 1 - t / FALL : 0; was = pull; if (c.ammo > 0 && t < READY) cylinder.rotateZ(-STEP * back); }
      hammer.rotateX(COCKED * pull); if (bullets) bullets.visible = c.ammo > 0 || (mine && m.action === 'reload' && p > 0.4); // fired cases have no bullets
    },
  };
}
export default { model: true, third: true, sets: { main: 4096 }, create };
