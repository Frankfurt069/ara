# ARA on every GPU: safety plan

Owner: team "gpu-safe". Every team follows section 3. Written 2026-12-25; it merges five research reports, three designs and the interim fix in the tree.
Goal: ARA starts on every GPU. A fault costs one feature, never the whole picture, and strong cards end at "high".

Words used here: **documented** = read in Chromium, ANGLE or Khronos sources; **measured** = run on our Linux machine without a GPU (SwiftShader, or Microsoft's compiler under wine); **inferred** = a conclusion. Nothing here is proven on real Windows hardware.

## 1. Evidence

### Most likely cause: one smoke shader that Direct3D cannot compile
`sunShadow()` in `src/fx/core/particleShader.js` calls `textureLod()` on a `sampler2DShadow` inside the **vertex** shader (material `fx:soft:base_smoke`).

| Step | Status |
|---|---|
| ANGLE turns the call into `SampleCmp`. Vertex shaders do not have it; Microsoft's compiler (FXC) rejects the shader in all three attempts: "error X4532: cannot map expression to vs_5_0 instruction set". | measured with ANGLE's own translator (branch chromium/8154) and d3dcompiler_47, run again for this plan |
| ANGLE lists exactly this case as a known failure on Windows D3D11 (`texturelod.sampler2dshadow_vertex = FAIL`). | documented, deqp_gles3_test_expectations.txt |
| The program still links. Only its info log shows the error. The first draw then raises "Error compiling dynamic vertex executable". | documented, Renderer11.cpp, ProgramD3D.cpp, Context11.cpp |
| Since Chrome 155 such an internal error ends the whole WebGL context (partly since 153). Before, only the draw was missing. | documented, Context.cpp, `loseHardenedContextOnBackendError` |
| It is draw 311 of the 333 draws up to the end of the first menu frame at tier low. | measured |
| `texture()` instead of `textureLod()` becomes `SampleCmpLevelZero` and compiles, with 1 and with 4 shadow taps. The shadow map has no mipmaps, so the picture should stay the same. | measured; same picture inferred |

This fits the facts: a strong card, tier low, the first menu frame, and all 333 draws "submitted", because the page hears about a loss only in a later task.

### What this does not prove
- The person's Chrome version is unknown. Below 153 this error would not end the context, and the cause would be another one.
- Build 8a5b309 draws the same shader in its first menu frame too (draw 298, measured), yet its menu was seen. That build has no context-loss handler, so its HTML menu may have stood over a dead canvas until the match began (inferred).
- Only the tier-low menu and the old build went through the compiler: 38 and 33 programs. Not covered: medium and higher tiers, the vista, later match effects, generated geometry shaders.
- The test fills ANGLE's input and output placeholders with our own script. It is close to ANGLE, not identical.

### Facts the plan depends on
| Fact | Status |
|---|---|
| After a real loss `isContextLost()` is still false and `getError()` still 0 in the same task. A probe that clears to a new value and compares the bytes sees the loss at once (500 of 500 healthy probes passed, the one after the loss failed). | measured |
| A fence alone cannot detect a loss; it only times out. | measured |
| After a real loss (tested with an impossible allocation) the site was blocked at once, `webglcontextrestored` did not fire and `location.reload()` was refused. A new canvas in the same page was refused at 60 s and 112 s and worked at 123 s. F5 worked at once. | measured; same on Windows inferred, it is shared browser code |
| After a mere GPU process crash the context came back after about 1 s, and a reload worked. | measured |
| Three GPU process exits close together can switch WebGL off until Chrome restarts; one is forgiven per 5 minutes. | documented |
| ANGLE stores linked programs, rejected ones included. Loaded from that store, a program has an empty info log. | store code documented; empty log inferred |
| Texture memory is not the cause: the old menu uploaded 640 MB, the failing one 408 MB. | measured |

## 2. Suspects, ranked

| Rank | Suspect | Why | State |
|---|---|---|---|
| 1 | `fx:soft:base_smoke` vertex shader | see above; the only shader that failed | **still in the tree, fix first** |
| 2 | Another shader FXC rejects, in parts not checked yet | same mechanism; could also explain a loss at match start | run the shader check (section 7) on all tiers |
| 3 | Shader versions built at the first draw: byte joint numbers, geometry shader for `gl.POINTS` | rarely used paths | already replaced in the tree |
| 4 | `AraMenuAir`, studio light, SMAA search loops | early exits caused losses in other projects, but all of ours compiled, the old `AraMenuAir` included | low |
| 5 | GPU timer, presenting the canvas | possible, no report found | low; the timer starts late |
| 6 | Full memory, driver hang, an RTX 50 fault, GPU switching | nothing found supports them, or they do not fit | do not spend time here |

## 3. Rules for every team

**Shaders**
1. No `textureLod`, `textureGrad` or offset variants on a shadow sampler. Use `texture()`.
2. Our own fragment shaders: no `break`, `continue`, `return` or `discard` inside a loop. Library shaders may keep theirs if the shader check passes.
3. No vector or matrix component picked by a variable index. No long else-if chains.
4. No `gl.POINTS`, `LINE_LOOP` or `TRIANGLE_FAN`. Use instanced quads.
5. Prefer plain varyings to `flat`. Whole-number varyings must stay `flat` and need the geometry-shader check.
6. Write float literals (`vec3(1., 0., 0.)`), keep `smoothstep` edges in rising order, and never divide by a width that can be 0.
7. Fixed loop limits, bounded samples.

**Drawing**
1. Every material and pass has a clear `name` and belongs to one feature in section 5. A new feature brings its own fallback.
2. Nothing is compiled, uploaded or drawn for the first time during play.
3. Joint numbers are floats. Instance and index counts are finite whole numbers within the buffer.
4. Never read a texture that is being written. Never attach the same texture level twice.
5. Do not change the shadow type, canvas size or tier during the start.

**Safety code**
1. Never use `isContextLost()` in the same task as proof that all is well. Use `alive()` (section 4).
2. Store the name of a feature **before** its first GPU call.
3. Never lower the quality tier or skip a shader because it was "last drawn".
4. Never reload in a loop.

## 4. Building blocks

Keep the interim files and extend them; the only new folder is `src/core/boot/`.

| File | Job |
|---|---|
| `src/core/trace.js` | shader gate: finds rejected programs before their first draw |
| `src/core/boot/probe.js` | `alive()` and `settle()` |
| `src/core/boot/record.js` | everything that is stored |
| `src/core/boot/stages.js` | feature table and the runner |
| `src/core/boot/plain.js` | last step of the ladder |
| `src/core/safety.js` | creates the context, recovery, messages |

**Shader gate.** The interim gate needs three corrections:
- *Wrong pattern (measured).* ANGLE writes " Retrying with …" on the **next line**, so today's pattern also switches off shaders whose second attempt succeeded. Test for `D3D shader compilation failed with skip optimization flags` instead; that is the last attempt. Also treat a false `LINK_STATUS` as rejected.
- *Empty log from the store (inferred).* Insert `#define ARA_GATE 1` after the `#version` line of every shader. The first link under the gate is then always a fresh one with a real log. Remember rejected programs in the record by a hash of their source.
- *Missing object.* Report the rejected program to its feature, which switches to its fallback. Only an unknown program is simply left out.

**Loss probe.** `alive()` owns a 1×1 RGBA8 target. Each call takes the next value from a counter, clears the target to it, reads one pixel into the same array and compares all four bytes. A mismatch means "lost now". Working prototype: `/tmp/claude-0/s/922367658858/scratchpad/work/gpu-safe/plan/s.mjs`.

**End of a step.** `settle()`: `alive()`; then `fenceSync` and `flush`, polled from later tasks; then one more task and `isContextLost()`. If the step drew to the canvas, wait two animation frames as well. A slow fence alone is not a failure. No probe runs after single draws or in normal frames.

**Record.** One key, `localStorage ara.gpu.v1`:
```
{ id, trying: {feature, at} | null, ok: [feature], failed: {feature: {why, at}}, before: [feature], programs: [hash], losses: [time] }
```
- `id` = page version (hashed name of the main file) + the driver string (`UNMASKED_RENDERER_WEBGL`).
- **A failed feature is retried only when `id` changes**, that is, after a new version of the page or a changed driver string. No timer, no reload and no new Chrome version alone brings it back.
- When `id` changes, `failed` moves to `before`, and `ok` and `programs` are cleared; `losses` stays. Features in `before` run last, after the picture is visible, one per visit.
- `pagehide` clears `trying`. A leftover without a loss event counts as a failure only the second time.
- If storage is blocked, carry the state in the address of the reload (`?start=careful&off=air`).
- Once, on the first start with this code: if `ara.gpuLost` is above 0, delete the saved quality, because the old code lowered it. Always delete `ara.gpuLost`, `ara.skipShaders`, `ara.safety.v1` and `ara.start.v2`.

## 5. Start sequence and features

The HTML menu and a still picture of the menu (`public/ui/menu-still.webp`, rendered at high) appear first and need no GPU. Behind them each row runs in its own tasks:

`trying = feature` → compile at most 4 programs → shader gate → upload → one real draw with the real geometry into the real target → `settle()` → `ok`

| # | Feature | What is tried | Fallback for this feature only |
|---|---|---|---|
| 1 | `context` | one `getContext`, clear, `alive()` | wait and retry (section 6) |
| 2 | `target` | RGBA16F render target | tone mapping in the materials, straight to the canvas |
| 3 | `textures` | at most 32 MB per task | the failing group at half size |
| 4 | `sky` | filtered environment light | the same light from a file made in advance |
| 5 | `level` | level materials, one group per step | same textures on a plain standard material |
| 6 | `vista` | distant scenery | sky and fog only |
| 7 | `sunShadow` | shadow map | cleared map: everything lit, baked shading stays, no shader changes |
| 8 | `picture` | composer, depth copy, colour grade, canvas | direct picture with AgX, already in `render.js` |
| | | **the still picture fades out here** | |
| 9 | `bloom` | bloom chain | none |
| 10 | `edges` | SMAA | FXAA, then none |
| 11 | `fx` | smoke, haze, sparks, decals, one layer per step | smoke without sun shadow, then unlit; other layers off one by one |
| 12 | `soldiers` | soldiers and their shadows | plain lit material; in the menu a rendered picture. If skinning itself fails: skinning on the CPU at the lowest detail (speed not measured) |
| 13 | `studio` | portrait light | normal soldier material |
| 14 | `dust` | dust quads | none |
| 15 | `air` | sun beams | none |
| 16 | `ao`, `focus`, `mirror`, `sharpen` | medium tier and above, one step each | that pass off; the wet floor keeps a glossy material without mirror |
| 17 | `match` | first-person weapon, enemy variants, muzzle, impact, blood, explosion | plain material for the failing item |
| 18 | `timer`, `scaling` | GPU timer and dynamic resolution, after 5 s of steady frames | frame time from the CPU; fixed resolution |

- "Einsatz" becomes active only after row 17.
- Set up before row 3: `NoToneMapping`, `PCFShadowMap` (today `main.js` sets another type first) and the final canvas size. Otherwise shaders are built twice.
- Turn off `configuration.depthMips` in n8ao: version 2.1.0 is reported to lose the context on some iPads.
- Later visits with the same `id` run confirmed features in larger groups to start faster.

**Quality.** Fallbacks never touch texture size, resolution or tier, except the one texture group in row 3.
- Strong cards start at `high`: GeForce RTX, Radeon RX 6000 and newer, Arc, Apple M Pro/Max/Ultra. Today `suggestQuality()` returns `medium` for everyone; change it once rows 1 to 17 work.
- Other real GPUs start at `medium`. If the steady GPU time there leaves clear headroom, the next visit starts at `high`.
- Software rendering starts at `low`. A quality the player chose always wins.

## 6. Recovery without a click

**Which feature is blamed?** Every loss switches off exactly one entry:
1. the feature in `trying`; otherwise
2. the feature that first drew a new program since the last `settle()`; otherwise
3. the next one in this order that is still on: `timer` with `scaling`; `air`, `dust` and `studio` together; `fx`.

**Ladder within one visit**

| Start | What runs |
|---|---|
| 1. Full | everything except features in `failed` |
| 2. Careful, after the first loss | confirmed features; the failed one **and every untested one** use their fallback |
| 3. Plain, after a second loss within 15 minutes | `plain.js`, see below |
| Stop, after a third loss | still picture and menu stay, with the failed step and the Chrome version. No further automatic start, so that Chrome does not switch WebGL off |

The next visit starts at "Full" again, without the failed features. Untested ones get their turn then.

**Plain start.** One forward render straight to the canvas using **only core WebGL2**:
- no extensions, no render targets, no composer, no shadow map, no environment filter, no GPU timer
- one simple lit material (sun plus sky light) with the normal colour textures; compressed textures are unpacked to RGBA8
- soldiers, weapon and hits stay visible, so the game is playable. Resolution and texture size stay.

**After a loss**
1. `preventDefault()`, stop the loop, pause the match, store the blame and the time, show the still picture.
2. Wait up to 5 s for `webglcontextrestored`. If it fires, it was a crash: reload at once.
3. Otherwise show "Die Grafik startet in 2:05 von selbst neu. Schneller geht es mit F5." From 130 s after the loss, try a 1×1 canvas every 5 s while the tab is visible. As soon as it gets a context, reload.
4. If the first `getContext` says "was blocked", use the same countdown. It is not a new loss.

**Must change in the interim code:** `guard()` reloads 4 s after the first loss, and `noGraphics()` only asks for F5. After a real loss that reload is refused, so ARA would stay on the F5 message.

F5 is only a faster option. Do not try to get around Chrome's pause, for example with another host name.

## 7. Tests

| Test | Must show |
|---|---|
| **Shader check, blocks every release** (`tools/test/hlsl/`): collect all programs of all tiers in menu, match, all effects and loadout; ANGLE translator, then FXC. Prototype: `/tmp/claude-0/s/922367658858/scratchpad/work/gpu-safe/design-source` | no shader fails all attempts. Control: the old `sunShadow` **must** fail. Do not commit Microsoft's DLL |
| Shader rules as a text check | no violation of section 3 |
| Gate with ANGLE's real log text, **with line breaks** (`hftest.mjs` uses a one-line text today) | a rejected program is never drawn; a program saved by the second attempt is |
| Probe in every step after a real loss (oversized texture) | loss seen in the same task, right feature stored |
| Loss or GPU process crash in every step, then restart | no click; only that feature on its fallback; same tier, same textures |
| Second and third loss | plain picture, then stop without a loop |
| Record: new page version, new driver string, same `id`, blocked storage, old keys | a failed feature returns only in the first two cases |
| Plain start with `getExtension` returning null for everything | menu and match visible and playable |
| Every fallback forced on | screenshot looks right, no GL error |
| Everything healthy | same picture as before; strong card name gives `high`; no `linkProgram` after "Einsatz" becomes active |

`WEBGL_lose_context` does not trigger Chrome's pause, so use a real loss for the recovery tests. Allow about 150 s each and run them in the background.

**Gap:** no test here runs ANGLE on Direct3D 11. Chrome on Windows with `--use-angle=d3d11-warp` would, though without NVIDIA's driver. That needs a Windows runner and the person's consent.

## 8. Order of work

1. `sunShadow`: `texture(uShadowMap, v)` in all five places. The file belongs to the fx team, so assign it explicitly.
2. Shader gate: the three corrections in section 4.
3. Shader check over all tiers; fix what it finds.
4. Recovery timing, record and plain start.
5. Start sequence with fallbacks.
6. `high` for strong cards, then the remaining small rewrites from section 3.

**Release after 1 to 4 at the earliest.** Write `docs/status/gpu-safe.done` only after 6.

Already in the tree, keep it: `AraMenuAir` without early exits, dust as quads, float joint numbers, no probe after each draw.

Optional: `WEBGL_provoking_vertex` with the first-vertex setting avoids ANGLE's extra geometry shader for `flat` varyings (documented). SwiftShader does not offer it, so we cannot test it here.

## 9. Open points
- The cause is very likely but unconfirmed. If ARA still fails, the stored feature and the full Chrome version in the message narrow it to one step.
- The driver string may not change with a driver update; it seems to carry no driver version. Then only a new page version brings a feature back.
- An unknown fault still costs one loss and about 130 s of waiting, unless the player presses F5.
- three 0.188 is outside the range postprocessing 6.39.6 supports (below 0.188). No loss is reported for the pair; decide separately.
