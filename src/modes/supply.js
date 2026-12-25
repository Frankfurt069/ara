// Ammunition, grenades and armour between fights. Fills the reserve only: the weapon in the hand is never touched, so no animation jumps.
/** share: part of the full reserve, 0..1. extra: { grenades: number, armor: number } */
export function resupply(ctx, share = 1, { grenades = 0, armor = 0 } = {}) {
  const w = ctx.weapons, p = ctx.player;
  let given = false;
  for (const slot of w?.slots ?? []) {
    const full = slot?.stats?.reserve;
    if (!(full > 0) || !(slot.reserve < full)) continue;
    slot.reserve = Math.min(full, slot.reserve + Math.ceil(full * share)); given = true;
  }
  if (grenades && w?.grenades) for (const kind in w.grenades) {
    const full = w.data?.GRENADES?.[kind]?.count ?? 0;
    if (w.grenades[kind] < full) { w.grenades[kind] = Math.min(full, w.grenades[kind] + grenades); given = true; }
  }
  if (armor && p?.alive !== false && Number.isFinite(p?.armor)) {
    const full = p.maxArmor ?? 50;
    if (p.armor < full) { p.armor = Math.min(full, p.armor + armor); given = true; }
  }
  if (given) ctx.events.emit('mode:supply', { share });
  return given;
}
