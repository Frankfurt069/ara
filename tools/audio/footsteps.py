"""Builds all steps, landings and slides. Run: $PY tools/audio/footsteps.py [surface ...]   (about a minute for all; a name rebuilds only that surface, "gear" the equipment, "json" only the list)

A step is put together the way a foley artist does it, from recorded pieces (sources: docs/credits/audio-footsteps.md):
  thump    weight of the body, 60-120 Hz            knock    sole of the boot on the ground, 150-900 Hz
  scuff    a real step on that ground, cleaned      crunch   single grains cut out of recordings, scattered under the pressure of the foot
  ring     what the ground itself does: steel plate, plank, water, broken glass
Gaits differ in timing, not only in level: walking rolls heel -> ball -> toe over 0.2 s, sprinting lands on the ball and pushes off early,
crouching sets the foot down slowly, without a click. Landings are two feet, a few ms apart. Slides are grains and scuffs that lose speed.
Everything is seeded: the same script writes the same files."""
from build import *
from scipy.ndimage import gaussian_filter1d, uniform_filter1d
import zlib

LAV = LIBRARY / "lavender-cc0-sounds"
DIRS = dict(fz=(RAW / "petroulacl__fps-asset-kit/sfx/footsteps_flac", "Fantozzi-{}.flac"), v2=(LAV / "100-cc0-sfx-2", "sfx100v2_{}.ogg"), v1=(LAV / "100-CC0-SFX", "{}.ogg"),
            wm=(LAV / "100-CC0-wood-metal-SFX", "{}.ogg"), kn=(LAV / "kenney_impactsounds/Audio", "{}.ogg"), wf=(LAV / "warfork-cc0/sounds/world", "{}.ogg"), js=(LIBRARY / "jinglescript-sfx", "{}.wav"))
TARGET.update(step_walk=-22.0, step_sprint=-18.5, step_crouch=-28.0, step_land=-16.0, step_slide=-19.0, gear=-29.0, gear_hard=-25.0)
used = set()

# ---------- pieces ----------
def db(v): return 10 ** (v / 20)
def norm(x): return (x / max(1e-9, np.abs(x).max())).astype(np.float32)
def shape(x, *points):
    """Envelope from (seconds, dB) points."""
    t = np.arange(len(x)) / SR; return (x * 10 ** (np.interp(t, [p[0] for p in points], [p[1] for p in points]) / 20)).astype(np.float32)
def shelf(x, hz, gain):
    """Everything below hz up or down by gain dB, first order."""
    return (x + lowpass(x, hz, 1) * (db(gain) - 1)).astype(np.float32)
def denoise(x, keep=0.06, q=12):
    """Takes the hiss of the room and the coder out: a gate per frequency band, with the quietest frames as the noise print."""
    f, t, Z = signal.stft(np.pad(x, 1024), SR, nperseg=512, noverlap=384); m = np.abs(Z); print_ = np.percentile(m, q, axis=1, keepdims=True) * 2.6
    g = np.clip((m - print_) / np.maximum(m, 1e-9), keep, 1); g = gaussian_filter1d(gaussian_filter1d(g, 0.8, axis=0), 0.6, axis=1); _, y = signal.istft(Z * g, SR, nperseg=512, noverlap=384); return pad(y[1024:].astype(np.float32), len(x))
_rec = {}
def rec(key, clean=True, hp=45):
    """'kn:footstep_snow_000' -> mono, cleaned, starting on the attack, peak 1."""
    if (key, clean, hp) not in _rec:
        lib, name = key.split(":"); d, pattern = DIRS[lib]; used.add(key); x = load(d / pattern.format(name)); x = mono(x); x = x - np.median(x[-len(x) // 5:]) # some files carry an offset
        if clean and len(x) > 6000: x = denoise(x)
        x = highpass(np.concatenate([np.zeros(960, np.float32), fades(x, 0.0005, 0.012)]), hp); _rec[key, clean, hp] = norm(fades(trim(x, -34), 0.0005, 0.01))
    return _rec[key, clean, hp]
def names(lib, stem, *numbers): return [f"{lib}:{stem.format(n)}" for n in numbers]

class Rng:
    def __init__(self, *key): self.r = np.random.default_rng(zlib.crc32("/".join(map(str, key)).encode()))
    def u(self, a, b): return float(self.r.uniform(a, b))
    def g(self, sd): return float(np.clip(self.r.normal(0, sd), -2.2 * sd, 2.2 * sd))
    def pick(self, items): return items[int(self.r.integers(len(items)))]

_pools = {}
def pool(keys, length=0.018, hp=900, most=40):
    """Single grains: the sharp events of these recordings, each cut out with a fast fall."""
    k = (tuple(keys), length, hp)
    if k not in _pools:
        out = []; n = int(length * SR)
        for key in keys:
            x = highpass(rec(key), hp); e = np.sqrt(uniform_filter1d(x.astype(np.float64) ** 2, 48).clip(0)); slow = np.sqrt(uniform_filter1d(x.astype(np.float64) ** 2, 960).clip(0)) + 1e-6; s = e / slow * np.sqrt(e / e.max())
            for _ in range(most // len(keys) + 2):
                i = int(np.argmax(s)); g = x[max(0, i - 60): i + n]
                if s[i] < 0.12 or len(g) < n // 2: break
                g = shape(g, (0, 0), (length * 0.25, -3), (length, -42)); out.append(norm(fades(g, 0.0004, 0.002))); s[max(0, i - n // 2): i + n // 2] = 0
        _pools[k] = out
    return _pools[k]
def crunch(rng, grains, count, seconds, pressure, pitches=(0.75, 1.35), spread=7.0):
    """`count` grains, dense where `pressure` (points of seconds, 0..1) is high. Most are small and a few are big, as in real gravel."""
    out = np.zeros(int((seconds + 0.05) * SR), np.float32); t = np.linspace(0, seconds, 512); p = np.interp(t, [a for a, _ in pressure], [b for _, b in pressure]); c = np.cumsum(p) / p.sum()
    for u in np.sort(rng.r.random(count)):
        at = float(np.interp(u, c, t)); g = pitch(rng.pick(grains), rng.u(*pitches)); level_ = db(-abs(rng.g(spread)) * 1.4) * math.sqrt(np.interp(at, t, p) + 0.05); i = int(at * SR); j = min(len(out), i + len(g)); out[i:j] += g[: j - i] * level_ * rng.pick((-1, 1))
    return norm(out)
def thump(rng, f0, f1, fall, seconds60, drive=1.6):
    t = np.arange(int(seconds60 * 1.3 * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / fall); y = np.sin(2 * math.pi * np.cumsum(f * rng.u(0.94, 1.06)) / SR) * np.minimum(1, t / 0.0025) * 10 ** (-3 * t / seconds60); return norm(np.tanh(drive * y))
def scuff(rng, keys, length, tilt=0.0, pitches=(0.9, 1.12)):
    """A recorded step, repitched and cut to length, so that one recording gives many."""
    x = pitch(rec(rng.pick(keys)), rng.u(*pitches)); i = rng.u(0, max(0, min(0.05, len(x) / SR - length))); x = pad(x[int(i * SR):], (length + 0.01) * SR)
    if tilt: x = peak(x, 4500, tilt, 0.5)
    return norm(fades(shape(x, (0, 0), (0.02, -5), (length, -20)), 0.001, length * 0.5))
def smear(rng, keys, seconds, grain=0.09, pitches=(0.8, 1.15), hp=250):
    """Endless scraping out of short recordings: overlapping windows from random places, so nothing repeats."""
    out = np.zeros(int((seconds + 0.3) * SR), np.float32); hop = grain / 4; at = 0.0; src = [highpass(rec(k), hp) for k in keys]
    while at < seconds:
        x = pitch(rng.pick(src), rng.u(*pitches)); n = min(int(grain * rng.u(0.7, 1.3) * SR), len(x) - 1); a = int(rng.r.integers(max(1, len(x) - n))); g = x[a: a + n]; r = np.sqrt((g ** 2).mean()) + 1e-3; i = int(at * SR)
        g = g / r * np.hanning(len(g)) * db(rng.g(2.0)); out[i: i + len(g)] += g[: len(out) - i]; at += hop * rng.u(0.6, 1.4)
    return norm(np.tanh(out[: int(seconds * SR)] * 0.35))
def soft(x, ms): return fades(x, ms / 1000, 0.01)

# ---------- grounds ----------
STONE = names("fz", "Stone{}", "L1", "L2", "L3", "R1", "R2", "R3"); SAND = names("fz", "Sand{}", "L1", "L2", "L3", "R1", "R2", "R3"); PEBBLES = names("v2", "stones_0{}", 1, 2, 3)
SNOW = names("kn", "footstep_snow_00{}", 0, 1, 2, 3, 4); TAP = names("kn", "footstep_concrete_00{}", 0, 1, 2, 3, 4); GRASS = names("kn", "footstep_grass_00{}", 0, 1, 2, 3, 4); PAD = names("kn", "footstep_carpet_00{}", 0, 1, 3)
WET = names("v2", "footstep_wet_0{}", 1, 2, 3); SPLASH = names("v1", "splash_0{}", 1, 2); PLATE = names("kn", "impactPlate_light_00{}", 0, 1, 2, 3, 4); PLATE2 = names("kn", "impactPlate_medium_00{}", 0, 1, 2, 3, 4); STEEL = names("wf", "ft_step_met{}", 1, 2, 3)
SHEET = names("wm", "metal_sheet_0{}", 1, 2, 3, 5, 6); PLANK = names("kn", "impactPlank_medium_00{}", 0, 1, 2, 3, 4); BOARD = names("v2", "footstep_wood_0{}", 1, 2, 3, 4); FLOOR = names("wf", "ft_step{}", 1, 2, 3); KNOCK = names("wm", "wood_hit_0{}", 5, 8, 9)
HEEL = ["v2:wood_04", "v2:wood_hit_03", "wm:wood_hit_04", "wm:wood_hit_01", "wm:hammer_04"]; CLANK = ["wm:metal_hit_01", "wm:metal_hit_03", "v2:metal_hit_01", "wm:metal_sheet_01"]
SHARD = [*names("v2", "glass_0{}", 3, 4, 6), *names("v1", "glass_0{}", 1, 3, 4, 5)]; CREAK = names("wm", "wood_squeak_0{}", 1, 2); CRACK = names("wm", "wood_cracking_0{}", 1, 2, 3, 4); SOFT = names("kn", "impactSoft_medium_00{}", 0, 1, 2, 3, 4); DEEP = names("kn", "impactSoft_heavy_00{}", 0, 1, 2, 3, 4)

# One contact of the sole with the ground. Every ground returns (signal, dB, start s) tracks for a contact of the given weight (0 = normal, + harder), brightness b in dB, and `n` = amount of loose material.
def sole(rng, w, kn=0.0, th=0.0, keys=TAP):
    return [(pitch(rec(rng.pick(SOFT)), rng.u(0.95, 1.3)), -3 + w + th, 0), (thump(rng, 135, 78, 0.012, 0.085), -8 + w + th, 0.001), (pitch(rec(rng.pick(keys)), rng.u(0.85, 1.25)), -2 + w * 0.6 + kn, 0)]
def snap(rng, pitches=(0.75, 1.1)):
    """The edge of a hard rubber heel: all frequencies at once, gone after 20 ms."""
    return norm(shape(pitch(rec(rng.pick(HEEL)), rng.u(*pitches))[: int(0.05 * SR)], (0, 0), (0.006, -4), (0.03, -34), (0.05, -60)))
def click(rng, keys=PEBBLES, hp=1500): return norm(highpass(rng.pick(pool(keys, 0.012, 1200)), hp))

def concrete(rng, w, b, n):
    return sole(rng, w, 1) + [(snap(rng), -1 + w + b * 0.5, 0), (scuff(rng, STONE, 0.09, b), -4 + w * 0.5, 0), (click(rng), -10 + w + b, 0), (crunch(rng, pool(STONE + PEBBLES), int(12 * n), 0.09, [(0, 1), (0.02, 0.8), (0.09, 0.05)]), -8 + b, 0.002), (highpass(scuff(rng, WET, 0.09), 1500), -17, 0.004)]
def metal(rng, w, b, n):
    ring = shape(pitch(rec(rng.pick(PLATE)), rng.u(0.72, 0.95)), (0, 0), (0.05, -5), (0.3, -34)); body = shape(pitch(rec(rng.pick(PLATE2)), rng.u(0.95, 1.2)), (0, 0), (0.06, -7), (0.28, -40))
    return sole(rng, w, -3, -2) + [(pitch(rec(rng.pick(STEEL)), rng.u(0.8, 1.05)), -3 + w * 0.6, 0), (ring, -2 + w + b, 0), (highpass(body, 140), -6 + w, 0.001), (snap(rng, (0.9, 1.3)), -6 + w + b, 0), (shape(highpass(pitch(rec(rng.pick(CLANK)), rng.u(0.7, 1.0)), 500), (0, 0), (0.05, -6), (0.22, -40)), -4 + w + b, 0), (scuff(rng, STONE, 0.06, b), -14, 0), (crunch(rng, pool(PEBBLES), int(4 * n), 0.08, [(0, 1), (0.08, 0.1)]), -20 + b, 0.003)]
def wood(rng, w, b, n):
    hollow = shape(pitch(rec(rng.pick(BOARD)), rng.u(0.95, 1.3)), (0, 0), (0.1, -4), (0.22, -34))
    return [(pitch(rec(rng.pick(PLANK)), rng.u(0.95, 1.35)), 0 + w, 0), (highpass(hollow, 70), -5 + w, 0), (pitch(rec(rng.pick(KNOCK)), rng.u(0.8, 1.1)), -5 + w, 0), (pitch(rec(rng.pick(FLOOR)), rng.u(0.9, 1.2)), -5 + w * 0.7, 0), (scuff(rng, STONE, 0.07, b), -13 + w * 0.3, 0), (snap(rng, (0.6, 0.85)), -5 + w + b, 0), (click(rng, CRACK, 1100), -15 + w + b, 0), (crunch(rng, pool(PEBBLES + STONE), int(5 * n), 0.09, [(0, 1), (0.09, 0.1)]), -21 + b, 0.004)]
def dirt(rng, w, b, n):
    return sole(rng, w, -4, 1, GRASS) + [(lowpass(snap(rng, (0.5, 0.7)), 1600), -7 + w, 0), (lowpass(scuff(rng, SAND, 0.13, b, (0.65, 0.85)), 4200, 1), -1 + w * 0.4, 0), (pitch(rec(rng.pick(SNOW)), rng.u(0.6, 0.75)), -8 + w * 0.4, 0.002), (crunch(rng, pool(SAND + STONE, 0.022, 500), int(26 * n), 0.13, [(0, 0.7), (0.03, 1), (0.13, 0.05)], (0.4, 0.8)), -3 + b, 0.001), (crunch(rng, pool(PEBBLES), int(4 * n), 0.13, [(0, 1), (0.13, 0.2)], (0.55, 0.9)), -14 + b, 0.004), (lowpass(pitch(scuff(rng, WET, 0.11), 0.8), 4200), -13, 0.008)]
def salt(rng, w, b, n):
    """Coarse crystals: a dry, squeaking crunch, much longer and brighter than earth."""
    return sole(rng, w - 2, -8, 1, GRASS) + [(snap(rng), -10 + w, 0), (pitch(rec(rng.pick(SNOW)), rng.u(1.0, 1.3)), -4 + w * 0.4, 0), (highpass(pitch(rec(rng.pick(SNOW)), rng.u(1.7, 2.2)), 700), -4 + b, 0.004), (crunch(rng, pool(STONE + SAND + PEBBLES, 0.014, 1500), int(62 * n), 0.15, [(0, 0.5), (0.02, 1), (0.08, 0.7), (0.15, 0.05)], (0.95, 1.7), 5.0), -2 + b, 0), (crunch(rng, pool(SHARD, 0.008, 4000), int(9 * n), 0.14, [(0, 0.7), (0.04, 1), (0.14, 0.1)], (1.0, 1.5)), -18 + b, 0.004)]
def glass(rng, w, b, n):
    """Shards on a hard floor: they crack under the load, then the small ones skitter away."""
    big = rng.pick(pool(SHARD, 0.09, 1200, 24))
    return [(s, g - 2, a) for s, g, a in concrete(rng, w, b - 1, n * 0.6)] + [(pitch(big, rng.u(0.85, 1.25)), -5 + w * 0.5, rng.u(0, 0.01)), (crunch(rng, pool(SHARD, 0.03, 2000), int(20 * n), 0.15, [(0, 1), (0.03, 0.9), (0.15, 0.15)], (0.8, 1.6)), -3 + b, 0), (crunch(rng, pool(SHARD, 0.05, 2500), max(2, int(5 * n)), 0.17, [(0, 0.1), (0.06, 1), (0.17, 0.2)], (1.0, 1.7)), -13 + b, 0.02), (crunch(rng, pool(CRACK, 0.008, 2500), int(6 * n), 0.05, [(0, 1), (0.05, 0.1)]), -9 + b, 0)]
def water(rng, w, b, n):
    """A puddle a few cm deep on concrete: slap, spray, then drops."""
    spray = shape(pitch(rec(rng.pick(SPLASH)), rng.u(0.85, 1.25)), (0, 0), (0.12, -4), (0.32 + 0.08 * n, -36)); drops = crunch(rng, pool(SPLASH + WET, 0.022, 1200), int(16 * n), 0.26, [(0, 0.6), (0.06, 1), (0.26, 0.15)], (0.8, 1.7))
    return sole(rng, w, -3, 0) + [(spray, -2 + w * 0.6 + b * 0.5, 0), (lowpass(pitch(rec("wf:water_in"), rng.u(1.2, 1.7))[: int(0.25 * SR)], 1800), -9 + w, 0), (pitch(scuff(rng, WET, 0.13), rng.u(0.85, 1.1)), -5, 0), (drops, -8 + b, 0.03), (snap(rng), -7 + w, 0), (scuff(rng, STONE, 0.07, b), -14, 0)]
def fabric(rng, w, b, n):
    return [(pitch(rec(rng.pick(SOFT)), rng.u(0.9, 1.2)), -1 + w, 0), (pitch(rec(rng.pick(PAD)), rng.u(0.7, 0.95)), -1 + w, 0), (lowpass(scuff(rng, SAND, 0.12, 0), 3200), -10, 0.002), (lowpass(scuff(rng, names("js", "cloth-{}", 1, 2), 0.14), 4500), -9 + w * 0.3, 0.004)]

# amount of loose material left behind when the foot turns or pushes off: (recordings, dB, length s)
DRAG = dict(concrete=(STONE, 0, 0.09), metal=(STONE, -5, 0.06), wood=(STONE, -4, 0.07), dirt=(SAND, -1, 0.11), salt=(SNOW + SAND, 3, 0.12), glass=(STONE, 0, 0.09), water=(WET, 2, 0.12), fabric=(SAND, -9, 0.08))
GROUND = dict(concrete=concrete, metal=metal, wood=wood, dirt=dirt, salt=salt, glass=glass, water=water, fabric=fabric)
LOOSE = {"dirt", "salt", "water", "glass"}

def contact(s, rng, w=0.0, b=0.0, n=1.0): return norm(mix(*GROUND[s](rng, w, b, n)))
def finish(x, seconds, kind, drive=3.0, hp=48, top=None, bass=-7.0):
    x = shelf(x, 170, bass) # steps are felt, but the weapon owns the deep end
    if top: x = lowpass(x, top, 1)
    x = trim(highpass(x, hp), -36); x = pad(x, seconds * SR); x = saturate(norm(x), drive); return fades(x, 0.0006, min(0.09, seconds * 0.35))
def wipe(s, rng, extra=0.0):
    keys, g, l = DRAG[s]; return (soft(highpass(scuff(rng, keys, l * rng.u(0.85, 1.2)), 350), 12), g + extra)

# ---------- gaits ----------
def walk(s, k):
    rng = Rng(s, "walk", k); roll = rng.u(0.075, 0.105); toe, tg = wipe(s, rng, -15 + rng.g(2)); tail = 0.06 if s in LOOSE | {"metal"} else 0
    tracks = [(contact(s, rng, 0, 0), 0, 0), (contact(s, rng, -4, -1.5, 0.8), -6.5 + rng.g(1.2), roll), (toe, tg, roll + rng.u(0.05, 0.08))]
    if s == "wood" and k in (2, 5): tracks.append((soft(lowpass(pitch(rec(CREAK[k == 5]), rng.u(0.9, 1.1)), 3500), 15), -17, 0.05))
    return finish(mix(*tracks), 0.27 + tail, "step_walk")
def sprint(s, k):
    rng = Rng(s, "sprint", k); push, pg = wipe(s, rng, -12 + rng.g(1.5)); tail = 0.07 if s in LOOSE | {"metal"} else 0
    return finish(mix((contact(s, rng, 3, 1.5, 1.3), 0, 0), (contact(s, rng, 0, 0.5, 1.0), -5 + rng.g(1), rng.u(0.026, 0.042)), (push, pg, rng.u(0.085, 0.115)), (crunch(rng, pool(STONE + PEBBLES), 5, 0.1, [(0, 1), (0.1, 0.4)]) if s != "fabric" else silence(0.1), -22, 0.12)), 0.27 + tail, "step_sprint", 5)
def crouch(s, k):
    rng = Rng(s, "crouch", k); keys, g, l = DRAG[s]; place = soft(highpass(scuff(rng, keys, 0.1), 300), 18)
    return finish(mix((soft(contact(s, rng, -7, -4, 0.7), 5), 0, 0.02), (place, g - 9, 0), (soft(highpass(scuff(rng, keys, 0.12), 300), 30), g - 14, 0.075), (soft(contact(s, rng, -9, -5, 0.6), 8), -4 + rng.g(1), rng.u(0.13, 0.17))), 0.36, "step_crouch", 1.5, 50, 6500)
def land(s, k):
    rng = Rng(s, "land", k); second = rng.u(0.018, 0.04); slip, sg = wipe(s, rng, -9)
    body = [(thump(rng, 130, 55, 0.02, 0.13, 2.2), -5, 0), (shape(pitch(rec(rng.pick(DEEP)), rng.u(0.8, 1.1)), (0, 0), (0.05, -6), (0.17, -44)), -5, 0.001), (snap(rng, (0.55, 0.8)), -5, 0), (shape(pitch(rec(rng.pick(names("kn", "impactPunch_medium_00{}", 0, 1, 2, 3, 4))), rng.u(0.7, 0.9)), (0, 0), (0.14, -30)), -5, 0.002)]
    more = {"metal": [(shape(pitch(rec(rng.pick(names("kn", "impactPlate_heavy_00{}", 0, 1, 2, 3, 4))), rng.u(1.0, 1.3)), (0, 0), (0.1, -5), (0.6, -40)), -5, 0), (shape(rec(rng.pick(SHEET)), (0, 0), (0.35, -30)), -13, 0.01)],
            "wood": [(pitch(rec(rng.pick(names("kn", "impactWood_heavy_00{}", 0, 1, 2, 3, 4))), rng.u(0.7, 0.9)), -6, 0), (soft(lowpass(pitch(rec(rng.pick(CREAK)), rng.u(0.75, 0.95)), 3000), 20), -19, 0.1)],
            "water": [(pitch(rec(rng.pick(SPLASH)), rng.u(0.65, 0.85)), -2, 0.004), (pitch(rec("wf:water_in"), rng.u(0.95, 1.2)), -8, 0.01)],
            "glass": [(crunch(rng, pool(SHARD, 0.09, 1200, 24), 9, 0.3, [(0, 1), (0.06, 0.7), (0.3, 0.2)], (0.7, 1.3)), -5, 0)],
            "salt": [(crunch(rng, pool(STONE + SAND, 0.014, 1500), 90, 0.32, [(0, 0.8), (0.04, 1), (0.32, 0.03)], (0.9, 1.6)), -8, 0)], "dirt": [(crunch(rng, pool(SAND + PEBBLES, 0.022, 500), 40, 0.3, [(0, 1), (0.3, 0.05)], (0.5, 1.0)), -10, 0)],
            "concrete": [(crunch(rng, pool(STONE + PEBBLES), 22, 0.26, [(0, 1), (0.26, 0.1)]), -13, 0)], "fabric": []}[s]
    return finish(mix(*body, *more, (contact(s, rng, 5, 1.5, 1.6), 0, 0), (contact(s, rng, 3, 0, 1.4), -3.5, second), (slip, sg, rng.u(0.1, 0.16))), 0.62 if s in LOOSE | {"metal"} else 0.45, "step_land", 6, 38, bass=-5.0)

# slide: (recordings for the scrape, window s, pitches, dB) + grains (pool keys, per second, dB) + start brightness and end brightness in Hz
SLIDE = dict(concrete=(STONE, 0.08, (0.75, 1.1), 0, STONE + PEBBLES, 130, -8, 9500, 2600), metal=(STONE, 0.07, (0.95, 1.3), -3, PEBBLES, 45, -15, 11000, 3200), wood=(STONE + SAND, 0.09, (0.6, 0.85), 0, STONE, 60, -14, 6500, 1900),
             dirt=(SAND, 0.1, (0.6, 0.95), 0, SAND + PEBBLES, 150, -6, 7000, 1700), salt=(SNOW + SAND, 0.08, (1.1, 1.7), 0, STONE + SAND + PEBBLES, 420, -1, 14000, 3600), glass=(STONE, 0.08, (0.8, 1.15), -2, SHARD, 95, -2, 13000, 4200),
             water=(SPLASH + WET, 0.13, (0.75, 1.15), 0, SPLASH + WET, 60, -9, 12000, 2600), fabric=(SAND, 0.11, (0.5, 0.75), 0, SAND, 20, -20, 3600, 1100))
def slide(s, k):
    """Starts with the body going down, then a scrape that slows: quieter, darker and with wider gaps. 0.95 s, the game cuts it when the slide ends early."""
    rng = Rng(s, "slide", k); keys, win, pit, g, grains, rate, gg, hz0, hz1 = SLIDE[s]; T = 1.02; t = np.arange(int(T * SR)) / SR; speed = np.interp(t, [0, 0.06, 0.55, 0.85, T], [0.75, 1, 0.72, 0.36, 0.0])
    scrape = pad(smear(rng, keys, T, win, pit), T * SR); wob = np.exp(gaussian_filter1d(rng.r.standard_normal(len(t)), 0.022 * SR) * math.sqrt(0.022 * SR) * 0.55); scrape = norm(scrape * np.clip(wob, 0.45, 1.9)) # stick and slip
    grit = pad(crunch(rng, pool(grains, 0.03 if s == "glass" else 0.016, 1500 if s != "dirt" else 600), int(rate * T), T - 0.1, [(0, 0.8), (0.07, 1), (0.6, 0.6), (T - 0.1, 0.05)], (0.8, 1.5) if s != "dirt" else (0.5, 1.0)), T * SR)
    x = mix((norm(scrape), g), (grit, gg)); a, m, c = lowpass(x, hz0, 1), lowpass(x, math.sqrt(hz0 * hz1), 1), lowpass(x, hz1, 1); q = np.clip(t / 0.9, 0, 1) # darker as it slows
    x = a * np.clip(1 - 2 * q, 0, 1) + m * (1 - np.abs(2 * q - 1)) + c * np.clip(2 * q - 1, 0, 1); x = norm((x * speed ** 1.3).astype(np.float32))
    rumble = norm(bandpass(noise(T, 1.5, int(rng.u(0, 1e6))), 55, 230)) * speed ** 1.6; extra = []
    if s == "metal": extra = [(shape(pitch(rec(rng.pick(SHEET)), rng.u(0.6, 0.8)), (0, 0), (0.45, -26)), -9, 0.03), (norm(bandpass(scrape, 380, 900, 1)) * speed.astype(np.float32), -8, 0)]
    if s == "wood": extra = [(norm(bandpass(scrape, 160, 420, 1)) * speed.astype(np.float32), -4, 0)] + [(pitch(rec(rng.pick(KNOCK)), rng.u(0.9, 1.3)), -14 - 2 * i, 0.12 + 0.17 * i + rng.u(0, 0.05)) for i in range(4)] # over the joints
    low = norm(lowpass(pad(smear(rng, keys, T, win * 1.6, (0.32, 0.5), 60), T * SR), 700)) * speed.astype(np.float32) # the body dragging behind the boots
    return finish(mix((x, 0), (low, -7), (rumble.astype(np.float32), -13), (contact(s, rng, 2, -1, 1.2), -2, 0), (contact(s, rng, -3, -3, 0.8), -11, rng.u(0.09, 0.13)), *extra), 1.0, "step_slide", 4, bass=-3.0)

# ---------- equipment: stereo, only for the wearer and very near enemies ----------
def equipment(kind, k):
    rng = Rng("gear", kind, k); hard = kind != "step"; T = dict(step=0.24, land=0.42, jump=0.34, slide=0.6)[kind]; out = []
    for ear in range(2):
        cloth = lowpass(pad(pitch(rec(rng.pick(names("js", "cloth-{}", 1, 2)), hp=140), rng.u(1.0, 1.5)), T * SR), 5200, 1); rub = shape(bandpass(pad(pitch(rec(rng.pick(SAND)), rng.u(0.35, 0.5)), T * SR), 500, 4200, 1), (0, -8), (T * 0.3, 0), (T, -36)) # nylon on nylon
        metal_ = crunch(rng, pool([*names("wm", "keys_0{}", 1, 2, 3), *names("wm", "metal_spring_0{}", 1, 2), "wm:metal_close_01"], 0.04, 1200), 7 if hard else 3, T * 0.7, [(0, 1), (T * 0.35, 0.8), (T * 0.7, 0.2)], (0.55, 0.95))
        strap = crunch(rng, pool(names("wm", "wood_hammer_0{}", 1, 2) + PAD, 0.03, 300), 4 if hard else 2, T * 0.5, [(0, 1), (T * 0.5, 0.4)], (0.7, 1.2))
        out.append(mix((soft(norm(cloth), 6), 0), (norm(rub), -3), (lowpass(metal_, 6500, 1), -13 if hard else -19, 0.01), (strap, -8 if hard else -13, 0.012))[: int(T * SR)])
    x = np.stack([pad(o, T * SR) for o in out], 1); m = x.mean(axis=1, keepdims=True); x = m + (x - m) * 0.75; return fades(saturate(norm(highpass(x.astype(np.float32), 110)), 2), 0.004, T * 0.4)

GAITS = dict(walk=(walk, 8), sprint=(sprint, 8), crouch=(crouch, 6), land=(land, 6), slide=(slide, 6))

def build(only=()):
    files = {}
    for s in GROUND:
        for g, (fn, count) in GAITS.items():
            files[s, g] = []
            for k in range(count):
                rel = f"footsteps/{s}_{g}_{k + 1}.ogg"; files[s, g].append(rel)
                if not only or s in only: save(rel, level(fn(s, k), f"step_{g}"), quality=5)
        if not only or s in only: print(s, flush=True)
    for kind, count in dict(step=8, land=6, jump=6, slide=6).items():
        files["gear", kind] = []
        for k in range(count):
            rel = f"footsteps/gear_{kind}_{k + 1}.ogg"; files["gear", kind].append(rel)
            if not only or "gear" in only: save(rel, level(equipment(kind, k), "gear" if kind == "step" else "gear_hard"), quality=5)
    p = Part("footsteps")
    # The enemy's steps are information: they are played louder than one's own, and carry far enough to turn round in time.
    def views(f, up): return [dict(name="own", view="own", files=f), dict(name="world", view="world", gain=up, files=f)]
    for s in GROUND:
        p.sound(f"step.{s}.walk", bus="foley", gainVar=1.2, rate=[0.95, 1.06], near=2, far=26, reverb=0.3, max=8, layers=views(files[s, "walk"], 6))
        p.sound(f"step.{s}.sprint", bus="foley", gainVar=1.0, rate=[0.95, 1.05], near=2.5, far=36, reverb=0.35, max=8, layers=views(files[s, "sprint"], 5))
        p.sound(f"step.{s}.crouch", bus="foley", gainVar=1.5, rate=[0.93, 1.06], near=1.2, far=11, reverb=0.2, max=6, layers=views(files[s, "crouch"], 4))
        hard = [dict(name="gear", gain=-1, files=files["gear", "land"])]
        p.sound(f"land.{s}", bus="foley", gainVar=0.8, rate=[0.95, 1.05], near=2.5, far=36, reverb=0.4, priority=55, max=4, layers=views(files[s, "land"], 3) + hard)
        p.sound(f"slide.{s}", bus="foley", gainVar=0.8, rate=[0.96, 1.05], near=2.5, far=32, reverb=0.3, priority=55, max=3, layers=views(files[s, "slide"], 3) + [dict(name="gear", gain=0, files=files["gear", "slide"])])
    p.sound("step.gear", bus="foley", gainVar=2, rate=[0.92, 1.08], near=1, far=9, reverb=0.1, max=4, files=files["gear", "step"])
    p.sound("step.jump", bus="foley", gainVar=1, rate=[0.95, 1.05], near=1.5, far=14, reverb=0.2, max=2, files=files["gear", "jump"])
    for id in ("step.concrete.walk", "step.concrete.sprint", "land.concrete", "step.gear", "step.jump"): p.sounds[id]["load"] = "boot" # needed in the first second of a match
    p.write()

if __name__ == "__main__":
    build(sys.argv[1:])
    if used: print("recordings used:", *sorted(used))
