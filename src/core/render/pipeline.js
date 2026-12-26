import * as THREE from 'three';
import { EffectComposer } from 'postprocessing';
// Post pipeline with named slots. Passes from other teams (fx) sit between "ao" and "viewmodel" and are left where they are.
//   pipeline.set(slot, pass | [passes] | null)   replaces what is in the slot and disposes the old passes
//   pipeline.enable(slot, on)                    switches a slot without rebuilding it
//   pipeline.get(slot) -> passes
// Everything up to "bloom" is linear HDR. "grade" does tone mapping; "aa", "sharpen" and "overlay" work on the display picture.
// With no tone mapping in "grade" the picture is wrong, so whoever replaces it includes one.
export const SLOTS = ['scene', 'ao', 'viewmodel', 'bloom', 'grade', 'aa', 'sharpen', 'overlay'];
const BEFORE_FOREIGN = 2;
export class Pipeline {
  constructor(renderer) { this.renderer = renderer; this.slots = new Map(SLOTS.map((s) => [s, []])); this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }); this.size = new THREE.Vector2(); this.drawn = 0; this.calm = false; }
  get(slot) { return this.slots.get(slot); }
  set(slot, passes) {
    if (!this.slots.has(slot)) throw new Error('unknown slot ' + slot); const next = [passes ?? []].flat(), c = this.composer;
    for (const p of this.slots.get(slot)) if (!next.includes(p)) { c.removePass(p); p.dispose(); } else c.removePass(p);
    this.slots.set(slot, []); let at = this.#indexFor(SLOTS.indexOf(slot)); for (const p of next) c.addPass(p, at++); this.slots.set(slot, next); if (slot === 'aa') this.calm = false; this.sync();
  }
  enable(slot, on) { for (const p of this.slots.get(slot)) p.enabled = on; this.sync(); }
  // Early slots are placed behind their predecessor, later ones in front of their successor; foreign passes stay between them.
  #indexFor(i) {
    const list = this.composer.passes;
    if (i < BEFORE_FOREIGN) { for (let k = i - 1; k >= 0; k--) { const p = this.slots.get(SLOTS[k]).at(-1); if (p) return list.indexOf(p) + 1; } return 0; }
    for (let k = i + 1; k < SLOTS.length; k++) { const p = this.slots.get(SLOTS[k])[0]; if (p) return list.indexOf(p); } return list.length;
  }
  /** The last enabled pass draws to the screen. Checked every frame because passes may be switched from anywhere. */
  sync() { let last = null; const list = this.composer.passes; for (let i = 0; i < list.length; i++) if (list[i].enabled) last = list[i]; for (let i = 0; i < list.length; i++) { const p = list[i], on = p === last; if (p.renderToScreen !== on) p.renderToScreen = on; } }
  /** The depth pictures get their new size here at once: a pass that samples one before it is drawn to made three allocate it in the old size, and the copy of the depth failed from then on (wrong corner shadows, hard smoke edges). */
  resize() {
    this.renderer.getSize(this.size); const c = this.composer; c.setSize(this.size.x, this.size.y, false); this.multisample?.fit();
    for (const t of [c.inputBuffer, c.outputBuffer, c.depthRenderTarget]) if (t?.depthTexture) { t.depthTexture.image.width = t.width; t.depthTexture.image.height = t.height; }
  }
  /** With four real samples the smoothing by eye (SMAA) is left out: it changes its mind about thin lines from frame to frame, which is a flicker of its own. The first pictures still use it, so that it is compiled if it is needed later. */
  render(dt) { const calm = this.multisample?.samples > 2 && ++this.drawn > 3; if (calm !== this.calm) { this.calm = calm; this.enable('aa', !calm); } this.sync(); this.composer.render(dt); }
}
