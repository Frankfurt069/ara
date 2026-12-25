"""Menu theme of ARA, "Salz und Eisen": composed, played and mixed by this script. 32 bars, 85 1/3 BPM, D minor, exactly 90 s.
  $PY tools/audio/music_menu.py [stem ...]     named stems are rendered again, the others come from the cache; then the mix

The orchestra is a sampled one (VSCO 2 Community Edition, CC0, git clone into VSCO below), the electronics are additive
synthesis. Everything is written on a circle: a tail that runs past bar 32 lands in bar 1, so there is no seam to hide.

Form: 1-8 alone with the piano and the sea | 9-16 the engine starts, celli sing | 17-24 horns take the theme | 25-32 everything, then the floor falls out.
Theme: root, fifth, ninth (D A E), dotted 3+3+2. The piano hints at it, the celli say it, the horns shout it."""
import re, sys, functools
from build import *
from scipy.fft import rfft, irfft

WORK = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-music_menu")
VSCO = WORK / "vsco/r"
BARS, BAR = 32, 90 / 32; BEAT = BAR / 4; S16 = BAR / 16; N = 90 * SR
rng = np.random.default_rng(1912)
db = lambda v: 10 ** (v / 20)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- the circle ----------
def new(): return np.zeros((N, 2), np.float32)
def put(buf, x, t, gain=1.0, pan=0.0):
    """Add x at t seconds (any t, also negative). pan -1..1 is a balance, so stereo samples keep their room."""
    if x.ndim == 1: x = np.stack([x, x], 1) * 0.7071
    a = (pan + 1) * math.pi / 4; g = np.array([math.cos(a), math.sin(a)], np.float32) * 1.4142 * gain
    i = int(round(t * SR)) % N; x = x[:N] * g; k = min(len(x), N - i); buf[i:i + k] += x[:k]
    if k < len(x): buf[: len(x) - k] += x[k:]
def ring_fft(x, H):
    """Filter a loop with a frequency response, as if it had always been playing."""
    return irfft(rfft(x, axis=0, workers=1) * (H if H.ndim == 2 else H[:, None]), N, axis=0, workers=1).astype(np.float32)
FR = np.fft.rfftfreq(N, 1 / SR).astype(np.float32)
def hp(f, o=2): return (1 / np.sqrt(1 + (f / np.maximum(FR, .1)) ** (2 * o))).astype(np.float32)
def lp(f, o=2): return (1 / np.sqrt(1 + (FR / f) ** (2 * o))).astype(np.float32)
def bell(f, gain, q=1.0): return (db(gain * np.exp(-0.5 * (np.log2(np.maximum(FR, 1) / f) * q * 1.6) ** 2))).astype(np.float32)
def shelf(f, gain): return db(gain / (1 + (f / np.maximum(FR, .1)) ** 3)).astype(np.float32)
def curve(points):
    """Automation: [(bar, value), ...] with straight lines between; the circle closes by itself."""
    b, v = zip(*points); return np.interp(np.arange(N) / (BAR * SR), b, v, period=BARS).astype(np.float32)

# ---------- the players ----------
NAME = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
@functools.lru_cache(400)
def sample(path): return load(path)
class Player:
    """All samples of one folder; knows the pitch of each from its name."""
    def __init__(self, folder, octave=12, soft="v1", loud="v2", short=False, skip=()):
        self.short, self.soft, self.loud, self.set = short, soft, loud, {}
        for f in sorted((VSCO / folder).glob("*.wav")):
            m = re.search(r"_([A-G])(#?)(\d)_(v\d|f|p)", f.name)
            if m and not any(s in f.name for s in skip): self.set.setdefault(m[4], {}).setdefault(NAME[m[1]] + bool(m[2]) + 12 * (int(m[3]) + 1) + octave, []).append(f)
        top = max(self.set[loud]); self.set[loud].update({m: f for m, f in self.set[soft].items() if m > top})  # the highest notes exist in one strength only
        self.turn = 0
    @functools.lru_cache(600)
    def tone(self, midi, layer, rank=0, rr=0):
        """One note, tuned, starting at its attack, at a common level."""
        have = self.set[layer]; src = sorted(have, key=lambda k: (abs(k - midi - 0.1), k))[rank]; files = have[src]; x = sample(files[rr % len(files)])
        m = mono(x) ** 2; w = 960; e = np.sqrt(signal.oaconvolve(m, np.ones(w, np.float32) / w)[: len(m)].clip(0))
        i = int(np.argmax(e > e.max() * (0.12 if self.short else 0.35))); i = max(0, i - (int(.012 * SR) if self.short else int(.03 * SR)))
        x = x[i:]; ref = e.max() if self.short else np.sqrt(m[i + SR // 5: i + SR * 3].mean())
        return pitch(x, 2 ** ((midi - src) / 12)) * (0.1 / ref) if midi != src else x * (0.1 / ref)
    def hit(self, buf, midi, t, dyn, pan=0, seconds=None):
        self.turn += 1; x = self.tone(midi, self.loud if dyn > 0.42 else self.soft, 0, self.turn)
        if seconds: x = x[: int((seconds + .12) * SR)]; x = _fall(x, .1)
        put(buf, x, t - 0.035 + rng.normal(0, .004), db(-20 + 20 * dyn + rng.normal(0, .5)), pan + rng.normal(0, .03))
    def sing(self, buf, midi, t, dur, d0, d1=None, pan=0, desks=2, attack=.07, release=.35, swell=None):
        """A held note from loudness d0 to d1 (0..1). Soft and loud recordings are cross-faded; desks = neighbours playing along."""
        d1 = d0 if d1 is None else d1; n = int((dur + release) * SR); u = np.linspace(0, 1, n, dtype=np.float32); d = d0 + (d1 - d0) * u ** 1.3 if swell is None else np.interp(u, np.linspace(0, 1, len(swell)), swell).astype(np.float32)
        env = np.ones(n, np.float32); a = int(attack * SR); env[:a] = np.sin(np.linspace(0, math.pi / 2, a)) ** 2; r = int(release * SR); env[-r:] *= np.cos(np.linspace(0, math.pi / 2, r)) ** 1.5
        mixl = np.clip((d - .2) / .5, 0, 1); parts = [(self.loud, np.sqrt(mixl)), (self.soft, np.sqrt(1 - mixl))]
        for k in range(desks):
            for layer, w in parts:
                if w.max() < .02 or layer not in self.set: continue
                x = self.tone(midi, layer, min(k, len(self.set[layer]) - 1)); s = int(k * .21 * SR) if len(x) > n + SR else 0; x = x[s:]
                if len(x) < n: x = _extend(x, n)
                put(buf, x[:n] * (env * w * db(-22 + 22 * d))[:, None], t - .05 + k * .013 + rng.normal(0, .005), 1 / math.sqrt(desks), pan + (k - (desks - 1) / 2) * .22)
def _fall(x, s): e = np.ones(len(x), np.float32); k = min(len(x), int(s * SR)); e[-k:] = np.cos(np.linspace(0, math.pi / 2, k)); return x * e[:, None]
def _extend(x, n):
    """Longer than the recording: the middle goes round, cross-faded."""
    k = SR // 2; x = x[: int(len(x) * .8)]; body = x[len(x) // 4:]; f = np.linspace(0, math.pi / 2, k, dtype=np.float32)[:, None]
    while len(x) < n: x = np.concatenate([x[:-k], x[-k:] * np.cos(f) + body[:k] * np.sin(f), body[k:]])
    return x[:n]
def shot(name, factor=1.0, length=None, fade=.3):
    x = sample(VSCO / name); x = pitch(x, factor) if factor != 1 else x; x = x / np.abs(x).max()
    return _fall(x[: int(length * SR)], fade) if length else x

# ---------- the machines ----------
def saw_note(f, dur, cut0, cut1, bite=1.0, detune=5, hold=.6, seed=0):
    """One note of the pulse: detuned saws, additive (no aliasing), a filter that closes, a little resonance."""
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR; fc = cut1 + (cut0 - cut1) * np.exp(-t / .055); out = np.zeros((n, 2), np.float32); r = np.random.default_rng(seed)
    for c, dt in ((0, -detune), (1, detune), (0, detune * .4), (1, -detune * .4)):
        ff = f * 2 ** (dt / 1200)
        for k in range(1, min(60, int(9000 / ff)) + 1):
            q = k * ff / fc; g = 1 / np.sqrt(1 + q ** 6) + bite * np.exp(-((q - 1) / .22) ** 2)
            if k > 3 and k * ff > cut0 * 2.6: break
            out[:, c] += np.sin(2 * np.pi * k * ff * t + (r.random() * 6.28 if k > 1 else 0)) * g / k
    e = np.minimum(1, t / .003) * np.exp(-np.maximum(0, t - dur * hold) / .03); e[-96:] *= np.linspace(1, 0, 96); return out * e[:, None] * .3
@functools.lru_cache(200)
def cloud(midi, colour, seed=0, spread=38):
    """PADsynth: every harmonic is a small cloud, so one note is a whole ensemble. 5.5 s, loops perfectly. Stereo."""
    n = 2 ** 18; f = np.fft.rfftfreq(n, 1 / SR); out = []; r = np.random.default_rng(midi * 7 + seed); A = np.zeros(len(f)); f0 = hz(midi)
    form = {"saw": lambda v: 1 / (1 + (v / 900) ** 2), "ah": lambda v: np.exp(-((v - 700) / 170) ** 2) + .55 * np.exp(-((v - 1150) / 190) ** 2) + .16 * np.exp(-((v - 2700) / 380) ** 2) + .06 * np.exp(-((v - 3500) / 500) ** 2) + .02,
            "oo": lambda v: np.exp(-((v - 330) / 130) ** 2) + .22 * np.exp(-((v - 800) / 150) ** 2) + .03 * np.exp(-((v - 2500) / 400) ** 2) + .006, "glass": lambda v: np.exp(-((v / f0 % 2) - 1) ** 2 * 4) * np.exp(-v / 2600)}[colour]
    for k in range(1, int(9000 / f0) + 1):
        bw = (2 ** (spread / 1200) - 1) * f0 * k ** .85; A += np.exp(-((f - k * f0) / bw) ** 2) / math.sqrt(bw) / k ** .7 * form(k * f0)
    for _ in (0, 1): y = np.fft.irfft(A * np.exp(2j * np.pi * r.random(len(f))), n); out.append(y / np.sqrt((y ** 2).mean()) * .1)
    return np.stack(out, 1).astype(np.float32)
def pad(buf, midi, t, dur, dyn, colour, attack=.8, release=1.6, seed=0, d1=None):
    n = int((dur + release) * SR); x = np.tile(cloud(midi, colour, seed), (n // 2 ** 18 + 1, 1))[:n]; e = np.interp(np.arange(n) / SR, [0, attack, dur, dur + release], [0, 1, 1, 0]).astype(np.float32); e = np.sin(e * math.pi / 2)
    put(buf, x * (e * np.linspace(db(-24 + 24 * dyn), db(-24 + 24 * (dyn if d1 is None else d1)), n, dtype=np.float32))[:, None], t)

# ---------- the piece ----------
D1, A1, D2, A2, D3 = 26, 33, 38, 45, 50
# per bar: bass note, the chord around middle C, name (for the report)
Q = {"Dm": (38, (57, 62, 65, 69)), "Dm9": (38, (57, 64, 65, 69)), "Bb": (34, (58, 62, 65, 69)), "F": (41, (57, 60, 65, 69)), "C": (36, (55, 60, 64, 67)), "Gm": (31, (58, 62, 67, 70)), "Dm/F": (29, (57, 62, 65, 69)), "Eb": (39, (58, 63, 67, 70)),
     "Asus": (33, (57, 62, 64, 69)), "A": (33, (57, 61, 64, 69)), "Bb/D": (38, (58, 62, 65, 69)), "Gm/D": (38, (58, 62, 67, 70)), "A/D": (38, (57, 61, 64, 67))}
SONG = ["Dm9", "Dm", "Bb/D", "Bb/D", "Gm/D", "Gm/D", "Dm", "A/D"] + ["Dm", "Bb", "F", "C", "Gm", "Dm/F", "Eb", "A"] * 2 + ["Dm", "Bb", "F", "C", "Gm", "Eb", "Asus", "A"]
# theme: (beat, midi, beats)
THEME = [(0, 50, 1.5), (1.5, 57, 1.5), (3, 52, 1), (4, 53, 3), (7, 50, 1), (8, 53, 1.5), (9.5, 60, 1.5), (11, 55, 1), (12, 57, 1), (13, 55, 2), (15, 52, 1), (16, 58, 1.5), (17.5, 62, 1.5), (19, 57, 1), (20, 57, 3), (23, 53, 1), (24, 55, 1.5), (25.5, 58, 1.5), (27, 63, 1), (28, 62, 2), (30, 61, 2)]
LAST = THEME[:10] + [(15, 52, 1), (16, 58, 1.5), (17.5, 62, 1.5), (19, 67, 1), (20, 67, 2), (22, 65, 1), (23, 63, 1), (24, 64, 2.5), (26.5, 62, 1.5), (28, 61, 4)]
def line(player, buf, notes, bar, shift, dyn, **kw):
    """dyn(beat) -> loudness; every note leans a little on its middle."""
    for b, m, l in notes:
        d = dyn(b); player.sing(buf, m + shift, bar * BAR + b * BEAT, l * BEAT, d, swell=[d - .03, d + .05, d + .02, d - .04] if l >= 1.5 else [d, d], **kw)
arc = lambda a, b, dip=.05: lambda beat: a + (b - a) * beat / 32 - dip * (beat % 16 > 13)

def piano(b):
    names = {f.stem: int(f.stem[-3:]) + 21 for f in (VSCO / "Keys/Upright Piano").glob("*.wav")}
    def key(m, beat, dyn, pan=0):
        lay = "dyn1" if dyn < .45 else "dyn2" if dyn < .8 else "dyn3"; f = min((k for k in names if lay in k), key=lambda k: abs(names[k] - m)); x = sample(VSCO / f"Keys/Upright Piano/{f}.wav"); s = np.argmax(np.abs(mono(x)) > np.abs(x).max() * .05); x = x[max(0, s - 200):]; e = np.sqrt((x[:SR] ** 2).mean())
        x = pitch(x, 2 ** ((m - names[f]) / 12)) if m != names[f] else x; x = lowpass(x, 900 + 4200 * dyn, 1); put(b, _fall(x[: 7 * SR], 2) * (.1 / e), beat * BEAT + rng.normal(0, .008), db(-18 + 18 * dyn), pan)
    # the motif in pieces, a question every two bars
    for beat, m, d in [(0, 38, .7), (0, 62, .55), (1.5, 69, .6), (3, 76, .66), (4, 74, .5), (8, 38, .5), (8, 65, .5), (9.5, 72, .58), (11, 74, .64), (12, 69, .46), (14.5, 65, .36), (16, 38, .55), (16, 62, .5), (17.5, 70, .6), (19, 81, .66), (20, 79, .52), (22, 74, .42), (24, 38, .58), (24, 69, .55), (25.5, 76, .62), (27, 77, .7), (28, 76, .58), (30, 73, .55)]: key(m, beat, d, (m - 62) / 60)
    # later only a bell above the engine: first beat of every second bar, and doubling the high ostinato of the last part
    for bar in range(8, 16, 2): r, ch = Q[SONG[bar]]; key(ch[3] + 12, bar * 4, .42, .25); key(ch[1] + 12, bar * 4 + 1.5, .36, -.2); key(ch[2] + 12, bar * 4 + 3, .4, .1)
    for bar in range(24, 31): r, ch = Q[SONG[bar]]; key(r, bar * 4, .95); key(r + 12, bar * 4, .9); [key(ch[i] + 12, bar * 4 + o, .78, .2) for i, o in ((0, 0), (3, 1.5), (2, 3))]

def drone(b):
    p = Player("Strings/Solo Contrabass/SusVib", loud="v3")
    for bar in range(0, 8, 2): p.sing(b, D2 if bar else D2, bar * BAR, 2 * BAR, .34, .4, pan=.2, desks=2, attack=.9, release=1.2)
    for bar in range(8, 32):
        r = Q[SONG[bar]][0]; r = r if r >= 30 else r + 12; d = .42 + .16 * (bar - 8) / 8 if bar < 16 else .74 if bar < 24 else .9; p.sing(b, r, bar * BAR, BAR, d, pan=.25, desks=2, attack=.1, release=.4)
        if bar >= 16: p.sing(b, r + 12, bar * BAR, BAR, d - .1, pan=.4, desks=1, attack=.1, release=.4)

def strings(b):
    vc, va, vn = Player("Strings/Cello Section/susvib", loud="v3"), Player("Strings/Viola Section/susvib"), Player("Strings/Violin Section/susVib")
    # part 1: only a breath of violas and high violins
    for bar in (2, 4, 6): ch = Q[SONG[bar]][1]; va.sing(b, ch[1], bar * BAR, 2 * BAR, .16, swell=[.1, .26, .3, .12], pan=-.1, attack=1.4, release=1.6); va.sing(b, ch[2], bar * BAR, 2 * BAR, .16, swell=[.1, .24, .28, .12], pan=.1, attack=1.4, release=1.6)
    vn.sing(b, 81, 4 * BAR, 3.9 * BAR, .1, swell=[.02, .12, .2, .24, .12], pan=-.4, attack=2.5, release=1.5)
    # part 2: celli carry the theme, violas hold the chord
    line(vc, b, THEME, 8, 0, arc(.5, .66), pan=.3, desks=2, attack=.09, release=.3)
    for bar in range(8, 16): ch = Q[SONG[bar]][1]; k = .2 + .2 * (bar - 8) / 8; [va.sing(b, m, bar * BAR, BAR, k, k + .04, pan=-.15 + .1 * i, attack=.3, release=.6) for i, m in enumerate(ch[:3])]
    line(vn, b, THEME[10:], 8, 12, arc(.14, .5, 0), pan=-.4, attack=.16, release=.5)
    # part 3: violins and violas join the horns an octave up
    line(vn, b, THEME, 16, 12, arc(.62, .78), pan=-.4, desks=3, attack=.08, release=.28); line(va, b, THEME, 16, 12, arc(.6, .74), pan=-.15, attack=.08, release=.28); line(vc, b, THEME, 16, 0, arc(.66, .8), pan=.35, attack=.07, release=.28)
    # part 4: two octaves up, with a second voice that climbs against the theme
    line(vn, b, LAST, 24, 24, arc(.8, .95, 0), pan=-.45, desks=3, attack=.07, release=.3); line(vn, b, LAST, 24, 12, arc(.8, .92, 0), pan=-.3, desks=2, attack=.07, release=.3); line(vc, b, LAST, 24, 0, arc(.8, .95, 0), pan=.35, attack=.07, release=.28)
    for i, (m, l) in enumerate([(69, 4), (70, 4), (72, 4), (67, 4), (74, 4), (75, 4), (74, 4), (73, 4)]): va.sing(b, m, (24 + i) * BAR, l * BEAT, .78, .9, pan=0, desks=2, attack=.12, release=.4)

def tremolo(b):
    t = Player("Strings/Violin Section/Trem")
    t.sing(b, 69, 14 * BAR, 2 * BAR, .1, swell=[.02, .2, .45, .72], pan=-.3, attack=1.5, release=.12); t.sing(b, 76, 15 * BAR, BAR, .1, swell=[.1, .4, .75], pan=-.4, attack=.5, release=.12)
    for bar in range(24, 30): ch = Q[SONG[bar]][1]; t.sing(b, ch[2] + 12, bar * BAR, BAR, .55, pan=-.55, attack=.08); t.sing(b, ch[0] + 12, bar * BAR, BAR, .5, pan=.2, attack=.08)
    for m, p in ((69, -.5), (76, -.2), (81, -.4), (73, .1)): t.sing(b, m, 30 * BAR, 2 * BAR - .1, .4, swell=[.35, .4, .55, .8, 1], pan=p, attack=.2, release=.1)
    for bar in (22, 23): t.sing(b, Q[SONG[bar]][1][3] + 12, bar * BAR, BAR - (.05 if bar == 23 else 0), .4, .5 if bar == 22 else .8, pan=-.4, attack=.2, release=.12)

FIG = [0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 3, 1]  # 0 root, 1 third, 2 fifth, 3 ninth; accents 3+3+2
ACC = {0: 1, 3: .8, 6: .85, 8: .72, 11: .8, 14: .88}
def figure(bar, i, low):
    r, ch = Q[SONG[bar]]; pc = r % 12; third = next(c for c in range(3, 6) if (pc + c) % 12 in [x % 12 for x in ch] or c == 5); step = [0, third, 7, 14 if SONG[bar][0] != "A" else 12][FIG[i]]; m = low + (pc - low) % 12; return m + step
def ostinato(b):
    vc, va, vn, cb = Player("Strings/Cello Section/spic", short=True), Player("Strings/Viola Section/spic", short=True), Player("Strings/Violin Section/Spic", short=True), Player("Strings/Solo Contrabass/Spic", short=True, loud="v3", skip=("_C1_",))
    for bar in range(8, 32):
        for i in range(16):
            if bar == 31 and i >= 14: break
            t = bar * BAR + i * S16; a = ACC.get(i, .45); up = [(8, .42), (15.9, .72), (16, .78), (23.9, .9), (24, .95), (32, 1.02)]; k = np.interp(bar + i / 16, *zip(*up)) * (.45 + .55 * a)
            vc.hit(b, figure(bar, i, 43), t, k, .35)
            if bar >= 12: va.hit(b, figure(bar, i, 55), t, k - (.16 if bar < 16 else .04), -.1)
            if bar >= 24 or (bar >= 20 and i in ACC): vn.hit(b, figure(bar, i, 67), t, k - .08, -.45)
            if bar >= 16 and i in (0, 6, 8, 14): cb.hit(b, (lambda r: r if r >= 30 else r + 12)(Q[SONG[bar]][0]), t, k + .05, .3)

def brass(b):
    hn, tb, tu, st = Player("Brass/F Horn/sus", loud="v3"), Player("Brass/Tenor Trombone/sus", loud="v3"), Player("Brass/Tuba/sus", loud="v3"), Player("Brass/Tenor Trombone/stac", short=True, soft="v2", loud="v4")
    # far horns answer the piano once
    for beat, m, l, d in [(20, 62, 1.5, .22), (21.5, 69, 2.5, .28), (28, 69, 2, .24), (30, 64, 2, .2)]: hn.sing(b, m - 12, beat * BEAT, l * BEAT, d, pan=-.4, desks=2, attack=.2, release=.7)
    for bar in range(12, 16): ch = Q[SONG[bar]][1]; d = .3 + .08 * (bar - 12); hn.sing(b, ch[0], bar * BAR, BAR, d, d + .06, pan=-.35, attack=.25, release=.5); hn.sing(b, ch[1], bar * BAR, BAR, d, d + .06, pan=-.2, attack=.25, release=.5)
    line(hn, b, THEME, 16, 0, arc(.78, .9), pan=-.3, desks=4, attack=.045, release=.25); line(hn, b, LAST, 24, 0, arc(.92, 1, 0), pan=-.3, desks=4, attack=.04, release=.25); line(hn, b, LAST, 24, 12, arc(.72, .82, 0), pan=-.4, desks=2, attack=.05, release=.25)
    line(tb, b, LAST, 24, 0, arc(.72, .85, 0), pan=.3, desks=2, attack=.05, release=.25)
    for bar in range(16, 32):
        r, ch = Q[SONG[bar]]; low = r if r >= 34 else r + 12; d = .55 + .02 * (bar - 16) if bar < 24 else .86; sw = [d + .08, d - .1, d - .06, d + .08]
        tu.sing(b, low, bar * BAR, BAR, d, swell=sw, pan=.3, desks=2, attack=.04, release=.3); tb.sing(b, low + 12, bar * BAR, BAR, d, swell=[v - .05 for v in sw], pan=.35, desks=2, attack=.04, release=.3)
        for m in ch[:2]: tb.sing(b, m, bar * BAR, BAR, d - .16, swell=[v - .16 for v in sw], pan=.45, desks=1, attack=.05, release=.3)
        if bar >= 24 and bar < 31: [st.hit(b, m, bar * BAR + i * S16, .8, .35) for i in (0, 3, 6, 14) for m in (low, low + 7)]
    # signal of the salt works: one enormous low note at the start of a part
    for bar, d, l in ((0, .8, 1.1), (16, .95, .9), (24, 1, .9)):
        for m, pl in ((D2, tb), (D2, tu), (A2, tb), (50, hn)): pl.sing(b, m, bar * BAR, l * BAR, d, swell=[d, d - .02, d - .35, d - .75], pan=0, desks=3, attack=.03, release=1.2)

def choir(b):
    for bar in (0, 2, 4, 6): [pad(b, m, bar * BAR, 2 * BAR, .5 if bar else .62, "oo", 1.2, 2.2, seed=i) for i, m in enumerate((50, 57, Q[SONG[bar]][1][1]))]
    for bar in range(8, 16): [pad(b, m, bar * BAR, BAR, .38 + .02 * bar, "oo", .5, .9, seed=i) for i, m in enumerate(Q[SONG[bar]][1][:3])]
    for bar in range(16, 32): [pad(b, m, bar * BAR, BAR - (.15 if bar == 31 else 0), (.74 if bar < 24 else .92) - .06 * (i == 3), "ah", .18, .5 if bar < 31 else .15, seed=i) for i, m in enumerate(Q[SONG[bar]][1] + (Q[SONG[bar]][1][1] + 12,))]

def synth(b):
    # wide dark floor of saws, opens in the last part
    for bar in range(0, 32):
        r, ch = Q[SONG[bar]]; lv = .5 if bar < 8 else .55 if bar < 16 else .72 if bar < 24 else .85
        for m in (r + 12, r + 19 if SONG[bar] not in ("Bb/D", "Gm/D") else ch[0]): pad(b, m, bar * BAR, BAR, lv, "saw", .25, .7)
def pulse(b):
    """The engine: sixteenths, the filter breathes over the whole piece."""
    open_ = [(0, 130), (4, 210), (7.9, 420), (8, 260), (12, 480), (15.9, 1500), (16, 800), (20, 1200), (23.9, 2600), (24, 1700), (28, 2600), (30, 3400), (31, 900), (31.99, 5200)]
    for bar in range(32):
        r = Q[SONG[bar]][0]; r = r if r >= 32 else r + 12
        for i in range(16):
            if bar < 4 and i % 4 not in (0, 3): continue
            if bar < 8 and i % 2 and i % 8 != 3: continue
            if bar == 31 and i == 15: continue
            c = float(np.interp(bar + i / 16, *zip(*open_))); a = ACC.get(i, .5); m = r + (12 if i in (3, 11, 14) else 0)
            x = saw_note(hz(m), S16 * (1.0 if bar < 8 else .92), c * (1 + 1.6 * a), c * .45, bite=.9, seed=(bar * 16 + i) % 7); lv = np.interp(bar, *zip(*[(0, -9), (7, -5), (8, -6), (15, -2), (16, -1), (31, 0)])); put(b, x, bar * BAR + i * S16, db(lv - 7 * (1 - a)), 0)
def sub(b):
    """Sine floor under the bass, one octave below it where the bass is high."""
    f = np.zeros(N, np.float64); a = np.zeros(N, np.float32)
    for bar in range(32):
        r = Q[SONG[bar]][0]; r = r if r < 38 and r >= 29 else r - 12; i, j = int(bar * BAR * SR), int((bar + 1) * BAR * SR); f[i:j] = hz(r); a[i:j] = np.interp(bar, *zip(*[(0, .5), (7, .4), (8, .5), (15, .65), (16, .85), (31, .85)]))
    a[int(30.98 * BAR * SR):int(31.6 * BAR * SR)] *= .5; a[int(31.6 * BAR * SR):] = 0
    k = np.ones(2400) / 2400; f = signal.oaconvolve(np.concatenate([f[-2400:], f]), k, "same")[2400:]; a = signal.oaconvolve(np.concatenate([a[-2400:], a, a[:2400]]), k, "same")[2400:-2400]
    ph = np.cumsum(f) / SR; ph *= round(ph[-1]) / ph[-1]; y = np.sin(2 * np.pi * ph); y = np.tanh(y * 1.5) / 1.1 * a * .16; b += np.stack([y, y], 1).astype(np.float32)

G = "VSCO 1 Percussion/drums/other/ethnic/giant/"; BD = "VSCO 1 Percussion/drums/bass/"; P = "Percussion/"
def drums(b):
    mal = [shot(G + f"mallet/EthnicLargeMallet_hit_{n}.wav", .853) for n in ("f_1", "ff_1", "ff_2")]; stk = [shot(G + f"sticks/EthnicLargeSticks_hit_{n}.wav", 1.277) for n in ("f_1", "f_2", "fff_1", "mf_1", "mf_2")]; big = [shot(BD + f"bdrum_{n}.wav", .853, 4, 2) for n in ("fff_1", "fff_2", "ff_1")]; soft = [shot(BD + f"bdrum_{n}.wav", .765, 3, 1.5) for n in ("mp_1", "mp_2")]
    turn = [0]
    def go(kit, t, d, pan=0): turn[0] += 1; x = kit[turn[0] % len(kit)]; x = lowpass(x, 700 + 11000 * d ** 2, 1); put(b, x, t - (.09 if kit is big or kit is soft else .022) + rng.normal(0, .004), db(-24 + 24 * d) * .5, pan + rng.normal(0, .04))
    for bar in range(8):  # a heart under the first part
        if bar % 2 == 0: go(soft, bar * BAR, .72); go(soft, bar * BAR + 3 * S16, .55)
    for bar in range(8, 16): go(soft, bar * BAR, .85); go(soft, bar * BAR + 6 * S16, .62); (bar % 2) and go(soft, bar * BAR + 11 * S16, .66); bar >= 12 and [go(stk, bar * BAR + i * S16, .3 + .05 * (bar - 12) + .1 * (i in ACC), .4 * math.sin(i)) for i in (3, 6, 8, 11, 14, 15)]
    for i in range(16): go(stk, 15 * BAR + i * S16, .3 + .035 * i, -.4 + .05 * i)
    for bar in range(16, 31):
        four = bar >= 24; t = bar * BAR
        for i, d in ((0, 1), (6, .72), (10, .92)) + (((3, .8), (13, .74)) if four else ()): go(big if i in (0, 10) else mal, t + i * S16, d * (1 if four else .93), .05)
        for i, d in ((0, .9), (10, .85)): go(mal, t + i * S16, d)
        for i in range(16): d = (.8 if i in ACC else .42) * (1 if four else .85); (four or i in ACC or i % 2) and go(stk, t + i * S16, d, .55 * (1 if i % 2 else -1) * (.4 + .6 * (i % 3) / 2))
        if bar % 4 == 3: [go(mal, t + i * S16, .55 + .04 * (i - 8), -.5 + (i - 8) * .14) for i in range(8, 16)]
    for i in (0, 3, 6): go(big, 31 * BAR + i * S16, .9 - .05 * i); go(mal, 31 * BAR + i * S16, .85)
    go(big, 0, 1); go(mal, 0, .95)
def beat(b):
    """Electronic kit under the big drums: it gives the hits their edge, so the pulse stays readable when the brass is out."""
    t = np.arange(int(.5 * SR)) / SR; nz = lambda s, sec: np.random.default_rng(s).standard_normal((int(sec * SR), 2)).astype(np.float32)
    f = 46 + 95 * np.exp(-t / .028) + 700 * np.exp(-t / .0035); kick = np.tanh(2.6 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .13)) * np.minimum(1, t / .0006); kick = np.stack([kick] * 2, 1).astype(np.float32)
    kick[:480] += highpass(nz(3, .01), 3000) * np.exp(-np.arange(480) / 90)[:, None] * .35; kick = _fall(kick, .1)
    ts = np.arange(int(.6 * SR)) / SR; body = np.sin(2 * np.pi * np.cumsum(172 + 90 * np.exp(-ts / .02)) / SR) * np.exp(-ts / .07); sn = [bandpass(nz(k, .6), 900, 9500, 1) * (np.exp(-ts / .055) + .22 * np.exp(-ts / .17))[:, None] * .42 + body[:, None] * .6 for k in (11, 12, 13)]
    sn = [_fall(np.tanh(x * 1.7).astype(np.float32), .15) for x in sn]; hat = [highpass(nz(20 + k, .22), 7000) * np.exp(-np.arange(int(.22 * SR)) / SR / d)[:, None] * .3 for k, d in enumerate((.018, .022, .02, .06))]
    for bar in range(12, 31):
        t0, four = bar * BAR, bar >= 24
        if bar >= 16:
            for i, d in ((0, 0), (6, -6), (10, -1.5)) + (((3, -4), (13, -5)) if four else ()): put(b, kick, t0 + i * S16, db(d - (0 if four else 1.5)))
            put(b, sn[bar % 3], t0 + 8 * S16, db(-3 if four else -5.5)); four and bar % 2 and put(b, sn[1], t0 + 15 * S16, db(-10), .15)
            if bar % 4 == 3: [put(b, sn[i % 3], t0 + i * S16, db(-11 + (i - 12) * 2), .1 * (-1) ** i) for i in (12, 13, 14, 15)]
        for i in range(16):
            if bar < 16 and i % 2: continue
            put(b, hat[3 if i == 14 else i % 3], t0 + i * S16 + (.006 if i % 2 else 0), db((-8 if i in ACC else -14) + (0 if four else -3 if bar >= 16 else -7)), .35 * (1 if i % 4 < 2 else -1))
    for i, d in ((0, 0), (3, -3), (6, -2)): put(b, kick, 31 * BAR + i * S16, db(d))
    put(b, kick, 0, 1)
def timpani(b):
    H = lambda n, rr: f"{P}Timpani/Timpani{n}_Hit_v4_rr{rr}_Sum.wav"; tone = {38: (3, 73.42 / 142), 45: (2, 110 / 120), 50: (3, 146.8 / 142)}; tone[38] = (2, 73.42 / 120)
    def go(m, t, d, rr=1): n, f = tone[m]; x = shot(H(n, rr), f, 3.2, 1.2); put(b, lowpass(x, 500 + 5000 * d, 1), t - .012, db(-22 + 22 * d) * .5, .2)
    for bar in range(16, 31):
        five = SONG[bar] in ("F", "C", "Asus", "A", "Dm/F", "Dm")
        go(38 if "Dm" in SONG[bar] or SONG[bar] in ("Bb", "Gm") else 45, bar * BAR, .8 if bar < 24 else .92); five and go(45, bar * BAR + 14 * S16, .6, 2)
    go(38, 0, .95); go(50, 0, .6)
    r = shot(P + "Timpani/Rolls/Timpani2_Roll_v5_rr1_Sum.wav", 110 / 124); 
    for bar, l, d in ((15, 1, .75), (23, 1, .85), (30, 2, 1)): n = int(l * BAR * SR); x = _fall(r[: n - 2000], .03) * (np.linspace(.03, 1, n - 2000) ** 1.8)[:, None]; put(b, x.astype(np.float32), bar * BAR, d * .5, .2)

def metal(b):
    """All struck things are tuned to D and A, so they colour the chord and never fight it. The salt works: anvil, brake drum, gong, bowed and struck cymbals, tuned down where they should sound like structure."""
    an = [shot(P + f"Anvil_Hit1_v{v}_Sum.wav", f) for v, f in ((2, .5036), (2, .672), (3, .5036), (3, .42))]; br = [shot(P + f"BrakeDrum1_Hammer_v{v}_Sum.wav", f) for v, f in ((2, .815), (3, .843), (3, .5625))]
    for bar in range(8, 31):  # ticking: the sixteenths of a machine
        for i in range(16):
            if bar < 12 and i % 2: continue
            a = ACC.get(i, .3); put(b, highpass(an[(i * 5 + bar) % 2], 2500), bar * BAR + i * S16 + rng.normal(0, .002), db(-37 + 11 * a + min(4, (bar - 8) * .3)), .5 * math.sin(i * 1.7 + bar))
    for bar in range(16, 31): put(b, br[1], bar * BAR + 8 * S16, db(-17 if bar < 24 else -13), -.15); put(b, br[2], bar * BAR + 8 * S16, db(-15 if bar < 24 else -11), .15); bar >= 24 and put(b, br[0], bar * BAR + 14 * S16, db(-22), .4)
    for bar in (1, 5): put(b, br[2], bar * BAR + 10 * S16, db(-27), .5); put(b, an[3], bar * BAR + 13 * S16, db(-33), -.5)
    go = shot(P + "gongHit_fff.wav", .638, 16, 9); g2 = shot(P + "gongHit_f.wav", .517, 18, 10); put(b, go, -.05, .24); put(b, g2, -.08, .3); put(b, go, 16 * BAR - .05, .2); put(b, go, 24 * BAR - .05, .3)
    cr = [shot(P + f"cymbal-crash1_ff_rr{r}.wav", .92, 6, 3) for r in (1, 2)]
    for i, (bar, g) in enumerate(((16, -13), (20, -18), (24, -10), (26, -17), (28, -13), (29, -16), (30, -14), (0, -16))): put(b, cr[i % 2], bar * BAR - .05, db(g), .2 * (-1) ** i)
    # swells that peak on the first beat of a part
    lg, md = sample(VSCO / P / "susCymb1-cresc-Long_v1.wav"), sample(VSCO / P / "susCymb1-cresc-Median_v1.wav")
    for bar, x, pk, g in ((8, md, 3.73, -21), (16, lg, 7.18, -12), (24, lg, 7.18, -10), (32, lg, 7.18, -6), (20, md, 3.73, -19), (28, md, 3.73, -16)): y = x[: int((pk + .1) * SR)] / np.abs(x).max(); put(b, _fall(y, .1), bar * BAR - pk - .1, db(g))
    # bowed cymbals and a rubbed drum, slow, like steel under load
    for name, f, t, g, p in (("susCymb1-bow-1", .522, 1.5, -20, -.6), ("susCymb1-bow-3", .45, 9, -22, .6), ("susCymb1-bow-4", .5, 4.2, -30, .7), ("susCymb1-bow-2", .4417, 16, -22, -.3), ("bassdrum_rub2_v1", .569, 6, -20, .3), ("bassdrum_rub4_v1", .483, 13, -20, -.4), ("susCymb1-bow-1", .39, 27, -24, .5)): x = sample(VSCO / P / f"{name}.wav"); x = pitch(x / np.abs(x).max(), f); x = fades(x, min(2, len(x) / SR / 4), min(4, len(x) / SR / 3)); put(b, x, t, db(g), p)

def risers(b):
    r = np.random.default_rng(5)
    def rise(end, bars, g, top=7000):
        n = int(bars * BAR * SR); u = np.linspace(0, 1, n); H = 2048; w = np.hanning(H); out = np.zeros((n + H, 2)); f = np.fft.rfftfreq(H, 1 / SR)
        for i in range(0, n, H // 4):
            c = 250 * (top / 250) ** (i / n); m = np.exp(-(np.log2(np.maximum(f, 1) / c) / .55) ** 2) + .25 * np.exp(-(np.log2(np.maximum(f, 1) / c / 2.02) / .18) ** 2); [np.add.at(out[:, k], slice(i, i + H), np.fft.irfft(np.fft.rfft(r.standard_normal(H) * w) * m, H) * w) for k in (0, 1)]
        x = out[:n] * (u ** 2.6)[:, None]; gate = .72 + .28 * signal.square(2 * np.pi * np.arange(n) / SR / S16, .55); gate = signal.oaconvolve(gate, np.ones(200) / 200, "same"); x = x / np.abs(x).max() * gate[:, None]; put(b, _fall(x.astype(np.float32), .02), end * BAR - bars * BAR, db(g))
    rise(8, 2, -26, 3000); rise(16, 4, -17); rise(24, 4, -15); rise(32, 2, -10, 9000)
    # fall of the big notes: a sine that drops, the weight of the impacts
    for bar, g in ((0, -8), (16, -10), (24, -9)): t = np.arange(int(3.2 * SR)) / SR; f = 36.7 + 75 * np.exp(-t / .09); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .9) * np.minimum(1, t / .002); put(b, np.tanh(y * 1.8).astype(np.float32), bar * BAR, db(g))
    x = sample(VSCO / P / "gongHit_mf.wav"); x = x / np.abs(x).max(); y = _fall(x[: int(5.4 * SR)], 3)[::-1]
    for bar, g in ((8, -19), (16, -14), (24, -12), (32, -9)): put(b, y.copy(), bar * BAR - 5.42, db(g))

# stem: (function, gain dB, hall send dB, response, ducked by drums dB, width)
STEMS = {"piano": (piano, -7, -3, lambda: hp(45) * bell(250, -2) * shelf(6000, 2), 0), "drone": (drone, -5, -14, lambda: hp(32) * bell(220, -2), 1), "strings": (strings, -1.5, -9, lambda: hp(90) * bell(320, -2) * shelf(7000, 2.5), 3), "tremolo": (tremolo, -9, -7, lambda: hp(300) * shelf(7000, 1), 3),
         "ostinato": (ostinato, 4.5, -14, lambda: hp(65) * bell(280, -2.5) * bell(2600, 3, .8) * shelf(8000, 3), 1.5), "brass": (brass, -4, -11, lambda: hp(38) * bell(300, -2.5) * bell(2200, 2.5, .8) * shelf(6500, 4), 3), "choir": (choir, -7, -7, lambda: hp(140) * shelf(5000, 3), 4), "synth": (synth, -9, -12, lambda: hp(70), 4),
         "pulse": (pulse, -5, -17, lambda: hp(42) * shelf(5000, 2), 6), "sub": (sub, 3, None, lambda: hp(24, 3) * lp(130), 5), "drums": (drums, 8, -15, lambda: hp(32) * bell(280, -4) * bell(3500, 4, .7) * shelf(6000, 5), 0), "beat": (beat, -5, -17, lambda: hp(30), 0), "timpani": (timpani, -2, -12, lambda: hp(45), 0),
         "metal": (metal, 5, -12, lambda: hp(60) * bell(3300, -2), 0), "risers": (risers, 0, -10, lambda: hp(28), 0)}

def hall():
    """A big hard room: early echoes off concrete, then a tail that darkens. Unit energy, both ears different."""
    n = int(5 * SR); t = np.arange(n) / SR; r = np.random.default_rng(77); y = np.zeros((n, 2)); edges = [60, 180, 450, 1200, 3000, 7000, 14000]; rt = [2.6, 3.2, 3.0, 2.5, 1.7, .9]; lv = [.5, .9, 1, .85, .5, .22]
    for lo, hi, s, g in zip(edges, edges[1:], rt, lv): z = signal.sosfilt(signal.butter(2, [lo, hi], "band", fs=SR, output="sos"), r.standard_normal((n, 2)), axis=0); y += z / np.sqrt((z ** 2).mean()) * (g * 10 ** (-3 * t / s))[:, None]
    y *= np.clip((t - .018) / .06, 0, 1)[:, None] ** .7
    for d, g, p in ((.013, 9, -.7), (.021, 8, .6), (.029, 7, -.2), (.037, 6, .8), (.048, 5, -.9), (.061, 4.5, .3), (.083, 3, -.5)): y[int(d * SR), 0] += g * (1 - p) / 1.4; y[int((d + .0006) * SR), 1] += g * (1 + p) / 1.4
    y[-SR:] *= np.linspace(1, 0, SR)[:, None]; return (y / np.sqrt((y ** 2).sum(0).mean())).astype(np.float32)

def follow(x, attack, release):
    """Envelope in dB on 1 ms steps, started twice so the circle closes."""
    k = SR // 1000; m = np.sqrt((x[: N // k * k].reshape(-1, k, 2) ** 2).mean((1, 2))); a, r = math.exp(-1 / attack / 1000), math.exp(-1 / release / 1000); e, out = 0., np.zeros(len(m))
    for _ in (0, 1):
        for i, v in enumerate(m): c = a if v > e else r; e = v + (e - v) * c; out[i] = e
    return out
def spread_gain(g): return np.interp(np.arange(N) / (SR // 1000), np.arange(len(g)) + .5, g, period=len(g)).astype(np.float32)

def render(name):
    b = new(); STEMS[name][0](b); np.save(WORK / f"stem_{name}.npy", b.astype(np.float32)); print(f"{name:9s} {20 * np.log10(np.sqrt((b ** 2).mean()) + 1e-9):6.1f} dB rms, peak {20 * np.log10(np.abs(b).max() + 1e-9):.1f}", flush=True)
def mixdown():
    """All stems on the desk: tone, ducking under the drums, hall, bus compression, loudness. Every step runs round the circle."""
    d = np.load(WORK / "stem_drums.npy") + np.load(WORK / "stem_beat.npy") * .6; e = follow(d, .002, .16); push = np.clip(e / (np.percentile(e, 99) + 1e-9), 0, 1); dry, wet, report = new(), new(), {}
    for name, (fn, gain, send, eq, duck) in STEMS.items():
        x = ring_fft(np.load(WORK / f"stem_{name}.npy"), eq()) * db(gain)
        if duck: x *= spread_gain(10 ** (-duck * push / 20))[:, None]
        report[name] = np.sqrt((x ** 2).mean(1)); dry += x
        if send is not None: wet += x * db(send)
        if name == "piano":  # dotted echoes, darker each time
            for k in range(1, 5): wet += np.roll(x, int(k * 3 * S16 * SR), 0)[:, ::(-1) ** k] * db(-4 - 5 * k)
    h = hall(); H = np.stack([rfft(np.pad(h[:, c], (0, N - len(h))), workers=1) for c in (0, 1)], 1); wet = ring_fft(wet, H * (hp(130) * bell(300, -2) * shelf(6000, -2))[:, None])
    y = dry + wet
    # bass in the middle
    m, s = y.mean(1), (y[:, 0] - y[:, 1]) / 2 * .78; s = ring_fft(s[:, None], hp(120))[:, 0]; y = np.stack([m + s, m - s], 1)
    y = ring_fft(y, TONE()); y *= db(-18 - loudness(y, None)); y *= 10 ** (curve(RIDE) / 20)[:, None]
    e = 20 * np.log10(follow(y, .02, .25) + 1e-9); th = -17.5; over = e - th; red = np.where(over > 3, over, np.where(over > -3, (over + 3) ** 2 / 12, 0)) * (1 - 1 / 2.2); print(f"glue: up to {red.max():.1f} dB"); y *= spread_gain(10 ** (-red / 20))[:, None]
    y = np.tanh(y * 1.5) / 1.5  # tape
    for _ in range(3): y = y * db(TARGET["music"] - loudness(y, None)); k = 2 * SR; y = limit(np.concatenate([y[-k:], y, y[:k]]), -1.2)[k:-k]
    np.save(WORK / "mix.npy", y); np.savez(WORK / "report.npz", **{k: v[:: SR // 50] for k, v in report.items()}); return y
TONE = lambda: hp(27, 3) * bell(240, -1.5) * bell(3000, .5) * shelf(6000, 4)
RIDE = [(0, 0), (.5, 3.5), (7, 3.5), (8, 3), (13, 3), (15.9, 1.5), (16, .3), (23.9, 0), (24, -1), (31.9, -1)]  # dB, a hand on the fader

if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True); only = sys.argv[1:]
    for n in STEMS:
        if n in only or not (WORK / f"stem_{n}.npy").exists(): render(n)
    y = np.roll(mixdown(), 960, 0)  # the file starts 20 ms before bar 1, so the seam is not on the first hit
    save("music_menu/theme.ogg", y, quality=7, fade=False)
    Part("music_menu").sound("music.menu", bus="music", gain=0, load="lazy", loop=True, loopStart=0, loopEnd=90, files=["music_menu/theme.ogg"]).write()
