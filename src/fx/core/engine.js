import * as THREE from 'three';
import { createUniforms } from './shared.js';
import { Sheets } from './sheets.js';
import { ParticleSystem } from './particles.js';
import { Recipe, Emitters, UP, DOWN } from './recipe.js';
import { FlashLights, syncLighting } from './lighting.js';
import { tierOf } from './quality.js';
const CAPACITY = { soft: 1024, sharp: 2048, view: 256, distort: 64 };
/** Owns the layers, particle systems, sheets and shared uniforms. Everything a recipe or the draw pass needs. */
export class Engine {
  constructor(ctx) {
    this.ctx = ctx; this.tier = tierOf(ctx.settings.quality); this.countScale = this.tier.count; this.uniforms = createUniforms(); this.time = 0; this.pass = null;
    this.sheets = new Sheets(ctx.renderer, this.tier); this.systems = new Map(); this.emitters = new Emitters(); this.flash = new FlashLights(ctx.scene, this.tier.lights);
    this.layers = { soft: new THREE.Scene(), sharp: new THREE.Scene(), distort: new THREE.Scene(), view: new THREE.Group() }; for (const [n, l] of Object.entries(this.layers)) l.name = `fx-${n}`;
    this.layers.view.add(this.flash.view.light); this.custom = { soft: [], sharp: [], distort: [], view: [] }; this.beforeDraw = []; // called right before a picture, when camera and weapon stand still
    this.probe = { up: { pos: new THREE.Vector3(1e9, 0, 0), value: 1 }, down: { pos: new THREE.Vector3(1e9, 0, 0), value: 0 }, at: new THREE.Vector3() };
  }
  /** The particle system for a sheet on a layer; created on first request, so ask for it while loading (recipes do). */
  system(name, layer) {
    const sheet = name === 'glow' || layer === 'distort' ? null : this.sheets.resolve(name), key = `${sheet?.name ?? 'glow'}@${layer}`; let s = this.systems.get(key); if (s) return s;
    s = new ParticleSystem({ sheet, layer, tier: this.tier, uniforms: this.uniforms, textures: sheet ? this.sheets.textures(sheet) : null, capacity: Math.round((CAPACITY[layer] ?? 512) * this.tier.capacity), renderOrder: sheet ? 0 : 10 });
    this.systems.set(key, s); this.layers[layer].add(s.mesh); if (this.pass) this.pass.warm = false; return s;
  }
  recipe(options) { return new Recipe(this, options); }
  /** Adds an effect's own mesh to a layer. It is drawn while mesh.visible is true. */
  add(layer, mesh) { mesh.frustumCulled = false; this.layers[layer].add(mesh); this.custom[layer].push(mesh); if (this.pass) this.pass.warm = false; return mesh; }
  busy(layer) { return this.layers[layer].children.some(isShown); }
  beginDraw(first) {
    for (const f of this.beforeDraw) f(this.time); for (const s of this.systems.values()) { s.sync(this.time); if (first && !s.mesh.visible) { s.mesh.visible = true; s.geometry.instanceCount = 1; } } // the first draw compiles every shader
    const v = this.ctx.weapons?.viewmodelScene; if (v && this.layers.view.parent !== v) v.add(this.layers.view);
  }
  /** Height of the ground below a point, for particles that land. */
  floorBelow(pos) { const p = this.probe.down; if (p.pos.distanceToSquared(pos) > 0.25) { p.pos.copy(pos); const h = this.ctx.world?.raycast?.(this.probe.at.copy(pos).addScaledVector(UP, 0.05), DOWN, 12); p.value = h ? h.point.y : -1e4; } return p.value; }
  /** 1 under open sky, less under a roof: how much ambient light smoke gets there. */
  openness(pos) { const p = this.probe.up; if (p.pos.distanceToSquared(pos) > 1) { p.pos.copy(pos); const h = this.ctx.world?.raycast?.(this.probe.at.copy(pos).addScaledVector(UP, 0.1), UP, 30); p.value = h ? 0.3 : 1; } return p.value; }
  advance(dt) { this.time += dt; this.uniforms.uTime.value = this.time; this.emitters.update(dt); this.flash.update(dt); }
  clear() { for (const s of this.systems.values()) s.clear(); this.emitters.clear(); }
  /** Without a composer the layers are drawn as part of the scene: no soft edges, but nothing is missing. */
  drawInScene() { this.uniforms.uHasDepth.value = 0; for (const n of ['soft', 'sharp']) this.ctx.scene.add(this.layers[n]); for (const s of this.systems.values()) s.material.depthTest = true; }
  /** What the draw pass does before drawing, for the same layers inside the scene. */
  syncScene() { const u = this.uniforms, r = this.ctx.renderer; for (const s of this.systems.values()) if (s.mesh.visible) { syncLighting(this.ctx, u, this.ctx.camera, this.flash); r.getDrawingBufferSize(u.uRes.value); u.uReversed.value = r.state.buffers.depth.getReversed() ? 1 : 0; return; } }
}
const isShown = (o) => o.isMesh && o.visible;
