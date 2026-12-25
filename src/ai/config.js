// Numbers for the enemies. Distances in metres, times in seconds, speeds in m/s.
export const TUNING = {
  thinkInterval: 0.1,
  walk: 1.5, jog: 3.1, run: 5.1, crouchWalk: 1.7,
  acceleration: 16, turnRate: 7.5,
  radius: 0.32, standHeight: 1.8, crouchHeight: 1.2, standEye: 1.62, crouchEye: 1.02,
  pathsPerFrame: 2,
  corpseTime: 14, maxCorpses: 8,
  forgetAfter: 9, // without contact an enemy starts to search
  grenade: { min: 8, max: 27, radius: 6.5, damage: 115, fuse: 2.9, windUp: 0.55, total: 1.15, throws: 1 },
};

// What each kind of soldier carries and how close it likes to be. Weapon ids are the ones in the contract.
export const KITS = {
  rifle: { weapon: 'falk7', health: 100, near: 9, far: 26, rpm: 640, magazine: 30, burst: [3, 5], pause: [0.45, 1.0], damage: 13, falloff: [22, 55, 0.6], reload: 2.4, spread: 1 },
  rusher: { weapon: 'wespe9', health: 90, near: 4, far: 14, rpm: 820, magazine: 32, burst: [4, 8], pause: [0.35, 0.8], damage: 10, falloff: [12, 34, 0.5], reload: 2.0, spread: 1.35 },
  breacher: { weapon: 'brecher12', health: 120, near: 3, far: 10, rpm: 75, magazine: 6, burst: [1, 2], pause: [0.7, 1.2], damage: 9, pellets: 7, pelletSpread: 0.035, falloff: [7, 20, 0.25], reload: 2.9, spread: 1.2 },
  gunner: { weapon: 'amboss6', health: 130, near: 12, far: 34, rpm: 700, magazine: 80, burst: [6, 12], pause: [0.6, 1.3], damage: 11, falloff: [25, 60, 0.65], reload: 4.2, spread: 1.5 },
};

// reaction: from seeing the target to the first round; error: aim error in radians once settled; tokens: how many may fire at once.
export const DIFFICULTY = {
  rekrut: { reaction: [0.75, 1.1], error: 0.05, damage: 0.55, tokens: 2, notice: 0.7 },
  soldat: { reaction: [0.5, 0.8], error: 0.034, damage: 0.8, tokens: 3, notice: 1 },
  veteran: { reaction: [0.36, 0.58], error: 0.024, damage: 1, tokens: 4, notice: 1.3 },
  elite: { reaction: [0.26, 0.42], error: 0.017, damage: 1.2, tokens: 5, notice: 1.6 },
};
export const DEFAULT_DIFFICULTY = 'soldat';

export const pickKit = (random) => { const r = random(); return r < 0.55 ? 'rifle' : r < 0.78 ? 'rusher' : r < 0.89 ? 'breacher' : 'gunner'; };
