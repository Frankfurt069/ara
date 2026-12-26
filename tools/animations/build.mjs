// node tools/animations/build.mjs <folder with the source GLBs> [body.glb]   ->  public/animations/soldier.bin   (about 10 s, no Blender needed)
// File: 'ARAN', uint32 length of the JSON head, JSON (padded to 4), then per clip float32 hips[(n+1)*3], int16 quaternions[(n+1)*bones*4],
// and for everything that is not additive float32 feet[(n+1)*14]: ankle position and sole rotation (relative to the rest pose) of the left and the right foot, model space.
import fs from 'node:fs';
import * as THREE from 'three';
import { BONES, loadGlb, sampleClip } from './source.mjs';
import { loadTarget, elbowAxes, transfer, contacts, naturalSpeed, plant, ground, solve } from './retarget.mjs';
import { FPS, LOOPS, SHOTS, ADDS } from './clips.mjs';
const [dir, body = 'public/models/characters/body_a.glb'] = process.argv.slice(2), OUT = 'public/animations/soldier.bin', V = THREE.Vector3, Q = THREE.Quaternion, SIDES = ['l', 'r'], KEY = 1 / 24;
const target = await loadTarget(body), T = target.rest, file = (c) => `${dir}/${c.src}.glb`, r3 = (x) => Math.round(x * 1000) / 1000;

const src = {}; for (const [id, c] of Object.entries({ ...LOOPS, ...SHOTS, ...ADDS })) src[id] = await sampleClip(file(c), FPS, c.from ?? 0, c.to ?? Infinity, c.rate ?? 1);
/** Loops without a closing frame last one source key longer; that key is bridged back to the start. */
function close(clip) {
  const seam = Math.max(...BONES.map((b) => clip.frames[0][b].q.angleTo(clip.frames[clip.n][b].q))); if (seam < 0.03) { clip.frames[clip.n] = clip.frames[0]; return clip; }
  const total = clip.duration + KEY, n = Math.round(total * FPS), old = clip.frames, at = (t) => { const x = (t / clip.duration) * clip.n; if (x >= clip.n) return mix(old[clip.n], old[0], (t - clip.duration) / KEY); const i = Math.floor(x); return mix(old[i], old[i + 1], x - i); };
  const frames = []; for (let i = 0; i < n; i++) frames.push(at((i * total) / n)); frames.push(frames[0]); return { ...clip, duration: total, n, frames };
}
function mix(a, b, k) { const o = {}; for (const n in a) o[n] = { q: a[n].q.clone().slerp(b[n].q, k), p: a[n].p.clone().lerp(b[n].p, k) }; return o; }
const other = (b) => (/_l$/.test(b) ? b.replace(/_l$/, '_r') : b.replace(/_r$/, '_l')), flip = (v) => new V(-v.x, v.y, v.z);
function mirror(F) {
  const q = {}; for (const b of BONES) { const o = other(b), d = F.q[o].clone().multiply(T[o].q.clone().invert()); q[b] = new Q(d.x, -d.y, -d.z, d.w).multiply(T[b].q); }
  return { q, hips: flip(F.hips), feet: { l: flip(F.feet.r), r: flip(F.feet.l) }, knee: { l: flip(F.knee.r), r: flip(F.knee.l) } };
}

// Every tenth vertex of the whole soldier: falls are moved up or down so that the body touches the ground, neither floating nor sinking in.
const skin = []; for (const p of ['body', 'uniform', 'boots', 'gear', 'headgear']) { const g = await loadGlb(body.replace(/body_[^/]*$/, (x) => x.replace('body', p))).catch(() => null); g?.scene.traverse((o) => { if (!o.isSkinnedMesh) return; const { position, skinIndex, skinWeight } = o.geometry.attributes; for (let i = 0; i < position.count; i += 10) { const a = new V().fromBufferAttribute(position, i); for (let j = 0; j < 4; j++) { const w = skinWeight.getComponent(i, j); if (w > 0.4) { const b = skinIndex.getComponent(i, j); skin.push({ bone: o.skeleton.bones[b].name, p: a.clone().applyMatrix4(o.skeleton.boneInverses[b]) }); } } } }); }
function touchGround(f) {
  const v = new V(), s = solve(f, target), shift = s.map((x) => { target.rig.reset(); target.rig.move('pelvis', x.hips.x, x.hips.y, x.hips.z); BONES.forEach((b, i) => target.bones[b].quaternion.copy(x.q[i])); target.model.updateMatrixWorld(true); let low = 9; for (const k of skin) low = Math.min(low, v.copy(k.p).applyMatrix4(target.bones[k.bone].matrixWorld).y); return -low - 0.012; });
  const soft = shift.map((_, i) => { let a = 0, w = 0; for (let d = -3; d <= 3; d++) { const x = shift[i + d]; if (x !== undefined) { a += x * (4 - Math.abs(d)); w += 4 - Math.abs(d); } } return a / w; });
  f.forEach((F, i) => { const y = Math.max(soft[i], shift[i]); F.hips.y += y; F.feet.l.y += y; F.feet.r.y += y; }); return Math.max(...shift.map(Math.abs));
}

const elbow = elbowAxes(Object.values(src)), head = { version: 1, fps: FPS, bones: BONES, clips: {}, source: 'Mesh2Motion human animations, CC0 1.0' }, blobs = []; let size = 0;
function store(id, frames, meta) {
  const s = solve(frames, target), n = frames.length, hips = new Float32Array(n * 3), rot = new Int16Array(n * BONES.length * 4), last = BONES.map(() => new Q());
  s.forEach((f, i) => { f.hips.toArray(hips, i * 3); f.q.forEach((q, b) => { if (last[b].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last[b].copy(q); q.toArray().forEach((x, k) => { rot[(i * BONES.length + b) * 4 + k] = Math.round(x * 32767); }); }); });
  const feet = new Float32Array(n * 14), was = { l: new Q(), r: new Q() }; frames.forEach((F, i) => SIDES.forEach((x, k) => { const b = `foot_${x}`, q = F.q[b].clone().multiply(T[b].q.clone().invert()); if (q.dot(was[x]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); was[x].copy(q); F.feet[x].toArray(feet, i * 14 + k * 7); q.toArray(feet, i * 14 + k * 7 + 3); }));
  head.clips[id] = { n: n - 1, hips: size, rot: size + hips.byteLength, feet: size + hips.byteLength + rot.byteLength, ...meta }; for (const x of [hips, rot, feet]) { blobs.push(Buffer.from(x.buffer)); size += x.byteLength; }
  let jump = 0; for (let i = 1; i < n; i++) for (let b = 0; b < BONES.length; b++) jump = Math.max(jump, s[i].q[b].angleTo(s[i - 1].q[b])); console.log(id.padEnd(13), 'frames', n, 'worst leg reach', r3(Math.max(...s.map((f) => f.reach))), 'm, largest step', r3(jump), 'rad', JSON.stringify(meta)); return s;
}
for (const [id, c] of Object.entries(LOOPS)) {
  const clip = close(src[id]); let f = transfer(clip, target, elbow);
  if (c.still) { ground(f, T); store(id, f, { loop: true, duration: r3(clip.duration), speed: 0 }); continue; }
  const n = clip.n, way = new V(c.way[0], 0, -c.way[1]); f = f.slice(0, n); if (c.mirror) { f = f.map(mirror); way.x *= -1; } if (c.reverse) { f.reverse(); way.negate(); } const win = contacts(f, n, T, way); const speed = c.speed ?? naturalSpeed(f, n, T, way, win, FPS);
  plant(f, n, T, way, win, speed, FPS); f.length = n; const by = win.l.on; f = f.map((_, i) => f[(i + by) % n]); f.push(f[0]);       // phase 0 = the left foot touches down
  const at = (s) => [(win[s].on - by + n) % n, win[s].off - win[s].on].map((x) => r3(x / n)); store(id, f, { loop: true, duration: r3(clip.duration), speed: r3(speed), way: [way.x, -way.z].map((x) => x || 0), stance: { l: at('l'), r: at('r') } });
}
for (const [id, c] of Object.entries(SHOTS)) {
  let f = transfer(src[id], target, elbow); if (c.mirror) f = f.map(mirror); const meta = { duration: r3(src[id].duration) }; if (c.settle) f.forEach((F, i) => { const w = THREE.MathUtils.smoothstep(i / (f.length - 1), c.settle, 0.95); for (const x of SIDES) F.feet[x].y = THREE.MathUtils.lerp(F.feet[x].y, Math.min(F.feet[x].y, F.hips.y - 0.04), w); }); if (id.startsWith('death')) console.log('  ground correction', r3(touchGround(f)), 'm'); else ground(f, T);
  if (c.events?.release) { let best = 0, v = 0; for (let i = 1; i < src[id].n; i++) { const d = src[id].frames[i].hand_r.p.z - src[id].frames[i - 1].hand_r.p.z; if (-d > v) { v = -d; best = i; } } meta.events = { release: r3(best / FPS) }; }
  store(id, f, meta);
}
for (const [id] of Object.entries(ADDS)) {
  const f = transfer(src[id], target, elbow); ground(f, T); const s = solve(f, target), end = s[s.length - 1].q.map((q) => q.clone().invert()), n = s.length, hips = new Float32Array(n * 3), rot = new Int16Array(n * BONES.length * 4);
  s.forEach((x, i) => { x.hips.clone().sub(s[n - 1].hips).toArray(hips, i * 3); x.q.forEach((q, b) => { const d = end[b].clone().multiply(q); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); d.toArray().forEach((v, k) => { rot[(i * BONES.length + b) * 4 + k] = Math.round(v * 32767); }); }); });
  head.clips[id] = { n: n - 1, hips: size, rot: size + hips.byteLength, additive: true, duration: r3(src[id].duration) }; blobs.push(Buffer.from(hips.buffer), Buffer.from(rot.buffer)); size += hips.byteLength + rot.byteLength
}
let json = JSON.stringify(head); while (Buffer.byteLength(json) % 4) json += ' '; const h = Buffer.alloc(8); h.write('ARAN'); h.writeUInt32LE(Buffer.byteLength(json), 4);
fs.mkdirSync('public/animations', { recursive: true }); fs.writeFileSync(OUT, Buffer.concat([h, Buffer.from(json), ...blobs])); console.log(OUT, Math.round(fs.statSync(OUT).size / 1024), 'KB');
