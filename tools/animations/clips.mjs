// The clip list. src: file in the source folder; way: travel direction of a loop in model space [right, forward]; speed: m/s at which the feet must not slide;
// settle: from this share of a fall on, raised feet sink to the ground; mirror: left and right swapped; reverse: played backwards, so the figure travels the other way (way names the original direction);
// closed: the source already repeats its first frame at the end. Times in seconds of the source.
export const FPS = 30;
export const LOOPS = {
  idle: { src: 'rifle-idle', still: true, closed: true },
  crouch: { src: 'crouch-idle', still: true, closed: true },
  walk_f: { src: 'rifle-walk', way: [0, 1] },
  walk_b: { src: 'walk-backwards', way: [0, -1] },
  walk_r: { src: 'strafe-left', way: [1, 0] },                                // the names are swapped in the source: this one travels to the right
  walk_l: { src: 'strafe-left', way: [1, 0], mirror: true },
  run_f: { src: 'rifle-run', way: [0, 1], speed: 3.4 },
  run_b: { src: 'rifle-run', way: [0, 1], speed: 3.0, reverse: true },
  sprint: { src: 'sprint', way: [0, 1], speed: 5.2 },
  crouch_f: { src: 'crouch-walk', way: [0, 1] },
  crouch_b: { src: 'crouch-walk', way: [0, 1], reverse: true },
};
export const SHOTS = {
  death_kneel: { src: 'death-a', from: 1.65, to: 4.1, rate: 1.35, settle: 0.7 },          // knees, then on his face: shot from behind
  death_spin: { src: 'death-b', from: 0.05, to: 2, rate: 1.1, settle: 0.5 },              // turned around by a hit on one side
  death_spin_m: { src: 'death-b', from: 0.05, to: 2, rate: 1.1, settle: 0.5, mirror: true },
  death_stagger: { src: 'death-spin-rm', from: 0.15, to: 2.9, rate: 1.4 },   // reels around half a turn, falls on his back
  death_stagger_m: { src: 'death-spin-rm', from: 0.15, to: 2.9, rate: 1.4, mirror: true },
  death_sit: { src: 'death-d', from: 0.05, to: 1.9, rate: 1.05 },            // hit in the belly, sits down, tips over
  death_sit_m: { src: 'death-d', from: 0.05, to: 1.9, rate: 1.05, mirror: true },
  throw: { src: 'grenade-throw', from: 0.25, to: 1.9, rate: 1.3, events: { release: 'hand' } },
};
// Differences to the last frame, added on top of whatever the body does.
export const ADDS = { hit_chest: { src: 'hit-chest' }, hit_head: { src: 'hit-head' } };
