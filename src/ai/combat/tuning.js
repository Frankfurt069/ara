// Numbers for how soldiers shoot. Seconds, metres, radians. Checked by test/combat.mjs; change a tier, run it, read the table.
//
// Tiers. damage is multiplied with the kit's. All error values are one standard deviation.
//   reaction  from seeing the target to the first round, when it was not expected; floor: never faster than this, also when it was
//   error     angle of a settled, standing soldier; grip: extra metres at any distance (nobody holds perfectly still up close)
//   walkIn    the first rounds of a contact go this many radians past the target; settle: time constant until they are on it
//   follow    how long the eye needs to pick up a change of direction: strafing, jumping and sliding throw the aim off by speed * follow
//   pause     factor on the time between bursts; reload: factor on reload time
//   pressure  damage per second from all soldiers together above which everybody shoots worse
export const TIERS = {
  rekrut: { reaction: [0.8, 1.2], floor: 0.55, damage: 0.6, error: 0.034, grip: 0.12, walkIn: 0.1, settle: 1.15, follow: 0.32, pause: 1.15, reload: 1.25, pressure: 14 },
  soldat: { reaction: [0.52, 0.82], floor: 0.36, damage: 0.92, error: 0.0195, grip: 0.075, walkIn: 0.075, settle: 0.8, follow: 0.3, pause: 0.72, reload: 1, pressure: 25 },
  veteran: { reaction: [0.4, 0.62], floor: 0.28, damage: 1, error: 0.0165, grip: 0.06, walkIn: 0.06, settle: 0.58, follow: 0.235, pause: 0.7, reload: 0.92, pressure: 36 },
  elite: { reaction: [0.3, 0.46], floor: 0.23, damage: 1.1, error: 0.0138, grip: 0.045, walkIn: 0.05, settle: 0.42, follow: 0.175, pause: 0.66, reload: 0.85, pressure: 48 },
};
export const DEFAULT_TIER = 'soldat';

// What the weapon does in their hands. climb: radians per round, up; drift: the same sideways, random; steady: how fast it comes back (1/s).
// reach: no round is fired beyond it. tap: from this distance on single aimed rounds or pairs instead of bursts.
export const HANDLING = {
  falk7: { climb: 0.0042, drift: 0.0026, steady: 6, raise: 0.3, reach: 90, tap: 34 },
  wespe9: { climb: 0.0034, drift: 0.0032, steady: 7, raise: 0.22, reach: 55, tap: 26 },
  brecher12: { climb: 0.03, drift: 0.008, steady: 4, raise: 0.28, reach: 26, tap: Infinity, shells: 0.55 }, // shells: time before the first one goes in
  amboss6: { climb: 0.0036, drift: 0.0036, steady: 4.5, raise: 0.46, reach: 90, tap: Infinity },
};

export const FIRE = {
  moving: 0.8, // extra error at 4 m/s, as a share of the settled error
  suppression: 1.3, // extra error when fully suppressed
  crouch: 0.8, // factor when kneeling still
  behind: 1.35, // factor on error and reaction when the player cannot see the shooter
  lateral: 0.036, // extra metres of error per m/s across the line of fire
  blind: 0.55, // extra metres when firing at a place instead of a person
  maxWalkIn: 1.35, // metres: far misses still pass close enough to be heard
  maxLag: 1.6,
  head: 1.3, // factor on damage
  flinch: 0.024, flinchTime: 0.36, // muzzle jump and break after a hit
  runSpeed: 4.3, // faster than this the weapon is down
  mercy: [1, 2.2], // extra error per share of pressure above the limit: for a player who stands still, for one who keeps moving
  respawnGrace: 2, // seconds in which the aim after a respawn is as bad as at the first sighting
};
