// Everything the hands do besides reloading and shooting: strike, weapon change, looking at the weapon, armour plate, taking supplies. Called by ../reload.js; clips: clips.js.
//   strike   two different ones that follow each other. The blow lands at MELEE.hitAt; when it meets something the weapon stops for a moment and the head feels it
//   change   sway.js lowers and raises the weapon; here the left hand lets go in time and takes hold again
//   plate    ctx.player.vitals.plating 0..1 (player/health.js): the left hand brings a plate from the pouch and pushes it into the vest, one after the other while the key is held
//   supply   event mode:supply: a short grab to the belt with the left hand, only while the weapon rests
// acts.plate is the mesh in the hand; acts.use() starts the grab for other things (a door, a switch).
import * as THREE from 'three';
import { clip, palm, near, hold, inHand, off, GRIP } from './clips.js';
import { MELEE } from '../data.js';
import { ease } from './moves.js';
const HIT = MELEE.hitAt, REST = [1, 0, 0, 0, 0, 0, 0], ZERO = [0, 0, 0, 0, 0, 0, 0], LOOK = [0, 0, 0, 0];
const LOW = palm([-0.17, -0.44, -0.2], [0.25, -0.35, -1], [-0.8, 0.6, 0], 'relaxed'); // at the vest, out of the picture

// ---------------------------------------------------------------- strikes
/** The stock comes round from the right, straight through the middle of the picture. */
const stock = clip({
  gun: [ZERO, [0.12, 0.035, -0.012, 0.06, 9, -20, -16], [HIT, -0.13, 0.085, -0.1, 4, 104, -16], [HIT + 0.1, -0.165, 0.075, -0.085, 1, 116, -10], [0.62, -0.05, -0.05, 0.02, -6, 46, -14], [0.86, 0.002, -0.008, 0.003, -2, 3, 2], REST],
  head: [LOOK, [0.12, 0.7, -2, -1.6], [HIT + 0.03, -1.6, 3, 3.4], [0.5, -0.6, 1.4, 1.2], [0.85, 0.1, -0.1, -0.2], LOOK.with(0, 1)],
});
/** A straight thrust with the muzzle, the whole body behind it. */
const thrust = clip({
  gun: [ZERO, [0.12, 0.02, -0.004, 0.085, 2, 3, -13], [HIT, -0.062, 0.05, -0.2, 3, 5, 20], [HIT + 0.09, -0.06, 0.046, -0.19, 2, 5, 23], [0.62, -0.01, -0.024, 0.024, -4, 2, 5], [0.86, 0.001, -0.004, 0.001, -1, 0, -1], REST],
  head: [LOOK, [0.12, 0.9, -0.4, 1], [HIT + 0.03, -2.1, 0.6, -2.2], [0.55, 0.3, 0, 0.4], LOOK.with(0, 1)],
});
/** Pistols: the grip comes down from the right shoulder, the free hand covers. */
const hammer = clip({
  gun: [ZERO, [0.13, 0.055, 0.12, 0.05, 52, -14, -24], [HIT, -0.085, 0.07, -0.15, -4, 34, 34], [HIT + 0.09, -0.12, 0.01, -0.135, -20, 40, 44], [0.62, -0.02, -0.045, 0.02, -8, 10, 12], [0.86, 0, -0.006, 0.002, -1.5, 1, 1], REST],
  head: [LOOK, [0.13, 1.4, -1.2, -1.8], [HIT + 0.03, -2.4, 2.2, 3], [0.55, 0.3, 0.3, 0.6], LOOK.with(0, 1)],
  l: [[0, GRIP], [0.14, palm([-0.15, -0.16, -0.3], [0.35, 0.75, -0.6], [-0.35, 0.5, 0.8], 'open')], [0.36, palm([-0.18, -0.2, -0.25], [0.35, 0.65, -0.7], [-0.4, 0.5, 0.75], 'open')], [0.6, palm([-0.13, -0.27, -0.27], [0.35, 0.1, -1], [-0.7, 0.7, 0], 'relaxed')], [0.84, GRIP], [1, GRIP]],
});
/** Pistols: the heel of the left hand, the weapon stays back at the ribs. */
const heel = clip({
  gun: [ZERO, [0.13, 0.02, -0.02, 0.05, 6, 4, -8], [HIT, 0.045, -0.035, 0.085, 8, 14, -20], [HIT + 0.1, 0.045, -0.03, 0.08, 8, 13, -18], [0.68, 0.012, -0.012, 0.02, 1, 3, -4], REST],
  head: [LOOK, [0.13, 0.5, 1.6, 1.4], [HIT + 0.03, -1.7, -2.4, -2.6], [0.55, 0.2, -0.4, -0.5], LOOK.with(0, 1)],
  l: [[0, GRIP], [0.13, palm([-0.2, -0.2, -0.18], [0.2, 0.9, -0.3], [-0.3, 0.2, 0.9], 'open')], [HIT, palm([-0.015, -0.045, -0.47], [-0.15, 0.95, -0.2], [0, 0.2, 1], 'open')], [HIT + 0.09, palm([-0.01, -0.05, -0.465], [-0.12, 0.95, -0.25], [0, 0.2, 1], 'open')], [0.58, palm([-0.15, -0.22, -0.28], [0.3, 0.4, -0.9], [-0.6, 0.6, 0.4], 'relaxed')], [0.84, GRIP], [1, GRIP]],
});
const STRIKES = { pistol: [hammer, heel], bullpup: [thrust, stock], heavy: [thrust, stock], rifle: [stock, thrust], smg: [stock, thrust] };

// ---------------------------------------------------------------- weapon change
const lower = clip({ l: [[0, GRIP], [0.3, GRIP], [0.85, LOW], [1, LOW]], head: [LOOK, [0.5, -0.5, -0.5, -0.9], [1, -0.4, -0.3, -0.5]] });
const raise = { // the left hand meets the weapon on its way up
  long: clip({ l: [[0, LOW], [0.12, LOW], [0.42, near([-0.09, -0.07, -0.2], [0.3, 0.3, -1], [-0.7, -0.7, 0], 'open', 0.8)], [0.66, GRIP], [1, GRIP]], gun: [ZERO, [0.55, -0.004, 0.004, 0.004, 1.5, 1, -3], [0.7, 0, 0.004, -0.004, 1, 0, 2.5], REST], head: [[0, -0.4, -0.3, -0.5], [0.45, 0.45, 0.4, 0.7], LOOK.with(0, 1)] }),
  pistol: clip({ l: [[0, LOW], [0.2, LOW], [0.55, palm([-0.09, -0.2, -0.3], [0.5, 0.2, -1], [-0.7, 0.7, 0], 'open')], [0.82, GRIP], [1, GRIP]], gun: [ZERO, [0.5, 0.008, 0.004, 0.012, 3, 0, -6], [0.8, 0, 0.002, -0.006, 0, 0, 1], REST], head: [[0, -0.4, -0.3, -0.5], [0.45, 0.4, 0.3, 0.5], LOOK.with(0, 1)] }),
};

// ---------------------------------------------------------------- a look at the weapon: left side, a tug at the magazine, over to the right side
const MAG = hold('magazine'), looks = (side, mag) => clip({
  gun: [ZERO, [0.13, -0.075, 0.075, -0.03, 15, -30, -16], [0.24, -0.08, 0.08, -0.035, 18, -34, -22], [0.29, -0.08, 0.071, -0.033, 16.5, -33, -21], [0.4, -0.075, 0.082, -0.03, 14, -28, -12], [0.56, -0.05, 0.085, -0.075, 12, 62, 20], [0.74, -0.045, 0.078, -0.08, 3, 70, 30], [0.92, 0, -0.008, 0.002, -2, 3, -3], REST],
  head: [LOOK, [0.14, -0.7, 0.6, 1], [0.4, -0.5, 0.3, 0.6], [0.58, -0.7, -0.5, -1.2], [0.74, -0.8, -0.4, -1], LOOK.with(0, 1)],
  l: mag ? [[0, GRIP], [0.14, GRIP], [0.225, MAG], [0.31, MAG], [0.4, GRIP], [1, GRIP]] : undefined, parts: mag ? { magazine: [[0, off()], [0.25, off()], [0.29, off(0, -0.0016, 0)], [0.33, off()], [1, off()]] } : undefined,
}), LOOKS = [looks('l', true), looks('l', false)];

// ---------------------------------------------------------------- armour plate
const POUCH = palm([-0.2, -0.46, -0.14], [0.1, -0.75, -0.6], [-0.9, 0.2, 0.2], 'pinch'), PLATE = inHand(0.012, -0.03, -0.165, 98, 0, 4);
const plate = clip({
  gun: [ZERO, [0.16, 0.05, -0.05, 0.035, 20, -14, -20], [0.5, 0.058, -0.056, 0.04, 23, -16, -24], [0.76, 0.054, -0.058, 0.045, 21, -13, -20], [0.88, 0.05, -0.066, 0.05, 18, -12, -18], [1, 0.05, -0.052, 0.036, 20, -13, -19]],
  head: [LOOK, [0.2, -1.4, 1.8, 1.4], [0.5, -1.2, 0.6, 0.6], [0.78, -2.4, 0.2, -0.4], [0.88, -3, 0, -0.6], [1, -1, 0.6, 0.4]],
  l: [[0, GRIP], [0.19, POUCH], [0.24, POUCH], [0.46, palm([-0.09, -0.075, -0.33], [0.5, -0.72, -0.42], [-0.42, 0.25, -0.85], 'pinch')], [0.6, palm([-0.055, -0.085, -0.29], [0.3, -0.85, -0.3], [-0.3, 0.2, -0.93], 'pinch')], [0.84, palm([-0.035, -0.27, -0.22], [0.15, -0.95, -0.15], [-0.15, 0.1, -0.98], 'pinch')], [0.88, palm([-0.035, -0.255, -0.24], [0.2, -0.75, 0.3], [-0.1, 0.4, -0.9], 'flat')], [0.94, palm([-0.035, -0.31, -0.2], [0.2, -0.75, 0.3], [-0.1, 0.4, -0.9], 'flat')], [1, palm([-0.08, -0.32, -0.2], [0.2, -0.75, 0], [-0.4, 0.4, -0.8], 'relaxed')]],
  things: { plate: [[0, null], [0.2, PLATE], [0.87, null]] }, jolts: [[0.84, -0.003, -0.012, -0.004, 1.2], [0.94, -0.003, -0.01, 0.004, 1.2]],
});
const CUES = [[0.03, 'weapon.pouch', 0.9, 1], [0.4, 'weapon.lower', 0.7, 0.9], [0.68, 'weapon.mag_slide', 0.6, 0.72], [0.84, 'weapon.melee_hit', 0.32, 0.8], [0.94, 'step.gear', 0.9, 0.9]];
const grab = clip({ gun: [ZERO, [0.3, 0.012, -0.014, 0.01, 4, -3, -7], [0.7, 0.01, -0.012, 0.008, 3, -2, -6], REST], head: [LOOK, [0.35, -0.9, 0.7, 0.7], LOOK.with(0, 1)], l: [[0, GRIP], [0.4, LOW], [0.55, LOW], [0.95, GRIP], [1, GRIP]] }), GRAB = 0.85;

/** Side plate for the vest, 16 x 20 cm: a ceramic tile in sewn cloth, bent to the body, upper corners cut. Front looks to +Z, top to +Y. */
export function buildPlate(small = false) {
  const W = 0.08, H = 0.1, T = 0.0115, CUT = 0.026, RINGS = small ? 12 : 26, SIDES = small ? 48 : 128, pos = [], uv = [], idx = [], bend = 0.21;
  const edge = (c, s) => { // distance to the outline in this direction, corners slightly rounded
    const f = [Math.abs(c) / W, Math.abs(s) / H, s > 0 ? (Math.abs(c) + s) / (W + H - CUT) : (Math.abs(c) - s) / (W + H - 0.009)]; let sum = 0; for (const x of f) sum += x ** 26; return sum ** (-1 / 26); };
  for (const face of [1, -1]) {
    const base = pos.length / 3; for (let r = 0; r <= RINGS; r++) for (let a = 0; a <= SIDES; a++) {
      const k = r / RINGS, u = 1 - (1 - k) ** 1.9, t = (a / SIDES) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), d = edge(c, s) * u, x = c * d, y = s * d, in_ = (1 - u) * Math.min(W, H), lip = in_ < 0.0075 ? Math.sqrt(1 - (1 - in_ / 0.0075) ** 2) : 1; // rounded rim
      pos.push(x, y, face * T * (0.24 + 0.76 * lip) * (r === RINGS ? 0 : 1) - (x * x) / (2 * bend) + 0.0045); uv.push((x / W) * 0.49 * 0.8 + 0.5, (y / H) * 0.49 + 0.5); }
    const n = SIDES + 1; for (let r = 0; r < RINGS; r++) for (let a = 0; a < SIDES; a++) { const i = base + r * n + a, j = i + n; if (face > 0) idx.push(i, j, j + 1, i, j + 1, i + 1); else idx.push(i, j + 1, j, i, i + 1, j + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Cloth, seam, binding and label of the plate, painted once at the start. */
function cloth(S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), h = new Float32Array(S * S), k = S / 1024; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const path = (inset) => { const w = 0.392 * S - inset, t = 0.49 * S - inset, cut = 0.128 * S - inset * 0.4, m = S / 2; g.beginPath(); g.moveTo(m - w + cut, m - t); g.lineTo(m + w - cut, m - t); g.lineTo(m + w, m - t + cut); g.lineTo(m + w, m + t); g.lineTo(m - w, m + t); g.lineTo(m - w, m - t + cut); g.closePath(); };
  g.fillStyle = '#5b523d'; g.fillRect(0, 0, S, S); g.lineJoin = 'round'; g.lineWidth = 60 * k; g.strokeStyle = '#494231'; path(0); g.stroke();
  for (let i = 0; i < 90; i++) { const x = rnd() * S, y = rnd() * S, r = (30 + rnd() * 160) * k, f = g.createRadialGradient(x, y, 0, x, y, r), dark = rnd() < 0.55; f.addColorStop(0, dark ? 'rgba(30,24,15,.14)' : 'rgba(168,152,118,.10)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // Label: own marks only.
  const x0 = 330 * k, y0 = 400 * k, w0 = 364 * k, h0 = 236 * k; g.fillStyle = '#b9b19a'; g.fillRect(x0, y0, w0, h0); g.fillStyle = '#23211b'; g.textBaseline = 'top'; g.font = `700 ${46 * k}px sans-serif`; g.fillText('ARA SP-4', x0 + 22 * k, y0 + 18 * k); g.font = `600 ${25 * k}px sans-serif`; ['SCHUTZPLATTE SEITE', '160 × 200 mm   1,3 kg', 'DIESE SEITE NACH AUSSEN'].forEach((t, i) => g.fillText(t, x0 + 22 * k, y0 + (76 + i * 34) * k)); for (let i = 0, x = x0 + 22 * k; i < 46; i++) { const b = (1 + Math.floor(rnd() * 3)) * 2 * k; if (i % 2 === 0) g.fillRect(x, y0 + 186 * k, b, 32 * k); x += b; }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,58,38,${0.1 + rnd() * 0.25})`; g.fillRect(x0 + rnd() * w0, y0 + rnd() * h0, (2 + rnd() * 12) * k, (1 + rnd() * 3) * k); }
  const seam = (inset, color, wide) => { g.lineWidth = wide * k; g.strokeStyle = color; g.setLineDash([13 * k, 7 * k]); path(inset * k); g.stroke(); g.setLineDash([]); }; seam(38, '#2b261b', 8); seam(38, '#8d8263', 4.5); seam(52, '#2b261b', 7); seam(52, '#837958', 4); g.lineWidth = 3.5 * k; g.strokeStyle = '#6e654a'; g.setLineDash([9 * k, 5 * k]); g.strokeRect(x0 - 8 * k, y0 - 8 * k, w0 + 16 * k, h0 + 16 * k); g.setLineDash([]);
  // Height: weave of the cloth, seams pulled in. From it the normals; from colour and height the roughness.
  const img = g.getImageData(0, 0, S, S), d = img.data, P = 8 * Math.max(k, 0.75), n = new Uint8ClampedArray(S * S * 4), o = new Uint8ClampedArray(S * S * 4), blur = document.createElement('canvas'); blur.width = blur.height = S; const bg = blur.getContext('2d', { willReadFrequently: true }); bg.fillStyle = '#fff'; bg.fillRect(0, 0, S, S); bg.lineJoin = 'round'; for (const [i, w, a] of [[45, 46, 0.16], [45, 32, 0.2], [45, 18, 0.24], [10, 8, 0.4]]) { const keepG = g.lineWidth; void keepG; bg.lineWidth = w * k; bg.strokeStyle = `rgba(0,0,0,${a})`; const ww = 0.392 * S - i * k, t = 0.49 * S - i * k, cut = 0.128 * S - i * k * 0.4, m = S / 2; bg.beginPath(); bg.moveTo(m - ww + cut, m - t); bg.lineTo(m + ww - cut, m - t); bg.lineTo(m + ww, m - t + cut); bg.lineTo(m + ww, m + t); bg.lineTo(m - ww, m + t); bg.lineTo(m - ww, m - t + cut); bg.closePath(); bg.stroke(); } const fold = bg.getImageData(0, 0, S, S).data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, a = Math.sin((x / P) * Math.PI), b = Math.sin((y / P) * Math.PI), over = (Math.floor(x / P) + Math.floor(y / P)) & 1, weave = over ? Math.abs(a) * (0.55 + 0.45 * Math.abs(b)) : Math.abs(b) * (0.55 + 0.45 * Math.abs(a)), label = x > x0 && x < x0 + w0 && y > y0 && y < y0 + h0; h[i] = (label ? 0.75 + weave * 0.12 : weave * 0.55) + (fold[i * 4] / 255) * 5.5; const shade = label ? 1 : 0.72 + weave * 0.42; for (let j = 0; j < 3; j++) d[i * 4 + j] *= shade; o[i * 4] = 150 + 105 * (fold[i * 4] / 255); o[i * 4 + 1] = label ? 150 + rnd() * 10 : 205 + weave * 25 + rnd() * 12; o[i * 4 + 2] = 0; o[i * 4 + 3] = 255; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, dx = h[y * S + Math.max(0, x - 1)] - h[y * S + Math.min(S - 1, x + 1)], dy = h[Math.min(S - 1, y + 1) * S + x] - h[Math.max(0, y - 1) * S + x], l = 1 / Math.hypot(dx, dy, 2.2); n[i * 4] = (dx * l * 0.5 + 0.5) * 255; n[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255; n[i * 4 + 2] = (2.2 * l * 0.5 + 0.5) * 255; n[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); const tex = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, from = (data) => { const e = document.createElement('canvas'); e.width = e.height = S; e.getContext('2d').putImageData(new ImageData(data, S, S), 0, 0); return tex(e); }, orm = from(o);
  return new THREE.MeshStandardMaterial({ name: 'armour plate', map: tex(c, true), normalMap: from(n), aoMap: orm, roughnessMap: orm, metalnessMap: orm, metalness: 0, roughness: 1 });
}

export function createActs(w, ctx, k) {
  const m = w.machine, small = ctx.mobile || ctx.settings.quality === 'low', material = cloth(small ? 512 : 1024), mesh = new THREE.Mesh(buildPlate(small), material); mesh.frustumCulled = false; k.thing('plate', mesh); for (const t of [material.map, material.normalMap, material.aoMap]) ctx.renderer?.initTexture?.(t);
  let act = '', strike = 0, since = 9, shown = null, hit = false, cue = 0, was = 0, use = 1, seat = 0;
  const sound = (id, volume, rate) => { if (ctx.audio?.has?.(id)) ctx.audio.play(id, { volume, rate: rate * (0.97 + Math.random() * 0.06) }); };
  ctx.events?.on?.('mode:supply', () => api.use());
  /** The blow is stopped by what it meets and catches up afterwards. */
  const stopped = (p) => { const s = p - HIT; if (!hit || s <= 0) return p; return s < 0.1 ? HIT + s * 0.15 : HIT + 0.015 + (s - 0.1) * ((1 - HIT - 0.015) / (1 - HIT - 0.1)); };
  const api = {
    plate: mesh, get plating() { return was > 0; },
    use() { if (m.action === 'idle' && m.ads < 0.1 && !(ctx.player?.vitals?.plating > 0)) use = 0; },
    on(name, a) {
      if (name === 'melee') { hit = !!a; if (a) { k.jolt(-0.006, 0.03, a === 'flesh' ? 0.05 : -0.06, 0.35); k.nod(a === 'flesh' ? -0.012 : 0.017, strike ? -0.012 : 0.012); } }
      else if (name === 'reset' || name === 'switch') { act = ''; was = 0; use = 1; cue = 0; } else if (name === 'shot') use = 1;
    },
    /** Plays what is due and returns true; false: the hands rest. */
    update(dt) {
      since += dt; const p = m.progress, carry = k.moves.feel.carry, now = m.action; if (now !== act) { if (now === 'melee') { hit = false; const set = STRIKES[carry] ?? STRIKES.rifle; strike = since < 1.4 ? 1 - strike : 0; shown = set[strike]; } if (act === 'melee') since = 0; act = now; if (now !== 'idle') use = 1; }
      const plating = now === 'idle' ? ctx.player?.vitals?.plating ?? 0 : 0;
      if (plating > 0) { if (plating < was) cue = 0; while (cue < CUES.length && plating >= CUES[cue][0]) { const c = CUES[cue++]; if (ctx.state === 'playing') sound(c[1], c[2], c[3]); } was = plating; seat = 0.3; use = 1; k.play(plate, plating, dt, { blendIn: 0.16 }); return true; }
      if (was) { was = 0; cue = 0; } seat = Math.max(0, seat - dt);
      if (now === 'melee') { k.play(shown, stopped(p), dt, { blendIn: 0.09 }); return true; }
      if (now === 'lower') { k.play(lower, p, dt); return true; } if (now === 'raise') { k.play(carry === 'pistol' ? raise.pistol : raise.long, p, dt); return true; }
      if (now === 'inspect') { k.play(LOOKS[w.hooks?.arms?.grips?.has?.('magazine') && w.current.id !== 'natter57' ? 0 : 1], p, dt); return true; }
      if (use < 1) { use += dt / GRAB; if (m.ads > 0.1 || use >= 1) use = 1; else { k.play(grab, use, dt); return true; } }
      if (seat > 0) { k.rest(dt, 0.3); return true; } return false;
    },
  };
  return api;
}
void ease;
