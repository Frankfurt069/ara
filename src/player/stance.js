// Stand, crouch, prone and the hand-over to the slide; keeps the capsule height legal under low ceilings.
import { Vector3 } from 'three';
const UP = new Vector3(0, 1, 0);
export function createStance(p, { tune, world, intent }, parts) {
  const probe = new Vector3();
  const fits = (stance) => { const h = tune.heights[stance]; return h <= p.height || !world.raycast(probe.set(p.pos.x, p.pos.y + p.height - 0.1, p.pos.z), UP, h - p.height + 0.12); };
  // Applies p.stance to the capsule. Without headroom the body takes the highest stance that fits.
  function fit() {
    if (p.height === tune.heights[p.stance]) return;
    if (p.stance === 'stand' && !fits('stand')) p.stance = 'crouch';
    if (p.stance === 'crouch' && !fits('crouch')) p.stance = 'prone';
    p.height = tune.heights[p.stance] ?? tune.heights.stand;
  }
  return {
    fit,
    standUp() { p.stance = 'stand'; fit(); return p.stance === 'stand'; },
    update() {
      if (intent.crouchPressed) {
        if (p.stance === 'slide') { parts.slide.cancel('crouch'); if (p.stance === 'slide') p.stance = 'stand'; }
        else if (!parts.slide.tryStart()) p.stance = p.stance === 'crouch' ? 'stand' : 'crouch';
      } else if (intent.pronePressed && p.stance !== 'slide' && (p.grounded || p.stance === 'prone')) p.stance = p.stance === 'prone' ? 'stand' : 'prone';
      else if (intent.sprintPressed && intent.forward > 0 && (p.stance === 'crouch' || p.stance === 'prone')) p.stance = 'stand';
      fit(); p.sprinting = intent.sprint && p.stance === 'stand' && !p.mantling;
    },
  };
}
