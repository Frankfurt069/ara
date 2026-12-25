"""Builds everything the hands do to a weapon: reload, bolt, pump, shells, dry fire, aiming cloth, switching, melee. From CC0 recordings.
  $PY tools/audio/mechanics.py [falk7 | weapon | enemy ...]      no argument = everything (about 40 s)
Second 0 of a file is the moment the event names (magazine seats, bolt is at the rear ...). What comes before that moment is a file of its own,
"<weapon>.mag_slide" and "<weapon>.bolt", which src/audio/parts/mechanics.js starts early. Sources and licence: docs/credits/audio-mechanics.md.
Core: the working action of real guns, recorded between the shots, cleaned from wind. Around it: close foley of latches, springs, polymer, cloth."""
from build import *
from build import _env
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d
from urllib.parse import quote

# ---------- sources ----------
FETCH = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-mechanics/lib")  # files of the same CC0 library that are not in the shared folder
URL = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/"
L = "lavender-cc0-sounds/"; SM = L + "bb - Smol Mechanisms (May 2021)/"; TB = L + "bb - Toolbox Rummaging (Sept 2021)/"; RT = L + "BB_Retail Therapy Sample Pack/"; RP = L + "kenney_rpgaudio/Audio/"
WM = L + "100-CC0-wood-metal-SFX/"; S1 = L + "100-CC0-SFX/"; S2 = L + "100-cc0-sfx-2/"; KN = L + "Micro Pack - Kitchen Knives/"; PC = L + "Micro Pack - Paper Cutter/"; RC = L + "bb - Rubik's Cube (Feb 2021)/"; PB = L + "bb - Pill Bottles (Jun 2021)/"; OW = L + "Micro Pack - Organic Wooshes/"; MI = L + "metal_interactions/"; SK = "soundkit/sfx/"
# Real actions, neutral names: (file, channel, start, length). pump = shotgun, turn = turn-bolt rifle, lever = lever rifle, blow = heavy smg bolt, cock = hammer.
REAL = dict(pump_a=("Model 12/K_22P.wav", 3.285, 0.16), pump_b=("Model 12/K_22P.wav", 4.205, 0.2), pump_c=("Model 12/K_17P.wav", 3.085, 0.15), fore_a=("Model 12/K_22P.wav", 4.70, 0.24), fore_b=("Model 12/K_17P.wav", 3.905, 0.2),
    turn_a=("Tikka/W_24P.wav", 4.035, 0.1), turn_b=("Tikka/W_24P.wav", 4.31, 0.16), turn_c=("Tikka/W_24P.wav", 4.36, 0.12), lever_a=("Marlin 336/I_22P.wav", 4.345, 0.09), lever_b=("Marlin 336/I_22P.wav", 4.755, 0.09), lever_c=("Marlin 336/I_22P.wav", 5.36, 0.09),
    blow_a=("PPSh/P_18P.wav", 9.41, 0.13), blow_b=("PPSh/P_18P.wav", 27.76, 0.1), blow_c=("PPSh/P_18P.wav", 29.72, 0.13), slam=("AR-15/D_32P.wav", 4.41, 0.14),
    cock_a=("Ruger Single Six/S_14P.wav", 2.94, 0.05), cock_b=("Ruger Single Six/S_14P.wav", 3.045, 0.05), cock_c=("Ruger Single Six/S_14P.wav", 3.515, 0.1), cock_d=("Ruger Single Six/S_14P.wav", 3.565, 0.06))
_files = {}
def db(v): return 10 ** (v / 20)
def norm(x): return (x / max(1e-9, np.abs(x).max())).astype(np.float32)
def source(p):
    if p not in _files:
        f = FIREARMS / p if p in {r[0] for r in REAL.values()} else LIBRARY / p
        if not f.exists(): f = FETCH / p
        if not f.exists(): f.parent.mkdir(parents=True, exist_ok=True); subprocess.run(["curl", "-sf", "-m", "90", "-o", str(f), URL + quote(p)], check=True)
        x = load(f); x = x if x.ndim == 1 else x[:, int(np.argmax((x ** 2).sum(0)))]  # one microphone, no comb filter from adding two
        _files[p] = highpass(x, 40)
    return _files[p]

# ---------- taking and shaping ----------
def clean(x, bed, over=2.6, floor=0.02):
    """Spectral gate: what is not clearly louder than the recording's own background goes. bed = a quiet piece of the same file."""
    N, H = 512, 64; f = lambda y: signal.stft(y, SR, nperseg=N, noverlap=N - H, boundary="zeros")[2]
    X = f(np.concatenate([np.zeros(N), x, np.zeros(N)])); P = np.sqrt((np.abs(f(bed)) ** 2).mean(1)) * over
    g = np.clip((np.abs(X) - P[:, None]) / (np.abs(X) + 1e-12), floor, 1) ** 1.3; g = gaussian_filter1d(gaussian_filter1d(g, 1.0, axis=1), 1.2, axis=0)
    return signal.istft(X * g, SR, nperseg=N, noverlap=N - H)[1][N: N + len(x)].astype(np.float32)
def quiet_bed(x, seconds=0.25):
    n = int(seconds * SR); e = np.convolve(x[:: 8] ** 2, np.ones(n // 8), "valid"); e[e <= 1e-12] = 9; i = int(np.argmin(e)) * 8; return x[i: i + n]
def real(name, tune=1.0, lo=250, whole=False):
    """whole=False starts at the main hit of the take, so that it lands on the beat; True keeps the slide before it."""
    p, a, n = REAL[name]; x = source(p); i, j = int(a * SR), int((a + n) * SR); b = int(0.35 * SR); near = np.concatenate([x[max(0, i - b): i - int(0.02 * SR)], x[j + int(0.03 * SR): j + b]]); y = clean(x[i: j + int(0.03 * SR)], quiet_bed(near, 0.16))
    y = trim(lowpass(lowpass(highpass(y, lo, 4), 10500, 8), 11500, 8), -22 if whole else -7, 0.001); y = fades(y, 0.0005, 0.03); return norm(pitch(y, tune) if tune != 1 else y)
def grain(p, at=None, n=0.1, tune=1.0, lo=60, hi=None, rt=None, hit=True):
    """A piece of a foley file. at = second, or None for the first hit. hit=True cuts right to the attack."""
    x = source(p); a = 0 if at is None else max(0, int((at - 0.02) * SR)); y = x[a: a + int((n * tune + (0.05 if hit else 0.02)) * SR)] if at is not None else x
    if hit: y = trim(highpass(y, max(lo, 60)), -14, 0.0008)
    y = pad(y, n * tune * SR); y = pitch(y, tune) if tune != 1 else y; y = highpass(y, lo) if lo > 45 else y; y = lowpass(y, hi) if hi else y
    if rt: y = decay(y, rt, 0.004)
    return norm(fades(y, 0.0004 if hit else min(0.02, n * 0.2), min(0.04, n * 0.4)))
def follow(x, ms): return np.sqrt(gaussian_filter1d(x.astype(np.float64) ** 2, ms * SR / 1000) + 1e-14)
def dense(x, k=0.25, most=9):
    """Upward compression: brings scrape, spring and ring up to the hits, like a close microphone does."""
    m = mono(x) if x.ndim == 2 else x; e = maximum_filter1d(follow(m, 1.5), 240); return _env(x, gaussian_filter1d(np.minimum((e.max() / e) ** k, db(most)), 60).astype(np.float32)).astype(np.float32)
def snap(x, most=7):
    """Lifts attacks above what surrounds them."""
    m = mono(x) if x.ndim == 2 else x; g = np.clip(follow(m, 0.8) / (follow(m, 14) + 1e-6), 0.7, db(most)); return _env(x, gaussian_filter1d(g, 12).astype(np.float32)).astype(np.float32)
def shape(x, points): return _env(x, (10 ** (np.interp(np.arange(len(x)) / SR, [p[0] for p in points], [p[1] for p in points]) / 20)).astype(np.float32)).astype(np.float32)
def even(x, ms=25, k=0.6):
    """Flattens the level of cloth and scrapes, so that the envelope drawn afterwards decides."""
    e = follow(x, ms); return norm(x * np.minimum((e.max() / e) ** k, 12).astype(np.float32))
def pan(x, p, late=0.00022):
    """p -1 left .. 1 right, with a small delay on the far ear."""
    a = (p + 1) * math.pi / 4; n = int(abs(p) * late * SR); far = np.concatenate([np.zeros(n, np.float32), x])[: len(x)]; l, r = (far, x) if p > 0 else (x, far); return np.stack([l * math.cos(a), r * math.sin(a)], 1).astype(np.float32) * 1.414
OCT = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
def balance(x, goal, amount=0.55, most=9):
    """Pull the octaves towards `goal` with a minimum-phase filter; amount below 1 keeps the character of each recording."""
    P = (np.abs(np.fft.rfft(stereo(x), n=SR * 2, axis=0)) ** 2).sum(1); have = np.array([10 * math.log10(P[a * 2: b * 2].sum() + 1e-12) for a, b in OCT]); d = np.array(goal, float) - have; d = np.clip((d - np.median(d)) * amount, -most, most)
    f = np.linspace(0, SR / 2, 2049); mid = [math.sqrt(a * b) for a, b in OCT]; h = signal.minimum_phase(signal.firwin2(2047, f / (SR / 2), 10 ** (2 * np.interp(np.log(np.maximum(f, 20)), np.log(mid), d) / 20)), method="homomorphic")
    return signal.oaconvolve(x, h if x.ndim == 1 else h[:, None], axes=0)[: len(x)].astype(np.float32)

class Gun:
    """tune: pitch of all parts. modes: resonances (Hz) of the hollow receiver, shared by every sound of this weapon, so its parts belong together."""
    def __init__(self, name, tune, modes, ring, heavy, real_bolt, metal_mag): self.name, self.tune, self.modes, self.ring, self.heavy, self.real_bolt, self.metal_mag = name, tune, modes, ring, heavy, real_bolt, metal_mag; self.seed = sum(map(ord, name)); self.at(0)
    def at(self, v): self.v = v; self.r = np.random.default_rng(self.seed * 100 + v); return self
    def j(self, a=0.04): return 1 + (self.r.random() * 2 - 1) * a
    def of(self, *names): return names[(self.v + self.seed) % len(names)]
    def body(self, x, amount=-13):
        n = int(0.16 * SR); t = np.arange(n) / SR; ir = [np.zeros(n) for _ in range(2)]
        for i, f in enumerate(self.modes):
            for c in range(2): ir[c] += math.sin(1.7 * i + c * 0.9 + 1) * np.sin(2 * math.pi * f * (1 + 0.004 * c) * t + i) * 10 ** (-3 * t / (self.ring * (self.modes[0] / f) ** 0.5))
        room = [0, 0]
        for c in range(2):  # hands, chest and ground around the weapon
            y = np.zeros(int(0.045 * SR)); q = np.random.default_rng(77 + c)
            for k in range(9): y[int((0.0025 + 0.03 * (k / 9) ** 1.3 + 0.002 * q.random()) * SR)] = q.choice([-1, 1]) * 0.32 * 0.8 ** k
            room[c] = lowpass(y.astype(np.float32), 6500)
        wet = np.stack([signal.oaconvolve(x[:, c], ir[c])[: len(x)] for c in range(2)], 1).astype(np.float32); air = np.stack([signal.oaconvolve(x.mean(1), room[c])[: len(x)] for c in range(2)], 1).astype(np.float32)
        ref = np.abs(x).max(); return x + wet / max(1e-9, np.abs(wet).max()) * ref * db(amount) + air * 0.55
    def build(self, seconds, parts, goal, drive=4, amount=-13, k=0.08, tail=None):
        """parts = [(signal, dB, second, pan)]. Together, through the body, evened out, a little saturated, clean end."""
        n = int(seconds * SR); x = np.zeros((n, 2), np.float32)
        for s, g, t, p in parts: s = pan(mono(s), p) if s.ndim == 1 else s; i = int(max(0, t) * SR); s = s[: max(0, n - i)]; x[i: i + len(s)] += s * db(g)
        x = dense(self.body(x, amount), k); x = balance(x, goal); x = saturate(norm(snap(x)), drive * 0.6) if drive else norm(x)
        e = tail or seconds * 0.62; return norm(shape(highpass(x, 55), [(0, 0), (e, 0), (seconds, -52)]))

#            20-60  -120  -250  -500  -1k  -2k  -4k  -8k  -16k
SEAT  =     [-30, -17, -9.5, -7, -6.5, -6.5, -6, -7.5, -13]
METAL =     [-34, -22, -13, -9, -7.5, -6.5, -5, -6, -11]
CLICK =     [-44, -34, -22, -14, -9, -6, -4.5, -5, -9]
CLOTH =     [-40, -26, -15, -9.5, -7, -6, -6.5, -9, -15]
HEFT  =     [-24, -12, -7.5, -6, -6.5, -7.5, -8, -10, -16]

# ---------- foley pieces ----------
def cloth(g, seconds, curve, tune=1.0, bright=6500):
    """Sleeve and vest: long fabric recordings, wind and rumble removed, evened, then drawn with `curve`."""
    p, a = [(RT + "Course Fabric 3.wav", 0.1), (RT + "Course Fabric 4.wav", 0.2), (RT + "Scratchy Fabric 3.wav", 0.05), (RT + "Course Fabric 1.wav", 0.1), (RT + "Course Fabric 4.wav", 1.5), (RT + "Scratchy Fabric 3.wav", 1.2), (RT + "Course Fabric 3.wav", 1.0)][int(g.r.integers(7))]
    a += g.r.random() * 0.3; y = grain(p, a, seconds, tune * g.j(0.08), 420, bright, hit=False); y = highpass(y, 420, 4); y = pad(even(y, 22, 0.55), seconds * SR); return norm(shape(y, curve))
def scrape(g, seconds, curve, metal=False, tune=1.0):
    p, a, hi = (g.of((KN + "Big Knife - Sheath 2.wav", 0.35, 9000), (KN + "Big Knife - Unsheath 1.wav", 0.35, 9000), (KN + "Big Knife - Sheath 1.wav", 0.4, 9000)) if metal else g.of((PC + "Shuffle Plastic.wav", 0.85, 6000), (TB + "Drawer Move.wav", 0.95, 7000), (PC + "Shuffle Plastic.wav", 3.45, 6000)))
    y = grain(p, a + 0.06 * g.r.random(), seconds, tune * g.j(0.06), 700, hi, hit=False); y = highpass(y, 700, 4); return norm(shape(even(y, 6, 0.35), curve)) * 0.5
def rounds(g, n=0.16, tune=0.8): # cartridges moving inside a magazine
    p, a = g.of((TB + "Shake Nail Box 3.wav", 0.03), (TB + "Shake Nail Box 5.wav", 0.28), (TB + "Shake Nail Box 4.wav", 0.11), (TB + "Shake Nail Box 5.wav", 1.03), (TB + "Shake Nail Box 4.wav", 0.75)); return grain(p, a, n, tune * g.j(), 700, 9000, rt=n * 1.6)
def belt(g, n=0.3, tune=0.8): # belt links
    p, a = g.of((L + "kenney_rpgaudio/Audio/handleCoins.ogg", 0.12), (WM + "metal_spring_01.ogg", 0.02), (RP + "handleCoins.ogg", 0.22), (WM + "metal_spring_02.ogg", 0.01)); return grain(p, a, n, tune * g.j(), 900, 9500, rt=n * 1.5)
def latch(g, n=0.07, tune=1.0): return grain(g.of(RP + "metalLatch.ogg", SM + "Click Button 1.wav", SK + "small-padlock-opening.wav", SM + "Click Button 3.wav", SK + "light-switch-click.wav"), None, n, tune * g.j(), 350, rt=n * 1.4)
def tick(g, n=0.045, tune=1.0): return grain(g.of(SM + "Click Button 2.wav", TB + "Click 1.wav", SM + "Click Button 4.wav", PB + "Cap Click 2.wav", TB + "Click 2.wav"), None, n, tune * g.j(), 700, rt=n * 1.3)
def thunk(g, n=0.1, tune=1.0, hi=2600): # hollow, low: polymer and hand mass
    return grain(g.of(TB + "Good Thunk.wav", S1 + "metal_10.ogg", TB + "Good Thunk.wav", "sound-cc0/metal1.wav"), None, n, tune * g.j(), 70, hi, rt=n * 1.1)
def shell_of(g, n=0.08, tune=0.8): return grain(g.of(RC + "Big Cube - Drop 1.wav", RC + "Small Cube - Drop 1.wav", PB + "Bottle Pop 2.wav", RC + "Big Cube - Drop 1.wav"), None, n, tune * g.j(), 180, 7000, rt=n * 1.2)  # polymer
def clack(g, n=0.09, tune=1.0): return grain(g.of(S1 + "metal_11.ogg", WM + "metal_hit_05.ogg", S2 + "sfx100v2_metal_06.ogg", WM + "metal_hit_01.ogg", S2 + "sfx100v2_metal_04.ogg"), None, n, tune * g.j(), 400, rt=n * 1.1)
def palm(g, n=0.09, tune=1.0): return grain(g.of(RP + "dropLeather.ogg", S1 + "metal_09.ogg", RP + "dropLeather.ogg"), None, n, tune * g.j(0.07), 90, 3200, rt=n)
def spring(g, n=0.12, tune=0.8): return grain(g.of(SM + "Spring Loaded Blade 1.wav", SM + "Spring Loaded Blade 3.wav", SM + "Spring Loaded Blade 2.wav", SM + "Spring Loaded Blade 5.wav"), None, n, tune * g.j(), 900, rt=n * 1.3)
def swivel(g, n=0.12): return grain(g.of(RP + "beltHandle1.ogg", WM + "keys_02.ogg", RP + "beltHandle2.ogg", RP + "clothBelt2.ogg"), None, n, 0.85 * g.j(0.08), 900, 9000, rt=n * 1.2)

# ---------- the steps ----------
def mag_out(g, v):
    g.at(v); t = g.tune; h = g.heavy; end = 0.36 + 0.1 * h; pull = 0.13 + 0.05 * h
    parts = [(latch(g, 0.06, t), -3, 0, 0.1), (tick(g, 0.04, t * 1.1), -7, 0.012 * g.j(0.3), 0.1), (thunk(g, 0.07, t * 1.7), -9, 0.02, 0), (scrape(g, pull, [(0, -14), (pull * 0.4, -4), (pull * 0.85, 0), (pull, -20)], g.metal_mag, t), -11, 0.028, -0.1),
             (shell_of(g, 0.09, t * 0.85), -4, 0.028 + pull, -0.15), (rounds(g, 0.15, 0.85 * t), -17, 0.034 + pull, -0.2), (cloth(g, end, [(0, -16), (0.08, -4), (0.2, 0), (end, -28)]), -19, 0, -0.35)]
    if g.metal_mag: parts.append((clack(g, 0.08, t * 0.9), -9, 0.026 + pull, -0.1))
    if g.name == "amboss6": parts.append((belt(g, 0.28), -12, 0.05 + pull, -0.25))
    return g.build(end, parts, METAL, 5, -14)
def mag_slide(g, v):
    g.at(v + 20); t = g.tune; n = LEAD["mag_slide"]  # touches the well, finds it, slides up; the seat follows in mag_in
    parts = [(shell_of(g, 0.05, t), -5, 0.004, -0.15), (tick(g, 0.03, t * 0.9), -10, 0.014, -0.1), (scrape(g, n - 0.03, [(0, -18), (0.05, -8), (n * 0.7, 0), (n - 0.03, -5)], g.metal_mag, t), -6, 0.022, -0.05), (rounds(g, 0.09, 0.9), -20, 0.03, -0.1)]
    return g.build(n, parts, METAL, 3, -18, tail=n * 0.86)
def mag_in(g, v):
    g.at(v + 40); t = g.tune; h = g.heavy; end = 0.34 + 0.12 * h; core = real(g.of("lever_a", "blow_b", "turn_a", "lever_c"), t * 0.95)
    parts = [(thunk(g, 0.12, t * 1.35), 0, 0, 0), (shell_of(g, 0.09, t * 0.75), -4, 0, -0.05), (core, -5, 0.002, 0), (clack(g, 0.08, t * 0.8), -8 if not g.metal_mag else -4, 0.003, 0), (latch(g, 0.06, t * 0.95), -3.5, 0.024 * g.j(0.2), 0.12), (rounds(g, 0.13, 0.85), -19, 0.03, -0.1),
             (cloth(g, end, [(0, -8), (0.1, 0), (end, -28)]), -22, 0, -0.35)]
    if v % 2 == 0 or h > 0.5: d = (0.12 + 0.05 * h) * g.j(0.08); parts += [(palm(g, 0.09, 1.1), -5, d, -0.1), (thunk(g, 0.07, t * 1.5), -8, d + 0.002, 0), (tick(g, 0.03, t), -15, d + 0.006, 0.1)]
    if g.name == "amboss6": parts.append((belt(g, 0.3), -11, 0.05, -0.2))
    return g.build(end, parts, SEAT, 6, -12)
def bolt(g, v):
    """Pull to the rear. Ends with the stop, just before the hand lets go."""
    g.at(v + 60); t = g.tune; n = LEAD["bolt"]; stop = n - 0.062
    parts = [(tick(g, 0.04, t), -7, 0, 0.1), (scrape(g, stop, [(0, -16), (stop * 0.5, -3), (stop, 0)], True, t * 0.9), -9, 0.008, 0.05), (spring(g, 0.09, t * 0.75), -13, 0.02, 0), (clack(g, 0.07, t * 0.9), -1, stop, 0.05), (real(g.of("blow_b", "turn_c", "lever_b"), t), -2, stop, 0), (thunk(g, 0.05, t * 1.8), -8, stop, 0)]
    return g.build(n + 0.03, parts, METAL, 5, -13, tail=n - 0.01)
def bolt_forward(g, v):
    """Let go: the spring drives it home. The slam comes 45 to 70 ms after the release, later for a heavier bolt."""
    g.at(v + 80); t = g.tune; h = g.heavy; home = (0.046 + 0.026 * h) * g.j(0.06); end = 0.3 + 0.1 * h; core = g.real_bolt[v % len(g.real_bolt)]
    parts = [(tick(g, 0.03, t * 1.05), -9, 0, 0.1), (spring(g, 0.1, t * 0.8), -11, 0.002, 0.05), (scrape(g, home, [(0, -6), (home, 0)], True, t), -13, 0.002, 0), (real(core, t), 0, home, 0), (clack(g, 0.12, t * 0.8), -2.5, home, 0.06), (thunk(g, 0.1, t * 1.25), -3, home, 0), (latch(g, 0.05, t), -9, home + 0.013, 0), (swivel(g, 0.1), -21, home + 0.03, 0.2)]
    return g.build(end, parts, METAL if h < 0.5 else SEAT, 7, -11)
def hand_bolt(g, v):
    """Turn-bolt rifle, first half: handle up, drawn back over the rails, stop. About 170 ms."""
    g.at(v + 60); t = g.tune; stop = 0.135 * g.j(0.06)
    parts = [(real(g.of("turn_a", "lever_a"), t), -3, 0, 0.1), (latch(g, 0.05, t * 0.9), -5, 0.004, 0.1), (scrape(g, stop - 0.02, [(0, -10), (0.04, -2), (stop - 0.02, 0)], True, t * 0.85), -7, 0.02, 0.05), (real(g.of("turn_b", "pump_b", "turn_c"), t * 0.95), 0, stop, 0), (clack(g, 0.09, t * 0.85), -3, stop, 0), (thunk(g, 0.08, t * 1.5), -7, stop, 0), (cloth(g, 0.3, [(0, -4), (0.12, 0), (0.3, -28)]), -24, 0, 0.3)]
    return g.build(0.34, parts, METAL, 5, -12)
def hand_bolt_forward(g, v):
    """Second half: pushes a cartridge out of the magazine, home, handle down."""
    g.at(v + 80); t = g.tune; home = 0.075 * g.j(0.06); down = home + 0.075 * g.j(0.08)
    parts = [(scrape(g, home, [(0, -5), (0.03, 0), (home, -2)], True, t * 0.9), -7, 0, 0.05), (tick(g, 0.03, t * 0.8), -9, 0.022, 0), (real(g.of("turn_c", "blow_a", "turn_b"), t), 0, home, 0), (clack(g, 0.08, t * 0.9), -4, home, 0), (thunk(g, 0.08, t * 1.35), -6, home, 0),
             (real(g.of("lever_c", "turn_a"), t * 0.95), -1.5, down, 0.1), (latch(g, 0.06, t * 0.85), -4, down + 0.003, 0.1), (thunk(g, 0.06, t * 1.7), -10, down, 0), (cloth(g, 0.3, [(0, -4), (0.12, 0), (0.3, -28)]), -25, 0, 0.3)]
    return g.build(0.4, parts, METAL, 5, -12)
def pump(g, v):
    """Fore-end back. The recorded gun does most of it; a second take and a hollow knock give it weight."""
    g.at(v + 60); t = g.tune; a = ["pump_a", "pump_c", "pump_b", "pump_a", "pump_c"][v]; hit = 0.07
    parts = [(real(a, t * g.j(0.03), 180, True), 0, 0.0, 0), (scrape(g, 0.07, [(0, -8), (0.05, 0), (0.07, -6)], False, t * 0.8), -12, 0, -0.1), (clack(g, 0.1, t * 0.72), -4, hit, 0), (thunk(g, 0.12, t * 1.1), -2, hit, 0), (shell_of(g, 0.08, t * 0.6), -7, hit + 0.002, -0.1), (cloth(g, 0.3, [(0, -4), (0.1, 0), (0.3, -28)]), -24, 0, -0.3)]
    return g.build(0.32, parts, SEAT, 7, -11)
def pump_forward(g, v):
    g.at(v + 80); t = g.tune; a = ["fore_a", "fore_b", "fore_a", "fore_b", "fore_a"][v]; hit = 0.05
    x = real(a, t * g.j(0.03), 180, True); m = follow(x, 1.5); i = int(np.argmax(m)); x = x[max(0, i - int(hit * SR)):]; x = fades(x, 0.004, 0.03)
    parts = [(x, 0, 0, 0), (scrape(g, hit, [(0, -4), (hit, 0)], False, t * 0.85), -12, 0, -0.1), (clack(g, 0.1, t * 0.8), -4, hit, 0), (thunk(g, 0.12, t * 1.25), -2.5, hit, 0), (latch(g, 0.05, t * 0.8), -8, hit + 0.017, 0.05), (rounds(g, 0.1, 0.6), -22, hit + 0.03, 0)]
    return g.build(0.32, parts, SEAT, 7, -11)
def shell_insert(g, v):
    """Hull against the gate, pushed along the tube against the spring, behind the stop."""
    g.at(v + 100); t = g.tune; stop = 0.105 * g.j(0.1)
    parts = [(shell_of(g, 0.06, t * 0.95), -3, 0, -0.1), (tick(g, 0.035, t * 0.85), -7, 0.006, -0.05), (scrape(g, stop, [(0, -10), (stop * 0.6, 0), (stop, -4)], False, t * 1.1), -7, 0.008, -0.05), (spring(g, 0.09, t * 0.6), -17, 0.03, 0), (real(g.of("lever_a", "lever_b", "cock_c", "lever_c"), t * 0.95), -1, stop, 0), (latch(g, 0.06, t * 0.85), -3, stop, 0), (thunk(g, 0.08, t * 1.6), -5, stop, 0), (cloth(g, 0.26, [(0, -3), (0.1, 0), (0.26, -28)]), -23, 0, -0.3)]
    return g.build(0.28, parts, METAL, 5, -13)
def empty(g, v):
    """Trigger, then the hammer falls on nothing."""
    g.at(v + 120); t = g.tune * 1.05; fall = 0.011 * g.j(0.2)
    parts = [(tick(g, 0.03, t * 1.1), -8, 0, 0.05), (real(g.of("cock_d", "cock_a", "cock_c", "cock_b"), t, 500), -1, fall, 0), (latch(g, 0.05, t * 1.05), 0, fall, 0), (thunk(g, 0.04, t * 2.2), -11, fall, 0), (tick(g, 0.03, t * 0.9), -16, fall + 0.06, 0.05)]
    return g.build(0.17, parts, CLICK, 3, -12)
def cover(g, v, close):
    g.at(v + 140 + 10 * close); t = g.tune
    if close: parts = [(scrape(g, 0.05, [(0, -3), (0.05, 0)], True, 0.8), -5, 0, 0), (tick(g, 0.03, 0.8), -9, 0, 0), (real("slam", t * 0.85), 0, 0.045, 0), (grain(WM + "metal_close_01.ogg", None, 0.16, t * g.j(), 90, rt=0.2), -1, 0.045, 0), (thunk(g, 0.13, t), 0, 0.045, 0), (latch(g, 0.07, t * 0.8), -4, 0.072, 0.1), (belt(g, 0.2), -16, 0.07, -0.1)]
    else: parts = [(latch(g, 0.07, t * 0.85), 0, 0, 0.1), (clack(g, 0.08, t * 0.75), -3, 0.018, 0), (grain(TB + "Metal Hinge 2.wav", g.of(0.04, 0.14), 0.2, 0.85, 500, 8000, hit=False), -10, 0.03, 0), (grain(WM + "metal_open_01.ogg", None, 0.2, t, 120, rt=0.25), -5, 0.16, 0), (thunk(g, 0.08, t * 1.4), -6, 0.16, 0)]
    return g.build(0.46, parts, SEAT if close else METAL, 6, -11)
def belt_in(g, v):
    g.at(v + 170); t = g.tune; parts = [(belt(g, 0.3, 0.75), 0, 0, -0.15), (belt(g.at(v + 171), 0.26, 0.85), -3, 0.09, 0), (rounds(g, 0.16, 0.7), -6, 0.05, -0.1), (clack(g, 0.07, t * 0.9), -5, 0.21, 0), (tick(g, 0.04, 0.85), -6, 0.24, 0)]
    return g.build(0.46, parts, METAL, 5, -14)

# ---------- body, cloth, handling: shared by all weapons ----------
def aim(g, v, up):
    g.at(v + 200 + 20 * up); n = 0.24 if up else 0.26; top = 0.075 if up else 0.05
    parts = [(cloth(g, n, [(0, -14), (top, 0), (0.13, -7), (n, -34)], 1.05), 0, 0, 0.12), (cloth(g, n, [(0, -20), (top + 0.03, 0), (n, -34)], 0.85, 3500), -4, 0, -0.25), (swivel(g, 0.08), -17, 0.05, 0.25), (tick(g, 0.03, 0.8), -20 if up else -24, 0.1, 0.05), (palm(g, 0.06, 1.2), -13 if up else -20, 0.09, 0.15)]
    return g.build(n, parts, CLOTH, 0, -24, 0.1)
def start(g, v): # weapon tips over, left hand leaves
    g.at(v + 240); parts = [(cloth(g, 0.3, [(0, -12), (0.07, 0), (0.18, -7), (0.3, -34)]), 0, 0, -0.15), (swivel(g, 0.1), -14, 0.03, 0.2), (palm(g, 0.05, 1.4), -9, 0.01, -0.15), (shell_of(g, 0.05, 1.0), -18, 0.014, -0.1)]; return g.build(0.32, parts, CLOTH, 0, -20, 0.12)
def finish(g, v): # left hand back on the fore-end, stock into the shoulder
    g.at(v + 260); parts = [(palm(g, 0.08, 1.15), -1, 0.05, -0.15), (shell_of(g, 0.06, 0.75), -7, 0.052, -0.1), (cloth(g, 0.3, [(0, -8), (0.06, 0), (0.3, -34)]), -3, 0, 0), (swivel(g, 0.09), -16, 0.07, 0.2), (thunk(g, 0.06, 1.7), -10, 0.13, 0.15)]; return g.build(0.32, parts, HEFT, 2, -18, 0.12)
def pouch(g, v): # hand to the vest, flap, a fresh magazine comes out
    g.at(v + 280); parts = [(cloth(g, 0.4, [(0, -16), (0.09, 0), (0.2, -6), (0.4, -34)], 0.9), 0, 0, -0.35), (cloth(g, 0.26, [(0, -10), (0.06, 0), (0.26, -30)], 1.25, 8000), -5, 0.1, -0.45), (grain(RP + g.of("clothBelt.ogg", "clothBelt2.ogg", "handleSmallLeather2.ogg"), None, 0.2, 0.9 * g.j(), 400, 8000, rt=0.3), -7, 0.05, -0.4), (shell_of(g, 0.06, 0.9), -10, 0.21 * g.j(0.1), -0.35), (rounds(g, 0.12), -17, 0.22, -0.35)]; return g.build(0.44, parts, CLOTH, 2, -22, 0.12)
def switch(g, v, kind):
    """The next weapon comes up: sling, sleeve, grip, settles in the shoulder. kind: rifle, pistol, heavy."""
    g.at(v + 300 + 20 * len(kind)); big = kind == "heavy"; n = dict(rifle=0.52, pistol=0.38, heavy=0.72)[kind]; grip = dict(rifle=0.1, pistol=0.07, heavy=0.14)[kind]; home = dict(rifle=0.3, pistol=0.2, heavy=0.45)[kind]; t = dict(rifle=1, pistol=1.2, heavy=0.8)[kind]
    parts = [(cloth(g, n, [(0, -12), (grip, 0), (home, -5), (n, -36)], 0.95), -4, 0, 0.1), (cloth(g, n, [(0, -20), (home, 0), (n, -34)], 0.8, 3800), -9, 0, -0.3), (palm(g, 0.09, t), -1, grip, 0.12), (shell_of(g, 0.07, 0.8 * t), -5, grip + 0.003, 0.1), (swivel(g, 0.14), -11, grip + 0.03, 0.3), (clack(g, 0.06, t * 0.85), -15, grip + 0.012, 0.1), (thunk(g, 0.09, 1.3 * t), -5, home, 0), (shell_of(g, 0.06, 0.65 * t), -7, home + 0.004, -0.1), (tick(g, 0.04, 0.9 * t), -14, home + 0.03, 0.1)]
    if kind == "pistol": parts.append((scrape(g, 0.09, [(0, -10), (0.06, 0), (0.09, -12)], False, 1.1), -7, 0.0, 0.2))
    if big: parts += [(belt(g, 0.3), -9, home + 0.01, -0.2), (thunk(g, 0.14, 0.9), -3, home, 0)]
    return g.build(n, parts, HEFT, 3, -16, 0.16)
def lower(g, v): g.at(v + 380); parts = [(cloth(g, 0.3, [(0, -10), (0.08, 0), (0.3, -34)], 0.9), 0, 0, 0.1), (swivel(g, 0.12), -10, 0.05, 0.3), (palm(g, 0.06, 1.2), -9, 0.02, -0.15), (shell_of(g, 0.05, 0.8), -15, 0.12, 0.2)]; return g.build(0.32, parts, CLOTH, 0, -20, 0.12)
def swing(g, v): # peaks about 0.15 s in, when the stock arrives
    g.at(v + 400); s = grain(OW + g.of("Classic Swish 3.wav", "Swish 6.wav", "Classic Swish 2.wav", "Classic Swish 1.wav"), 0.02, 0.3, 0.72 * g.j(0.06), 180, 5000, hit=False); s = norm(shape(even(s, 25, 0.5), [(0, -22), (0.09, -4), (0.145, 0), (0.2, -9), (0.3, -40)]))
    return g.build(0.34, [(s, 0, 0, 0.1), (cloth(g, 0.32, [(0, -12), (0.12, 0), (0.32, -34)], 0.9), -7, 0, 0.2), (swivel(g, 0.1), -14, 0.04, 0.25)], CLOTH, 2, -24, 0.1)
def strike(g, v, hard):
    g.at(v + 420 + 20 * hard); low = grain(TB + "Big Thump.wav", 0.01, 0.2, 1.1 * g.j(0.07), 45, 900, rt=0.2)
    if hard: parts = [(low, -3, 0, 0), (thunk(g, 0.14, 1.0), 0, 0, 0), (shell_of(g, 0.1, 0.6), -1, 0.001, 0), (clack(g, 0.12, 0.7), -4, 0.002, 0), (swivel(g, 0.12), -13, 0.02, 0.2)]
    else: parts = [(low, 0, 0, 0), (grain("jinglescript-sfx/" + g.of("punch-hit.wav", "punch-soft.wav"), None, 0.18, 0.85 * g.j(0.07), 70, 4500, rt=0.25), 0, 0, 0), (palm(g, 0.12, 0.8), -2, 0.001, 0), (shell_of(g, 0.07, 0.6), -9, 0.002, 0), (cloth(g, 0.24, [(0, 0), (0.05, -3), (0.24, -36)], 0.85), -11, 0, 0)]
    return g.build(0.32, parts, HEFT if hard else [-18, -8, -5.5, -6, -8, -10, -12, -15, -22], 7, -14)
def pin(g, v): g.at(v + 460); parts = [(tick(g, 0.04, 1.1), -4, 0, 0), (grain(WM + g.of("keys_01.ogg", "keys_02.ogg", "keys_03.ogg"), None, 0.16, 1.1 * g.j(), 900, rt=0.2), -2, 0.02, 0.1), (scrape(g, 0.05, [(0, -8), (0.05, 0)], True, 1.3), -9, 0.05, 0), (spring(g, 0.12, 1.15), -1, 0.105, 0), (latch(g, 0.05, 1.2), -4, 0.105, 0), (cloth(g, 0.34, [(0, -6), (0.1, 0), (0.34, -34)]), -14, 0, -0.2)]; return g.build(0.36, parts, CLICK, 3, -20)
def throw(g, v): g.at(v + 480); s = grain(OW + g.of("Swish 3.wav", "Classic Swish 3.wav", "Swish 6.wav"), 0.02, 0.32, 0.8 * g.j(0.06), 160, 4200, hit=False); return g.build(0.42, [(shape(even(s, 25, 0.5), [(0, -20), (0.12, 0), (0.32, -36)]), 0, 0.02, 0.2), (cloth(g, 0.4, [(0, -12), (0.13, 0), (0.4, -36)], 0.85), -3, 0, 0.2), (swivel(g, 0.12), -15, 0.16, 0.2)], CLOTH, 2, -24, 0.1)

# ---------- files ----------
LEAD = dict(mag_slide=0.13, bolt=0.15)  # seconds before the event; the same numbers stand in src/audio/parts/mechanics.js
TARGET.update(mechanic_soft=-22.0, slide=-24.0, world_mechanic=-20.0, dry=-19.0, cycle=-15.5, handling=-25.0, aim=-31.0, swing=-21.0, strike=-15.0)
GUNS = {g.name: g for g in [
    Gun("falk7", 1.0, [410, 930, 1720, 2850], 0.075, 0.25, ["slam", "blow_c", "slam", "blow_a"], False),
    Gun("wespe9", 1.14, [560, 1230, 2240, 3500], 0.06, 0.1, ["blow_c", "blow_a", "blow_b", "blow_c"], True),
    Gun("brecher12", 0.88, [290, 640, 1280, 2150], 0.1, 0.5, ["pump_b", "pump_a"], False),
    Gun("lanze338", 0.86, [330, 760, 1450, 2500], 0.11, 0.6, ["turn_b", "turn_c"], True),
    Gun("amboss6", 0.8, [240, 540, 1120, 1950], 0.12, 1.0, ["pump_b", "slam", "blow_a", "pump_a"], True),
    Gun("dorn45", 1.22, [690, 1540, 2700, 4200], 0.05, 0.0, ["slam", "blow_b", "blow_c", "slam"], True)]}
BASE = Gun("weapon", 1.0, [380, 870, 1600, 2700], 0.05, 0.3, ["slam"], False)
def files(name, step, make, count, kind, ch=2):
    out = []
    for v in range(count):
        x = make(v); x = x if ch == 2 else mono(x); x = np.concatenate([np.zeros((36,) + x.shape[1:], np.float32), x]) if step in ("aim_in", "aim_out", "swing", "throw") else np.concatenate([np.zeros((36,) + x.shape[1:], np.float32), trim(x, -46, 0.0005)]); out.append(save(f"mechanics/{name}_{step}_{v + 1}.ogg", x, kind))
    return out
def weapon(p, g):
    a = dict(bus="own", gainVar=0.8, rate=[0.985, 1.015], reverb=0.25, priority=70); n = g.name; add = lambda step, make, c, kind, **k: p.sound(f"{n}.{step}", **{**a, **k, "files": files(n, step, lambda v: make(g, v), c, kind)})
    if n == "brecher12": add("pump", pump, 5, "cycle"); add("pump_forward", pump_forward, 5, "cycle"); add("shell_insert", shell_insert, 7, "mechanic", rate=[0.99, 1.01])
    else:
        add("mag_out", mag_out, 4, "mechanic"); add("mag_slide", mag_slide, 3, "slide"); add("mag_in", mag_in, 4, "mechanic")
        if n == "lanze338": add("bolt", hand_bolt, 5, "cycle"); add("bolt_forward", hand_bolt_forward, 5, "cycle")
        else: add("bolt", bolt, 3, "mechanic_soft"); add("bolt_forward", bolt_forward, 4, "mechanic")
    if n == "amboss6": add("cover_open", lambda g, v: cover(g, v, 0), 2, "mechanic"); add("cover_close", lambda g, v: cover(g, v, 1), 2, "mechanic"); add("belt", belt_in, 3, "mechanic_soft"); add("switch", lambda g, v: switch(g, v, "heavy"), 3, "mechanic_soft", bus="foley")
    if n == "dorn45": add("switch", lambda g, v: switch(g, v, "pistol"), 3, "handling", bus="foley")
    if n == "lanze338": add("switch", lambda g, v: switch(g, v, "rifle"), 3, "mechanic_soft", bus="foley")
    add("empty", empty, 4, "dry", minGap=0.05)
def shared(p):
    g = BASE; a = dict(bus="foley", gainVar=1, rate=[0.96, 1.04], reverb=0.15, priority=45); add = lambda step, make, c, kind, **k: p.sound(f"weapon.{step}", **{**a, **k, "files": files("weapon", step.replace("ads", "aim").replace("melee_", "strike_") if step != "melee" else "swing", make, c, kind)})
    add("ads_in", lambda v: aim(g, v, 1), 5, "aim", minGap=0.08); add("ads_out", lambda v: aim(g, v, 0), 5, "aim", minGap=0.08); add("reload_start", lambda v: start(g, v), 4, "handling"); add("reload_end", lambda v: finish(g, v), 4, "handling"); add("pouch", lambda v: pouch(g, v), 4, "handling")
    add("switch", lambda v: switch(g, v, "rifle"), 4, "handling"); add("lower", lambda v: lower(g, v), 3, "aim"); add("melee", lambda v: swing(g, v), 4, "swing", bus="own"); add("melee_hit", lambda v: strike(g, v, 0), 4, "strike", bus="own"); add("melee_hard", lambda v: strike(g, v, 1), 3, "strike", bus="own"); add("pin", lambda v: pin(g, v), 3, "mechanic_soft"); add("throw", lambda v: throw(g, v), 3, "swing")
def alias(p): # weapons without files of their own sound like the rifle; the magazine-fed steps have no better stand-in
    for s in ("mag_out", "mag_slide", "mag_in", "bolt", "bolt_forward", "empty"): p.sound(f"weapon.{s}", **p.sounds[f"falk7.{s}"])
    for s in ("pump", "pump_forward", "shell_insert"): p.sound(f"weapon.{s}", **p.sounds[f"brecher12.{s}"])
def enemy(p):
    a = dict(bus="foley", gainVar=1.5, rate=[0.95, 1.05], near=2, far=28, rolloff=1.2, reverb=0.4, priority=35); g = GUNS["falk7"]
    for s, make, c in (("mag_out", mag_out, 3), ("mag_in", mag_in, 3), ("bolt", bolt_forward, 3)): p.sound(f"enemy.{s}", **a, files=files("enemy", s, lambda v: make(g, v + 6), c, "world_mechanic", 1))

if __name__ == "__main__":
    want = sys.argv[1:]; p = Part("mechanics"); old = OUT / "mechanics.json"
    if want and old.exists(): p.sounds = json.loads(old.read_text())["sounds"]
    for n, g in GUNS.items():
        if not want or n in want: weapon(p, g); print(n, "done", flush=True)
    if not want or "weapon" in want: shared(p)
    if not want or "enemy" in want: enemy(p)
    if {"falk7.empty", "brecher12.pump"} <= set(p.sounds): alias(p)
    p.write()
