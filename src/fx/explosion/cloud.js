import * as THREE from 'three';
import { vertexShader, fragmentShader, shockVertex, shockFragment } from './shader.js';
const STRIDE = 32, NAMES = ['aPos', 'aVel', 'aSize', 'aCol', 'aPhys', 'aAnim', 'aFade', 'aMat'];
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
const flat = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o });
export const MOTION = 0.25; // full range of the motion map in cell widths, as in tools/pack.py

/** Ring buffer of blast pictures: one draw call. Same interface as ParticleSystem, so the engine warms, draws and clears it like its own. */
export class Cloud {
  constructor({ uniforms, maps, grid, capacity, shadows }) {
    this.capacity = capacity; this.data = new Float32Array(capacity * STRIDE); this.head = this.used = 0; this.dirty = false; this.aliveUntil = -1;
    const g = (this.geometry = quad()); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage); NAMES.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    this.material = flat({ name: 'fx:frag-cloud', vertexShader, fragmentShader, defines: { MOTION: MOTION.toFixed(3), ...(shadows && { SHADOWS: 1 }) }, uniforms: { ...uniforms, uGrid: { value: new THREE.Vector2(...grid) }, uMapA: { value: maps.a }, uMapB: { value: maps.b }, uMapC: { value: maps.c } } });
    const m = (this.mesh = new THREE.Mesh(g, this.material)); m.name = this.material.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 5;
  }
  /** Next slot: the offset of its 32 floats in this.data. The oldest picture is overwritten when all are in use. */
  next(until) { const i = this.head; this.head = (i + 1) % this.capacity; this.used = Math.max(this.used, i + 1); this.dirty = true; if (until > this.aliveUntil) this.aliveUntil = until; return i * STRIDE; }
  alive(time) { return this.aliveUntil > time; }
  sync(time) { const live = (this.mesh.visible = this.alive(time)); if (!live) { this.head = this.used = 0; this.dirty = false; return; } if (this.dirty) { this.buffer.needsUpdate = true; this.dirty = false; } this.geometry.instanceCount = this.used; }
  clear() { this.aliveUntil = -1; this.mesh.visible = false; this.head = this.used = 0; this.dirty = false; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

/** Up to four pressure fronts at once in the heat haze layer. */
export class Shock {
  constructor(uniforms) {
    const g = (this.geometry = quad()), attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(16), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.shock = attr('aShock'); this.shape = attr('aShape'); this.head = 0; this.until = -1; this.dirty = false;
    this.material = flat({ name: 'fx:frag-shock', vertexShader: shockVertex, fragmentShader: shockFragment, uniforms: { ...uniforms }, blendDst: THREE.OneFactor });
    const m = (this.mesh = new THREE.Mesh(g, this.material)); m.name = this.material.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false;
  }
  start(pos, time, radius, seconds, strength) { const i = this.head; this.head = (i + 1) % 4; this.shock.setXYZW(i, pos.x, pos.y, pos.z, time); this.shape.setXYZW(i, radius, seconds, strength, 0); this.until = Math.max(this.until, time + seconds); this.dirty = true; }
  alive(time) { return this.until > time; }
  sync(time) { this.mesh.visible = this.alive(time); this.geometry.instanceCount = this.mesh.visible ? 4 : 0; if (this.dirty) { this.shock.needsUpdate = this.shape.needsUpdate = true; this.dirty = false; } }
  clear() { this.until = -1; this.mesh.visible = false; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
