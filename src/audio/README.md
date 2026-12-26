# ctx.audio

Web Audio engine with a manifest, a voice pool, HRTF for near sources, distance tone, occlusion, zone reverb, ducking and a limiter.
Nothing here depends on a file being there: an unknown id, a missing file or a broken part is silent and listed in `ctx.audio.stats`.

## API
| call | meaning |
|---|---|
| `play(id, {pos, follow, volume, rate, delay, key, bus, priority, fadeIn})` | One-shot. Without `pos`/`follow` it is the player's own sound (flat). Returns a token, 0 when nothing plays |
| `stop(token, fade)` | |
| `loop(id, opts)` -> `{set({pos, volume, rate}), stop(fade), playing}` | Endless; waits for its file, comes back after being stolen |
| `music('menu' / 'calm' / 'tension' / 'combat' / 'off')` | Combat stems also follow the fight by themselves |
| `duck(bus, dB, attack, hold, release)`, `muffle(0..1, seconds)` | Push a bus down; close a low-pass over the world |
| `has(id)`, `pick(a, b, ...)`, `load(...ids)`, `stats`, `setListener(camera)` | |
| `tap(system, method, fn)` | Hear a call to another system, e.g. `tap('fx', 'impact', (point, normal, surface) => ...)` |

`?mute` in the address bar turns audio off. Other teams normally call nothing: the parts listen to events and to `ctx.fx`.

## Who owns what
Lead: `index.js`, `engine/`, `worklets/`, `music.js`, `zones.js`. Each specialist owns `parts/<name>.js` (event wiring, already working),
`public/audio/<name>/`, `public/audio/<name>.json` and `tools/audio/<name>.py`. "reverb" also owns `reverb.js`; "mix" owns `mix.js`.
The dev server reads every `<name>.json` directly, so a reload is enough to hear a change. The build reads only `manifest.json`: `build.py merge`.
Part names: rifle smg heavy mechanics footsteps impacts explosions ambience ui music_menu music_combat voices reverb mix.

## public/audio/<name>.json
```json
{ "part": "rifle",
  "sounds": {
    "falk7.fire": { "bus": "weapons", "gain": 0, "gainVar": 1, "rate": [0.98, 1.02], "layers": [
      { "name": "body",  "view": "own",   "files": ["rifle/falk7_own_1.ogg", "..."] },
      { "name": "tail",  "view": "own",   "place": "outdoor", "solo": true, "files": ["..."] },
      { "name": "close", "view": "world", "range": [0, 0, 20, 35], "files": ["..."] },
      { "name": "far",   "view": "world", "range": [20, 35, 300, 400], "files": ["..."] } ] },
    "ui.click": { "bus": "ui", "load": "boot", "files": ["ui/click_1.ogg"] },
    "music.combat": { "bus": "music", "load": "lazy", "stems": [ { "files": ["music_combat/low.ogg"], "intensity": [0, 0.05] }, { "files": ["..."], "intensity": [0.2, 0.5] } ] }
  },
  "impulses": { "siedehalle": { "file": "reverb/siedehalle.ogg", "gain": 0 } } }
```
Entry: `bus` own weapons explosions impacts foley ambience voice ui music | `gain` dB | `gainVar` random +- dB | `rate` [min, max] | `priority` | `max` at once per id |
`near`, `far` metres, `rolloff` | `reverb` send 0..1 | `occlude` | `travel` arrives at the speed of sound (on for weapons and explosions) | `minGap` s |
`load` boot, match (default), idle, lazy | `loopStart`, `loopEnd` s | `loop: true` tells `check` that the ends must meet.
Layer (at most 4 sound at once): `files` (one is picked, never the last two) | `gain` dB | `delay` s | `view` own or world | `place` indoor or outdoor (zone of the source) |
`range` [silent, full, full, silent] m | `solo` the new shot fades out the old tail of the same shooter | `chance` 0..1.
Positioned sounds should be mono files, own weapon, beds and music stereo. A flat mono file is played 3 dB lower so that both match.

## Ids the wiring looks for
- rifle, smg, heavy: `<weapon>.fire`, optional `<weapon>.fire_suppressed`
- mechanics: `weapon.` or `<weapon>.` + `mag_out mag_in bolt bolt_forward pump pump_forward shell_insert empty switch ads_in ads_out melee melee_hit`
- footsteps: `step.<surface>.walk|sprint|crouch`, `land.<surface>`, `slide.<surface>`, `step.gear`, `step.jump` (surfaces: concrete metal wood dirt salt glass water; concrete is the fallback)
- impacts: `impact.<surface>` (also flesh, fabric), `impact.ricochet`, `casing.<surface>`, `bullet.whiz`
- explosions: `explosion` (close, mid, far as layers), `explosion.debris`, `ear.ring`, `smoke.hiss`, `grenade.bounce`
- ambience: `amb.<zone>` (siedehalle kontor pumpenhaus kristallhof verladestrasse kai foerderbruecke), `amb.gull amb.creak amb.drip amb.gust`
- ui: `ui.hover click back open error hitmarker headshot kill round_start round_end`
- voices: `voice.player.hurt effort death breath`, `voice.enemy.hurt death`; words: `voice.enemy.<a|b|c>.call.<kind>`, `voice.enemy.radio.<kind>`, `voice.player.call.<kind>`, control room `voice.radio.<id>`
  (texts: `tools/audio/callouts.py`, who speaks when: `voices/speech.js`, test: `node src/audio/voices/test/run.mjs`). A mode can ask for a line: `events.emit('radio:say', { id: 'ahead' })`
- music: `music.menu`, `music.combat`

## Making files: tools/audio
`PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python`. `tools/audio/build.py` has loading, filters, layering, loops, levelling (`TARGET` per kind of sound) and the `Part` writer:
```python
from build import *                                   # script lives in tools/audio
x = load(FIREARMS / "AR-15/D_32P.wav"); hits = onsets(x, gap=0.3)
shot = decay(trim(cut(x, hits[0] - 0.005, 1.0)), 1.2, start=0.05)
f = save("rifle/falk7_own_1.ogg", saturate(shot, 6), "shot")      # levelled, faded, 48 kHz OGG
Part("rifle").sound("falk7.fire", bus="weapons", layers=[dict(view="own", files=[f])]).write()
```
- `$PY tools/audio/build.py check rifle`  peaks, loudness, clicks, late starts, loop seams
- `$PY tools/audio/build.py look out.png file.ogg ...`  waveform and spectrogram, look at it
- `node tools/audio/listen.mjs out.wav 3 "ctx.events.emit('weapon:fire', {weapon: 'falk7'})"`  through the real engine in a browser, with levels and stats

Everything decoded is kept as float samples (0.19 MB per second and channel). Keep one-shots short, tails under 3 s, and long music on `lazy`. Aim: under 250 MB for all parts.

## Sources
CC0 only. Field recordings of firearms (96 kHz stereo; "near" and "mid" takes, list in Prepared Master Sheet.csv) and the sound library are on disk, paths in build.py.
The two files in `petroulacl__fps-asset-kit/sfx/gunshots` are not audio. The Oculus pack in facebookincubator/Meta-open-sound is CC BY 4.0, not CC0; its instrument samples are CC0.
Never put the maker or model of a recorded weapon into an id, a file name or the game. Record source and licence in `docs/credits/<name>.md`.
