"""Builds the wespe9 and dorn45 shots from CC0 field recordings. Run: $PY tools/audio/smg.py [wespe9 | dorn45 | json]   (about a minute; an argument rebuilds only that part)
Own view (stereo): shot + action (bolt or slide) + tail, outdoor or indoor, replaced by the next shot.
World view (mono): close -> mid -> far by distance, plus an echo. Suppressed versions of both. Sources: docs/credits/audio-smg.md.
wespe9 fires every 65 ms, so its shot is over after about 50 ms and the bolt rattles in the gaps; dorn45 is slower, lower and longer."""
from build import *
from scipy.ndimage import gaussian_filter1d, maximum_filter1d

METAL = LIBRARY / "lavender-cc0-sounds"
# Neutral keys for the recordings: near = beside the shooter, mid = down the range (crack, report, echo of the tree line).
# hits = the usable shots by time in s. In bursts only the last shot is used, its ring-out is free of the next one.
NINE = "Carl Gustav M45"
R = {k: (FIREARMS / f, hits) for k, (f, hits) in dict(
    nine_a=(f"{NINE}/G_31P.wav", [0.309, 3.5, 6.727]), nine_b=(f"{NINE}/G_33P.wav", [0.642, 4.458, 8.205]), nine_c=(f"{NINE}/G_35P.wav", [1.063, 6.248]),
    light=("PPSh/P_30P.wav", [0.968, 4.386, 8.242, 11.42, 15.089]), hand=("Walther PPQ/X_39P.wav", [1.406, 6.443, 10.659]),
    big=("1911/A_42P.wav", [0.941, 5.001]), snub=("Smith & Wesson 642/V_27P.wav", [0.804, 6.218]), small=("Bersa/F_47P.wav", [0.333, 4.409]), blast=("CD/H_21P.wav", None),
    nine_mid=(f"{NINE}/G_20P.wav", [2.258, 5.266]), light_mid=("PPSh/P_16P.wav", [5.25, 9.046, 12.999]), hand_mid=("Walther PPQ/X_31P.wav", [1.084, 5.242]),
    big_mid=("1911/A_34P.wav", [1.542, 6.654]), snub_mid=("Smith & Wesson 642/V_22P.wav", [0.672, 5.506]), small_mid=("Bersa/F_41P.wav", [0.438, 4.807])).items()}
_raw = {}
def db(v): return 10 ** (v / 20)

# ---------- taking shots out of the recordings ----------
def take(key, n, length, align=True):
    """Shot n of a recording, stereo, from 1 ms before the attack. align: the spaced microphones are lined up so the attack hits both ears at once."""
    path, hits = R[key]
    if key not in _raw: _raw[key] = load(path)
    x = _raw[key]
    if hits is None: hits = onsets(x, gap=1.5); R[key] = (path, hits)
    a = max(0, int((hits[n % len(hits)] - 0.02) * SR)); s = x[a: a + int((length + 0.08) * SR)]
    starts = [int(np.argmax(np.abs(s[: int(0.06 * SR), c]) > 0.25 * np.abs(s[: int(0.06 * SR), c]).max())) for c in range(2)]
    if not align: starts = [min(starts)] * 2
    y = np.stack([pad(s[max(0, i - 48):, c], length * SR) for c, i in enumerate(starts)], 1); return norm(y)

# ---------- shaping ----------
def norm(x): return (x / np.abs(x).max()).astype(np.float32)
def gained(x, g): return (x * (g if x.ndim == 1 else g[:, None])).astype(np.float32)
def follow(x, ms): return np.sqrt(gaussian_filter1d((mono(x ** 2)).astype(np.float64), ms * SR / 1000) + 1e-14)
def lift(x, k, ms=2.0, most=24, hold=4):
    """Upward compression: quiet parts come up by k of their distance to the loudest part. Turns a dry crack into a dense shot."""
    e = maximum_filter1d(follow(x, ms), int(hold * SR / 1000)); return gained(x, gaussian_filter1d(np.minimum((e.max() / e) ** k, db(most)), SR * 0.001))
def shape(x, *points):
    """Envelope from (seconds, dB) points."""
    t = np.arange(len(x)) / SR; return gained(x, 10 ** (np.interp(t, [p[0] for p in points], [p[1] for p in points]) / 20))
def width(x, w, below=220):
    """Mono in the bass, side signal scaled by w above it."""
    m, s = mono(x), highpass((x[:, 0] - x[:, 1]) / 2 * w, below); return np.stack([m + s, m - s], 1).astype(np.float32)
def thump(f0, f1, fall, seconds60):
    """The push of the blast: a short falling low tone, which the small microphones at the range did not catch."""
    t = np.arange(int(seconds60 * 1.5 * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / fall); y = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.002) * 10 ** (-3 * t / seconds60)
    return norm(np.tanh(1.8 * y))
def darken(x, hz0, hz1, seconds):
    """High end fades first, as in real air: cross-fade through three low-passes."""
    t = np.clip(np.arange(len(x)) / SR / seconds, 0, 1); a, b, c = lowpass(x, hz0, 1), lowpass(x, math.sqrt(hz0 * hz1), 2), lowpass(x, hz1, 2)
    return gained(a, np.clip(1 - 2 * t, 0, 1)) + gained(b, 1 - np.abs(2 * t - 1)) + gained(c, np.clip(2 * t - 1, 0, 1))
def room(seconds, rt, seed, ch, bright=6500, first=0.004, spread=0.026):
    """Impulse response of a hard concrete room: some strong first reflections, then a dense field that gets darker."""
    r = np.random.default_rng(seed); out = []
    for c in range(ch):
        y = noise(seconds, 0, seed * 10 + c); t = np.arange(len(y)) / SR; y = y * 10 ** (-3 * t / rt) * np.clip((t - first) / spread, 0, 1) * 0.35
        for i in range(14): y[int((first + spread * 1.6 * r.random() ** 1.4) * SR)] += r.choice([-1, 1]) * (0.9 - 0.045 * i)
        out.append(darken(highpass(y.astype(np.float32), 120), bright, 1500, seconds * 0.8))
    return np.stack(out, 1) if ch == 2 else out[0]

def dense(x, lufs, drive, most=14):
    """Saturate just as much as this shot needs to reach the loudness with its peak at the ceiling, so all variants come out equally loud."""
    while True:
        y = saturate(norm(x), drive)
        if drive >= most or loudness(y) - peak_db(y) + PEAK >= lufs - 0.6: return norm(y)
        drive += 1

OCT = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
def octaves(x):
    P = (np.abs(np.fft.rfft(stereo(x), n=max(len(x), SR * 2), axis=0)) ** 2).sum(1); k = (len(P) - 1) / (SR / 2); return np.array([10 * math.log10(P[int(a * k): int(b * k)].sum() + 1e-12) for a, b in OCT])
def balance(x, goal, most=8, amount=0.85):
    """Pull the octave balance towards `goal` (dB per octave of OCT) with a minimum-phase filter: attacks stay sharp and variants match."""
    d = np.array(goal, float) - octaves(x); d = np.clip((d - np.median(d)) * amount, -most, most); mid = [math.sqrt(a * b) for a, b in OCT]; f = np.linspace(0, SR / 2, 2049)
    h = signal.minimum_phase(signal.firwin2(4095, f / (SR / 2), 10 ** (2 * np.interp(np.log(np.maximum(f, 20)), np.log(mid), d) / 20)), method="homomorphic")
    return signal.oaconvolve(x, h if x.ndim == 1 else h[:, None], axes=0)[: len(x)].astype(np.float32)
def smooth_hits(x, over=5):
    """Take single hits out of an echo: nothing sticks out more than `over` dB above its surroundings."""
    return gained(x, gaussian_filter1d(np.minimum(1, follow(x, 35) * db(over) / follow(x, 1.2)), SR * 0.0006))

# ---------- bolt and slide ----------
def clack(name, tune, length):
    x = pitch(trim(load(METAL / name, mono=True), -14, 0.0006)[: int(length * 1.5 * SR)], tune); return norm(decay(highpass(x, 450)[: int(length * SR)], length * 0.9, 0.003))
WOOD, ONE, TWO = "100-CC0-wood-metal-SFX/", "100-CC0-SFX/", "100-cc0-sfx-2/sfx100v2_"
def action(spec, v):
    """Back stop, then home. A short dull knock below each gives the parts weight, a whisper of spring and gas joins them."""
    r = np.random.default_rng(spec["seed"] + v); j = lambda a: 1 + (r.random() * 2 - 1) * a; a = spec["action"]; t2 = a["home_at"] * j(0.06)
    back = clack(a["back"][v % len(a["back"])], a["tune"] * j(0.05), a["ring"]); home = clack(a["home"][v % len(a["home"])], a["tune"] * 1.08 * j(0.05), a["ring"] * 1.2)
    knock = lambda i: clack(f"kenney_impactsounds/Audio/impactMetal_medium_00{(v + i) % 5}.ogg", a["tune"] * 1.15 * j(0.06), 0.04)
    hiss = bandpass(noise(t2 + 0.03, 0.6, spec["seed"] + 50 + v), 1800, 7500) * np.hanning(int((t2 + 0.03) * SR)).astype(np.float32)
    y = mix((back, 0), (knock(0), -7), (home, a["home_db"] + r.random() * 1.5, t2), (knock(2), -5, t2), (hiss, -18))
    y = lift(peak(peak(y, 2800, 3, 0.9), 850, 2, 0.8), 0.25); n = a["length"]; return stereo(norm(shape(pad(y, n * SR), (0, 0), (n * 0.55, -3), (n, -45))), 0.5)

# ---------- layers of a shot ----------
def layered(spec, v, ch, crisp=0.0, push=0.0):
    """Crack (main recording) + colour (second recording) + chest (bigger calibre, low band) + thump + snap, glued by one saturation stage."""
    L = spec["length"]; n = int((L + 0.02) * SR); pick = lambda name: spec[name][v % len(spec[name])]; cell = lambda name, tune: pad(pitch(take(*pick(name), (L + 0.03) * max(1, tune)), tune), n)
    a = lift(highpass(cell("crack", spec["tune"] * (1 + 0.013 * ((v * 2) % 5 - 2) / 2)), 75), spec["lift"]); b = lift(highpass(cell("colour", spec["colour_tune"]), 190), spec["lift"] * 0.9)
    c = lift(bandpass(cell("chest", spec["chest_tune"]), 80, 800), 0.3); snap = shape(highpass(a, 3000), (0, 0), (0.005, 0), (0.018, -24), (L, -80))
    x = mix((norm(a), 0), (norm(b), spec["colour_db"]), (norm(c), spec["chest_db"]), (thump(*spec["thump"]), spec["thump_db"] + push, 0.0006), (norm(snap), spec["snap_db"] + crisp))
    x = balance(shape(x[: int(L * SR)], (0, 4), (0.004, 3), (0.013, 0), *spec["env"]), spec["tone"]); x = dense(stereo(x) if x.ndim == 1 else x, spec["loud"], spec["drive"]); x = shape(x, (0, 0), (L * 0.8, 0), (L, -30))
    return width(x, 0.7) if ch == 2 else mono(x)

WESPE = dict(seed=100, length=0.24, tune=1.05, lift=0.46, crack=[("nine_a", 0), ("nine_b", 0), ("nine_a", 1), ("nine_c", 0), ("nine_b", 1), ("nine_a", 2), ("nine_c", 1), ("nine_b", 2)],
    colour=[("light", 0), ("hand", 0), ("light", 1), ("light", 2), ("hand", 1), ("light", 3), ("light", 4)], colour_tune=1.04, colour_db=-4,
    chest=[("big", 0), ("hand", 2), ("big", 1)], chest_tune=1.02, chest_db=-6, thump=(230, 88, 0.008, 0.05), thump_db=-8, snap_db=-3,
    env=[(0.03, 0), (0.05, -5), (0.075, -14), (0.12, -26), (0.24, -56)], drive=6, loud=-13.3, tone=[-24, -10, -7, -7.5, -7, -7, -7.5, -9.5, -14.5],
    action=dict(back=[TWO + "switch_02.ogg", WOOD + "metal_hit_01.ogg", ONE + "metal_11.ogg", TWO + "switch_01.ogg"], home=[TWO + "metal_06.ogg", WOOD + "metal_hit_04.ogg", TWO + "metal_hit_02.ogg", WOOD + "metal_hit_05.ogg"], tune=1.12, ring=0.04, home_at=0.026, home_db=-1.5, length=0.09))
DORN = dict(seed=200, length=0.42, tune=0.9, lift=0.5, crack=[("big", 0), ("snub", 0), ("big", 1), ("snub", 1)],
    colour=[("hand", 0), ("small", 0), ("hand", 1), ("nine_a", 1), ("small", 1), ("hand", 2), ("nine_a", 2)], colour_tune=0.93, colour_db=-5,
    chest=[("blast", 0), ("big", 1), ("blast", 1), ("big", 0), ("blast", 0)], chest_tune=0.86, chest_db=-3, thump=(175, 56, 0.013, 0.1), thump_db=-6, snap_db=-3,
    env=[(0.05, 0), (0.085, -5), (0.14, -13), (0.24, -25), (0.42, -58)], drive=7, loud=-12.3, tone=[-16, -6.5, -5, -6.5, -7, -8.5, -9.5, -12, -17.5],
    action=dict(back=[WOOD + "metal_hit_05.ogg", TWO + "switch_01.ogg", WOOD + "metal_hit_01.ogg"], home=[TWO + "metal_06.ogg", WOOD + "metal_hit_04.ogg", ONE + "metal_11.ogg", TWO + "switch_02.ogg"], tune=0.92, ring=0.06, home_at=0.052, home_db=0, length=0.16))
TAIL_TONE = [-27, -14, -8.5, -5.5, -5, -7.5, -13, -21, -31]
MID_TONE = [-21, -9, -6.5, -6.5, -6, -7.5, -9.5, -14, -22]
FAR_TONE = [-20, -10, -6, -5, -5.5, -10, -19, -32, -45]
# Loudest 100 ms: a wespe9 shot fills only half of that, so it is set lower to sound as loud. A mono file sounds from two speakers in the game: 3 dB less here.
TARGET.update(wespe9=WESPE["loud"], dorn45=DORN["loud"], wespe9_world=WESPE["loud"] - 3, dorn45_world=DORN["loud"] - 3)

def rumble(spec, v, seconds, ch):
    """Low end of the echo, which the range microphones rolled off: the shot's own body scattered over many paths."""
    x = lowpass(mono(layered(spec, v, 1)), 420); ir = [noise(seconds, 0.6, spec["seed"] + 700 + v * 2 + c) * 10 ** (-3 * np.arange(int(seconds * SR)) / SR / (seconds * 0.7)).astype(np.float32) for c in range(ch)]
    return norm(highpass(pad(convolve(x, np.stack(ir, 1) if ch == 2 else ir[0]), seconds * SR), 50))
def outdoor(key, n, spec, seconds, ch):
    """What comes back from walls, yard and sea: the echo part of the recording down the range, without its own attack."""
    x = pad(pitch(take(key, n, seconds * spec["tune"] + 0.3, align=False)[int(0.115 * SR):], spec["tune"]), seconds * SR); x = lift(highpass(x, 140), 0.3, ms=25, most=12, hold=30)
    x = smooth_hits(smooth_hits(x), 4); x = mix((norm(width(x, 1.0) if ch == 2 else mono(x)), 0), (rumble(spec, n, seconds, ch), -4))
    return norm(shape(balance(darken(x, 6500, 1300, seconds * 0.7), TAIL_TONE, 9), (0, -14), (0.045, 0), (0.25, -2), (seconds * 0.5, -11), (seconds * 0.85, -32), (seconds, -60)))
def indoor(spec, v, seconds, rt, ch):
    x = highpass(mono(layered(spec, v, 1))[: int(0.1 * SR)], 95); y = pad(convolve(x, room(seconds, rt, spec["seed"] + 40 + v, ch)), seconds * SR)
    return norm(saturate(norm(shape(y, (0, -5), (0.025, 0), (seconds * 0.8, -8), (seconds, -60))), 4))
def middle(key, n, spec, seconds=0.5):
    """20 to 50 m: attack, body and first echo as recorded there, only denser."""
    x = pad(pitch(lift(highpass(mono(take(key, n, seconds + 0.1)), 85), 0.38, most=18), spec["tune"] * 1.02), seconds * SR); x = mix((norm(x), 0), (norm(lowpass(mono(layered(spec, n, 1)), 2600)), -4))
    x = balance(shape(pad(x, seconds * SR), (0, 2), (0.012, 0), (0.05, 0), (0.09, -7), (0.28, -14), (seconds, -52)), MID_TONE, 7); return norm(lowpass(saturate(norm(x), 5), 9500, 1))
def distant(key, n, spec, seconds):
    """Beyond 50 m: soft attack, no top end, a pop with a rolling echo."""
    x = pitch(lift(highpass(mono(take(key, n, seconds + 0.2, align=False)), 65), 0.42, ms=8, most=18), spec["tune"] * 0.97); smear = noise(0.05, 0, 7 + n) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.009).astype(np.float32)
    y = mix((norm(pad(convolve(x, smear), seconds * SR)), 0), (norm(pad(lowpass(mono(layered(spec, n, 1)), 480), seconds * SR)), -3)); y = balance(darken(y, 3600, 900, seconds * 0.6), FAR_TONE, 7)
    return norm(saturate(norm(shape(y, (0, 0), (0.09, 0), (seconds * 0.5, -11), (seconds, -60))), 4))
def quiet(spec, v):
    """With suppressor: the blast is gone. A dull knock, a breath of gas and the moving parts remain."""
    L = spec["length"]; x = shape(lowpass(layered(spec, v, 2), 1300, 2), (0, -4), (0.005, 0), (0.04, -4), (0.1, -16), (L, -60)); g = 0.14
    gas = stereo(shape(bandpass(noise(g, 0.4, spec["seed"] + 300 + v), 1400, 6500), (0, -30), (0.005, 0), (0.045, -10), (g, -50)), 0.6); tick = width(shape(highpass(layered(spec, v, 2), 2500)[: int(0.05 * SR)], (0, 0), (0.004, -6), (0.03, -40), (0.05, -70)), 0.5)
    return saturate(norm(mix((norm(x), 0), (gas, -9), (norm(tick), -10), (action(spec, v), -6, 0.012))), 4)

# ---------- files ----------
def tidy(x): return trim(x, -34, 0.0008)
def build(name, spec, shots, tails, mids, tail_s, room_s, far_s):
    f = lambda layer, items, kind: [save(f"smg/{name}_{layer}_{i + 1}.ogg", x, kind, quality=7 if layer == "own" else 6) for i, x in enumerate(items)]
    out = dict(
        own=f("own", (tidy(layered(spec, v, 2)) for v in range(shots)), name), action=f("action", (action(spec, v) for v in range(6)), "mechanic"),
        tail_out=f("tail_out", (outdoor(k, n, spec, tail_s, 2) for k, n in tails), "tail"), tail_in=f("tail_in", (indoor(spec, v, room_s * 1.2, room_s, 2) for v in range(4)), "tail"),
        close=f("close", (tidy(layered(spec, v + 1, 1, crisp=2, push=-5)) for v in range(shots)), name + "_world"), mid=f("mid", (tidy(middle(k, n, spec)) for k, n in mids), name + "_world"),
        far=f("far", (tidy(distant(k, n, spec, far_s)) for k, n in mids), "shot_far"), echo=f("echo", (outdoor(k, n, spec, tail_s * 0.7, 1) for k, n in tails[:4]), "tail"),
        quiet=f("quiet", (tidy(quiet(spec, v)) for v in range(5)), name))
    print(name, {k: len(v) for k, v in out.items()}); return out
def have(name):
    """The files of an earlier run, to rebuild only the other weapon."""
    number = lambda f: int(f.stem.rsplit("_", 1)[1]); return {k: [f"smg/{f.name}" for f in sorted((OUT / "smg").glob(f"{name}_{k}_[0-9]*.ogg"), key=number)] for k in ("own", "action", "tail_out", "tail_in", "close", "mid", "far", "echo", "quiet")}
def layers(o, tail_db, action_db):
    return [dict(name="shot", view="own", files=o["own"]), dict(name="action", view="own", gain=action_db, delay=0.01, files=o["action"]),
        dict(name="tail", view="own", place="outdoor", solo=True, gain=tail_db, files=o["tail_out"]), dict(name="room", view="own", place="indoor", solo=True, gain=tail_db, files=o["tail_in"]),
        dict(name="close", view="world", range=[0, 0, 14, 30], files=o["close"]), dict(name="mid", view="world", range=[14, 30, 46, 72], files=o["mid"]),
        dict(name="far", view="world", range=[46, 72, 260, 340], files=o["far"]), dict(name="echo", view="world", place="outdoor", solo=True, range=[0, 0, 46, 72], files=o["echo"])]

if __name__ == "__main__":
    if sys.argv[1:]: build = lambda name, *a, b=build, **k: b(name, *a, **k) if name in sys.argv[1:] else have(name)
    wespe = build("wespe9", WESPE, 8, [("nine_mid", 0), ("hand_mid", 0), ("nine_mid", 1), ("hand_mid", 1), ("small_mid", 1)], [("nine_mid", 0), ("light_mid", 0), ("nine_mid", 1), ("light_mid", 1), ("hand_mid", 1)], 1.8, 0.75, 1.2)
    dorn = build("dorn45", DORN, 7, [("big_mid", 0), ("snub_mid", 0), ("big_mid", 1), ("snub_mid", 1), ("small_mid", 0)], [("big_mid", 0), ("snub_mid", 0), ("big_mid", 1), ("snub_mid", 1), ("hand_mid", 0)], 2.1, 0.85, 1.4)
    world = dict(bus="weapons", near=6, far=280, rolloff=0.6); soft = dict(bus="weapons", near=4, far=60, rolloff=1, gainVar=0.8, rate=[0.98, 1.02], reverb=0.2)
    still = lambda o: [dict(name="shot", files=o["quiet"]), dict(name="tail", view="own", place="outdoor", solo=True, gain=-10, files=o["tail_out"]), dict(name="room", view="own", place="indoor", solo=True, gain=-8, files=o["tail_in"])]
    p = Part("smg")
    p.sound("wespe9.fire", **world, gain=-0.5, gainVar=0.7, rate=[0.985, 1.015], layers=layers(wespe, 0, -4)).sound("dorn45.fire", **world, gain=0.5, gainVar=0.6, rate=[0.985, 1.015], layers=layers(dorn, 1.5, -2.5))
    p.sound("wespe9.fire_suppressed", gain=-9, **soft, layers=still(wespe)).sound("dorn45.fire_suppressed", gain=-8, **soft, layers=still(dorn)).write()
