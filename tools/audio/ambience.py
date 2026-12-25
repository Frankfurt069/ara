"""Zone beds, positioned loops and rare single sounds for ARA. Run: $PY tools/audio/ambience.py [name ...]
Every loop is built on a circle (circular grains, circular noise), so there is no seam to hide: sample 0 follows the last one.
Beds are made of layers with unequal lengths that each start somewhere else, so a zone never repeats audibly."""
import sys
from build import *

L2, L1, WM = (LIBRARY / "lavender-cc0-sounds" / d for d in ("100-cc0-sfx-2", "100-CC0-SFX", "100-CC0-wood-metal-SFX"))
RED, ROOM = LIBRARY / "redeclipse-ambience", LIBRARY / "barty-motion-graphics/ambience"
ONLY = sys.argv[1:]
db = lambda v: 10 ** (np.asarray(v) / 20)

# ---------- building on a circle ----------
def around(x, fn, lead=2.0):
    """Run a filter or reverb on a loop as if it had always been playing."""
    n = len(x); k = int(math.ceil(lead * SR / n)); return fn(np.concatenate([x] * (k + 1)))[k * n:(k + 1) * n].astype(np.float32)
def grains(x, seconds, size=2.4, seed=0, spread=0.0):
    """Endless texture out of a short recording: long overlapping pieces from random places. Stereo in, stereo out."""
    r = np.random.default_rng(seed); x = stereo(x); n, g = int(seconds * SR), int(min(size, len(x) / SR * 0.6) * SR); hops = max(3, round(n / (g / 2))); out = np.zeros((n, 2), np.float32)
    win = np.sin(np.linspace(0, math.pi, g, endpoint=False)).astype(np.float32)[:, None]; last = -1e9  # equal power at half overlap
    for i in range(hops):
        for _ in range(9):
            s = int(r.integers(0, len(x) - g))
            if abs(s - last) > g * 0.3: break
        last = s; p = x[s:s + g] * win
        if r.random() < spread: p = p[:, ::-1]
        at = int(i * n / hops); idx = (at + np.arange(g)) % n; np.add.at(out, idx, p)
    return out
def wide(x, seconds, size, seed, share=0.45):
    """Texture from a narrow recording: both ears get different grains plus a shared part."""
    a, b, c = (mono(grains(x, seconds, size, seed + 1000 * i)) for i in (0, 1, 2)); return (np.stack([a, b], 1) * math.sqrt(1 - share) + c[:, None] * math.sqrt(share)).astype(np.float32)
def slow(seconds, rate, seed, sharp=1.0):
    """Smooth periodic random curve 0..1 with about `rate` swings per second; sharp > 1 = longer calm, shorter peaks."""
    n = int(seconds * 50); r = np.random.default_rng(seed); k = np.arange(n // 2 + 1) / seconds; m = np.exp(-((k / rate) ** 2)) * (k > 0)
    y = np.fft.irfft(m * np.exp(2j * np.pi * r.random(len(k))), n); y = (y - y.min()) / (y.max() - y.min()); return y ** sharp
def at_audio(c, n): return np.interp(np.arange(n) * len(c) / n, np.arange(len(c) + 1), np.append(c, c[0])).astype(np.float32)
def air(seconds, shape, seed, corr=0.35):
    """Stereo noise whose spectrum follows shape(t, f) (linear amplitude; t in 0..1 of the loop). corr = how much both ears share, more in the bass."""
    n = int(seconds * SR); N, H = 4096, 1024; H = n / round(n / H); fr = np.fft.rfftfreq(N, 1 / SR); r = np.random.default_rng(seed); w = signal.windows.hann(N, sym=False); out = np.zeros((n, 2))
    share = np.sqrt(corr + (1 - corr) * np.exp(-fr / 180)); own = np.sqrt(1 - share ** 2)
    for i in range(round(n / H)):
        z = r.standard_normal((3, N)) * w; Z = np.fft.rfft(z); m = shape(i * H / n, fr); idx = (int(i * H) + np.arange(N)) % n
        for c in (0, 1): np.add.at(out[:, c], idx, np.fft.irfft((Z[0] * share + Z[1 + c] * own) * m, N) * w)
    return (out / np.sqrt((out ** 2).mean()) * 0.1).astype(np.float32)
def band(f, lo, hi, a=1.0, b=1.0): f = np.maximum(f, 1); return 1 / np.sqrt(1 + (lo / f) ** (4 * a)) / np.sqrt(1 + (f / hi) ** (4 * b))
def bump(f, hz, q): return np.exp(-0.5 * ((f - hz) / (hz / q + 6)) ** 2)
def space(seconds, damp, seed, pre=0.01, bright=6000, slaps=()):
    """Reverb tail: decaying noise that gets darker, optional single echoes (delay s, gain)."""
    n = int(seconds * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros((n, 2), np.float32)
    for hz, rt in ((bright, 0.35), (damp, 0.7), (damp * 0.35, 1.0)): y += lowpass(r.standard_normal((n, 2)).astype(np.float32), hz, 1) * (10 ** (-3 * t / (seconds * rt)))[:, None].astype(np.float32)
    y = highpass(y, 90, 1); y *= np.minimum(1, t / 0.012)[:, None]; y /= np.sqrt((y ** 2).sum(0)).mean(); out = np.zeros((n + int(pre * SR), 2), np.float32); out[int(pre * SR):] = y
    for d, g in slaps: out[int(d * SR), 0] += g; out[int((d + 0.0007) * SR), 1] += g
    return out
def norm(x, rms=0.1): return x * (rms / max(1e-9, float(np.sqrt((x ** 2).mean()))))
def blend(*parts): return sum(norm(stereo(x)) * float(db(g)) for x, g in parts).astype(np.float32)
def scatter(seconds, hits, seed, every, gains, ir=None, wet=1.0, dry=1.0):
    """Single sounds thrown into a loop at random times and places; tails wrap round the end."""
    n = int(seconds * SR); r = np.random.default_rng(seed); out = np.zeros((n, 2), np.float32); t = r.random() * every
    while t < seconds:
        h = mono(hits[r.integers(len(hits))]); h = pitch(h, float(r.uniform(0.86, 1.16))); p = r.uniform(0.15, 0.85); g = float(db(r.uniform(*gains)))
        idx = (int(t * SR) + np.arange(len(h))) % n; np.add.at(out, idx, np.stack([h * math.cos(p * 1.571), h * math.sin(p * 1.571)], 1) * g); t += every * float(r.uniform(0.35, 1.75))
    return out if ir is None else out * dry + around(out, lambda y: convolve(y, ir), 3.0)[:n] * wet
def bed(name, x):
    x = around(x, lambda y: highpass(y, 32)); return save(f"ambience/{name}.ogg", x, "ambience", quality=6, fade=False)

# ---------- raw sounds ----------
HALL = space(3.0, 2600, 3, pre=0.03)
def drops():
    x = load(RED / "water_drops.ogg", mono=True); t = onsets(x, gap=0.5, threshold=-26); out = []
    for a, b in zip(t, t[1:] + [len(x) / SR]):
        y = trim(cut(x, max(0, a - 0.01), min(1.3, b - a - 0.06)), -30, 0.002)
        if len(y) > 0.35 * SR: out.append(fades(y / np.abs(y).max(), 0.001, 0.2))
    return out
def creak(): return load(LIBRARY / "jinglescript-sfx/door-creak.wav", mono=True)
def metals(*names): return [norm(trim(mono(load(WM / f"{n}.ogg")))) for n in names]

# ---------- loops ----------
def sea_far(T=31):
    """Swell running in along the shore: slow sets, each one opens up from a rumble to a hiss and draws back."""
    sets = [(0.03, 1.0), (0.19, 0.7), (0.33, 0.85), (0.52, 1.1), (0.68, 0.65), (0.82, 0.9)]
    def env(t, lag, rise, fall):
        v = 0
        for c, g in sets: d = (t - c - lag / T + 0.5) % 1 - 0.5; d *= T; v += g * (math.exp(-(d / rise) ** 2) if d < 0 else math.exp(-d / fall))
        return v
    def shape(t, f):
        a, b, c = env(t, 0, 1.3, 2.6), env(t, 0.6, 0.9, 1.9), env(t, 1.0, 0.7, 1.5)
        return band(f, 45, 230, 1, 0.8) * (0.8 + 0.7 * a) + band(f, 240, 1300, 0.6, 0.7) * (0.09 + 0.30 * b) + band(f, 1200, 5200, 0.7, 0.8) * (0.012 + 0.075 * c)
    return blend((air(T, shape, 11, 0.2), 0), (around(wide(pitch(load(L2 / "sfx100v2_loop_water_01.ogg"), 0.7), T, 3, 5, 0.3), lambda y: bandpass(y, 250, 5000, 1)), -11))
def sea_near(T=23):
    """Water against the quay wall: recorded water, slower and deeper, with slaps of its own rhythm."""
    a = wide(pitch(load(L2 / "sfx100v2_loop_water_03.ogg"), 0.62), T, 3.2, 21); b = wide(load(L2 / "sfx100v2_loop_water_02.ogg"), T, 2.6, 22, 0.3)
    w = at_audio(slow(T, 0.33, 23, 1.5), len(a))[:, None]; hollow = around(a, lambda y: peak(peak(y, 210, 7, 2.2), 95, 5, 1.6))
    slap = scatter(T, [pitch(mono(load(L1 / f"splash_0{i}.ogg")), 0.5) for i in (1, 2)], 24, 2.7, (-16, -5), space(0.9, 1800, 25, 0.006), 0.8, 0.5); slap = around(slap, lambda y: lowpass(y, 1700))
    return blend((hollow * (0.35 + w), 0), (around(b, lambda y: highpass(y, 500, 1)) * (0.3 + 0.9 * w), -8), (slap, -9))
def gusty(T, seed): return slow(T, 0.16, seed, 1.4), slow(T, 0.9, seed + 1), slow(T, 3.0, seed + 2)
def at(c, t): return c[int(t * len(c)) % len(c)]
def wind_open(T=29):
    g, m, q = gusty(T, 31)
    def shape(t, f):
        v = 0.35 + 0.65 * at(g, t) + 0.22 * (at(m, t) - 0.5) + 0.08 * (at(q, t) - 0.5)
        return band(f, 40, 170, 1, 0.7) * v * 1.0 + band(f, 160, 700, 0.7, 0.6) * 0.30 * v ** 2 + band(f, 700, 2600, 0.7, 0.7) * 0.075 * v ** 3 + bump(f, 330 + 190 * v, 4) * 0.10 * v ** 3
    return air(T, shape, 32, 0.15)
def wind_steel(T=23):
    """Wind over girders and railings: narrow whistling bands that rise with the wind speed, and loose sheet metal that answers the gusts."""
    g, m, q = gusty(T, 41); d = [slow(T, 0.5, 45 + i) for i in range(5)]
    def shape(t, f):
        v = 0.4 + 0.6 * at(g, t) + 0.16 * (at(m, t) - 0.5) + 0.05 * (at(q, t) - 0.5); s = band(f, 60, 260, 1, 0.7) * 0.75 * v + band(f, 300, 2200, 0.7, 0.7) * 0.05 * v ** 2
        for i, (hz, a, k) in enumerate(((190, 0.42, 15), (318, 0.36, 20), (505, 0.26, 24), (840, 0.13, 26), (1340, 0.06, 28))): s = s + bump(f, hz * (0.72 + 0.42 * v), k) * a * v ** (2 + 0.5 * i) * (0.25 + 1.2 * at(d[i], t))
        return s
    sheet = scatter(T, [lowpass(pitch(h, 0.55), 1500) for h in metals("metal_sheet_01", "metal_sheet_03", "metal_sheet_05")], 47, 2.3, (-22, -8), HALL, 0.8, 0.35)
    return blend((air(T, shape, 42, 0.12), 0), (sheet, -15))
def air_hall(T=17):
    """The boiling hall: big closed volume, wind on the roof, resonances of the room."""
    g = slow(T, 0.25, 51)
    def shape(t, f): v = 0.7 + 0.5 * at(g, t); return band(f, 36, 120, 1, 0.8) * v + band(f, 120, 900, 0.6, 0.6) * 0.09 * v ** 2 + sum(bump(f, hz, 14) * a for hz, a in ((57, 0.5), (92, 0.38), (146, 0.22), (233, 0.09), (371, 0.04))) * v
    return blend((air(T, shape, 52, 0.1), 0), (around(grains(load(ROOM / "fs-329569-roomtone-bedroom-yew.ogg"), T, 4, 53), lambda y: highpass(y, 150, 1)), -15))
def room(T=13):
    """Office: recorded room tone, wind held out by the walls, a faint lamp."""
    g = slow(T, 0.3, 61); w = air(T, lambda t, f: band(f, 50, 170, 1, 1) * (0.5 + 0.7 * at(g, t)) + bump(f, 260, 5) * 0.06 * at(g, t), 62, 0.3)
    rt = stereo(grains(load(ROOM / "fs-329533-room-tone-in-an-apartment-livi.ogg"), T, 4, 63), 0) + grains(load(ROOM / "fs-329533-room-tone-in-an-apartment-livi.ogg"), T, 4, 64)[:, ::-1] * np.array([0.8, 0.5], np.float32)
    return blend((w, 0), (around(rt, lambda y: highpass(y, 60, 1)), -4))
def drips(T=23):
    d = [lowpass(h, 5200) for h in drops()]; return blend((scatter(T, d, 71, 0.62, (-24, 0), HALL, 1.0, 0.25), 0), (air(T, lambda t, f: band(f, 60, 400, 1, 0.6), 72, 0.1), -16))
def harbour(T=29):
    """The working port far away: machinery and traffic with everything high eaten by the distance."""
    a = around(wide(load(L2 / "sfx100v2_loop_highway.ogg"), T, 6, 81), lambda y: lowpass(lowpass(y, 420, 2), 1100, 1)); b = around(wide(pitch(load(L2 / "sfx100v2_loop_machine_02.ogg"), 0.7), T, 4, 82), lambda y: bandpass(y, 60, 480, 1))
    clank = scatter(T, [lowpass(pitch(h, 0.6), 900) for h in metals("metal_slam_01", "metal_falling_01", "hammer_02")], 83, 6.0, (-16, -4), space(2.8, 700, 84, 0.12, 1600, ((0.31, 0.12), (0.52, 0.07))), 1.0, 0.1)
    return blend((a, 0), (b, -7), (clank, -9))
def tones(T, table, seed, wob=0.25):
    """Mains hum; whole Hz over whole seconds close the circle exactly."""
    n = int(T * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); out = np.zeros((n, 2))
    for i, (hz, a) in enumerate(table):
        for c in (0, 1): out[:, c] += a * (1 - wob + wob * 2 * at_audio(slow(T, 0.4, seed + 7 * i + c), n)) * np.sin(2 * np.pi * (hz * t + r.random() * 0.25))
    return out.astype(np.float32)
MAINS = [(50, 0.5), (100, 1.0), (150, 0.16), (200, 0.5), (300, 0.34), (400, 0.16), (500, 0.10), (600, 0.11), (700, 0.04), (800, 0.035), (1000, 0.02), (1200, 0.014)]
def hum(T=11): # extractor fan and switch cabinets
    fan = around(grains(load(LIBRARY / "lavender-cc0-sounds/warfork-cc0/sounds/ambient/ceilingfan.ogg"), T, 4, 91, 0.5), lambda y: lowpass(highpass(y, 45), 2400, 1))
    return blend((fan, 0), (tones(T, MAINS, 92), -7), (air(T, lambda t, f: band(f, 70, 420, 1, 0.6), 93, 0.2), -4))
def pump(T=12):
    m = around(grains(load(L2 / "sfx100v2_loop_machine_04.ogg"), T, 2.6, 101), lambda y: lowpass(highpass(y, 40), 3200, 1)); n = len(m); beat = 1 + 0.16 * np.sin(2 * np.pi * 12 * np.arange(n) / SR) + 0.08 * np.sin(2 * np.pi * 2 * np.arange(n) / SR)
    whine = tones(T, [(24, 0.6), (48, 1), (96, 0.5), (144, 0.34), (288, 0.2), (576, 0.10), (1152, 0.03)], 102, 0.12); return mono(blend((m * beat[:, None].astype(np.float32), 0), (whine, -4)))
def buzz(T=7):
    n = int(T * SR); y = tones(T, [(100, 0.5)] + [(100 * k, (0.75 if k % 2 else 1.0) / k ** 0.8) for k in range(2, 42)], 111, 0.12); a = air(T, lambda t, f: band(f, 2500, 7500), 112); gate = (0.5 + 0.5 * np.cos(2 * np.pi * 100 * np.arange(n) / SR)) ** 6
    return mono(blend((around(y, lambda z: peak(highpass(z, 180), 1900, 6, 1.2)), 0), (a * gate[:, None].astype(np.float32), -13)))
def lap(T=17): return sea_near(T)[:, 0]

# ---------- single sounds ----------
def gull_note(r, base, top, length, rough, kind):
    """One cry. The source is a harmonic voice with a fast rise, a held top and a fall; two resonances shape it. No recording was available."""
    n = int(length * SR); u = np.linspace(0, 1, n)
    curve = {"kyow": np.interp(u, [0, r.uniform(0.06, 0.13), r.uniform(0.24, 0.38), r.uniform(0.55, 0.7), 1], [r.uniform(0.1, 0.4), 0.84, 1.0, r.uniform(0.5, 0.75), r.uniform(-0.15, 0.1)]), "mew": np.interp(u, [0, 0.18, 0.5, 0.8, 1], [0.0, 0.55, 1.0, 0.85, 0.25]), "kak": np.interp(u, [0, 0.2, 0.55, 1], [0.35, 1.0, 0.8, 0.1])}[kind]
    curve = signal.savgol_filter(curve, max(5, n // 9 * 2 + 1), 3); wander = np.cumsum(r.standard_normal(n)); wander = lowpass((wander - np.linspace(wander[0], wander[-1], n)).astype(np.float32), 30); wander /= np.abs(wander).max() + 1e-9
    f0 = (base + (top - base) * curve) * (1 + 0.012 * wander + 0.006 * np.sin(2 * np.pi * r.uniform(24, 34) * u * length)); ph = np.cumsum(f0) / SR; y = np.zeros(n)
    press = np.clip(np.sin(np.pi * u ** 0.75), 0, 1) # harder blowing = brighter
    for k in range(1, 16):
        f = f0 * k; a = k ** -0.55 * np.exp(-(k - 1) * 0.20 * (1.35 - press)) * (0.22 + np.exp(-0.5 * ((f - 1750) / 620) ** 2) + 0.8 * np.exp(-0.5 * ((f - 3350) / 800) ** 2) + 0.22 * np.exp(-0.5 * ((f - 6200) / 1300) ** 2)) * (f < 15000)
        y += a * np.sin(2 * np.pi * k * ph + r.random() * 6.28)
    sub = 1 + rough * np.sin(np.pi * ph * 2 * 0.5) * np.interp(u, [0, r.uniform(0.1, 0.3), r.uniform(0.45, 0.7), 1], [r.uniform(0.2, 1.4), 0.3, 1.3, 1.8]) # half-rate beating, the hoarse edge
    breath = bandpass(r.standard_normal(n).astype(np.float32), 1500, 6500, 1) * 0.35 * rough; env = np.interp(u, [0, 0.03, r.uniform(0.15, 0.35), 0.7, 1], [0, r.uniform(0.5, 0.9), 1, r.uniform(0.55, 0.85), 0]) ** 1.3 * (1 + 0.12 * wander)
    return ((y * sub + breath * np.abs(y).max() * 0.5) * env).astype(np.float32)
def gull(seed, kind):
    r = np.random.default_rng(seed); b, t = r.uniform(560, 700), r.uniform(980, 1230); notes = []; at_ = 0.0
    if kind == "single": plan = [("kyow", r.uniform(0.42, 0.6), 1.0)]
    elif kind == "pair": plan = [("kyow", 0.42, 0.8), ("kyow", 0.55, 1.0)]
    elif kind == "mew": plan = [("mew", r.uniform(0.75, 1.05), 1.0)]
    elif kind == "alarm": plan = [("kak", r.uniform(0.11, 0.15), g) for g in (0.8, 1.0, 0.9, 0.7)][: int(r.integers(3, 5))]
    else: plan = [("mew", 0.6, 0.6)] + [("kyow", 0.40 - 0.022 * i, 1.0 - 0.06 * i) for i in range(int(r.integers(4, 6)))]
    for k, d, g in plan: notes.append((gull_note(r, b * r.uniform(0.96, 1.04), t * r.uniform(0.95, 1.05) * (0.82 if k == "mew" else 1), d, r.uniform(0.12, 0.4), k), 20 * math.log10(g), at_)); at_ += d + r.uniform(0.04, 0.08) if k == "kak" else d + r.uniform(0.03, 0.14)
    x = norm(mix(*notes)); x = np.concatenate([x, silence(1.0)]); ir = mono(space(1.2, 1900, 200 + seed, 0.07, 4200, ((0.16, 0.10), (0.27, 0.06)))) # open air: brick fronts answer late and dull
    y = lowpass(highpass(x, 420), 8500, 1); return fades(pad(norm(y) + norm(convolve(x, ir)[: len(y)]) * float(db(-13)), min(len(y), int(3.95 * SR))), 0.002, 0.25)
def groan(seed):
    """Long steel moan: recorded creak and sheet metal, far slower, ringing in the hall."""
    r = np.random.default_rng(seed); a = pitch(creak(), float(r.uniform(0.26, 0.42))); s = metals("metal_sheet_02", "metal_sheet_04", "metal_sheet_06", "metal_open_01"); b = lowpass(pitch(s[seed % len(s)], float(r.uniform(0.3, 0.45))), 1200)
    x = mix((norm(fades(a, 0.12, 0.2)), 0), (norm(fades(b, 0.09, 0.2)), -7, float(r.uniform(0.05, 0.6)))); x = highpass(peak(peak(x, r.uniform(150, 240), 7, 4), r.uniform(420, 640), 5, 5), 70); ir = mono(space(2.2, 1700, 300 + seed, 0.02, 3600))
    x = np.concatenate([norm(x), silence(1.6)]); y = x + norm(convolve(x, ir)[: len(x)]) * 0.6; return fades(y[: int(3.95 * SR)], 0.05, 0.9)
def gust(seed):
    T = 5.5; r = np.random.default_rng(seed); p = r.uniform(0.32, 0.45); e = lambda t: math.exp(-((t - p) / (0.17 if t < p else 0.24)) ** 2); j = slow(T, 2.0, seed)
    x = air(T, lambda t, f: (lambda v: band(f, 70, 320, 1, 0.7) * v + band(f, 300, 1500, 0.7, 0.7) * 0.32 * v ** 2 + band(f, 1500, 5000) * 0.05 * v ** 3 + bump(f, 260 + 260 * v, 9) * 0.35 * v ** 3)(e(t) * (0.75 + 0.5 * at(j, t))), seed); return fades(x[:, 0], 0.5, 0.9)
def clank(seed):
    names = ("metal_hit_02", "metal_hit_03", "metal_close_01", "tools_04", "metal_falling_02", "hammer_03"); h = metals(names[seed % 6])[0]; r = np.random.default_rng(seed); h = np.concatenate([lowpass(pitch(h, float(r.uniform(0.6, 0.85))), 4200, 1), silence(1.4)])
    k = [(h, 0, 0)] + ([(h, -7, float(r.uniform(0.25, 0.5)))] if seed % 2 else []); x = norm(mix(*k)); return decay(x + norm(convolve(x, mono(space(1.8, 1800, 400 + seed, 0.03, 4000)))[: len(x)]) * 0.55, 2.4, 0.3)
def horn(seed):
    """Ship far out: two low reeds, slightly off, mostly echo by the time it arrives."""
    T = 3.4 + 0.8 * seed; n = int(T * SR); t = np.arange(n) / SR; r = np.random.default_rng(500 + seed); w = at_audio(slow(T, 1.2, 510 + seed), n); y = np.zeros(n)
    for hz, g in ((87.0, 1.0), (110.4, 0.7)):
        ph = np.cumsum(hz * (1 + 0.004 * w - 0.03 * np.exp(-t / 0.18))) / SR
        for k in range(1, 12): y += g * k ** -0.9 * math.exp(-((k * hz - 260) / 420) ** 2) * np.sin(2 * np.pi * k * ph + r.random() * 6)
    y = y.astype(np.float32) * np.clip(t / 0.45, 0, 1) * np.clip((T - t) / 0.5, 0, 1); x = np.concatenate([y.astype(np.float32), silence(3.0)]); ir = mono(space(3.4, 420, 520 + seed, 0.25, 900, ((0.9, 0.05),)))
    return fades(norm(lowpass(x, 700)) * 0.45 + norm(convolve(x, ir)[: len(x)]), 0.05, 1.2)

# ---------- write ----------
if __name__ == "__main__":
    BEDS = [sea_far, sea_near, wind_open, wind_steel, air_hall, room, drips, harbour, hum, pump, buzz, lap]
    f = {b.__name__: bed(b.__name__, b()) if not ONLY or b.__name__ in ONLY else f"ambience/{b.__name__}.ogg" for b in BEDS}
    def shots(name, xs, make):
        out = []
        for i, a in enumerate(xs, 1):
            p = f"ambience/{name}_{i}.ogg"; out.append(p)
            if not ONLY or name in ONLY: save(p, make(a), "ambience_event", quality=6)
        return out
    P = Part("ambience"); lay = lambda **g: [dict(name=k, gain=v, files=[f[k]]) for k, v in g.items()]
    # Layer gains: 0 dB is -26 LUFS. The strongest layer says where you are, the others give depth. Sum of every bed is near -25 LUFS outside, -28 inside.
    beds = dict(kai=lay(sea_far=-1, sea_near=-6, wind_open=-6, harbour=-10), kristallhof=lay(wind_open=-3, wind_steel=-8, sea_far=-12, harbour=-7), verladestrasse=lay(wind_open=-4, harbour=-3, sea_far=-11, wind_steel=-13),
                foerderbruecke=lay(wind_steel=-1, wind_open=-5, sea_far=-11, harbour=-10), siedehalle=lay(air_hall=-3, drips=-9, wind_steel=-13, harbour=-17), kontor=lay(room=-3, wind_open=-16, hum=-14), pumpenhaus=lay(hum=-5, air_hall=-10, drips=-12))
    for z, l in beds.items(): P.sound(f"amb.{z}", bus="ambience", loop=True, reverb=0, max=2, layers=l)
    P.sound("amb.src.quay", bus="ambience", loop=True, near=4, far=34, reverb=0.06, max=1, files=[f["lap"]])
    P.sound("amb.src.pump", bus="ambience", loop=True, near=2.2, far=26, reverb=0.3, max=2, gain=2, files=[f["pump"]])
    P.sound("amb.src.lamp", bus="ambience", loop=True, near=1.6, far=13, reverb=0.08, max=3, gain=-9, rolloff=1.4, files=[f["buzz"]])
    ev = lambda id, files, **k: P.sound(id, bus="ambience", files=files, **k)
    ev("amb.gull", shots("gull", list(enumerate("single pair long alarm mew single long pair alarm mew".split(), 600)), lambda a: gull(*a)), rate=[0.95, 1.06], gainVar=2, near=14, far=130, reverb=0.25, occlude=False, max=3)
    ev("amb.drip", shots("drip", list(range(8)), lambda i: (lambda d: pitch(d[i % len(d)], 1.0 if i < len(d) else 0.84))(drops())), rate=[0.88, 1.14], gain=-3, gainVar=3, near=2, far=26, reverb=0.8, max=4)
    ev("amb.creak", shots("creak", list(range(6)), groan), rate=[0.9, 1.1], gain=-2, gainVar=2, near=6, far=60, reverb=0.4, max=2)
    ev("amb.gust", shots("gust", [31, 32, 33, 34], gust), rate=[0.92, 1.1], gain=-3, gainVar=2, near=9, far=60, reverb=0.05, occlude=False, max=2)
    ev("amb.clank", shots("clank", list(range(6)), clank), rate=[0.92, 1.08], gain=-6, gainVar=3, near=8, far=70, reverb=0.3, max=2)
    ev("amb.horn", shots("horn", [0, 1], horn), rate=[0.97, 1.03], gain=-3, near=400, far=900, reverb=0.1, occlude=False, max=1)
    P.write()
