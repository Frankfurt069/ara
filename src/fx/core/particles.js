import * as THREE from 'three';
import { vertexShader, fragmentShader } from './particleShader.js';
const STRIDE = 32, NAMES = ['aPos', 'aVel', 'aSize', 'aCol', 'aPhys', 'aAnim', 'aFade', 'aMat'];
const QUAD = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);

/** One ring buffer of particles that share a sheet and a layer: one draw call, uploads only what was spawned. */
export class ParticleSystem {
  constructor({ sheet, textures, layer, uniforms, capacity, tier, renderOrder = 0 }) {
    this.capacity = capacity; this.sheet = sheet; this.layer = layer; this.head = 0; this.used = 0; this.dirtyFrom = -1; this.dirtyTo = 0; this.wrapped = false; this.aliveUntil = -1; this.last = 0; this.fresh = new Int32Array(48); this.freshCount = 0;
    this.data = new Float32Array(capacity * STRIDE);
    const g = (this.geometry = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    NAMES.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4))); g.instanceCount = 0;
    this.ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }];
    const defines = {}, own = {};
    if (layer === 'distort') defines.DISTORT = 1;
    else if (!sheet) defines.GLOW = 1;
    else {
      defines.TEXTURED = 1; own.uMapA = { value: textures.a ?? textures.color }; own.uGrid = { value: new THREE.Vector2(sheet.cols, sheet.rows) };
      if (textures.b) { defines.SIXWAY = 1; own.uMapB = { value: textures.b }; }
      if (textures.motion) { defines.MOTION = 1; own.uMotion = { value: textures.motion }; own.uMotionScale = { value: sheet.motionScale ?? 0.05 }; }
    }
    if (layer === 'view') defines.VIEW_LAYER = 1; else if (sheet) { defines.SHADOWS = 1; defines.SHADOW_TAPS = tier.shadowTaps; }
    this.material = new THREE.ShaderMaterial({ name: `fx:${layer}:${sheet?.name ?? 'glow'}`, vertexShader, fragmentShader, defines, uniforms: { ...uniforms, ...own }, transparent: true, depthWrite: false, depthTest: layer === 'view', side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: layer === 'distort' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = renderOrder; this.mesh.visible = false; this.mesh.name = this.material.name;
  }
  /** Reserves the next slot and returns its offset in this.data; the caller fills all 32 floats. */
  next(diesAt) {
    const i = this.head; this.head = (i + 1) % this.capacity; if (this.used < this.capacity) this.used = Math.max(this.used, i + 1);
    if (this.dirtyFrom < 0) { this.dirtyFrom = i; this.wrapped = false; } if (this.head === 0) this.wrapped = true; this.dirtyTo = this.head;
    if (diesAt > this.aliveUntil) this.aliveUntil = diesAt; return (this.last = i * STRIDE);
  }
  /** The particle at offset o is born with the next picture, not now: a flame shows its full strength in the frame of the shot. */
  hold(o) { if (this.freshCount < this.fresh.length) this.fresh[this.freshCount++] = o; }
  /** Something already spawned was changed in this.data. */
  touch() { this.dirtyFrom = this.dirtyTo = 0; this.wrapped = true; }
  alive(time) { return this.aliveUntil > time; }
  sync(time) {
    if (this.freshCount) { const d = this.data; for (let i = 0; i < this.freshCount; i++) { const o = this.fresh[i], end = time + d[o + 7]; d[o + 3] = time; if (end > this.aliveUntil) this.aliveUntil = end; } this.freshCount = 0; }
    const live = this.alive(time); this.mesh.visible = live;
    if (!live) { this.head = this.used = 0; this.dirtyFrom = -1; return; }
    if (this.dirtyFrom >= 0) {
      const [a, b] = this.ranges, up = this.buffer.updateRanges; up.length = 0; // reused objects, no garbage
      if (!this.wrapped) { a.start = this.dirtyFrom * STRIDE; a.count = (this.dirtyTo - this.dirtyFrom) * STRIDE; up.push(a); }
      else if (this.dirtyTo >= this.dirtyFrom) { a.start = 0; a.count = this.data.length; up.push(a); }
      else { a.start = this.dirtyFrom * STRIDE; a.count = this.data.length - a.start; up.push(a); if (this.dirtyTo) { b.start = 0; b.count = this.dirtyTo * STRIDE; up.push(b); } }
      this.buffer.needsUpdate = true; this.dirtyFrom = -1;
    }
    this.geometry.instanceCount = this.used;
  }
  clear() { this.aliveUntil = -1; this.freshCount = 0; this.mesh.visible = false; this.head = this.used = 0; this.dirtyFrom = -1; }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
