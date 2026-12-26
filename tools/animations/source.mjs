// Reads humanoid GLB clips (UE-style bone names, T-pose, facing +Z) and samples them in model space, turned so that the figure faces -Z like ARA's soldiers.
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
globalThis.self ??= globalThis;
const warn = console.warn; console.warn = (...a) => (/texture|image/i.test(String(a[0])) ? 0 : warn(...a)); console.error = ((e) => (...a) => (/texture|image/i.test(String(a[0])) ? 0 : e(...a)))(console.error);
const TURN = new THREE.Quaternion(0, 1, 0, 0);                                       // half a turn about Y
export const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', ...['l', 'r'].flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map((b) => `${b}_${s}`))];
const EXTRA = ['l', 'r'].flatMap((s) => ['index_01', 'middle_01', 'pinky_01'].map((b) => `${b}_${s}`));

export function loadGlb(path) {
  const b = fs.readFileSync(path), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  return new Promise((ok, no) => l.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, no));
}
/** Model-space rotation and position of every known bone. */
export function pose(scene, turn = false) {
  const out = {}, s = new THREE.Vector3(); scene.updateMatrixWorld(true);
  for (const n of [...BONES, ...EXTRA]) { const o = scene.getObjectByName(n); if (!o) continue; const q = new THREE.Quaternion(), p = new THREE.Vector3(); o.matrixWorld.decompose(p, q, s); if (turn) { q.premultiply(TURN); p.applyQuaternion(TURN); } out[n] = { q, p }; }
  return out;
}
/** -> { fps, duration, rest, frames: [pose] } ; the last frame of a loop repeats the first. */
export async function sampleClip(path, fps = 30, from = 0, to = Infinity, speed = 1) {
  const g = await loadGlb(path), rest = pose(g.scene, true), clip = g.animations[0], mixer = new THREE.AnimationMixer(g.scene), end = Math.min(to, clip.duration), length = (end - from) / speed;
  const act = mixer.clipAction(clip); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const n = Math.max(1, Math.round(length * fps)), frames = [];
  for (let i = 0; i <= n; i++) { act.reset(); act.time = Math.min(from + ((end - from) * i) / n, clip.duration - 1e-5); mixer.update(0); frames.push(pose(g.scene, true)); }
  return { name: clip.name, duration: length, n, rest, frames };
}
