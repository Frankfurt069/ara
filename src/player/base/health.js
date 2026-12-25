// Default health: armour takes a share, health regenerates after a pause. Replaced by ../health.js when that file exists.
import { MathUtils } from 'three';
export function create(p, ctx, { tune }) {
  let sinceHurt = 99, roll = 0;
  const fill = () => { p.health = tune.health; p.armor = tune.armor; p.alive = true; sinceHurt = 99; };
  return {
    damage(amount, fromPos, info) {
      const plate = Math.min(p.armor, amount * tune.armorShare); p.armor -= plate; p.health = Math.max(0, p.health - (amount - plate)); sinceHurt = 0; p.shake(0.25);
      ctx.events.emit('player:hurt', { amount, fromPos, info });
      if (p.health <= 0) { p.alive = false; ctx.events.emit('player:death', { info }); }
    },
    update(dt) { if (p.alive && (sinceHurt += dt) > tune.regenDelay) p.health = Math.min(tune.health, p.health + tune.regen * dt); },
    respawn: fill,
    reset() { roll = 0; },
    camera(rig, dt) { roll = p.alive ? 0 : MathUtils.damp(roll, 0.6, 9, dt); rig.roll += roll; if (!p.alive) rig.eye = 0.25; },
  };
}
