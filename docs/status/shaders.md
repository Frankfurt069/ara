# Shader check, 26 Dec 2026

Tool: `tools/test/shader-check.mjs` (its header explains the use). It builds the game, plays menu, match, loadout and a second match, collects every program the game links, tests the rules by text and compiles all shaders with ANGLE's translator and Microsoft's compiler (d3dcompiler_47 under wine).

One case took 39 to 73 s on a busy machine. Result for the tree of 25 Dec, 23:51 UTC, all 16 cases (tiers low to ultra, start levels 0 to 3): **292 different shaders, 2 rejected, 18 violations. Not clean.**

Nothing was changed in the game. The patches below were tested together in a copy: ten of the 16 cases passed without a violation and without a rejected shader (low-0 to low-3, medium-1, medium-3, high-0, high-3, ultra-0, ultra-1). The guard against negative time was added after low-0, low-2, medium-1 and ultra-0 had run. Paste a block into `patch -p1` in the project folder, or apply it by hand.

## 1. Smoke is rejected on Windows. Fix this first

`fx:soft:base_smoke`, vertex shader, in all tiers at start levels 0 and 1: `error X4532: cannot map expression to vs_5_0 instruction set`. All three attempts fail. The reason is `textureLod()` on a `sampler2DShadow` in `sunShadow()`.

The game starts because `trace.js` finds this program and never draws it. So on Windows **smoke, dust, blood mist and the explosion cloud are missing** (inferred from the code, not seen on a Windows machine). New smoke for the grenades that uses the same shader would be missing too.

The same patch corrects a `smoothstep` with falling edges. A screenshot with a smoke puff before and after is identical in every pixel (SwiftShader).

```diff
--- a/src/fx/core/particleShader.js
+++ b/src/fx/core/particleShader.js
@@ -21,5 +21,5 @@
   #if SHADOW_TAPS > 1
-  float r = .0022; return .25 * (textureLod(uShadowMap, vec3(c.xy + vec2(r, r*.4), c.z), 0.) + textureLod(uShadowMap, vec3(c.xy + vec2(-r*.4, r), c.z), 0.) + textureLod(uShadowMap, vec3(c.xy + vec2(-r, -r*.4), c.z), 0.) + textureLod(uShadowMap, vec3(c.xy + vec2(r*.4, -r), c.z), 0.));
+  float r = .0022; return .25 * (texture(uShadowMap, vec3(c.xy + vec2(r, r*.4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r*.4, r), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r, -r*.4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(r*.4, -r), c.z)));
   #else
-  return textureLod(uShadowMap, c.xyz, 0.);
+  return texture(uShadowMap, c.xyz);
   #endif
@@ -85,3 +85,3 @@
 #ifdef DISTORT
-  float m = vColor.a * smoothstep(1., 0., r2); if (m <= 0.) discard; m *= softFade(vZ, .1);
+  float m = vColor.a * (1. - smoothstep(0., 1., r2)); if (m <= 0.) discard; m *= softFade(vZ, .1);
   vec2 q = vQuad * 2.6 + vInfo.w * 60.; float t = vAnim.w * 3.;
```

## 2. `smoothstep` with falling edges

GLSL leaves the result open when the first edge is not the smaller one. Same picture, defined on every card.

```diff
--- a/src/ui/loadout/backdrop.js
+++ b/src/ui/loadout/backdrop.js
@@ -16,3 +16,3 @@
         // Darker towards the panels on both sides and the strip at the bottom; brightest behind the weapon.
-        float side = smoothstep(.38, 1., abs(vUv.x + .04)), low = smoothstep(-.15, -.95, vUv.y), high = smoothstep(.55, 1.1, vUv.y);
+        float side = smoothstep(.38, 1., abs(vUv.x + .04)), low = 1. - smoothstep(-.95, -.15, vUv.y), high = smoothstep(.55, 1.1, vUv.y);
         c *= mix(1., .16, side) * mix(1., .2, low) * mix(1., .45, high);
--- a/src/ui/menu/air.js
+++ b/src/ui/menu/air.js
@@ -78,3 +78,3 @@
   float grow = max(px, 1.6 * uH / 1080.); vA = lit * min(1., px * px / (grow * grow)) * (.55 + .45 * sin(uTime * (.8 + seed.y) + s * 3.)) * smoothstep(.5, 1.6, d); vP = position.xy; gl_Position.xy += position.xy * grow / vec2(uH * uAspect, uH) * gl_Position.w; }`,
-    fragmentShader: 'uniform vec3 uColor; varying float vA; varying vec2 vP; void main(){ float d = length(vP); float a = smoothstep(1., .1, d) * vA; if (a < .004) discard; gl_FragColor = vec4(uColor * a, a); }' });
+    fragmentShader: 'uniform vec3 uColor; varying float vA; varying vec2 vP; void main(){ float d = length(vP); float a = (1. - smoothstep(.1, 1., d)) * vA; if (a < .004) discard; gl_FragColor = vec4(uColor * a, a); }' });
   const points = new THREE.Mesh(g, m); points.frustumCulled = false; points.name = 'menu dust'; return points;
```

## 3. Shaders compiled after play has started

Rule: no compile after play starts. Seen in every case: weapon, glass and reticle in the first frame of the match, decals at the first impact. Also the smoke join without heat haze, the first-person muzzle flash and, at start levels 1 to 3, all soldiers with their shadows.

| Cause | Patch |
|---|---|
| `main.js` sets `PCFSoftShadowMap`, `render.js` changes it later to `PCFShadowMap`: everything prepared before is built again | `src/main.js` |
| Weapons are prepared for the canvas (sRGB) but drawn into a linear target; the flash light of the effects joins the weapon scene later | `src/weapons/viewmodel.js` |
| Decals and the second join shader are first drawn when they are needed | `src/fx/core/decals.js`, `src/fx/core/pass.js` |
| Nothing prepares soldiers and shadows when the menu shows none | new hook file `src/core/perf.js`; `src/core/hooks.js` finds it by itself |

`src/main.js` also gets a guard against **negative time**: the browser's frame time can lie before `performance.now()`, so after a long first frame the clock ran backwards (measured: down to -3.4 s, the weapon came up late). It is needed together with `perf.js`.

`perf.js` makes loading longer. How much on a real card is not measured.

```diff
--- a/src/main.js
+++ b/src/main.js
@@ -17,3 +17,3 @@
 renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
-renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
+renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
 const settings = loadSettings(), gpu = gpuName(renderer.getContext());
@@ -37,3 +37,3 @@
 renderer.setAnimationLoop((now) => {
-  const ms = now - last; last = now; const dt = Math.min(ms / 1000, 0.05);
+  const ms = now - last; last = now; const dt = Math.max(0, Math.min(ms / 1000, 0.05));
   ctx.dt = dt; if (ctx.state === 'playing') ctx.time += dt; ctx.frameMs = ms; renderer.info.reset();
--- a/src/weapons/viewmodel.js
+++ b/src/weapons/viewmodel.js
@@ -42,3 +42,4 @@
   /** Compiles shaders of all loaded weapons so the first switch does not stutter. */
-  async warm() { this.syncLight(1, true); const vis = [...this.models.values()].map((m) => [m, m.root.visible]); for (const [m] of vis) m.root.visible = true; try { const p = this.ctx.renderer.compileAsync(this.scene, this.camera); for (const [m, v] of vis) m.root.visible = v; await p; } catch (e) { console.warn('[weapons] warm', e); } finally { for (const [m, v] of vis) m.root.visible = m === this.model ? true : v; } }
+  async warm() { this.syncLight(1, true); const vis = [...this.models.values()].map((m) => [m, m.root.visible]); for (const [m] of vis) m.root.visible = true; const r = this.ctx.renderer, was = r.getRenderTarget(), tone = r.toneMapping, plain = this.ctx.safeLevel > 1, flash = this.ctx.fx?.engine?.layers.view; if (flash && flash.parent !== this.scene) this.scene.add(flash);
+    try { if (plain) r.toneMapping = THREE.AgXToneMapping; r.setRenderTarget(plain ? null : (this.linear ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }))); const p = r.compileAsync(this.scene, this.camera); r.setRenderTarget(was); r.toneMapping = tone; for (const [m, v] of vis) m.root.visible = v; await p; } catch (e) { console.warn('[weapons] warm', e); } finally { for (const [m, v] of vis) m.root.visible = m === this.model ? true : v; } }
   /** Start of frame: camera orientation, and layers, parts and hands back to rest. */
--- a/src/fx/core/decals.js
+++ b/src/fx/core/decals.js
@@ -44,2 +44,3 @@
   sync(time) {
+    if (!this.ready) { this.ready = true; this.mesh.count = 0; this.mesh.visible = true; return; } // visible for one frame without a quad: compiles the shader before play starts
     const live = this.until > time; this.mesh.visible = live; if (!live) { this.used = this.head = 0; this.from = -1; return; } this.mesh.count = this.used; if (this.from < 0) return;
--- a/src/fx/core/pass.js
+++ b/src/fx/core/pass.js
@@ -51,3 +51,3 @@
       if (soft || haze) {
-        this.uniforms.uHasSoft.value = soft ? 1 : 0; this.uniforms.uScene.value = haze ? input.texture : null; this.quad.material = haze ? this.bend : this.blend;
+        this.uniforms.uHasSoft.value = soft ? 1 : 0; this.uniforms.uScene.value = haze ? input.texture : null; if (first) { r.setRenderTarget(input); for (const m of [this.bend, this.blend]) { this.quad.material = m; r.compile(this.joinScene, this.joinCamera); } } this.quad.material = haze ? this.bend : this.blend;
         if (haze) { out = output; this.needsSwap = true; } r.setRenderTarget(out); r.render(this.joinScene, this.joinCamera);
--- /dev/null
+++ b/src/core/perf.js
@@ -0,0 +1,15 @@
+import { AgXToneMapping, Vector3 } from 'three';
+// Hook "perf": draws one frame behind the loading screen with everything a match can show, so that no shader is compiled while playing.
+export function create(ctx, render) {
+  return {
+    async warm(report) {
+      const { characters, camera, renderer, scene } = ctx, at = camera.getWorldDirection(new Vector3()).multiplyScalar(4).add(camera.position), here = (characters?.variants ?? []).map((variant) => characters.spawn({ variant, pos: at }));
+      const far = [], tone = renderer.toneMapping, was = renderer.getRenderTarget(), plain = ctx.safeLevel > 1; scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { far.push(o); o.frustumCulled = false; } }); // off-screen objects as well
+      try {
+        ctx.fx?.decals?.sync(0); if (plain) renderer.toneMapping = AgXToneMapping; renderer.setRenderTarget(plain ? null : render.composer.inputBuffer); // the same output as in play
+        const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(was); renderer.toneMapping = tone; await ready; report(0.7);
+        renderer.shadowMap.needsUpdate = true; render.update(0, ctx.time);
+      } finally { renderer.setRenderTarget(was); for (const o of far) o.frustumCulled = true; for (const c of here) characters.release(c); renderer.shadowMap.needsUpdate = true; report(1); }
+    },
+  };
+}
```

## Clean

- No early exit in a loop, no variable component index, no long else-if chain and no open loop limit in our own linked shaders.
- No `gl.POINTS`, `LINE_LOOP` or `TRIANGLE_FAN` draw, joint numbers arrive as floats, no shader uses more than 16 textures.
- Seven such places are inside three, postprocessing and n8ao. Microsoft's compiler accepts all of them.

## Hints (do not fail the check)

- `particleShader.js` line 16: `flat` varyings; the contract prefers plain ones.
- Materials without a name: `air.js` (dust), `pass.js`, `backdrop.js`, `silhouettes.js`, `stage.js` and one `MeshStandardMaterial`. A name makes a failure readable.
- Whole numbers in float vectors, such as `vec3(1,0,0)`: `surface.js`, `shared.js`, `materials.js`, `air.js`, `puddle.js`.

## Not checked

- Shader code the game does not link yet: all of `src/map/vista/`, `src/weapons/look/surface.js`, `src/weapons/look/probes.js`. Run the check again when they are wired in.
- The geometry shaders ANGLE generates for `flat` varyings, and real Windows drivers. The input and output code around each shader is our copy of what ANGLE writes.
- The compiler setup is in the scratch folder and is not part of the project. Without it the text rules still run and the report says `NOT RUN`.
