// Ammunition, grenades and armour between fights. Fills the reserve only: the weapon in the hand is never touched, so no animation jumps.
// Emits mode:supply { share, ammo, grenades: { frag, smoke }, armor } with what really arrived.
const credit = new WeakMap(); // machine.grenades -> parts of a grenade that small deliveries have saved up

/**
 * share: part of the full equipment, 0..1. extra: { grenades, armor }
 * grenades: a number for every kind, or { frag, smoke }. Without it small deliveries add up: five times a fifth is one full set, each kind for itself.
 */
export function resupply(ctx, share = 1, { grenades, armor = 0 } = {}) {
  const w = ctx.weapons, p = ctx.player, came = { share, ammo: 0, grenades: { frag: 0, smoke: 0 }, armor: 0 };
  let given = false;
  for (const slot of w?.slots ?? []) {
    const full = slot?.stats?.reserve;
    if (!(full > 0) || !(slot.reserve < full)) continue;
    const before = slot.reserve; slot.reserve = Math.min(full, before + Math.ceil(full * share)); came.ammo += slot.reserve - before; given = true;
  }
  if (w?.grenades) {
    const kinds = w.data?.GRENADES ?? {}; let saved = credit.get(w.grenades);
    if (!saved) credit.set(w.grenades, (saved = {}));
    for (const kind of new Set([...Object.keys(kinds), ...Object.keys(w.grenades)])) {
      const full = kinds[kind]?.count ?? 0, have = w.grenades[kind] ?? 0;
      if (!(full > have)) { saved[kind] = 0; continue; }
      let n = grenades && typeof grenades === 'object' ? grenades[kind] ?? 0 : grenades ?? NaN;
      if (Number.isNaN(n)) { saved[kind] = (saved[kind] ?? 0) + full * share; n = Math.floor(saved[kind] + 1e-6); saved[kind] -= n; }
      n = Math.min(full - have, Math.floor(n)); if (!(n > 0)) continue;
      w.grenades[kind] = have + n; came.grenades[kind] = n; given = true;
    }
  }
  if (armor && p?.alive !== false && Number.isFinite(p?.armor)) {
    const full = p.maxArmor ?? 50;
    if (p.armor < full) { came.armor = Math.min(full, p.armor + armor) - p.armor; p.armor += came.armor; given = true; }
  }
  if (given) ctx.events.emit('mode:supply', came);
  return given;
}
