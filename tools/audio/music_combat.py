"""ARA combat music "Salzfront": original composition, three stems that loop in sync (part "music_combat").

  PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
  $PY tools/audio/music_combat.py fetch            sparse clones of the two CC0 sample libraries (about 1 GB, work folder only)
  $PY tools/audio/music_combat.py index            measure every sample once: start, beat point, level, tuning
  $PY tools/audio/music_combat.py bus [name ...]   render instrument buses (cached; no name = all that are missing)
  $PY tools/audio/music_combat.py mix              buses -> stems -> public/audio/music_combat/*.ogg + music_combat.json
  $PY tools/audio/music_combat.py report           loudness, peaks and spectrum of every combination of stems

D minor, 112.5 BPM, 32 bars = 3 276 800 samples = 68.267 s. Low: drone, pulse, far horn. Mid: string ostinato, bass, drums.
High: drum ensemble, metal, brass, theme. Every note, reverb tail and compressor runs on a circular time line, so the
loop point is as smooth as any other sample. Files carry a short pre-roll and post-roll; loopStart/loopEnd skip them.
"""
import sys, os, re, json, math, hashlib, functools
os.environ.setdefault("OMP_NUM_THREADS", "1"); os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
from build import *

WORK = Path(os.environ.get("ARA_MUSIC_WORK", "/tmp/claude-0/s/922367658858/scratchpad/work/music_combat"))
SHARED = WORK.parent / "audio-music_menu/vsco/r"     # the menu music's copy of the same library, read only
LIBS = [WORK / "vsco/r", SHARED, WORK / "vcsl/r"]
CACHE = WORK / "bus"
BEAT = 25600; BAR = 4 * BEAT; BARS = 32; N = BAR * BARS; S16 = BEAT // 4; ROLL = 4800
RNG = lambda *k: np.random.default_rng(int(hashlib.md5(repr(k).encode()).hexdigest()[:8], 16))
db = lambda v: 10 ** (v / 20)
NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

# ---------------------------------------------------------------- samples
P1 = "VSCO 1 Percussion"; ID = "Idiophones/Struck Idiophones"; MB = "Membranophones/Struck Membranophones"
PITCHED = dict(
    vln_spic="Strings/Violin Section/Spic", vln_trem="Strings/Violin Section/Trem", vln_sus="Strings/Violin Section/susVib",
    vla_spic="Strings/Viola Section/spic", vla_sus="Strings/Viola Section/susvib", vla_trem="Strings/Viola Section/trem",
    vc_spic="Strings/Cello Section/spic", vc_sus="Strings/Cello Section/susvib", vc_trem="Strings/Cello Section/trem",
    cb_spic="Strings/Solo Contrabass/Spic", cb_sus="Strings/Solo Contrabass/SusVib",
    hn_sus="Brass/F Horn/sus", hn_stac="Brass/F Horn/stac", tb_sus="Brass/Tenor Trombone/sus", tb_stac="Brass/Tenor Trombone/stac",
    tu_sus="Brass/Tuba/sus", tu_stac="Brass/Tuba/stac", tp_stac="Brass/Trumpet/stac")
# soft to loud; every entry is a list of regular expressions on the path, each match is a round robin of that layer
DRUMS = dict(
    bigdrum=[f"{MB}/Bass Drum 2/bassdrum_hit_(mp|mf)", f"{MB}/Bass Drum 2/bassdrum_hit_f\\.", f"{MB}/Bass Drum 2/bassdrum_hit_ff\\."],
    kick=["Percussion/BDrumNewhit_v3", "Percussion/BDrumNewhit_v5", "Percussion/BDrumNewhit_v7"],
    muted=[f"{P1}/drums/bass/bdrum_muted_(pp|ppp)_", f"{P1}/drums/bass/bdrum_muted_(mp|mf)_", f"{P1}/drums/bass/bdrum_muted_(ff|fff)_"],
    giant=[f"giant/mallet/.*_(pp|mf)_", f"giant/mallet/.*_f_", f"giant/mallet/.*_ff_"],
    giantstick=["giant/sticks/.*_(p|mp|mf)_", "giant/sticks/.*_f_", "giant/sticks/.*_fff_"],
    giantrim=["giant/EthnicLargeStick_rimshot"],
    tenor=["tenor_lower/tenor_(mp|mf)_", "tenor_lower/tenor_(f|ff)_", "tenor_lower/tenor_fff_"],
    frame=[f"{MB}/Frame Drum/HDrumL_Hit_v2", f"{MB}/Frame Drum/HDrumL_Hit_v3"], framemute=[f"{MB}/Frame Drum/HDrumS_HitMuted_v2", f"{MB}/Frame Drum/HDrumS_HitMuted_v3"],
    toml=[f"{MB}/Tom 2/Mallet/TomL_HitM_v2", f"{MB}/Tom 2/Mallet/TomL_HitM_v3", f"{MB}/Tom 2/Mallet/TomL_HitM_v4"],
    tomh=[f"{MB}/Tom 1/Mallet/TomH_HitM_v2", f"{MB}/Tom 1/Mallet/TomH_HitM_v3", f"{MB}/Tom 1/Mallet/TomH_HitM_v4"],
    snare=[f"{MB}/Snare Drum, Rope Tension/Low/RopeSnare_low_sn_Main_vl1", f"{MB}/Snare Drum, Rope Tension/Low/RopeSnare_low_sn_Main_vl2", f"{MB}/Snare Drum, Rope Tension/Low/RopeSnare_low_sn_Main_vl3"],
    rim=[f"{MB}/Snare Drum, Modern 3/Snare4_rimshot_v2", f"{MB}/Snare Drum, Modern 3/Snare4_rimshot_v4"],
    side=[f"{MB}/Snare Drum, Modern 3/Snare4_Xstick", f"{MB}/Snare Drum, Rope Tension/RopeSnare_sidestick"],
    hat=[f"{ID}/Hi-Hat Cymbal/HiHat_HitC_v1", f"{ID}/Hi-Hat Cymbal/HiHat_HitC_v2", f"{ID}/Hi-Hat Cymbal/HiHat_HitC_v4"],
    shaker=[f"{ID}/Shaker, Small/Mid_ShakerHighFaster_(Up|Down)", f"{ID}/Shaker, Small/Mid_ShakerDouble_Down"],
    brake=[f"{ID}/Brake Drum/BrakeDrum1_Hammer_v1", f"{ID}/Brake Drum/BrakeDrum1_Hammer_v2", f"{ID}/Brake Drum/BrakeDrum1_Hammer_v3"],
    brake2=[f"{ID}/Brake Drum/BrakeDrum2_Hammer3_v1", f"{ID}/Brake Drum/BrakeDrum2_Hammer3_v2", f"{ID}/Brake Drum/BrakeDrum2_Hammer3_v3"],
    anvil=[f"{ID}/Anvil/Anvil_Hit[12]_v1", f"{ID}/Anvil/Anvil_Hit[12]_v2", f"{ID}/Anvil/Anvil_Hit[12]_v3"],
    crash=["Percussion/cymbal-crash1_mf", "Percussion/cymbal-crash1_ff"], swell=["Percussion/susCymb1-cresc-Long"], swellshort=["Percussion/susCymb1-cresc-Short"],
    bow=["Percussion/susCymb1-bow", f"{ID}/Brake Drum/BrakeDrum._Bowed"], scrape=["Percussion/susCymb1-scrape", "Gong/gong_scrape"],
    gong=["Gong/gong_hit_mf", "Percussion/gongHit_f\\."], rub=["bassdrum_rub"],
    timp=["Percussion/Timpani/Timpani2_Hit_v1", "Percussion/Timpani/Timpani2_Hit_v3", "Percussion/Timpani/Timpani2_Hit_v4"],
    timpc=["Percussion/Timpani/Timpani4_Hit_v1", "Percussion/Timpani/Timpani4_Hit_v3", "Percussion/Timpani/Timpani4_Hit_v4"],
    bigroll=[f"{MB}/Bass Drum 2/bassdrum_cresc_med"], snroll=[f"{MB}/Snare Drum, Modern 1/Snare2_rollSN_v2", f"{MB}/Snare Drum, Modern 1/Snare2_rollSN_v5"])

def fetch():
    want = {("VSCO-2-CE", "vsco"): sorted(set(PITCHED.values())) + ["Percussion", f"{P1}/drums", f"{P1}/varMetal", "LICENSE"],
            ("VCSL", "vcsl"): [f"{ID}/Anvil", f"{ID}/Brake Drum", f"{ID}/Hi-Hat Cymbal", f"{ID}/Shaker, Small", f"{MB}/Bass Drum 2", f"{MB}/Frame Drum", f"{MB}/Tom 1", f"{MB}/Tom 2",
                               f"{MB}/Snare Drum, Modern 1", f"{MB}/Snare Drum, Modern 3", f"{MB}/Snare Drum, Rope Tension", "LICENSE"]}
    for (repo, d), paths in want.items():
        r = WORK / d / "r"; r.parent.mkdir(parents=True, exist_ok=True); g = lambda *a: subprocess.run(["git", *a], check=True)
        if not r.exists(): g("clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", f"https://github.com/sgossner/{repo}.git", str(r))
        g("-C", str(r), "sparse-checkout", "set", "--no-cone", *["/" + p for p in paths]); g("-C", str(r), "checkout", "-q")

def files():
    out = {}
    for lib in LIBS:
        for p in lib.rglob("*.wav"): out.setdefault(str(p.relative_to(lib)), p)
    return out

def index():
    all_, idx = files(), {}
    def measure(p, guess=None):
        x = load(p); m = mono(x); n = 480; e = np.sqrt(np.add.reduceat(m[: len(m) // 48 * 48] ** 2, np.arange(0, len(m) // 48 * 48, 48)) / 48)   # 1 ms steps
        e = np.convolve(e, np.ones(12) / 12, "same"); top = e.max(); on = int(np.argmax(e > top * db(-32))); beat = int(np.argmax(e > top * 0.6)); rel = len(e) - int(np.argmax(e[::-1] > top * db(-40)))
        r = dict(path=str(p), start=max(0, on - 4) / 1000, beat=(beat - max(0, on - 4)) / 1000, end=rel / 1000, rms=round(20 * math.log10(top + 1e-9), 2), ch=x.ndim)
        if guess:
            i = int(max(on, beat) * 48 + 2400); s = m[i: i + SR]; s = s if len(s) > 9000 else m[on * 48: on * 48 + 24000]; s = s - s.mean(); K = 2 ** 19; S = np.abs(np.fft.rfft(s * np.hanning(len(s)), K)); f0 = 440 * 2 ** ((guess - 69) / 12); best = []
            cents = np.arange(-60, 61, 2)
            for c in cents:
                f = f0 * 2 ** (c / 1200) * np.arange(1, 9); f = f[f < 7000]; best.append(sum(S[int(round(v / SR * K))] / (S[int(v * .95 / SR * K): int(v * 1.05 / SR * K) + 1].max() + 1e-9) for v in f))
            r["cents"] = int(cents[int(np.argmax(best))])
        return r
    for name, d in PITCHED.items():
        rows = []
        for rel, p in sorted(all_.items()):
            if not rel.startswith(d + "/"): continue
            m = re.search(r"_([A-G]#?)(\d)_v(\d)", p.name)
            if not m: continue
            midi = NOTE[m[1]] + 12 * (int(m[2]) + 1) + 12; rows.append(dict(midi=midi, vel=int(m[3]), **measure(p, midi)))   # the names are one octave low
        idx[name] = rows; print(name, len(rows), "samples, tuning", min(r["cents"] for r in rows), "to", max(r["cents"] for r in rows), flush=True)
    for name, layers in DRUMS.items():
        rows = [dict(layer=i, **measure(p)) for i, pat in enumerate(layers) for rel, p in sorted(all_.items()) if re.search(pat, rel)]
        assert {r["layer"] for r in rows} == set(range(len(layers))), f"{name}: a layer has no sample"
        idx[name] = rows; print(name, [sum(r["layer"] == i for r in rows) for i in range(len(layers))], flush=True)
    WORK.mkdir(parents=True, exist_ok=True); (WORK / "index.json").write_text(json.dumps(idx))

@functools.lru_cache(None)
def IDX(): return json.loads((WORK / "index.json").read_text())

@functools.lru_cache(300)
def raw(path, start, end):
    """Sounding part of a recording, 48 kHz stereo, decoded once and kept on disk."""
    f = WORK / "raw" / f"{hashlib.md5(f'{path}{start}{end}'.encode()).hexdigest()}.npy"
    if not f.exists(): f.parent.mkdir(parents=True, exist_ok=True); np.save(f, stereo(load(path, start=start, length=max(0.05, end - start + 0.02))))
    return np.load(f, mmap_mode="r")
@functools.lru_cache(300)
def _tuned(path, start, end, factor, n):
    x = raw(path, start, end); x = np.array(x[: int(n * factor) + 512]); return pitch(x, factor)[:n] if abs(factor - 1) > 0.0004 else x[:n]
def sample(path, start, end, rms, factor, n=None):
    """Tuned (3 cent steps) and levelled: the loudest 12 ms are at -12 dB. n = samples needed."""
    factor = 2 ** (round(1200 * math.log2(factor) / 3) * 3 / 1200); full = int((end - start + 0.02) * SR / factor) + 1; n = full if n is None else min(full, (int(n) // 6000 + 1) * 6000)
    return _tuned(path, start, end, factor, n) * np.float32(db(-12 - rms))

# ---------------------------------------------------------------- circular time line
class Bus:
    def __init__(self, name): self.name, self.x, self.n = name, np.zeros((N, 2), np.float32), 0
    def add(self, y, at):
        at = int(at) % N; i = 0; self.n += 1
        while i < len(y): k = min(len(y) - i, N - at); self.x[at: at + k] += y[i: i + k]; i += k; at = 0

def pan(x, p, width=1.0):
    """p -1..1. The far side is lowered, a wide recording is narrowed first."""
    m, s = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * width; a = (p + 1) * math.pi / 4
    return np.stack([(m + s) * math.cos(a), (m - s) * math.sin(a)], 1) * math.sqrt(2)

RR = {}
def note(bus, inst, at, midi, length, vel=0.8, p=0.0, width=0.8, att=0.004, rel=0.09, shift=0, rng=None, tight=0.004, skip=0.0, curve=None, dyn=22):
    """One note. at and length in samples; the beat point of the recording lands on `at`. shift = use a neighbour sample (another player)."""
    rows = IDX()[inst]; rng = rng or RNG(inst, at, midi, shift); vels = sorted({r["vel"] for r in rows}); target = midi + shift
    keys = sorted({r["midi"] for r in rows}, key=lambda k: abs(k - target)); want = vels[min(len(vels) - 1, int(vel * len(vels)))]
    key = keys[0]; cand = [r for r in rows if r["midi"] == key]; near = min({r["vel"] for r in cand}, key=lambda v: abs(v - want)); cand = [r for r in cand if r["vel"] == near]
    k = (inst, key, near); RR[k] = RR.get(k, int(rng.integers(9))) + 1; r = cand[RR[k] % len(cand)]
    c = (midi - r["midi"]) * 100 - (r["cents"] if abs(r["cents"]) <= 30 else 0) + round(float(rng.normal(0, 2.5))); lead = (r["beat"] if not skip else 0.0) / 2 ** (c / 1200); s = int(skip * SR); L = int(length + lead * SR + rel * SR)
    y = sample(r["path"], r["start"], min(r["end"], r["start"] + 14), r["rms"], 2 ** (c / 1200), s + L)[s: s + L]; e = np.ones(len(y), np.float32)
    a = max(2, int(att * SR)); e[: a] = (np.sin(np.linspace(0, math.pi / 2, a)) ** 2)[: len(e)]; q = min(len(e), int(rel * SR)); e[-q:] *= np.cos(np.linspace(0, math.pi / 2, q)) ** 2
    if curve is not None: e *= np.interp(np.linspace(0, 1, len(e)), np.linspace(0, 1, len(curve)), curve).astype(np.float32)
    bus.add(pan(y, p, width) * e[:, None] * db(-dyn * (1 - vel)), at - lead * SR + rng.normal(0, tight) * SR)

def drum(bus, inst, at, vel=0.8, tune=0.0, p=0.0, width=0.8, players=1, spread=0.006, length=None, dyn=24, rng=None, tight=0.002):
    """One stroke, or an ensemble: several players a few ms and cents apart, spread over the stage."""
    rows = IDX()[inst]; rng = rng or RNG(inst, at, tune, p); n = max(r["layer"] for r in rows) + 1; lay = min(n - 1, int(vel * n)); cand = [r for r in rows if r["layer"] == lay]
    for i in range(players):
        k = (inst, lay); RR[k] = RR.get(k, -1) + 1; r = cand[RR[k] % len(cand)]; f = round(2 ** ((tune + (rng.uniform(-0.7, 0.7) if players > 1 else rng.normal(0, 0.06))) / 12), 3)
        y = sample(r["path"], r["start"], min(r["end"], r["start"] + 9), r["rms"], f, length and length * SR)
        if length: y = fades(y[: int(length * SR)], 0.0002, length * 0.6)
        q = p if players == 1 else np.clip(p + (i / (players - 1) * 2 - 1) * 0.6, -1, 1); v = -dyn * (1 - vel) - 6 * math.log10(players) - (rng.uniform(0, 2) if players > 1 else 0)
        bus.add(pan(y, q, width) * db(v), at - min(r["beat"], 0.02) * SR + (rng.uniform(-spread, spread) if players > 1 else rng.normal(0, tight)) * SR)

def circ(fn, x, pre=2.0):
    """Run a causal effect as if the loop had been playing for ever."""
    n = int(pre * SR); return fn(np.concatenate([x[-n:], x]))[n:].astype(np.float32)
def eq(x, *stages):
    """('hp', hz) ('lp', hz) ('peak', hz, gain, q) ('low', hz, gain) ('high', hz, gain)"""
    def shelf(y, hz, g, high):
        A, w = 10 ** (g / 40), 2 * math.pi * hz / SR; al, c, r = math.sin(w) / 2 * math.sqrt(2), math.cos(w), math.sqrt(A); k = -1 if high else 1
        b = [A * ((A + 1) - k * (A - 1) * c + 2 * r * al), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - 2 * r * al)]; a = [(A + 1) + k * (A - 1) * c + 2 * r * al, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - 2 * r * al]
        return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], y, axis=0)
    def run(y):
        for s in stages:
            y = highpass(y, s[1]) if s[0] == "hp" else lowpass(y, s[1]) if s[0] == "lp" else peak(y, *s[1:]) if s[0] == "peak" else shelf(y, s[1], s[2], s[0] == "high")
        return y
    return circ(run, x)
def comp(x, thr, ratio, att=0.01, rel=0.15, makeup=0.0, knee=6.0, key=None):
    """Feed-forward compressor, control signal at 1 kHz. key = the signal that is listened to (side chain)."""
    k = x if key is None else key; e = np.abs(k).max(axis=1).reshape(-1, 32).max(axis=1); lv = 20 * np.log10(e + 1e-9) - thr
    over = np.where(lv < -knee / 2, 0, np.where(lv > knee / 2, lv, (lv + knee / 2) ** 2 / (2 * knee))); want = over * (1 - 1 / ratio); a, r = math.exp(-32 / (att * SR)), math.exp(-32 / (rel * SR)); g, out = 0.0, np.empty(len(want))
    for turn in range(2):      # the second lap starts in the state the first one ended in
        for i, w in enumerate(want.tolist()): g = w + (g - w) * (a if w > g else r); out[i] = g
    t = np.arange(len(x)); c = np.interp(t, np.arange(len(out) + 1) * 32 + 16, np.append(out, out[0])); return (x * (10 ** ((makeup - c) / 20))[:, None]).astype(np.float32), float(out.max())
def drive(x, amount, bias=0.0):
    """tanh at 4x rate, so distortion does not fold back."""
    n = 4096; y = np.concatenate([x[-n:], x, x[:n]]); u = signal.resample_poly(y, 4, 1, axis=0); g = db(amount); u = np.tanh(u * g + bias) - math.tanh(bias); return (signal.resample_poly(u, 1, 4, axis=0)[n:-n] / math.tanh(g)).astype(np.float32)
def limit_loop(x, ceiling):
    """Look-ahead limiter on 4x oversampled peaks, circular."""
    up = np.abs(np.concatenate([signal.resample_poly(x[:, c], 4, 1)[:, None] for c in (0, 1)], 1)).max(axis=1).reshape(-1, 128).max(axis=1); need = np.minimum(1, db(ceiling) / np.maximum(up, 1e-9))
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, 9, mode="wrap"); k = math.exp(-32 / (0.12 * SR)); e = 1.0; out = np.empty(len(g))
    for turn in range(2):
        for i, w in enumerate(g.tolist()): e = min(w, 1 - (1 - e) * k); out[i] = e
    out = uniform_filter1d(out, 5, mode="wrap"); c = np.interp(np.arange(len(x)), np.arange(len(out) + 1) * 32 + 16, np.append(out, out[0])); return (x * c[:, None]).astype(np.float32), 20 * math.log10(out.min())

@functools.lru_cache(None)
def room(kind):
    """Impulse responses made from noise in octave bands with their own decay, plus early reflections."""
    rt = dict(hall=[2.9, 2.8, 2.6, 2.4, 2.1, 1.7, 1.2, 0.7], stage=[1.0, 1.1, 1.1, 1.0, 0.9, 0.8, 0.6, 0.4], far=[4.2, 4.4, 4.4, 4.0, 3.4, 2.4, 1.4, 0.8])[kind]
    pre, build = dict(hall=(0.024, 0.05), stage=(0.006, 0.012), far=(0.05, 0.12))[kind]; L = int(max(rt) * 1.1 * SR); t = np.arange(L) / SR; r = RNG(kind); out = np.zeros((L, 2))
    for c in (0, 1):
        F = np.fft.rfft(r.standard_normal(L)); hz = np.fft.rfftfreq(L, 1 / SR)
        for i, d in enumerate(rt):
            f = 63 * 2 ** i; w = np.clip(1 - np.abs(np.log2(np.maximum(hz, 1) / f)), 0, 1); w = np.where((i == 0) & (hz < f), 1, np.where((i == 7) & (hz > f), 1, w)); out[:, c] += np.fft.irfft(F * w, L) * 10 ** (-3 * t / d)
    out *= (np.clip((t - pre) / build, 0, 1) ** 0.7)[:, None]
    for i in range(14):
        k = int((pre * 0.6 + r.uniform(0.004, build * 1.6)) * SR); c = i % 2; out[k: k + 40, c] += np.hanning(40) * r.choice([-1, 1]) * out.std() * 3.0
    out = signal.sosfilt(signal.butter(2, 90, "high", fs=SR, output="sos"), out, axis=0); return (out / np.sqrt((out ** 2).sum(axis=0).mean())).astype(np.float32)
def reverb(x, kind):
    h = room(kind); out = np.empty_like(x)
    for c in (0, 1): out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c]) * np.fft.rfft(h[:, c], N), N)
    return out
def mono_low(x, hz=120):
    m = mono(x); S = np.fft.rfft((x[:, 0] - x[:, 1]) / 2); f = np.fft.rfftfreq(N, 1 / SR); s = np.fft.irfft(S * (1 / (1 + (hz / np.maximum(f, 1)) ** 4)), N); return np.stack([m + s, m - s], 1).astype(np.float32)

# ---------------------------------------------------------------- score (original)
D, Eb, F, G, A, Bb, C = 50, 51, 53, 55, 57, 58, 60
#            bar  1     2     3     4     5     6     7      8     | 9     10    11    12    13    14    15     16
ROOT = [D, D, Bb - 12, Bb - 12, D, D, Eb, Eb,  D, D, Bb - 12, Bb - 12, G - 12, G - 12, A - 12, A - 12,
        D, Eb, Bb - 12, G - 12, D, Eb, G - 12, A - 12,  D, D, F, F, G, G, A - 12, A - 12]
THIRD = {D: 3, Bb - 12: 4, Eb: 4, G - 12: 3, A - 12: 4, F: 4, G: 3}
ACCENT = [0, 3, 6, 10, 13]                         # 3+3+4+3+3
at = lambda bar, step=0.0: int(bar * BAR + step * S16)
SECTION = lambda b: "ABCE"[b // 8]
def chord(b): r = ROOT[b]; return r, r + THIRD[r], r + 7
HORN = [(16, 0, 62, 10), (16, 10, 64, 2), (16, 12, 65, 4), (17, 0, 67, 12), (17, 12, 65, 4), (18, 0, 62, 8), (18, 8, 65, 8), (19, 0, 58, 12), (19, 12, 60, 4),
        (20, 0, 69, 10), (20, 10, 67, 2), (20, 12, 65, 4), (21, 0, 70, 10), (21, 10, 67, 6), (22, 0, 62, 8), (22, 8, 67, 8), (23, 0, 69, 8), (23, 8, 73, 8)]
FAR = [(4, 0, 62, 12), (4, 12, 63, 4), (5, 0, 62, 14), (14, 0, 57, 8), (14, 8, 62, 8), (15, 0, 61, 14), (24, 0, 62, 10), (24, 10, 64, 2), (24, 12, 65, 4), (25, 0, 57, 16)]

def ostinato(b):
    """16 steps: (midi offset table) low strings; accents climb, the rest hammers the root."""
    r, t, f = chord(b); up = [r, f, r + 12, t + 12 if b % 2 else f, r + 12 if b % 4 != 3 else r + 13]; line = [r] * 16
    for i, s in enumerate(ACCENT): line[s] = up[i]
    if b % 2: line[14], line[15] = f, r + 10 if THIRD[r] == 3 else r + 11
    return line

# ---------------------------------------------------------------- synthesis
@functools.lru_cache(None)
def saw(midi, dur, open_, detune=7.0, voices=3, res=0.0, seed=0):
    """Detuned saws, additive: every partial follows a closing 24 dB filter, so nothing aliases."""
    n = int(dur * SR); t = np.arange(n) / SR; r = RNG("saw", midi, seed); y = np.zeros((n, 2)); cut_ = 90 + (open_ - 90) * np.exp(-t / (dur * 0.32))
    for v in range(voices):
        f = 440 * 2 ** ((midi - 69) / 12 + (v - (voices - 1) / 2) * detune / 1200); ps = r.uniform(0, 2 * math.pi) if v else 0.0; q = (v - (voices - 1) / 2) / max(1, voices - 1)
        for k in range(1, int(min(12000, open_ * 5) / f) + 1):
            u = k * f / cut_; a = (1 / k) / (1 + u ** 4) * (1 + res * np.exp(-((u - 1) / 0.18) ** 2)); s = np.sin(2 * math.pi * k * f * t + ps * k) * a; y[:, 0] += s * (1 - q); y[:, 1] += s * (1 + q)
    return fades((y / voices).astype(np.float32), 0.0015, min(0.03, dur / 4))
def subdrop(lo=36.7, hi=95, dur=1.1, fall=0.055):
    t = np.arange(int(dur * SR)) / SR; f = lo + (hi - lo) * np.exp(-t / fall); return stereo(fades((np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * 0.3))).astype(np.float32), 0.001, 0.05))
def riser(seconds, lo=300, hi=7000, seed=1):
    """Noise whose band climbs; built from overlapping frames."""
    n, H = int(seconds * SR), 1024; r = RNG("riser", seed); out = np.zeros((n + 4 * H, 2)); w = np.hanning(4 * H); hz = np.fft.rfftfreq(4 * H, 1 / SR)
    for i in range(0, n, H):
        q = i / n; fc = lo * (hi / lo) ** q; band = np.exp(-(np.log2(np.maximum(hz, 1) / fc) / 0.7) ** 2)
        for c in (0, 1): out[i: i + 4 * H, c] += np.fft.irfft(np.fft.rfft(r.standard_normal(4 * H)) * band) * w * q ** 2.2
    return fades((out[:n] / np.abs(out).max()).astype(np.float32), 0.05, 0.012)

# ---------------------------------------------------------------- buses. Each function fills a dry bus.
def low_drone(b):
    for i in range(0, 32, 4):
        for inst, m, v, p in (("cb_sus", 38, 0.9, 0.1), ("cb_sus", 38, 0.3, -0.15), ("vc_sus", 50, 0.35, 0.3), ("vc_sus", 45, 0.3, -0.25)): note(b, inst, at(i), m, 4.0 * BAR, v, p, att=1.6, rel=2.4, skip=0.25, rng=RNG(inst, i, m, v), tight=0.08, dyn=12)
def low_pads(b):
    for i in range(0, 32, 2):
        r, t, f = chord(i); r2, t2, f2 = chord(i + 1); v = [0.2, 0.3, 0.45, 0.3][i // 8]
        for inst, m, p in (("vc_trem", r + 12 if r < 50 else r, 0.3), ("vla_trem", t + 12 if t < 55 else t, 0.15), ("vla_sus", f + 12 if f < 60 else f, -0.1), ("vln_trem", 74 if i % 8 < 4 else 75 if ROOT[i] == Eb else 74, -0.4)):
            note(b, inst, at(i), m, 1.85 * BAR, v, p, att=1.1, rel=1.5, skip=0.2, tight=0.05, dyn=10, curve=[0.45, 0.8, 1, 0.75])
def low_pulse(b):
    for i in range(32):
        for s in range(0, 16, 2):                    # muted synth eighths that breathe over four bars
            q = 0.5 + 0.5 * math.sin((i * 16 + s) / 64 * 2 * math.pi - 1.2); b.add(saw(38, 0.21, round(170 + 330 * q, -1), 9.0, 3) * db(-10 - (0 if s % 8 == 0 else 5)), at(i, s))
def low_heart(b):
    for i in range(32):
        drum(b, "muted", at(i, 0), 0.62, -3); drum(b, "muted", at(i, 3), 0.45, -3)
        if i % 2: drum(b, "muted", at(i, 10), 0.5, -2)
        if i % 4 == 3: drum(b, "toml", at(i, 13), 0.3, -4, 0.3); drum(b, "toml", at(i, 14), 0.36, -4, 0.3)
def low_tick(b):
    for i in range(32):
        for s in range(16):
            if s in (2, 6, 10, 14): drum(b, "side", at(i, s), 0.62 if s in (6, 14) else 0.45, 5, 0.45 if s % 4 else -0.45, length=0.09)
            elif i % 4 >= 2 and s in (5, 13): drum(b, "side", at(i, s), 0.3, 7, -0.5, length=0.07)
        if i % 2: drum(b, "framemute", at(i, 11), 0.4, 3, -0.4); drum(b, "framemute", at(i, 15), 0.3, 3, 0.5)
def low_air(b):
    for j, (bar, inst, v, tune, p) in enumerate([(1, "bow", 0.9, -5, -0.6), (6, "scrape", 0.9, -7, 0.6), (9, "rub", 0.9, -3, 0.2), (12, "bow", 0.9, -8, 0.5), (18, "bow", 0.9, -5, 0.6), (21, "rub", 0.9, -5, -0.4), (26, "scrape", 0.9, -9, -0.6), (29, "bow", 0.9, -7, 0.3)]): drum(b, inst, at(bar, 4), v, tune, p, 1.0)
def low_horn(b):
    for bar, s, m, l in FAR:
        for q, (sh, p) in enumerate(((0, -0.35), (2, -0.1))): note(b, "hn_sus", at(bar, s), m, l * S16, 0.4, p, att=0.12, rel=0.35, shift=sh, tight=0.015, dyn=8, curve=[0.5, 1, 0.9, 0.6])

def mid_strings(b):
    for i in range(32):
        line = ostinato(i); half = SECTION(i) == "E" and i < 28
        for s, m in enumerate(line):
            ac = s in ACCENT; g = RNG("ost", i, s); v = (0.95 if ac else 0.62 + 0.08 * (s % 2 == 0)) + g.uniform(-0.05, 0.04)
            for sh, p in ((0, 0.34), (2, 0.12)): note(b, "vc_spic", at(i, s), m, 0.13 * SR, v, p, shift=sh, rel=0.13, rng=RNG("vc", i, s, sh), dyn=26)
            if not half or ac:
                for sh, p in ((0, -0.12), (-2, 0.05)): note(b, "vla_spic", at(i, s), m + 12, 0.12 * SR, v - 0.04, p, shift=sh, rel=0.12, rng=RNG("va", i, s, sh), dyn=26)
def mid_bass(b):
    for i in range(32):
        r = ROOT[i] - 12
        for s in range(16):
            if s in ACCENT or s % 4 == 0: note(b, "cb_spic", at(i, s), r, 0.22 * SR, 0.95 if s in ACCENT else 0.7, 0.12, 0.5, rel=0.16, dyn=20); note(b, "cb_spic", at(i, s), r + 12, 0.2 * SR, 0.8, -0.1, 0.5, rel=0.14, shift=2, dyn=20)
def mid_synth(b):
    for i in range(32):
        r = ROOT[i] - 12; r = r + 12 if r < 34 else r; q = 0.5 + 0.5 * math.sin(i / 8 * 2 * math.pi - math.pi / 2)
        for s in range(16):
            ac = s in ACCENT; o = round((1500 if ac else 420) * (0.75 + 0.6 * q), -2); b.add(saw(r, 0.15 if not ac else 0.24, max(300, o), 11.0, 3, 0.9) * db(-9 if ac else -15), at(i, s)); 
            if ac: b.add(saw(r + 12, 0.2, max(300, o), 14.0, 3, 0.6) * db(-15), at(i, s))
def mid_drums(b):
    for i in range(32):
        sec = SECTION(i); half = sec == "E" and i < 28; fill = i % 8 == 7
        for s, v in ((0, 0.8), (6, 0.62), (10, 0.7)): drum(b, "frame", at(i, s), v, -4, 0.1)
        for s, v in ((3, 0.5), (13, 0.55), (15, 0.35)): drum(b, "toml", at(i, s), v, -2, -0.35)
        if not half:
            for s, v in ((4, 0.55), (12, 0.6)): drum(b, "tenor", at(i, s), v, -3, 0.35)
            for s in (7, 9) if i % 2 else (9,): drum(b, "tomh", at(i, s), 0.4, -2, 0.45)
        if fill:
            for k, s in enumerate((8, 9, 10, 11, 12, 13, 14, 15)): drum(b, "toml" if k % 3 else "frame", at(i, s), 0.45 + 0.06 * k, -1 - k * 0.3, -0.5 + k * 0.14)
def mid_tops(b):
    for i in range(32):
        for s in range(16):
            drum(b, "shaker", at(i, s), (0.75 if s % 4 == 2 else 0.5 if s % 2 == 0 else 0.35), 1, 0.4, tight=0.003, length=0.12)
            if s in (2, 6, 10, 14) or (i % 2 and s in (11, 15)): drum(b, "hat", at(i, s), 0.6 if s % 4 == 2 else 0.35, -3, -0.4, length=0.16)
        for s, v in ((4, 0.7), (12, 0.75)): drum(b, "side", at(i, s), v, -2, -0.2)

def high_hits(b):
    for i in range(32):
        sec = SECTION(i); half = sec == "E" and i < 28; pat = [(0, 1.0), (6, 0.85), (10, 0.92)] if not half else [(0, 1.0), (10, 0.95)]
        if sec == "C": pat = [(0, 1.0), (3, 0.72), (6, 0.88), (10, 0.95), (13, 0.75)]
        for s, v in pat: drum(b, "bigdrum", at(i, s), v, -1, players=3, spread=0.007); drum(b, "giant", at(i, s), v, -2, players=4, spread=0.009); drum(b, "kick", at(i, s), v, 0)
        if not half:
            for s, v in ((3, 0.5), (8, 0.45), (13, 0.62), (14, 0.45), (15, 0.55)): drum(b, "giantstick", at(i, s), v + (0.1 if sec == "C" else 0), -2, 0.2 if s % 2 else -0.3, players=3, spread=0.008)
        if i % 8 == 7:
            for k, s in enumerate((8, 9, 10, 11, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5)): drum(b, ("tenor", "giantstick", "giant")[k % 3], at(i, s), min(1, 0.6 + 0.035 * k), -2, -0.6 + k * 0.1, players=2)
def high_snare(b):
    for i in range(32):
        sec = SECTION(i); half = sec == "E" and i < 28
        if half: drum(b, "snare", at(i, 8), 1, -2, players=3); drum(b, "rim", at(i, 8), 0.9, -3); continue
        for s in (4, 12): drum(b, "snare", at(i, s), 0.95, -1, players=3, spread=0.006); drum(b, "rim", at(i, s), 0.85, -3); drum(b, "giantrim", at(i, s), 0.7, 0)
        for s, v in ((2, 0.2), (7, 0.32), (9, 0.24), (11, 0.3), (15, 0.42)): drum(b, "snare", at(i, s), v, 0, 0.15, dyn=20)
        if i in (15, 30, 31):
            for k in range(16 if i != 30 else 8): s = k if i != 30 else 8 + k; drum(b, "snare", at(i, s), min(0.95, 0.35 + 0.04 * k), 0, players=2)
def high_metal(b):
    for i in range(32):
        sec = SECTION(i)
        for s, v in ((0, 0.9), (6, 0.6), (13, 0.7)) if sec != "E" else ((0, 0.95), (10, 0.8)): drum(b, "brake", at(i, s), v, -5, 0.4); drum(b, "brake2", at(i, s), v, -7, -0.35)
        if sec in "BC" and i % 2: drum(b, "anvil", at(i, 10), 0.75, -5, -0.5)
def high_cym(b):
    for i in (0, 8, 16, 24, 28): drum(b, "crash", at(i), 0.95, -2, 0.0, 1.0); drum(b, "crash", at(i), 0.6, -5, 0.3, 1.0)
    for i in (4, 12, 20): drum(b, "crash", at(i), 0.7, -1, -0.3, 1.0)
    for i in (0, 16, 24): drum(b, "gong", at(i), 0.7, -4, 0.2, 1.0)
    for i in (8, 16, 24, 32):
        rows = IDX()["swell"][0]; y = sample(rows["path"], rows["start"], rows["end"], rows["rms"], 0.94); top = int(rows["beat"] / 0.94 * SR); k = 2 * BAR; y = y[max(0, top - k): top + SR // 3]; b.add(fades(y, 0.4, 0.25) * db(-5), at(i) - min(k, top) - SR // 12)
        b.add(riser(2 * BAR / SR, seed=i) * db(-15), at(i - 2))
def high_sub(b):
    for i in range(32):
        for s, v in ((0, 0), (10, -4)) if SECTION(i) != "C" else ((0, 0), (6, -5), (10, -3)): b.add(subdrop(440 * 2 ** ((ROOT[i] - 12 - 69) / 12) if ROOT[i] >= 50 else 440 * 2 ** ((ROOT[i] - 69) / 12), 120, 0.75 if s else 0.9) * db(-6 + v), at(i, s))
    for i in (0, 16, 24): b.add(subdrop(30, 140, 3.2, 0.16) * db(-6), at(i))
def high_growl(b):
    for i in range(32):
        r = ROOT[i] - 12
        for s in ACCENT if SECTION(i) != "E" or i >= 28 else (0, 10):
            for m, g in ((r, 0), (r + 7, -5), (r + 12, -4)): note(b, "cb_spic", at(i, s), m, 0.26 * SR, 1.0, 0.0, 0.3, rel=0.1, tight=0.001, dyn=10, rng=RNG("gr", i, s, m)); b.add(saw(m if m > 33 else m + 12, 0.34, 2600, 16.0, 3, 0.5, seed=1) * db(-6 + g), at(i, s))
STAB = {"A": (0, 6), "B": (0, 6, 13), "C": (0, 10), "E": (0, 10)}
def high_stabs(b):
    for i in range(32):
        r, t, f = chord(i); lo = r - 12 if r >= 46 else r
        for s in STAB[SECTION(i)]:
            v = 1.0 if s == 0 else 0.88; L = 0.3 * SR
            for m, p, sh in ((lo, 0.05, 0), (lo + 12, 0.1, 1)): note(b, "tu_stac", at(i, s), max(34, m), L, v, p, 0.4, shift=sh, rel=0.12)
            for m, p, sh in ((lo + 12, 0.45, 0), (lo + 12, 0.2, 2), (lo + 19, 0.35, 0), (lo + 24, 0.55, -1), (lo + 24, 0.3, 2)): note(b, "tb_stac", at(i, s), m, L, v, p, 0.5, shift=sh, rel=0.12)
            for m, p, sh in ((r + 12, -0.5, 0), (t + 12, -0.35, 1), (f + 12 if f < 56 else f, -0.2, -1)): note(b, "hn_stac", at(i, s), m, L, v, p, 0.5, shift=sh, rel=0.14)
            if SECTION(i) in "BC" and s == 0:
                for m, p in ((r + 24 if r < 48 else r + 12, -0.1), (f + 12, 0.05)): note(b, "tp_stac", at(i, s), m, L, 0.85, p, 0.5, rel=0.12)
def high_lowbrass(b):
    for i in range(32):                              # long swells under the hits, two bars in A and E, one bar in B and C
        sec = SECTION(i); span = 1 if sec in "BC" else 2
        if i % span: continue
        r, t, f = chord(i); lo = r - 12 if r >= 46 else r; L = span * BAR * 0.86; up = [0.25, 0.32, 0.5, 0.95, 0.7] if span == 2 else [0.7, 0.55, 0.7, 1.0, 0.8]
        for inst, m, p, sh in (("tu_sus", max(34, lo), 0.05, 0), ("tb_sus", lo + 12, 0.45, 0), ("tb_sus", lo + 12, 0.25, 2), ("tb_sus", lo + 19, 0.38, 0), ("cb_sus", max(28, lo), 0.15, 0)):
            note(b, inst, at(i), m, L, 0.99, p, 0.5, att=0.03, rel=0.3, shift=sh, tight=0.008, dyn=6, curve=up)
            note(b, inst, at(i), m, L, 0.4, p, 0.5, att=0.06, rel=0.3, shift=sh, tight=0.01, dyn=6, curve=[1, 0.9, 0.6, 0.3, 0.3])
def high_theme(b):
    for bar, s, m, l in HORN:
        for sh, p, o in ((0, -0.45, 0), (1, -0.3, 0), (-2, -0.15, 0), (3, -0.55, 0)): note(b, "hn_sus", at(bar, s), m + o, l * S16 * 1.02, 0.95, p, 0.5, att=0.02, rel=0.16, shift=sh, tight=0.01, dyn=6, curve=[0.8, 1, 0.95, 0.9])
        for sh, p in ((0, 0.3), (1, 0.5)): note(b, "tb_sus", at(bar, s), m - 12 if m > 62 else m, l * S16 * 1.02, 0.7, p, 0.5, att=0.02, rel=0.16, shift=sh, tight=0.01, dyn=6)
    for bar, s, m, l in [(8, 0, 62, 28), (10, 0, 65, 28), (12, 0, 67, 28), (14, 0, 69, 16), (15, 0, 73, 15), (28, 0, 67, 28), (30, 0, 69, 16), (31, 0, 73, 8), (31, 8, 76, 8)]:
        for sh, p in ((0, -0.45), (2, -0.25)): note(b, "hn_sus", at(bar, s), m, l * S16, 0.75, p, 0.5, att=0.05, rel=0.3, shift=sh, tight=0.012, dyn=6, curve=[0.35, 0.6, 0.85, 1])
def high_violins(b):
    for i in range(32):
        r, t, f = chord(i); sec = SECTION(i); base = r + 12 if r >= 50 else r + 24
        if sec in "AB" or i >= 28:
            run = [base, f + (base - r), base + 12, f + (base - r)] if sec == "A" else [base + 12, base + THIRD[r] + 12, base + 7, base + 12]
            for s in range(16): v = 0.95 if s in ACCENT else 0.6; [note(b, "vln_spic", at(i, s), run[s % 4] + (12 if s == 13 and sec == "B" else 0), 0.12 * SR, v, p, shift=sh, rel=0.12, rng=RNG("vn", i, s, sh), dyn=24) for sh, p in ((0, -0.45), (2, -0.2))]
        else:
            for m, p in ((base + 12, -0.4), (base + 12 + THIRD[r], -0.15)): note(b, "vln_trem", at(i), m, BAR, 0.9, p, att=0.05, rel=0.25, skip=0.1, dyn=8, curve=[0.6, 0.8, 1]); note(b, "vla_trem", at(i), m - 12, BAR, 0.9, p + 0.3, att=0.05, rel=0.25, skip=0.1, dyn=8, curve=[0.6, 0.8, 1])

# name: (stem, composer, loudness of the finished bus in LUFS, tone, compressor (thr below bus peak, ratio, attack, release), drive dB, sends hall/stage/far)
BUSES = dict(
    drone=("low", low_drone, -29, [("hp", 30), ("peak", 200, -2, 1), ("lp", 2500)], None, 0, dict(hall=-14)),
    pads=("low", low_pads, -30, [("hp", 140), ("peak", 350, -2, 1), ("high", 6000, -3)], None, 0, dict(far=-6)),
    pulse=("low", low_pulse, -31, [("hp", 45), ("lp", 1800)], None, 4, dict(hall=-14)),
    heart=("low", low_heart, -29, [("hp", 32), ("low", 80, 3), ("lp", 3000)], (10, 3, .01, .12), 2, dict(hall=-9)),
    tick=("low", low_tick, -37, [("hp", 500), ("high", 7000, -4)], None, 0, dict(hall=-6)),
    air=("low", low_air, -36, [("hp", 120), ("high", 6000, -5)], (12, 3, .02, .3), 0, dict(far=-2)),
    farhorn=("low", low_horn, -31, [("hp", 150), ("lp", 1900)], None, 0, dict(far=1)),
    ostinato=("mid", mid_strings, -20.5, [("hp", 60), ("peak", 280, -2.5, 0.9), ("peak", 2600, 2.5, 0.8), ("high", 8000, 2)], (12, 3, .012, .09), 3, dict(stage=-10, hall=-14)),
    basses=("mid", mid_bass, -23, [("hp", 34), ("peak", 220, -2, 1), ("peak", 900, 2, 1)], (10, 3, .015, .12), 4, dict(stage=-12, hall=-20)),
    synth=("mid", mid_synth, -22.5, [("hp", 36), ("peak", 300, -2, 1), ("lp", 5500)], (8, 3, .01, .08), 8, dict(hall=-24)),
    drums=("mid", mid_drums, -21, [("hp", 38), ("peak", 400, -4, 0.8), ("peak", 95, 2, 1), ("high", 4000, 3)], (12, 4, .012, .09), 4, dict(stage=-9, hall=-14)),
    tops=("mid", mid_tops, -31, [("hp", 700), ("high", 9000, 1)], (10, 3, .003, .05), 0, dict(stage=-9)),
    hits=("high", high_hits, -16, [("hp", 32), ("low", 75, 2), ("peak", 380, -5, 0.7), ("peak", 3200, 4, 0.8), ("high", 7000, 3)], (12, 4, .018, .14), 6, dict(stage=-7, hall=-11)),
    snare=("high", high_snare, -21, [("hp", 110), ("peak", 200, 2, 1), ("peak", 500, -3, 1), ("high", 5000, 3)], (12, 4, .008, .1), 5, dict(stage=-7, hall=-11)),
    metal=("high", high_metal, -28, [("hp", 180), ("peak", 3500, -2, 1), ("high", 9000, -2)], (10, 3, .003, .1), 3, dict(stage=-8, hall=-8)),
    cymbals=("high", high_cym, -28, [("hp", 260), ("high", 10000, 1)], None, 0, dict(hall=-12)),
    sub=("high", high_sub, -23, [("lp", 130)], None, 2, {}),
    growl=("high", high_growl, -21.5, [("hp", 45), ("peak", 700, 3, 0.8), ("lp", 4800)], (6, 3, .01, .1), 0, dict(stage=-13)),
    stabs=("high", high_stabs, -19, [("hp", 50), ("peak", 320, -2, 1), ("peak", 2200, 2, 0.8), ("high", 6000, 3)], (12, 3, .015, .15), 4, dict(stage=-11, hall=-8)),
    lowbrass=("high", high_lowbrass, -20, [("hp", 45), ("peak", 260, -2.5, 1), ("peak", 1800, 2, 0.8)], (10, 2.5, .03, .2), 5, dict(hall=-9)),
    theme=("high", high_theme, -19.5, [("hp", 110), ("peak", 420, -1.5, 1), ("peak", 1500, 2, 0.8), ("high", 5000, 3)], (12, 2.5, .03, .2), 3, dict(hall=-7)),
    violins=("high", high_violins, -23.5, [("hp", 190), ("peak", 3000, 2, 0.8), ("high", 9000, 2)], (12, 3, .015, .1), 2, dict(stage=-12, hall=-10)))

def bus(names):
    import time
    CACHE.mkdir(parents=True, exist_ok=True)
    for name in names or [n for n in BUSES if not (CACHE / f"{n}.npy").exists()]:
        t = time.time(); b = Bus(name)
        BUSES[name][1](b); assert np.isfinite(b.x).all(); np.save(CACHE / f"{name}.npy", b.x); print(f"{name:9s} {b.n:5d} notes  {loudness(b.x, None):6.1f} LUFS  {time.time() - t:4.0f} s", flush=True)

# ---------------------------------------------------------------- mix
SIDE = dict(lowbrass=("hits", 3.5), growl=("hits", 3.0), theme=("hits", 1.5), stabs=("hits", 1.5), violins=("hits", 1.5), sub=("hits", 0.0), synth=("drums", 3.0), basses=("drums", 2.5), ostinato=("drums", 1.0))
STEMS = dict(low=("low", -27.0, -8.0), mid=("mid", -20.0, -5.0), high=("high", -17.0, -2.5))     # file, LUFS, ceiling

def strip(name):
    """One finished dry channel at its target loudness."""
    stem, _, target, tone, cp, dr, _ = BUSES[name]; x = np.load(CACHE / f"{name}.npy"); x = x / np.abs(x).max()
    if name == "growl": x = drive(eq(x, ("hp", 60), ("peak", 800, 6, 0.7)), 26, 0.12); x = eq(x, ("hp", 40))
    x = eq(x, *tone); x = x / np.abs(x).max()
    if cp: x, red = comp(x, -cp[0], cp[1], cp[2], cp[3])
    else: red = 0
    x = x / np.abs(x).max()
    if dr: x = drive(x, dr)
    lu = loudness(x, None); print(f"  {name:9s} compressor {red:4.1f} dB, crest {20 * math.log10(np.abs(x).max()) - lu:5.1f}, gain {target - lu:5.1f}", flush=True); return (x * db(target - lu)).astype(np.float32)

def make_stem(stem):
    dry = {n: strip(n) for n, v in BUSES.items() if v[0] == stem}; sends = {}; out = np.zeros((N, 2), np.float32)
    for n, x in dry.items():
        if n in SIDE and SIDE[n][1]:
            k = dry[SIDE[n][0]]; th = 20 * math.log10(np.abs(k).max()) - 9; g, red = comp(x, th, 1 + SIDE[n][1] / 3, 0.006, 0.12, key=k); x = g
        out += x
        for kind, v in BUSES[n][6].items(): sends[kind] = sends.get(kind, 0) + x * db(v)
    for kind, s in sends.items(): out += reverb(s, kind)
    return mono_low(out)

def finish(x, target, ceiling):
    x = x * db(target - loudness(x, None)); x, red = comp(x, 20 * math.log10(np.abs(x).max()) - 9, 2, 0.03, 0.25)
    for _ in range(3): x, lim = limit_loop(x * db(target - loudness(x, None)), ceiling)
    print(f"  glue {red:.1f} dB, limiter {lim:.1f} dB, {loudness(x, None):.1f} LUFS, peak {peak_db(x):.1f}"); return x

def mix_all(only=None):
    done = {}
    for stem, (file, target, ceiling) in STEMS.items():
        if not only or stem in only: print(stem); done[stem] = finish(make_stem(stem), target, ceiling); np.save(CACHE / f"stem_{stem}.npy", done[stem])
    write()

def write():
    entries = []
    for stem, (file, target, ceiling) in STEMS.items():
        x = np.load(CACHE / f"stem_{stem}.npy"); y = np.concatenate([x[-ROLL:], x, x[:ROLL]]); y = fades(y, 0.03, 0.03)       # both rolls lie outside the loop points
        rel = save(f"music_combat/{file}.ogg", y, None, 6, fade=False); entries.append(dict(name=file, files=[rel], intensity=dict(low=[0, 0.05], mid=[0.2, 0.5], high=[0.55, 0.85])[stem]))
    # Phones: decoded stems would take 79 MB, one mono loop takes 13. parts/music_combat.js puts it in the place of the stems.
    m = mono(sum(np.load(CACHE / f"stem_{s}.npy") * g for s, g in (("low", 1), ("mid", .9), ("high", .35)))); m = m * db(-20 - loudness(m, None)); m = mono(limit_loop(stereo(m), -3.0)[0]); small = save("music_combat/mobil.ogg", fades(np.concatenate([m[-ROLL:], m, m[:ROLL]]), 0.03, 0.03), None, 3, fade=False)
    Part("music_combat").sound("music.combat.mobil", bus="music", load="lazy", gain=-1, loopStart=ROLL / SR, loopEnd=(ROLL + N) / SR, stems=[dict(name="mobil", files=[small], intensity=[-0.6, 0.6])]).sound("music.combat", bus="music", load="lazy", gain=0, loopStart=ROLL / SR, loopEnd=(ROLL + N) / SR, stems=entries).write()

def report():
    S = {s: load(OUT / f"music_combat/{STEMS[s][0]}.ogg") for s in STEMS}; L = {len(x) for x in S.values()}; print("lengths", L, "expected", N + 2 * ROLL)
    for s, x in S.items():       # the decoded file must run through the loop point like the original
        a, b = x[ROLL + N - 480: ROLL + N], x[ROLL - 480: ROLL]; print(f"{s:5s} loop point: difference to the pre-roll {20 * math.log10(np.abs(a - b).max() + 1e-9):.0f} dB, step {np.abs(x[ROLL + N - 1] - x[ROLL]).max():.4f}, usual step {np.percentile(np.abs(np.diff(x, axis=0)), 99):.4f}")
    B = [31.5 * 2 ** i for i in range(10)]
    for combo in (["low"], ["low", "mid"], ["low", "mid", "high"]):
        x = sum(S[c][ROLL: ROLL + N] for c in combo); f, p = signal.welch(mono(x), SR, nperseg=16384); lv = [10 * math.log10(p[(f > c / 1.41) & (f < c * 1.41)].sum() + 1e-15) for c in B]
        side, mid = (x[:, 0] - x[:, 1]) / 2, mono(x); bars = [loudness(x[i * 4 * BAR: (i + 1) * 4 * BAR], None) for i in range(8)]
        print(f"{'+'.join(combo):13s} {loudness(x, None):6.1f} LUFS peak {peak_db(x):5.1f}  side/mid {10 * math.log10((side ** 2).mean() / (mid ** 2).mean()):5.1f} dB | octaves 31..16k " + " ".join(f"{v - max(lv):4.0f}" for v in lv) + " | 4-bar LUFS " + " ".join(f"{v:.0f}" for v in bars))

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["fetch"]: fetch()
    elif a[:1] == ["index"]: index()
    elif a[:1] == ["bus"]: bus(a[1:])
    elif a[:1] == ["mix"]: mix_all(a[1:])
    elif a[:1] == ["report"]: report()
    else: print(__doc__)
