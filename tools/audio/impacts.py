"""Builds bullet impacts per surface, ricochets, near misses and ejected casings from CC0 recordings.
  $PY tools/audio/impacts.py [impact | casing | ricochet | whiz] [surface ...]     no argument = everything (about 2 minutes on a free machine)
An impact is body (strike, stereo-free) + debris (fragments landing, close only) + far (darker, from 20 m on). Every layer has several takes, so
7 bodies x 5 debris files give 35 different hits per surface. Sources: docs/credits/audio-impacts.md. Shaping helpers come from rifle.py."""
from build import *
from rifle import lift, shape, norm, thump, darken, balance, follow, db
from scipy.ndimage import gaussian_filter1d
from urllib.parse import quote
from functools import lru_cache

# ---------- sources ----------
LAV = LIBRARY / "lavender-cc0-sounds"; EXTRA = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-impacts/lib")
PINNED = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/"
PACK = dict(wm="100-CC0-wood-metal-SFX", a="100-CC0-SFX", b="100-cc0-sfx-2", k="kenney_impactsounds/Audio", f="75-cc0-breaking-falling-hit-sfx", w="40-cc0-water-splash-slime-sfx", r="80-CC0-RPG-SFX", bang="25-CC0-bang-sfx")
def path(key):
    """'wm/metal_hit_01' -> file. Packs that are not in the shared copy are fetched once from the same pinned revision of the library."""
    p, n = key.split("/"); n = {"b": "sfx100v2_", "f": "bfh1_"}.get(p, "") + n
    if p == "step": return RAW / f"petroulacl__fps-asset-kit/sfx/footsteps_flac/Fantozzi-{n}.flac"
    rel = f"lavender-cc0-sounds/{PACK[p]}/{n}.ogg" if p in PACK else f"{p.replace('_', '/')}/{n}.wav"
    for base in (LIBRARY, EXTRA):
        if (base / rel).exists(): return base / rel
    out = EXTRA / rel; out.parent.mkdir(parents=True, exist_ok=True); subprocess.run(["curl", "-sf", "-m", "60", "-o", str(out), PINNED + quote(rel)], check=True); return out
@lru_cache(None)
def raw(key):
    x = load(path(key)); x = x if x.ndim == 1 else x[:, int(np.argmax((x ** 2).sum(0)))]; return norm(highpass(x, 35))  # the louder microphone, no comb filter from summing two
@lru_cache(None)
def starts(key): return tuple(onsets(raw(key), 0.035, -18)) or (0.0,)
def hit(key, n=0, length=0.3, rate=1.0):
    """Strike n of a recording, attack in the first millisecond."""
    s = starts(key); x = raw(key)[max(0, int((s[n % len(s)] - 0.006) * SR)):][: int((length * rate + 0.02) * SR)]
    x = trim(x, -16, 0.0004); x = pitch(x, rate) if rate != 1 else x; return norm(fades(pad(x, length * SR), 0.0002, min(0.03, length * 0.3)))
@lru_cache(None)
def grains(keys, length=0.09):
    """All small single hits in the listed recordings, as short pieces."""
    out = []
    for k in keys.split():
        s = starts(k); x = raw(k)
        for i, t in enumerate(s):
            end = min(length, (s[i + 1] - t - 0.004) if i + 1 < len(s) else length); g = x[max(0, int((t - 0.001) * SR)): int((t + max(0.02, end)) * SR)]
            if len(g) > 400 and np.abs(g).max() > 0.03: out.append(norm(decay(fades(g, 0.0003, len(g) / SR * 0.45), length * 1.1)))
    return out

# ---------- building blocks ----------
def rng(*a): return np.random.default_rng([sum(ord(c) * (i + 3) for i, c in enumerate(str(v))) for v in a])
def tick(ms, seed, lo=1500, hi=20000):
    """The very first contact: the scans of the strikes have no such edge, because nobody shot at them."""
    x = noise(0.02, 0, seed) * np.exp(-np.arange(int(0.02 * SR)) / SR / (ms / 1000)).astype(np.float32); return norm(bandpass(x, lo, hi, 1))
@lru_cache(None)
def crack(i):
    """Shock wave of a passing bullet: down the range it arrives 20 to 28 ms before the muzzle report, so it can be cut out clean."""
    f, n, ms = [("Tikka/W_24P.wav", 0, 23), ("Arisaka/E_18P.wav", 0, 22), ("1917/B_16P.wav", 1, 30), ("Marlin 336/I_17P.wav", 1, 27), ("AR-15/D_24P.wav", 0, 36), ("Tikka/W_24P.wav", 1, 25), ("Arisaka/E_18P.wav", 1, 26), ("1917/B_16P.wav", 0, 26)][i % 8]
    x = load(FIREARMS / f); h = onsets(x, 1.5)[n]; s = x[int((h - 0.003) * SR): int((h + 0.05) * SR)]; y = s[:, i % 2]; j = int(np.argmax(np.abs(y) > 0.3 * np.abs(y[: int(0.008 * SR)]).max()))
    y = y[max(0, j - 20):][: int((ms - 7) / 1000 * SR)]; return norm(fades(highpass(y, 70), 0.0002, 0.006))
def spray(seconds, seed, lo, hi, grain=0.0, rise=0.004, fall=None):
    """Dust, sand or water thrown up: band noise, broken into grains when grain > 0."""
    n = int(seconds * SR); x = bandpass(noise(seconds, 0.3, seed), lo, hi, 1)
    if grain: g = np.random.default_rng(seed + 9).random(n) < 0.012 * (1.2 - grain); e = signal.lfilter([1], [1, -math.exp(-1 / (0.0011 * SR))], g * np.random.default_rng(seed + 5).random(n) ** 2); x = x * ((1 - grain) * 0.4 + e / e.max() * grain).astype(np.float32)
    t = np.arange(n) / SR; return norm(x * (np.minimum(1, t / rise) * 10 ** (-3 * t / (fall or seconds))).astype(np.float32))
def air(x, amount=-14, seed=1):
    """Top octave that the source recordings lost above 10 kHz: noise that follows the treble of the sound itself."""
    e = follow(highpass(x, 3000), 0.5).astype(np.float32); y = highpass(noise(len(x) / SR, 0, seed)[: len(x)] * e, 8500, 3); return mix((x, 0), (norm(y) * np.abs(x).max(), amount))[: len(x)]
def scatter(gs, seconds, count, seed, first=0.03, power=1.7, rates=(0.8, 1.35), spread=10, late=-14):
    """Fragments landing: many soon, single ones later, each piece a real recorded grain."""
    r = np.random.default_rng(seed); tracks = [(silence(seconds), 0, 0)]
    for t in np.sort(first + (seconds - first - 0.1) * r.random(count) ** power):
        g = gs[r.integers(len(gs))]; tracks.append((pitch(g, float(r.uniform(*rates))), float(-r.random() * spread + late * t / seconds), float(t)))
    return pad(mix(*tracks), seconds * SR)
def glue(x, tone, drive, up=0.25, most=9, amount=0.8):
    return norm(saturate(norm(balance(lift(norm(x), up, ms=1.5, most=14, hold=3), tone, most, amount)), drive))
def finish(x, seconds, floor=-60, hold=0.0): return norm(shape(pad(x, seconds * SR), [(0, 0), (hold, 0), (seconds * 0.7, floor * 0.42), (seconds, floor)]))

# ---------- what each surface is made of ----------
# main, second: strikes (recording, hit number). knock: low push (Hz from, Hz to, seconds). spray: (seconds, low Hz, high Hz, grain, dB). tone: dB per octave from 40 Hz to 12 kHz.
S = dict(
    concrete=dict(main="f/rock_hit_01 f/rock_breaking_01 f/rock_breaking_03 b/stones_01 f/rock_breaking_02 b/hit_02 f/rock_falling_04", second="b/hit_01 k/impactMining_001 bang/bang_02 k/impactPlate_medium_001 bang/bang_05", rate=(0.62, 0.8), second_db=-3, second_rate=(0.9, 1.15),
        knock=(260, 95, 0.05), knock_db=-7, spray=(0.24, 900, 9000, 0.55, -9), tick_db=-1, seconds=0.38, tone=[-28, -15, -8, -5, -5, -6, -7, -9, -13], drive=9,
        debris="f/rock_falling_01 f/rock_falling_03 f/rock_falling_04 f/rock_falling_05 f/rock_falling_07 f/rock_falling_08 b/stones_03 r/stones_04 f/rock_breaking_03", pieces=(9, 16), length=0.95, dust=(0.5, 1200, 7000, 0.8, -15), debris_tone=[-60, -40, -24, -14, -9, -6, -5, -6, -10]),
    metal=dict(main="wm/metal_hit_01 wm/hammer_04 wm/metal_sheet_02 b/metal_hit_01 wm/metal_hit_04 wm/metal_sheet_01 wm/hammer_01 f/metal_hit_02", second="wm/metal_slam_01 a/metal_04 wm/metal_sheet_03 a/metal_09 wm/metal_sheet_05 a/slam_04 f/metal_hit_04 a/metal_05", rate=(0.68, 0.98), second_db=-3, second_rate=(0.8, 1.1),
        knock=(320, 120, 0.04), knock_db=-9, spray=(0.09, 3500, 15000, 0.3, -12), tick_db=1, seconds=0.62, tone=[-32, -19, -10, -7, -5, -5, -5.5, -8, -12], drive=8, ring=0.55,
        debris="wm/metal_falling_02 f/metal_falling_03 f/metal_falling_05 b/metal_hit_02 b/metal_06 r/item_misc_05", pieces=(2, 5), length=0.7, dust=(0.35, 5000, 15000, 0.9, -8), debris_tone=[-60, -50, -34, -22, -14, -8, -6, -5, -7]),
    wood=dict(main="wm/wood_hit_04 wm/wood_hit_08 b/wood_hit_03 wm/wood_hit_06 b/wood_02 wm/wood_slam_01 b/wood_01", second="wm/wood_cracking_02 wm/wood_breaking_01 f/wood_breaking_04 wm/wood_cracking_04 f/wood_breaking_01 wm/wood_breaking_02 b/wood_04", rate=(0.72, 0.95), second_db=-2, second_rate=(0.85, 1.2),
        knock=(230, 105, 0.055), knock_db=-4, spray=(0.12, 1500, 8000, 0.7, -14), tick_db=-2, seconds=0.36, tone=[-28, -13, -6, -4.5, -5.5, -7, -8, -10, -15], drive=8,
        debris="f/wood_falling_01 f/wood_falling_02 wm/wood_falling_06 wm/wood_misc_05 wm/wood_cracking_03 f/wood_breaking_02 r/wood_01", pieces=(5, 9), length=0.75, dust=(0.3, 1500, 7000, 0.85, -14), debris_tone=[-60, -40, -20, -11, -7, -6, -6, -8, -13]),
    dirt=dict(main="step/SandL2 step/StoneL1 step/SandR2 step/StoneR2 step/SandL3 step/StoneL3", second="k/impactSoft_heavy_001 k/impactPunch_medium_001 k/impactSoft_heavy_003 k/impactPunch_medium_003 k/impactSoft_heavy_000", rate=(0.6, 0.8), second_db=-1, second_rate=(1.3, 1.8),
        knock=(190, 62, 0.08), knock_db=-2, spray=(0.34, 500, 6000, 0.45, -7), tick_db=-9, seconds=0.42, tone=[-20, -8, -4.5, -5, -8, -10, -11, -13, -18], drive=9,
        debris="step/StoneL2 step/StoneR3 f/rock_falling_08 r/stones_02 r/item_stone_03", pieces=(8, 15), length=0.85, dust=(0.7, 700, 6000, 0.75, -5), debris_tone=[-60, -40, -22, -12, -8, -6, -7, -9, -13]),
    salt=dict(main="step/StoneL2 f/glass_breaking_05 step/StoneR1 f/rock_breaking_03 step/SandR3 f/glass_breaking_01", second="b/stones_02 f/rock_falling_09 r/item_stone_04 a/noise_01 f/rock_hit_01", rate=(0.66, 0.9), second_db=-3, second_rate=(0.9, 1.3),
        knock=(230, 85, 0.05), knock_db=-4, spray=(0.3, 1800, 13000, 0.7, -5), tick_db=-3, seconds=0.4, tone=[-24, -11, -7, -7, -8, -7.5, -6.5, -6.5, -10], drive=8,
        debris="r/item_stone_03 r/item_stone_04 f/glass_falling_02 f/rock_falling_09 f/rock_falling_06 r/item_gem_02", pieces=(16, 26), length=0.9, dust=(0.7, 2500, 13000, 0.85, -5), debris_tone=[-60, -50, -34, -22, -14, -8, -5, -4.5, -7]),
    glass=dict(main="f/glass_breaking_01 f/glass_breaking_06 f/glass_breaking_03 a/glass_04 f/glass_breaking_05 a/glass_05 f/glass_breaking_02", second="a/glass_01 b/glass_04 f/glass_hit_01 b/glass_06 f/glass_hit_02", rate=(0.78, 1.0), second_db=-4, second_rate=(0.8, 1.1),
        knock=(380, 160, 0.03), knock_db=-10, spray=(0.12, 4000, 16000, 0.5, -9), tick_db=2, seconds=0.5, tone=[-34, -24, -15, -10, -8, -7, -5.5, -5, -7.5], drive=7, ring=0.3,
        debris="f/glass_falling_01 f/glass_falling_02 f/glass_falling_03 f/glass_falling_04 f/glass_breaking_04 r/item_gem_04 b/glass_02", pieces=(12, 22), length=1.2, dust=(0.5, 5000, 16000, 0.9, -14), debris_tone=[-60, -55, -40, -26, -15, -8, -5, -4.5, -7]),
    water=dict(main="w/splash_10 w/splash_14 w/splash_09 w/splash_12 w/splash_03 w/splash_15", second="a/plop_01 w/splash_05 a/plop_02 w/splash_06 w/splash_11", rate=(0.75, 1.05), second_db=-3, second_rate=(0.6, 0.85),
        knock=(210, 80, 0.07), knock_db=-4, spray=(0.4, 1200, 11000, 0.35, -8), tick_db=-6, seconds=0.62, tone=[-24, -11, -6, -6, -7, -7.5, -8, -9, -13], drive=7,
        debris="w/splash_06 w/splash_15 w/splash_07 w/splash_11 a/plop_01", pieces=(9, 16), length=0.95, dust=(0.7, 1500, 11000, 0.8, -7), debris_tone=[-60, -34, -20, -12, -8, -6, -6, -7, -11]),
    flesh=dict(main="k/impactPunch_heavy_000 k/impactPunch_medium_002 k/impactPunch_heavy_003 k/impactPunch_medium_004 k/impactPunch_heavy_001 k/impactPunch_medium_000", second="w/slime_12 w/slime_02 w/slime_13 w/slime_07 w/slime_01 w/slime_15 w/slime_08", rate=(1.1, 1.4), second_db=-5, second_rate=(0.7, 0.95),
        knock=(210, 75, 0.06), knock_db=-2, spray=(0.07, 1200, 7000, 0.2, -10), tick_db=-7, seconds=0.3, tone=[-22, -8, -3.5, -5, -8, -9.5, -10.5, -13, -19], drive=9),
    fabric=dict(main="k/impactPunch_medium_001 k/impactSoft_medium_001 k/impactPunch_medium_003 k/impactGeneric_light_001 k/impactSoft_medium_004", second="r/wood_03 a/hit_02 b/hit_01 f/hit_04 f/hit_01", rate=(1.1, 1.5), second_db=-6, second_rate=(0.8, 1.1),
        knock=(200, 80, 0.05), knock_db=-3, spray=(0.11, 900, 6000, 0.3, -7), tick_db=-7, seconds=0.28, tone=[-24, -9, -4.5, -5, -7.5, -9.5, -11, -13, -18], drive=8))

# hit: how fast the strike itself is over (seconds, dB). chips: pieces breaking off in the first moment (recordings, count, seconds, dB). modes: tones of the struck
# object (lowest, highest Hz, how many, longest ring in s, dB). A bullet is in and gone within a few ms; what one recognises is what the material does afterwards.
CHARACTER = dict(
    concrete=dict(hit=[(0, 0), (0.008, -1), (0.03, -9), (0.07, -17), (0.16, -29), (0.38, -60)], chips=("f/rock_falling_04 f/rock_falling_05 f/rock_falling_06 f/rock_falling_08 r/item_stone_02 f/rock_breaking_03", 11, 0.17, -5)),
    metal=dict(hit=[(0, 0), (0.006, -2), (0.025, -10), (0.07, -17), (0.2, -28), (0.62, -60)], modes=(520, 7400, 13, 0.5, -3)),
    wood=dict(hit=[(0, 0), (0.01, -1), (0.035, -8), (0.08, -18), (0.18, -32), (0.36, -60)], chips=("wm/wood_cracking_02 wm/wood_cracking_03 wm/wood_cracking_04 f/wood_breaking_01 f/wood_breaking_02", 9, 0.15, -4), modes=(240, 1500, 6, 0.1, -5)),
    dirt=dict(hit=[(0, 0), (0.015, -1), (0.05, -8), (0.1, -16), (0.2, -27), (0.42, -60)], chips=("step/SandL2 step/StoneR3 r/stones_02", 7, 0.2, -13)),
    salt=dict(hit=[(0, 0), (0.008, -1), (0.03, -8), (0.07, -15), (0.16, -26), (0.4, -60)], chips=("r/item_stone_03 r/item_stone_04 f/rock_falling_09 f/glass_falling_02 step/StoneL2", 22, 0.22, -3)),
    glass=dict(hit=[(0, 0), (0.006, -2), (0.025, -9), (0.08, -13), (0.2, -23), (0.5, -60)], chips=("f/glass_falling_01 f/glass_falling_02 f/glass_falling_03 f/glass_breaking_04 r/item_gem_04 b/glass_06", 18, 0.3, -2), modes=(2100, 11500, 9, 0.16, -8)),
    water=dict(hit=[(0, 0), (0.012, -2), (0.04, -8), (0.1, -13), (0.25, -23), (0.62, -60)], chips=("w/splash_06 w/splash_15 w/splash_07", 9, 0.35, -8)),
    flesh=dict(hit=[(0, 0), (0.012, 0), (0.04, -7), (0.09, -17), (0.18, -32), (0.3, -60)], chips=("w/slime_12 w/slime_02 w/slime_01", 4, 0.12, -8)),
    fabric=dict(hit=[(0, 0), (0.01, -1), (0.035, -9), (0.08, -20), (0.16, -36), (0.28, -60)]))
def modal(lo, hi, count, ring, seconds, seed):
    """Tones of a struck plate, beam or pane: unevenly spaced, the high ones die first."""
    r = np.random.default_rng(seed); t = np.arange(int(seconds * SR)) / SR; y = np.zeros(len(t))
    for f in np.geomspace(lo, hi, count) * r.uniform(0.86, 1.14, count):
        rt = ring * (lo / f) ** 0.45 * r.uniform(0.5, 1.1); y += r.uniform(0.3, 1) * (np.sin(6.283 * f * t + r.random() * 6) + 0.5 * np.sin(6.283 * f * r.uniform(1.002, 1.008) * t)) * 10 ** (-3 * t / rt)
    return norm((y * np.minimum(1, t / 0.0002)).astype(np.float32))
def bubble(f0, f1, seconds):
    t = np.arange(int(seconds * SR)) / SR; return norm((np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * (t / seconds) ** 1.6) / SR) * np.minimum(1, t / 0.006) * 10 ** (-2.4 * t / seconds)).astype(np.float32))
def strike(name, v):
    s = S[name]; c = CHARACTER[name]; r = rng(name, v); L = s["seconds"]; a, b = s["main"].split(), s["second"].split(); q = r.uniform(*s["rate"])
    x = hit(a[v % len(a)], 0, L, q); y = hit(b[v % len(b)], 0, L * 0.8, r.uniform(*s["second_rate"])); k0, k1, kl = s["knock"]; j = r.uniform(0.9, 1.12)
    core = pad(mix((x, 0), (y, s["second_db"], r.uniform(0, 0.0015))), L * SR); core = norm(shape(norm(lift(balance(core, s["tone"], 9, 0.75), 0.3, ms=1.5, most=12, hold=3)), c["hit"]))
    sl, lo, hi, gr, sdb = s["spray"]; t = [(core, 0), (thump(k0 * j, k1 * j, 0.01, kl * 2, kl * 0.8), s["knock_db"], 0.0004), (spray(sl, 31 + v, lo, hi, gr, 0.004, sl * 1.1), sdb - 6, 0.001)]
    if s.get("ring"): # the tone of the struck object in the recording sings on under the hit
        z = lift(highpass(x, 700), s["ring"], ms=6, most=20, hold=8); t.append((shape(z, [(0, -12), (0.02, -7), (L * 0.6, -18), (L, -45)]), 0))
    if "modes" in c: lo, hi, n, ring, g = c["modes"]; t.append((modal(lo * r.uniform(0.8, 1.25), hi, n, ring * r.uniform(0.6, 1.15), L, int(r.integers(1e6))), g + r.uniform(-3, 1)))
    if "chips" in c: keys, n, sec, g = c["chips"]; t.append((norm(scatter(grains(keys, 0.05), sec + 0.1, n, int(r.integers(1e6)), 0.006, 1.8, (0.75, 1.3), 9, -20)), g + r.uniform(-2, 1)))
    if name == "water": t.append((bubble(r.uniform(260, 420), r.uniform(700, 1150), r.uniform(0.07, 0.13)), -7, r.uniform(0.05, 0.11)))
    x = saturate(norm(pad(mix(*t), L * SR)), s["drive"] * 0.6); edge = pad(mix((tick(0.8, 70 + v), 0), (highpass(crack(v), 1200), -1)), 0.03 * SR); edge = norm(shape(edge, [(0, 0), (0.004, -2), (0.012, -16), (0.03, -50)]))
    x = pad(mix((shape(x, [(0, 3), (0.004, 2), (0.014, 0)]), 0), (edge, s["tick_db"] - 1)), L * SR) # the edge stays outside the saturation, so it cuts through
    return np.concatenate([silence(0.0008), norm(fades(air(finish(x, L, -40, L * 0.5), -13, v), 0.0002, 0.03))]) # room for the pre-echo of the codec
def fragments(name, v):
    s = S[name]; r = rng(name, "d", v); L = s["length"]; dl, lo, hi, gr, ddb = s["dust"]
    x = scatter(grains(s["debris"]), L, int(r.integers(*s["pieces"])), int(r.integers(1e6)), first=0.004); d = spray(dl, 300 + v, lo, hi, gr, 0.03, dl * 1.2); x = mix((norm(x), 0), (d, ddb))
    x = balance(pad(x, L * SR), s["debris_tone"], 8, 0.7); return air(finish(saturate(norm(x), 5), L, -50, L * 0.35), -12, 40 + v)
def distant(name, v):
    x = strike(name, v); L = 0.42; ir = noise(L, 0.5, 90 + v) * 10 ** (-3 * np.arange(int(L * SR)) / SR / 0.34).astype(np.float32)
    x = mix((x, 0), (norm(pad(convolve(lowpass(x, 3500), ir), L * SR)), -13, 0.008)); return finish(saturate(norm(lowpass(pad(x, L * SR), 6500, 1)), 5), L, -58, 0.02)

TARGET.update(impact_body=-15.0, impact_debris=-25.0, impact_far=-17.0, casing_soft=-29.0, ricochet=-18.0, crack=-15.5, wake=-19.0, zip=-17.0)
def build_impact(part, only):
    for name, s in S.items():
        if only and name not in only: continue
        n = 5 if name == "fabric" else 7; body = [save(f"impacts/{name}_{v + 1}.ogg", strike(name, v), "impact_body") for v in range(n)]
        layers = [dict(name="body", range=[0, 0, 24, 40], files=body)]
        if "debris" in s: layers.append(dict(name="debris", delay=0.045, range=[0, 0, 10, 20], files=[save(f"impacts/{name}_debris_{v + 1}.ogg", fragments(name, v), "impact_debris") for v in range(5)]))
        layers.append(dict(name="far", range=[24, 40, 110, 130], files=[save(f"impacts/{name}_far_{v + 1}.ogg", distant(name, v), "impact_far") for v in range(3)]))
        part.sound(f"impact.{name}", bus="impacts", gain=0, gainVar=1.5, rate=[0.94, 1.07], near=2.2, far=130, rolloff=0.75, max=6, minGap=0, travel=name != "flesh", layers=layers); print(name)

# ---------- casings ----------
def brass(f0, seconds, seed, damp=1.0):
    """Ring of a small brass tube with one closed end: a few high, inharmonic, quickly fading tones, each a close pair that beats."""
    r = np.random.default_rng(seed); t = np.arange(int(seconds * SR)) / SR; y = np.zeros(len(t))
    for k, (m, g, rt) in enumerate([(1, 1, 0.11), (1.52, 0.55, 0.08), (2.31, 0.7, 0.065), (2.87, 0.35, 0.05), (3.64, 0.4, 0.035)]):
        f = f0 * m * r.uniform(0.985, 1.015)
        if f < 21000: y += g * r.uniform(0.4, 1) * (np.sin(6.283 * f * t + r.random() * 6) + 0.7 * np.sin(6.283 * f * r.uniform(1.004, 1.012) * t)) * 10 ** (-3 * t / (rt * damp * r.uniform(0.8, 1.25)))
    return norm((y * np.minimum(1, t / 0.00025)).astype(np.float32))
METALS = "wm/metal_hit_02 b/metal_hit_02 wm/metal_hit_05 r/item_coins_03 b/metal_04 r/item_coins_01 r/item_misc_03"
# ring: how much the brass may sing. knock: what it lands on. bounces, gap s, loss per bounce dB.
C = dict(concrete=dict(knock="k/footstep_concrete_000 f/rock_hit_01 r/item_stone_02", kdb=-9, ring=1.0, n=(3, 5), gap=(0.15, 0.2)), metal=dict(knock="k/impactTin_medium_001 a/metal_04 k/impactMetal_medium_000 wm/metal_sheet_05", kdb=-3, ring=1.1, n=(3, 5), gap=(0.15, 0.2)),
    wood=dict(knock="wm/wood_hit_05 k/impactWood_light_001 wm/wood_hammer_01 k/impactWood_light_003", kdb=-1, ring=0.6, n=(3, 4), gap=(0.13, 0.17)), glass=dict(knock="b/glass_04 k/impactGlass_light_002 b/glass_06", kdb=-4, ring=0.95, n=(3, 5), gap=(0.14, 0.18)),
    dirt=dict(knock="step/SandL2 step/StoneL3 step/SandR2", kdb=2, ring=0.2, n=(1, 3), gap=(0.09, 0.12)), salt=dict(knock="step/StoneL2 r/item_stone_03 step/StoneR3", kdb=0, ring=0.32, n=(2, 3), gap=(0.09, 0.13)),
    fabric=dict(knock="k/impactSoft_medium_001 k/impactGeneric_light_003", kdb=3, ring=0.2, n=(1, 3), gap=(0.09, 0.12)), water=dict(knock="a/plop_01 a/plop_02 w/splash_10", kdb=2, ring=0.12, n=(1, 2), gap=(0.1, 0.12)))
def casing(name, v, hull=False):
    c = C[name]; r = rng(name, "c", v, hull); n = int(r.integers(*c["n"])); gap = r.uniform(*c["gap"]); t = 0.0; tracks = []; metals, knocks = METALS.split(), c["knock"].split(); hard = c["ring"] > 0.5; f0 = r.uniform(4300, 5100) * (0.55 if hull else 1)
    for i in range(n):
        level = -5.5 * i + r.uniform(-1.5, 1); ring = c["ring"] * r.uniform(0.75, 1.1); q = 10 ** (r.uniform(-0.03, 0.03))
        body = mix((brass(f0 * q, 0.2, int(r.integers(1e6)), ring), (-9 if hull else -1) + 6 * min(0, ring - 0.9)), (decay(hit(metals[int(r.integers(len(metals)))], 0, 0.11, r.uniform(1.0, 1.25) * (0.7 if hull else 1)), 0.08 * ring + 0.02), (-9 if hull else -2) + 7 * min(0, ring - 0.9)),
            (decay(hit(knocks[int(r.integers(len(knocks)))], 0, 0.12, r.uniform(1.15, 1.5)), 0.12), c["kdb"] - (i * 1.5)), (tick(0.35, int(r.integers(1e6)), 4000), -7 if hard else -20))
        if hull: body = mix((body, 0), (decay(hit(["k/impactGeneric_light_000", "k/impactGeneric_light_002", "k/impactPlank_medium_004"][int(r.integers(3))], 0, 0.1, r.uniform(1.3, 1.7)), 0.07), 2)) # plastic tube
        tracks.append((body, level, t)); t += gap; gap *= r.uniform(0.5, 0.68)
    if hard: # it rolls out: fast, uneven, fading ticks
        for i in range(int(r.integers(5, 11))):
            touch = mix((brass(f0 * r.uniform(0.96, 1.04), 0.05, int(r.integers(1e6)), 0.4), -5), (hit(metals[int(r.integers(len(metals)))], 0, 0.045, r.uniform(1.05, 1.4)), 0), (hit(knocks[int(r.integers(len(knocks)))], 0, 0.04, r.uniform(1.4, 1.9)), c["kdb"] + 2))
            tracks.append((decay(touch, 0.045), -18 - 1.3 * i + r.uniform(-5, 1) - (7 if hull else 0), t)); t += r.uniform(0.018, 0.055) * (1 + i * 0.05)
    x = mix(*tracks); x = highpass(x, 250 if hard else 130); return norm(fades(x[: int((t + 0.2) * SR)], 0.0002, 0.08))
def build_casing(part, only):
    for name in C:
        if only and name not in only: continue
        kind = "casing" if C[name]["ring"] > 0.5 else "casing_soft"; d = dict(bus="foley", gainVar=2, rate=[0.96, 1.05], near=1.3, far=16, max=5, minGap=0, priority=25, occlude=False, reverb=0.3)
        part.sound(f"casing.{name}", **d, files=[save(f"impacts/casing_{name}_{v + 1}.ogg", casing(name, v), kind) for v in range(6 if kind == "casing" else 4)])
    for name, like in (("hard", "concrete"), ("soft", "dirt")):
        if not only or like in only: part.sound(f"casing.hull_{name}", **d, files=[save(f"impacts/hull_{name}_{v + 1}.ogg", casing(like, v, True), "casing" if name == "hard" else "casing_soft") for v in range(4)])

# ---------- ricochets ----------
def warp(x, rate):
    """Play a recording with a speed that changes over time (rate per output sample)."""
    p = np.cumsum(rate) - rate[0]; p = p % (len(x) - 2); return np.interp(p, np.arange(len(x)), x).astype(np.float32)
def ricochet(v):
    """A bent bullet that tumbles away: every half turn it cuts the air once, so the pitch is the tumbling rate, bent down by drag and by moving away."""
    r = rng("ric", v); kind = ["whine", "whine", "buzz", "whine", "zing", "buzz", "whine", "zing"][v % 8]; L = dict(whine=1.05, buzz=0.8, zing=0.5)[kind]; n = int(L * SR); t = np.arange(n) / SR
    f0, f1, fall = dict(whine=(r.uniform(2300, 3600), r.uniform(900, 1400), r.uniform(0.2, 0.34)), buzz=(r.uniform(700, 1150), r.uniform(280, 420), r.uniform(0.16, 0.26)), zing=(r.uniform(4200, 5600), r.uniform(2200, 3000), r.uniform(0.09, 0.15)))[kind]
    f = f1 + (f0 - f1) * np.exp(-t / fall); walk = gaussian_filter1d(np.random.default_rng(v + 5).standard_normal(n), 0.006 * SR); fast = gaussian_filter1d(np.random.default_rng(v + 55).standard_normal(n), 0.0006 * SR); f = f * (1 + 0.012 * walk / walk.std() + 0.03 * fast / fast.std()) # it never spins evenly
    ph = 2 * np.pi * np.cumsum(f) / SR; wob = 2 * np.pi * np.cumsum(np.interp(t, [0, L], [r.uniform(38, 62), r.uniform(12, 20)])) / SR; am = 1 - r.uniform(0.25, 0.45) * (0.5 + 0.5 * np.sin(wob + r.random() * 6)) ** 1.5
    tone = np.sin(ph) + 0.42 * np.sin(2 * ph + 0.5 + 0.3 * walk) + 0.22 * np.sin(3 * ph + 1.1) + 0.1 * np.sin(4.02 * ph); pulse = np.maximum(0, np.sin(ph)) ** 5
    hiss = noise(L, 0, 800 + v)[:n]; rush = highpass((hiss * (0.25 + pulse)).astype(np.float32), 600); y = norm((tone * (0.3 if kind == "buzz" else 0.5)).astype(np.float32)) # wind noise chopped by the turning bullet
    ring = warp(raw(["wm/metal_falling_02", "a/bell_01", "wm/tools_09", "a/bell_03"][v % 4])[int(0.02 * SR):], (f / f0 * r.uniform(0.6, 0.85))); wind = np.stack([bandpass(hiss, a, b, 1) for a, b in ((3500, 9000), (1500, 4500), (600, 2000))]); w = np.clip(1 - np.abs(np.linspace(0, 2, n) - np.arange(3)[:, None]), 0, 1); wind = norm((wind * w).sum(0).astype(np.float32))
    x = mix((y, 0), (norm(rush), 3 if kind == "buzz" else 1), (norm(ring), -9), (wind, -7)); env = shape(x, [(0, -20), (0.012, -4), (0.045, 0), (L * 0.35, -5), (L * 0.7, -20), (L, -60)]); x = norm((env * am).astype(np.float32))
    echo = noise(0.7, 0.4, 60 + v) * 10 ** (-3 * np.arange(int(0.7 * SR)) / SR / 0.6).astype(np.float32); e = norm(lowpass(convolve(x, echo), 3000, 1)); start = mix((tick(1.2, v, 2500), 0), (decay(hit(["wm/metal_hit_05", "b/metal_hit_02", "f/rock_hit_01"][v % 3], 0, 0.08, 0.95), 0.05), -1))
    x = mix((x, 0), (e, -15, 0.03), (start, -5)); L += 0.25; return norm(fades(highpass(pad(darken(x, 15000, 6000, L), L * SR), 220), 0.0003, 0.2))
def build_ricochet(part, only): part.sound("impact.ricochet", bus="impacts", gainVar=2, rate=[0.9, 1.12], near=3, far=90, rolloff=0.7, max=2, minGap=0.1, reverb=0.45, travel=True, files=[save(f"impacts/ricochet_{v + 1}.ogg", ricochet(v), "ricochet") for v in range(8)])

# ---------- near misses ----------
def wake(v, seconds=0.32, peak=0.02, top=7500, low=700, buzz=0.0):
    """Torn air behind the bullet: noise whose band falls as it goes by; buzz adds the unstable spin of a slow round."""
    r = rng("wake", v, peak); n = int(seconds * SR); t = np.arange(n) / SR; x = noise(seconds, 0, 1500 + v)[:n]; hz = low + (top - low) / (1 + np.exp((t - peak - 0.012) / r.uniform(0.014, 0.024)))
    cuts = np.geomspace(low * 0.6, top * 1.5, 9); bank = np.stack([bandpass(x, c / 1.5, min(c * 1.5, 21000), 1) for c in cuts]); w = np.exp(-0.5 * ((np.log(cuts)[:, None] - np.log(hz)[None]) / 0.42) ** 2); y = (bank * w / w.sum(0)).sum(0)
    y = y / (follow(y.astype(np.float32), 8) + 0.02 * np.abs(y).max()); near = np.where(t < peak, 1 / (1 + ((t - peak) / (peak * 0.35)) ** 2), 1 / (1 + (np.maximum(0, t - peak) / 0.035) ** 1.7)); y = y * near
    if buzz: f = hz * 0.16 * r.uniform(0.9, 1.1); y = y * (1 - buzz + buzz * (1 + np.sin(2 * np.pi * np.cumsum(f) / SR))) 
    return norm(shape(y.astype(np.float32), [(0, -30), (peak * 0.3, 0), (seconds * 0.6, 0), (seconds, -50)]))
def snap(v):
    """Supersonic: the recorded shock wave, made dense, with the short scatter from ground and walls behind it."""
    c = crack(v); x = lift(c, 0.35, ms=0.8, most=12, hold=2); L = 0.34; ir = noise(L, 0.35, 400 + v) * 10 ** (-3 * np.arange(int(L * SR)) / SR / 0.26).astype(np.float32); field = norm(darken(pad(convolve(x, ir), L * SR), 9000, 1500, L))
    x = mix((norm(x), 0), (tick(0.5, 500 + v, 2500), -4), (field, -14, 0.006)); x = balance(x, [-32, -18, -11, -8, -6, -5, -5, -7, -11], 7, 0.7); return norm(fades(saturate(norm(x), 8), 0.0002, 0.1))
def build_whiz(part, only):
    d = dict(bus="impacts", gainVar=1.5, near=2.5, far=30, occlude=False, max=4, minGap=0.03, priority=78, reverb=0.35)
    part.sound("bullet.whiz", **d, rate=[0.92, 1.1], layers=[dict(name="crack", files=[save(f"impacts/crack_{v + 1}.ogg", snap(v), "crack") for v in range(8)]), dict(name="wake", files=[save(f"impacts/wake_{v + 1}.ogg", wake(v), "wake") for v in range(6)])])
    part.sound("bullet.zip", **d, rate=[0.88, 1.14], files=[save(f"impacts/zip_{v + 1}.ogg", wake(20 + v, 0.36, 0.028, 5200, 480, 0.5), "zip") for v in range(7)])

if __name__ == "__main__":
    a = sys.argv[1:]; steps = dict(impact=build_impact, casing=build_casing, ricochet=build_ricochet, whiz=build_whiz); part = Part("impacts"); old = OUT / "impacts.json"
    if a and old.exists(): part.sounds.update(json.loads(old.read_text())["sounds"]) # partial run: keep the rest of the list
    for name, fn in steps.items():
        if not a or a[0] == name: fn(part, a[1:]); part.write()
