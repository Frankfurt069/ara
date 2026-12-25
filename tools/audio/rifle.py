"""Builds the falk7 and amboss6 shots from CC0 field recordings. Run: $PY tools/audio/rifle.py   (about a minute)
Own view: shot (stereo, short) + action (metal of the bolt) + tail (outdoor or indoor, replaced by the next shot).
World view (mono): close -> mid -> far by distance, plus a tail. Sources: docs/credits/audio-rifle.md."""
from build import *
from scipy.ndimage import gaussian_filter1d, maximum_filter1d

METAL = LIBRARY / "lavender-cc0-sounds"
# Neutral keys for the recordings: near = beside the shooter, mid = down the range (crack, report, echo from the tree line).
R = {k: FIREARMS / v for k, v in dict(
    a_near="AR-15/D_32P.wav", a_mid="AR-15/D_24P.wav", b_near="AK-47/C_28P.wav", b_mid="AK-47/C_31P.wav", b_burst="AK-47/C_36P.wav",
    c_near="Savage 10 .300 Blackout/T_27P.wav", c_mid="Savage 10 .300 Blackout/T_17P.wav", d_near="Mosin Nagant/M_21P.wav", d_mid="Mosin Nagant/M_26P.wav",
    e_near="Tikka/W_29P.wav", e_mid="Tikka/W_24P.wav", f_near="1917/B_24P.wav", f_mid="1917/B_16P.wav", g_near="SKS/U_14P.wav").items()}
_raw, _hits = {}, {}
def db(v): return 10 ** (v / 20)

# ---------- taking shots out of the recordings ----------
def take(key, n, length, align=True):
    """Shot n of a recording, stereo, starting 1 ms before the attack. The spaced microphones are lined up so the attack hits both ears at once."""
    if key not in _raw:
        _raw[key] = load(R[key]); _hits[key] = onsets(_raw[key], gap=1.5)
    x, h = _raw[key], _hits[key][n % len(_hits[key])]; a = max(0, int((h - 0.02) * SR)); s = x[a: a + int((length + 0.08) * SR)]
    out = []
    for c in range(2):
        y = s[:, c]; head = np.abs(y[: int(0.06 * SR)]); i = int(np.argmax(head > 0.25 * head.max()))
        out.append(pad(y[max(0, i - 48):], length * SR))
    if not align: return pad(s[max(0, int(0.02 * SR) - 48):], length * SR)
    y = np.stack(out, 1); return (y / np.abs(y).max()).astype(np.float32)

# ---------- shaping ----------
def follow(x, ms):
    m = mono(x ** 2) if x.ndim == 2 else x ** 2; return np.sqrt(gaussian_filter1d(m.astype(np.float64), ms * SR / 1000) + 1e-14)
def lift(x, k, ms=2.0, most=24, hold=4):
    """Upward compression: quiet parts come up by k of their distance to the loudest part. Turns a dry crack into a dense shot."""
    e = maximum_filter1d(follow(x, ms), int(hold * SR / 1000)); g = np.minimum((e.max() / e) ** k, db(most)); return _apply(x, gaussian_filter1d(g, SR * 0.001))
def _apply(x, g): return (x * (g if x.ndim == 1 else g[:, None])).astype(np.float32)
def shape(x, points):
    """Envelope from (seconds, dB) points."""
    t = np.arange(len(x)) / SR; return _apply(x, 10 ** (np.interp(t, [p[0] for p in points], [p[1] for p in points]) / 20))
def width(x, w, below=220):
    """Mono in the bass, side signal scaled by w above it."""
    m, s = mono(x), (x[:, 0] - x[:, 1]) / 2 * w; s = highpass(s, below); return np.stack([m + s, m - s], 1).astype(np.float32)
def norm(x): return (x / np.abs(x).max()).astype(np.float32)
def thump(f0, f1, fall, seconds, seconds60):
    """The push of the blast: a short falling low tone, which the small microphones at the range did not catch."""
    t = np.arange(int(seconds * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / fall); y = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.0025) * 10 ** (-3 * t / seconds60)
    return norm(np.tanh(1.8 * y))
def darken(x, hz0, hz1, seconds):
    """High end fades first, like in real air: cross-fade through three low-passes."""
    t = np.clip(np.arange(len(x)) / SR / seconds, 0, 1); hzm = math.sqrt(hz0 * hz1); a, b, c = lowpass(x, hz0, 1), lowpass(x, hzm, 2), lowpass(x, hz1, 2)
    return _apply(a, np.clip(1 - 2 * t, 0, 1)) + _apply(b, 1 - np.abs(2 * t - 1)) + _apply(c, np.clip(2 * t - 1, 0, 1))
def room(seconds, rt, seed, bright=6000, first=0.004, spread=0.03, ch=2):
    """Impulse response of a hard concrete room: a few strong first reflections, then a dense field that gets darker."""
    r = np.random.default_rng(seed); out = []
    for c in range(ch):
        y = noise(seconds, 0, seed * 10 + c); t = np.arange(len(y)) / SR; y = y * 10 ** (-3 * t / rt) * np.clip((t - first) / spread, 0, 1) * 0.35
        for i in range(14): j = int((first + spread * 1.6 * r.random() ** 1.4) * SR); y[j] += r.choice([-1, 1]) * (0.9 - 0.045 * i)
        out.append(darken(highpass(y.astype(np.float32), 110), bright, 1400, seconds * 0.8))
    return np.stack(out, 1) if ch == 2 else out[0]

OCT = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
def balance(x, goal, most=8, amount=0.85):
    """Pull the octave balance towards `goal` (dB per octave of OCT, relative) with a minimum-phase filter, so attacks stay sharp and variants match."""
    P = (np.abs(np.fft.rfft(stereo(x), n=SR * 2, axis=0)) ** 2).sum(1); have = np.array([10 * math.log10(P[a * 2: b * 2].sum() + 1e-12) for a, b in OCT]); want = np.array(goal, float)
    d = want - have; d = np.clip((d - np.median(d)) * amount, -most, most); mid = [math.sqrt(a * b) for a, b in OCT]; f = np.linspace(0, SR / 2, 2049)
    h = signal.minimum_phase(signal.firwin2(4095, f / (SR / 2), 10 ** (2 * np.interp(np.log(np.maximum(f, 20)), np.log(mid), d) / 20)), method="homomorphic")
    return signal.oaconvolve(x, h if x.ndim == 1 else h[:, None], axes=0)[: len(x)].astype(np.float32)
def smooth_hits(x, over=5):
    """Take single hits out of an echo: nothing may stick out more than `over` dB above its surroundings."""
    fast, slow = follow(x, 1.2), follow(x, 35); return _apply(x, gaussian_filter1d(np.minimum(1, slow * db(over) / fast), SR * 0.0006))
def smooth_body(x, over=2.5, start=0.03, full=0.05):
    """The same for the ring-out of a shot, from `start` s on; a late reflection must not sound like a second shot."""
    k = np.clip((np.arange(len(x)) / SR - start) / (full - start), 0, 1); fast, slow = follow(x, 1.5), follow(x, 14); return _apply(x, gaussian_filter1d(1 + k * (np.minimum(1, slow * db(over) / fast) - 1), SR * 0.0008))

# ---------- bolt and action ----------
def clack(name, hz=1.0, length=0.09):
    x = load(METAL / name, mono=True); x = trim(x, -14, 0.0006)[: int(length * SR)]; x = pitch(x, hz) if hz != 1 else x; return norm(decay(highpass(x, 500), length * 0.9, 0.004))
def action(v, heavy):
    r = np.random.default_rng(100 + v + heavy * 50); j = lambda a: 1 + (r.random() * 2 - 1) * a
    back = ["100-CC0-wood-metal-SFX/metal_hit_01.ogg", "100-CC0-wood-metal-SFX/metal_hit_05.ogg", "100-CC0-SFX/metal_11.ogg"][v % 3]
    home = ["100-cc0-sfx-2/sfx100v2_metal_06.ogg", "100-CC0-wood-metal-SFX/metal_hit_04.ogg", "100-cc0-sfx-2/sfx100v2_metal_04.ogg", "100-CC0-wood-metal-SFX/lock_open_01.ogg"][v % 4]
    p = 0.72 if heavy else 0.95; t2 = 0.040 * j(0.06) if not heavy else 0.050 * j(0.07)
    y = mix((clack(back, p * j(0.05)), 0, 0.0), (clack(home, p * 1.05 * j(0.05)), -1.5 + r.random() * 2, t2), (bandpass(noise(0.07, 0.6, 900 + v), 1800, 7000) * np.hanning(int(0.07 * SR)).astype(np.float32), -17, 0.002))
    if heavy: # belt links
        links = load(METAL / f"100-CC0-wood-metal-SFX/metal_spring_0{1 + v % 2}.ogg", mono=True); y = mix((y, 0), (norm(highpass(pad(links[int((0.02 + 0.03 * (v % 3)) * SR):], 0.14 * SR), 1500)), -9, 0.012))
    y = peak(peak(y, 2600, 4, 0.9), 900, 2, 0.8); y = lift(y, 0.25); return stereo(norm(shape(pad(y, 0.17 * SR), [(0, 0), (0.09, -3), (0.17, -40)])), 0.5)

# ---------- layers of a shot ----------
def layered(spec, v, ch, crisp=0.0):
    """Crack (main recording) + colour (second recording) + chest (big calibre, low band) + thump, glued by one saturation stage."""
    L = spec["length"]; pick = lambda name: spec[name][v % len(spec[name])]
    k, n = pick("crack"); a = take(k, n, L + 0.1); a = pitch(a, spec["tune"] * (1 + 0.012 * ((v % 3) - 1)))
    a = lift(highpass(a, 70), spec["lift"]); k, n = pick("colour"); b = lift(highpass(pitch(take(k, n, L + 0.1), spec["tune"] * spec["colour_tune"]), 180), spec["lift"] * 0.9)
    k, n = pick("chest"); c = lift(bandpass(pitch(take(k, n, L + 0.1), spec["chest_tune"]), 75, 850), 0.3)
    snap = shape(highpass(a, 3200), [(0, 0), (0.006, 0), (0.02, -24), (L, -80)])
    x = mix((norm(a), 0), (norm(b), spec["colour_db"]), (norm(c), spec["chest_db"]), (thump(*spec["thump"]), spec["thump_db"], 0.0006), (norm(snap), spec["snap_db"] + crisp))
    x = shape(x[: int(L * SR)], [(0, 4), (0.004, 3), (0.014, 0)] + spec["env"]); x = balance(smooth_body(x), spec["tone"]); x = saturate(norm(x), spec["drive"])
    return width(x, 0.7) if ch == 2 else mono(x)

FALK = dict(length=0.34, tune=0.94, lift=0.62, crack=[("a_near", 0), ("a_near", 1)], colour=[("c_near", 0), ("g_near", 1), ("c_near", 1), ("g_near", 3), ("g_near", 4), ("g_near", 2), ("g_near", 0)], colour_tune=1.03, colour_db=-7,
    chest=[("e_near", 0), ("f_near", 0), ("e_near", 1), ("f_near", 1)], chest_tune=0.92, chest_db=-4.5, thump=(190, 62, 0.012, 0.1, 0.075), thump_db=-8, snap_db=-3,
    env=[(0.045, 0), (0.08, -5), (0.13, -13), (0.2, -24), (0.34, -56)], drive=10.5, tone=[-20, -8.5, -6, -8, -7.5, -8, -8, -10.5, -16])
AMBOSS = dict(length=0.4, tune=0.84, lift=0.62, crack=[("b_near", 0), ("b_near", 1), ("b_near", 2), ("b_near", 3)], colour=[("d_near", 0), ("d_near", 1), ("d_near", 2)], colour_tune=1.0, colour_db=-4,
    chest=[("f_near", 0), ("e_near", 0), ("f_near", 1), ("e_near", 1)], chest_tune=0.78, chest_db=-2, thump=(160, 50, 0.016, 0.14, 0.1), thump_db=-6, snap_db=-4,
    env=[(0.055, 0), (0.095, -5), (0.15, -13), (0.25, -25), (0.4, -56)], drive=10.5, tone=[-14, -6, -5.5, -8, -7, -8.5, -9.5, -13, -19])
TAIL_TONE = [-26, -13, -8, -5.5, -5.5, -8, -14, -22, -32]
MID_TONE = [-19, -8, -6, -6.5, -6.5, -8, -9.5, -14, -22]
TARGET["shot_mono"] = -13.5  # a mono file sounds from two speakers in the game, so 2.5 dB less here is the same loudness there

def rumble(spec, v, seconds, ch):
    """Low end of the echo, which the range microphones rolled off: the shot's own body scattered over many paths."""
    x = lowpass(mono(layered(spec, v, 1)), 420); ir = [noise(seconds, 0.6, 700 + v * 2 + c) * 10 ** (-3 * np.arange(int(seconds * SR)) / SR / (seconds * 0.75)).astype(np.float32) for c in range(ch)]
    y = pad(convolve(x, np.stack(ir, 1) if ch == 2 else ir[0]), seconds * SR); return norm(highpass(y, 45))
def outdoor(key, n, spec, seconds, ch):
    """What comes back from walls, yard and sea: the echo part of the recording down the range, without its own attack."""
    x = take(key, n, seconds + 0.45, align=False); x = pitch(x[int(0.13 * SR):], spec["tune"]); x = pad(x, seconds * SR); x = lift(highpass(x, 130), 0.3, ms=25, most=12, hold=30)
    hi = highpass(x, 2500); x = smooth_hits(smooth_hits(x - hi), 4) + smooth_hits(smooth_hits(hi, 4), 2); x = norm(width(x, 1.0) if ch == 2 else mono(x)); x = mix((x, 0), (rumble(spec, n, seconds, ch), -3))
    x = darken(x, 6500, 1300, seconds * 0.7); x = balance(x, TAIL_TONE, 9); x = shape(x, [(0, -14), (0.05, 0), (0.3, -2), (seconds * 0.55, -11), (seconds * 0.85, -30), (seconds, -60)])
    return norm(x)
def indoor(spec, v, seconds, rt, ch):
    x = highpass(mono(layered(spec, v, 1))[: int(0.12 * SR)], 90); y = convolve(x, room(seconds, rt, 40 + v + 10 * int(spec["tune"] * 100), ch=ch)); y = pad(y, seconds * SR)
    return norm(saturate(norm(shape(y, [(0, -5), (0.03, 0), (seconds * 0.8, -8), (seconds, -60)])), 4))
def middle(key, n, spec, seconds=0.55):
    """20 to 50 m: crack, the report right after it, first echo. Recorded that way, only made denser."""
    x = take(key, n, seconds + 0.1, align=False); x = mono(width(x, 0)); x = pad(pitch(lift(highpass(x, 85), 0.38, most=18), spec["tune"] * 1.03), seconds * SR)
    x = mix((norm(x), 0), (norm(lowpass(mono(layered(spec, n, 1)), 2600)), -4)); x = shape(pad(x, seconds * SR), [(0, 3), (0.012, 0), (0.07, 0), (0.1, -6), (0.3, -13), (seconds, -50)]); x = balance(x, MID_TONE, 7); return norm(lowpass(saturate(norm(x), 5), 9500, 1))
def distant(key, n, spec, seconds):
    """Beyond 50 m: soft attack, no top end, boom and rolling echo."""
    x = mono(width(take(key, n, seconds + 0.3, align=False), 0)); x = pitch(lift(highpass(x, 60), 0.45, ms=8, most=20), spec["tune"] * 0.96)
    smear = noise(0.05, 0, 7 + n) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.011).astype(np.float32); y = pad(convolve(x, smear), seconds * SR)
    boom = pad(lowpass(mono(layered(spec, n, 1)), 420), seconds * SR); y = mix((norm(y), 0), (norm(boom), -3)); y = darken(y, 3400, 800, seconds * 0.6)
    y = balance(y, [-18, -9, -6, -5, -6, -10, -19, -32, -45], 7); return norm(saturate(norm(shape(y, [(0, 0), (0.12, 0), (seconds * 0.5, -9), (seconds, -60)])), 4))
def quiet(spec, v):
    """With suppressor: the blast is gone, a dull knock, a breath of gas and the bolt remain."""
    x = layered(spec, v, 2); x = lowpass(x, 1500, 2); x = shape(x, [(0, -4), (0.005, 0), (0.05, -4), (0.12, -16), (0.34, -60)])
    gas = stereo(shape(bandpass(noise(0.16, 0.4, 300 + v), 1500, 6500), [(0, -30), (0.006, 0), (0.05, -10), (0.16, -50)]), 0.6); a = lift(take("c_near", v, 0.05), 0.2); tick = width(shape(highpass(a, 2500), [(0, 0), (0.004, -6), (0.03, -40), (0.05, -70)]), 0.5)
    return saturate(norm(mix((norm(x), 0), (gas, -9), (norm(tick), -9), (action(v, False), -12, 0.014))), 4)

# ---------- files ----------
def tidy(x): return trim(x, -34, 0.0008)
def build(name, spec, shots, tails, mids, heavy):
    f = lambda layer, items, kind: [save(f"rifle/{name}_{layer}_{i + 1}.ogg", x, kind, quality=7 if layer == "own" else 6) for i, x in enumerate(items)]
    out = dict(
        own=f("own", (tidy(layered(spec, v, 2)) for v in range(shots)), "shot"),
        action=f("action", (action(v, heavy) for v in range(6)), "mechanic"),
        tail_out=f("tail_out", (outdoor(k, n, spec, 2.6 if heavy else 2.2, 2) for k, n in tails), "tail"),
        tail_in=f("tail_in", (indoor(spec, v, 1.25 if heavy else 1.05, 1.0 if heavy else 0.85, 2) for v in range(4)), "tail"),
        close=f("close", (tidy(layered(dict(spec, thump_db=spec["thump_db"] - 5), v + 1, 1, crisp=2)) for v in range(shots)), "shot_mono"),
        mid=f("mid", (tidy(middle(k, n, spec)) for k, n in mids), "shot_mono"),
        far=f("far", (tidy(distant(k, n, spec, 1.7 if heavy else 1.5)) for k, n in mids), "shot_far"),
        echo=f("echo", (outdoor(k, n, spec, 1.6, 1) for k, n in tails[:4]), "tail"))
    print(name, {k: len(v) for k, v in out.items()}); return out
def layers(o, own_tail=0, action_db=0):
    return [dict(name="shot", view="own", files=o["own"]), dict(name="action", view="own", gain=action_db, delay=0.012, files=o["action"]),
        dict(name="tail", view="own", place="outdoor", solo=True, gain=own_tail, files=o["tail_out"]), dict(name="room", view="own", place="indoor", solo=True, gain=own_tail, files=o["tail_in"]),
        dict(name="close", view="world", range=[0, 0, 14, 30], files=o["close"]), dict(name="mid", view="world", range=[14, 30, 46, 72], files=o["mid"]),
        dict(name="far", view="world", range=[46, 72, 320, 420], files=o["far"]), dict(name="echo", view="world", place="outdoor", solo=True, range=[0, 0, 46, 72], gain=1, files=o["echo"])]

if __name__ == "__main__":
    falk = build("falk7", FALK, 7, [("a_mid", 0), ("c_mid", 0), ("a_mid", 1), ("b_mid", 1), ("c_mid", 1)], [("a_mid", 0), ("c_mid", 0), ("a_mid", 1), ("c_mid", 1)], False)
    amboss = build("amboss6", AMBOSS, 7, [("b_mid", 0), ("e_mid", 0), ("b_mid", 1), ("d_mid", 1), ("e_mid", 1)], [("b_mid", 0), ("d_mid", 0), ("b_mid", 1), ("d_mid", 1)], True)
    soft = [save(f"rifle/falk7_quiet_{v + 1}.ogg", tidy(quiet(FALK, v)), "shot") for v in range(5)]
    world = dict(bus="weapons", near=6, far=320, rolloff=0.6, priority=None)
    world.pop("priority")
    p = Part("rifle")
    p.sound("falk7.fire", **world, gainVar=0.7, rate=[0.985, 1.015], layers=layers(falk, 0, -1))
    p.sound("amboss6.fire", **world, gain=1, gainVar=0.7, rate=[0.985, 1.015], layers=layers(amboss, 1, 0))
    p.sound("falk7.fire_suppressed", bus="weapons", near=4, far=70, rolloff=1, gain=-8, gainVar=0.8, rate=[0.98, 1.02], reverb=0.2,
        layers=[dict(name="shot", files=soft), dict(name="tail", view="own", place="outdoor", solo=True, gain=-9, files=falk["tail_out"]), dict(name="room", view="own", place="indoor", solo=True, gain=-7, files=falk["tail_in"])])
    p.write()
