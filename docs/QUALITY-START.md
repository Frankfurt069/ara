# Start and quality: the careful climb

ARA starts in a form that is known to work on this computer and gets better by at most **one step per start**. A step that ends in a lost picture is taken back, exactly that one, and not tried again until a new version is out.

Files: `src/core/startup.js` (rules, no browser needed), `safety.js` (context, restart, watching the run), `settings.js` (who chose the quality), `tiers.js`, `dynamicResolution.js`, `compressed.js`.

## Two scales

| Start level (`ctx.safeLevel`) | Quality (`settings.quality`) |
|---|---|
| 0 everything | `high`: up to 3840 x 2400, compressed 2K map textures |
| 1 no soldier scene in the menu, no GPU timer | `medium`: up to 1920 x 1080 |
| 2 no post-processing | `low`: up to 1600 x 900 |
| 3 also no shadows | `ultra` is only ever chosen by hand |

Order of the steps: level 3 → 2 → 1, then `low` → `medium` → `high`, then level 1 → 0. The picture matters most, and the scene in the menu, where the early losses happened, comes last.

## Which card goes how far

| Group | Examples | First start | Highest by itself |
|---|---|---|---|
| strong | RTX 2060 and up (not 2050, 3050), RX 6600 and up, Arc A5/A7/B5, Apple Pro/Max/Ultra | medium | high |
| middle | GTX 10/16, RTX 3050, RX 500/5000, Apple M, Firefox ("or similar"), unknown | medium | high, only with measured time to spare |
| weak | Intel UHD/Iris, Radeon Graphics, MX, GTX 900 and older, phones | low | medium, only with measured time to spare |
| software | SwiftShader | low | low |

Without BC7 textures, or with under 4 GB of memory, `medium` is the limit. "Time to spare" needs the GPU timer.

## One run

1. **Before anything is drawn** `firstQuality()` reads the record, judges how the last run ended and takes at most one step. The marker is stored before the step. If storing fails, there is no step.
2. **Calm:** 20 s of drawn frames in a visible tab, textures loaded, picture passes intact. The next start may then climb.
3. **In the menu:** after 35 s a quality step happens at once, if this start had none. Never during a match; start levels only change with a start.
4. **Proof:** a step counts as proven after a calm run *from the start* with at least 12 s of a match. Until then it can be taken back.

| What happens | Answer |
|---|---|
| Context lost with an unproven step | back by that step, the combination is blocked for this version, restart after 4 s |
| Context lost without one | start level one simpler; it climbs back; blocked after two losses. At level 3 the quality drops instead |
| Tab crashed without a word | step taken back, one more try later, then blocked |
| Closed twice while loading | step taken back and blocked |
| Picture pass fails, compressed textures do not work | next start takes the step back, without a step it gets one level simpler (down to 2) |
| Under 35 fps for 40 s at the lowest resolution, because of the card | next start one quality lower, which then stays |
| Chrome refuses 3D after a loss | countdown, a tiny canvas tests every 5 s, then restart. F5 is faster |

**The player's choice always wins.** `settings.qualityBy` is `auto` or `hand`; any quality other than the automatic one that the menu stores makes it `hand`. Then only start levels climb. A quality from the time before the climb counts as chosen by hand, except values the old code wrote itself: `medium`, and `low` or `medium` after losses.

Example, the RTX 5080 laptop with `low` and level 1 stored: start 1 `low`, after 35 s in the menu `medium`; start 2 `high` in 4K; start 3 also with the menu scene. Someone who starts a match straight away needs one start more.

## Resolution

`high` keeps every pixel (`holdFps`) while the frame rate stays above 60, then lowers the resolution to 50 % at most. A target frame rate other than the default 120 was set by the player and comes first. The canvas never exceeds the pixels of the screen: true 4K needs a 4K screen.

## Compressed textures

- From `textureSize` 2048 on (`high`, `ultra`) the map library takes KTX2 files from `public/textures-gpu/`, BC7 on the card, 1 byte per pixel. `low` and `medium` stay as they were.
- `packedTextures()` in `safety.js` connects them to `ctx.assets.library`. `ctx.packed` counts `{ ok, failed }`. A missing file or transcoder leads to the WebP file.
- Measured at 3840 x 2160 on `high`, in a match without enemies: 1178 MB in all instead of 1912 MB. About 700 MB of that are picture buffers.
- Build: see `docs/credits/compress.md`. All map sets in use are done, in 2K; `MapRust` also in 4K. No new sources.
- **4K files:** the encoder refuses more than 12.5 million pixels. The limit is one number in its WASM file, to be raised in memory in `tools/compress/basis.mjs`: find the bytes `0b41808080060b2202ad`, set the sixth to `0x20`, then pass the result as `wasmBinary`. One 4K map takes 50 to 120 s.

## Record

`localStorage ara.climb.v1`, one entry per graphics card name, fields explained at the top of `startup.js`. A new version (file name of the main script) clears what was blocked. A second open tab changes nothing. If storage is blocked, only the simpler restart works, through `window.name`.

## Tests

    node --test tools/test/climb.test.mjs                                                 rules, card groups, resolution
    tools/test/heavy.sh node tools/test/start-cases.mjs <site> <out> <case>               built site in the browser

Cases: `user healthy fxc losses level0..3 climb climbloss climbscene hand nopack blocked`. Address: `?quality=high` and `?safe=1` force a value and store nothing, `?climb=0` switches the climb off, `?climb=3` counts 3 s as calm and ignores slowness (tests).

Not testable here: a real card. Losses in the tests come from `WEBGL_lose_context`, card names are faked, and nothing is said about the frame rate on real hardware.
