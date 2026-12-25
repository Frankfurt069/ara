"""Audio tool box for ARA. Import it from your own tools/audio/<name>.py, or use the commands:

  PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
  $PY tools/audio/build.py merge              all public/audio/<part>.json -> manifest.json
  $PY tools/audio/build.py check [part]       files, sample rate, peak, loudness, clicks, loop seams
  $PY tools/audio/build.py look out.png a.ogg b.wav ...   waveform and spectrogram, to judge a sound by eye

Signals are float32 numpy arrays, shape (n,) mono or (n, 2) stereo, always 48 kHz. Every function returns a new array.
"""
import json, math, os, subprocess, sys
from pathlib import Path
import numpy as np
from scipy import signal

SR = 48000
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "audio"
RAW = Path("/tmp/claude-0/s/922367658858/scratchpad/repos")
FIREARMS = RAW / "petroulacl__fps-asset-kit/sfx/firearm_sfx/Prepared SFX Library"
LIBRARY = RAW / "Robj1925__free-sfx-library/sounds"

# Target loudness in LUFS (K-weighted, loudest 100 ms for one-shots, whole file for beds and music). Peaks stay under PEAK.
PEAK = -1.0
TARGET = dict(shot=-11.0, shot_far=-16.0, tail=-20.0, explosion=-10.0, impact=-16.0, whiz=-16.0, casing=-24.0, mechanic=-18.0,
              step=-22.0, land=-18.0, cloth=-28.0, voice=-17.0, ui=-20.0, ui_big=-16.0, ambience=-26.0, ambience_event=-22.0, music=-18.0)
INTEGRATED = {"ambience", "music"}

# ---------- files ----------
def load(path, mono=False, start=0.0, length=None):
    """Any format ffmpeg reads, resampled to 48 kHz float."""
    ch = 1 if mono else int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True).stdout.split()[0].strip(","))
    ch = min(ch, 2)
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-ss", str(start)] + (["-t", str(length)] if length else []) + ["-i", str(path), "-vn", "-ac", str(ch), "-af", f"aresample={SR}:resampler=soxr" if _soxr() else f"aresample={SR}", "-f", "f32le", "-"]
    x = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).copy()
    return x if ch == 1 else x.reshape(-1, 2)

_has_soxr = None
def _soxr():
    global _has_soxr
    if _has_soxr is None:
        _has_soxr = "--enable-libsoxr" in subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout
    return _has_soxr

def save(rel, x, kind=None, quality=6, fade=True):
    """Write public/audio/<rel> as OGG Vorbis. kind = a TARGET name levels it first. Returns rel for the manifest.
    fade=False for loops: their ends must meet, not go to zero."""
    if kind: x = level(x, kind)
    if fade: x = fades(x, 0.0005, min(0.02, len(x) / SR / 4))
    if not np.isfinite(x).all(): raise ValueError(f"{rel}: not a finite signal")
    path = OUT / rel; path.parent.mkdir(parents=True, exist_ok=True)
    y = np.clip(x, -1, 1).astype(np.float32); ch = 1 if y.ndim == 1 else 2
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-", "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", str(quality), str(path)], input=y.tobytes(), check=True)
    if path.stat().st_size > 50e6: raise ValueError(f"{rel}: over 50 MB")
    return rel

# ---------- shape ----------
def mono(x): return x if x.ndim == 1 else x.mean(axis=1)
def stereo(x, width=0.0):
    """Mono to stereo; width 0..1 adds a decorrelated side signal."""
    if x.ndim == 2: return x
    if not width: return np.stack([x, x], 1)
    s = signal.lfilter([-0.6, 0, 1], [1, 0, -0.6], np.concatenate([np.zeros(211, np.float32), x])[: len(x)]) * width * 0.5
    return np.stack([x + s, x - s], 1).astype(np.float32)
def _env(x, e): return x * (e if x.ndim == 1 else e[:, None])
def pad(x, n):
    n = int(n); return x[:n] if len(x) >= n else np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:], np.float32)])
def silence(seconds, ch=1): return np.zeros(int(seconds * SR) if ch == 1 else (int(seconds * SR), ch), np.float32)
def fades(x, fin, fout):
    e = np.ones(len(x), np.float32); a, b = max(1, int(fin * SR)), max(1, int(fout * SR))
    e[:a] *= np.sin(np.linspace(0, math.pi / 2, a)) ** 2; e[-b:] *= np.cos(np.linspace(0, math.pi / 2, b)) ** 2
    return _env(x, e).astype(np.float32)
def decay(x, seconds, start=0.0):
    """Exponential fall, -60 dB after `seconds`, beginning at `start`."""
    t = np.maximum(0, np.arange(len(x)) / SR - start); return _env(x, (10 ** (-3 * t / seconds)).astype(np.float32))
def cut(x, start, length): return x[int(start * SR): int((start + length) * SR)].copy()
def trim(x, threshold=-40, pre=0.001):
    """Start right before the first sample louder than threshold dB below the peak, so there is no delay in the game."""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1); i = np.argmax(m > m.max() * 10 ** (threshold / 20)); return x[max(0, i - int(pre * SR)):].copy()
def onsets(x, gap=0.08, threshold=-14):
    """Times in s of the hits in a recording, for bursts and step sequences."""
    m = np.abs(mono(x)); e = np.sqrt(signal.oaconvolve(m ** 2, np.ones(96) / 96)[: len(m)].clip(0)); lim = e.max() * 10 ** (threshold / 20)
    out, last = [], -1e9
    rise = np.flatnonzero((e[96:] > lim) & (e[96:] > 3 * e[:-96] + 1e-9)) + 48
    for i in rise:
        if i - last > gap * SR: out.append(i / SR); last = i
        elif i - last < 200: last = max(last, i - 200)
    return out

# ---------- tone ----------
def _sos(x, sos): return signal.sosfilt(sos, x, axis=0).astype(np.float32)
def highpass(x, hz, order=2): return _sos(x, signal.butter(order, hz, "high", fs=SR, output="sos"))
def lowpass(x, hz, order=2): return _sos(x, signal.butter(order, min(hz, SR * 0.49), "low", fs=SR, output="sos"))
def bandpass(x, lo, hi, order=2): return _sos(x, signal.butter(order, [lo, hi], "band", fs=SR, output="sos"))
def peak(x, hz, gain, q=1.0):
    a, w = 10 ** (gain / 40), 2 * math.pi * hz / SR; al = math.sin(w) / (2 * q); c = -2 * math.cos(w)
    b0, a0 = 1 + al * a, 1 + al / a; return _sos(x, np.array([[b0 / a0, c / a0, (1 - al * a) / a0, 1, c / a0, (1 - al / a) / a0]]))
def pitch(x, factor):
    """Tape-style: 0.8 = lower and longer."""
    from fractions import Fraction
    f = Fraction(1 / factor).limit_denominator(400); return signal.resample_poly(x, f.numerator, f.denominator, axis=0).astype(np.float32)
def saturate(x, drive_db):
    """Soft clipping, adds density. The level stays about the same."""
    g = 10 ** (drive_db / 20); return (np.tanh(x * g) / math.tanh(g)).astype(np.float32)
def noise(seconds, colour=0.0, seed=0):
    """colour 0 white, 1 pink, 2 brown. Same seed, same noise."""
    n = int(seconds * SR); r = np.random.default_rng(seed); f = np.fft.rfft(r.standard_normal(n)); k = np.arange(len(f)); k[0] = 1
    y = np.fft.irfft(f / k ** (colour / 2), n); return (y / np.abs(y).max()).astype(np.float32)
def convolve(x, ir, wet=1.0):
    y = signal.oaconvolve(stereo(x) if ir.ndim == 2 else x, ir if x.ndim == 1 and ir.ndim == 1 else stereo(ir), axes=0).astype(np.float32); return y * wet
def limit(x, ceiling=PEAK, release=0.05):
    """Look-ahead limiter on 4x oversampled peaks."""
    c = 10 ** (ceiling / 20); m = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1)
    up = np.abs(signal.resample_poly(x, 4, 1, axis=0)); up = up if up.ndim == 1 else up.max(axis=1); m = np.maximum(m, up[: len(m) * 4].reshape(-1, 4).max(axis=1))
    if m.max() <= c: return x.copy()
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    need = np.minimum(1, c / np.maximum(m, 1e-9)); L = int(0.002 * SR); g = minimum_filter1d(need, 2 * L + 1)
    k = math.exp(-1 / (release * SR)); hot = np.flatnonzero(g < 1); out = g.copy(); e = 1.0
    for i in range(hot[0], len(g)):  # a plain loop is fine for one-shots
        e = min(g[i], 1 - (1 - e) * k); out[i] = e
    return _env(x, uniform_filter1d(out, L).astype(np.float32)).astype(np.float32)

# ---------- level ----------
_K = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, 0.73248077421585], [1, -2, 1, 1, -1.99004745483398, 0.99007225036621]])
def loudness(x, window=0.1):
    """K-weighted LUFS. window in s = loudest stretch; None = whole file with BS.1770 gating."""
    y = signal.sosfilt(_K, x.astype(np.float64), axis=0) ** 2; p = y if y.ndim == 1 else y.sum(axis=1)
    if window:
        w = int(window * SR); p = np.concatenate([p, np.zeros(max(0, w - len(p)))]); c = np.cumsum(np.concatenate([[0], p])); return -0.691 + 10 * math.log10(max(1e-12, ((c[w:] - c[:-w]) / w).max()))
    w, h = int(0.4 * SR), int(0.1 * SR)
    if len(p) < w: return loudness(x, len(p) / SR)
    c = np.cumsum(np.concatenate([[0], p])); i = np.arange(0, len(p) - w + 1, h); z = (c[i + w] - c[i]) / w; L = lambda v: -0.691 + 10 * np.log10(np.maximum(v, 1e-12))
    z = z[L(z) > -70]
    if not len(z): return -120.0
    z = z[L(z) > L(z.mean()) - 10]; return float(L(z.mean()))
def peak_db(x): return 20 * math.log10(max(1e-9, float(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max())))
def level(x, kind):
    """Bring a sound to TARGET[kind]; peaks that go over are limited, in rounds, because limiting lowers loudness."""
    w = None if kind in INTEGRATED else 0.1
    for _ in range(3): x = limit(x * 10 ** ((TARGET[kind] - loudness(x, w)) / 20))
    short = TARGET[kind] - loudness(x, w)
    if short > 1.5: print(f"note: {short:.1f} dB under the {kind} target; peaks are at the ceiling. Use saturate() or a denser layer first.")
    return x.astype(np.float32)
def mix(*tracks):
    """mix((signal, gain_db, start_s), ...) -> one signal, stereo if any part is."""
    ch = 2 if any(t[0].ndim == 2 for t in tracks) else 1; n = max(len(t[0]) + int((t[2] if len(t) > 2 else 0) * SR) for t in tracks); out = silence(0, ch); out = np.zeros(n if ch == 1 else (n, 2), np.float32)
    for t in tracks: x = t[0] if ch == 1 else stereo(t[0]); i = int((t[2] if len(t) > 2 else 0) * SR); out[i: i + len(x)] += x * 10 ** ((t[1] if len(t) > 1 else 0) / 20)
    return out
def loop(x, cross=1.0):
    """Seamless loop: the end is cross-faded into the start. Result is `cross` seconds shorter. Save it with fade=False."""
    n = int(cross * SR); t = np.linspace(0, math.pi / 2, n, dtype=np.float32); y = x[:-n].copy(); y[:n] = _env(x[:n], np.sin(t)) + _env(x[-n:], np.cos(t)); return y

# ---------- manifest ----------
class Part:
    """p = Part('rifle'); p.sound('falk7.fire', bus='own', layers=[...]); p.write()"""
    def __init__(self, name): self.name, self.sounds, self.impulses = name, {}, {}
    def sound(self, id, **entry): self.sounds[id] = entry; return self
    def impulse(self, zone, file, gain=0): self.impulses[zone] = dict(file=file, gain=gain); return self
    def write(self):
        d = dict(part=self.name, sounds=self.sounds)
        if self.impulses: d["impulses"] = self.impulses
        OUT.mkdir(parents=True, exist_ok=True); (OUT / f"{self.name}.json").write_text(json.dumps(d, indent=1) + "\n"); print(f"{self.name}: {len(self.sounds)} sounds"); return self

def parts():
    out = {}
    for f in sorted(OUT.glob("*.json")):
        if f.name == "manifest.json": continue
        try: out[f.stem] = json.loads(f.read_text())
        except ValueError as e: print(f"SKIPPED {f.name}: {e}")
    return out
def files_of(entry): return [f for l in (entry.get("layers") or entry.get("stems") or [entry]) for f in l.get("files", [])]

def merge():
    m = dict(version=1, parts=[], sounds={}, impulses={})
    for name, p in parts().items():
        m["parts"].append(name); m["impulses"].update(p.get("impulses", {}))
        for id, e in p.get("sounds", {}).items():
            if id in m["sounds"]: print(f"DOUBLE id {id} in {name}")
            m["sounds"][id] = e
    tmp = OUT / "manifest.json.tmp"; tmp.write_text(json.dumps(m, separators=(",", ":")) + "\n"); os.replace(tmp, OUT / "manifest.json"); print(f"manifest.json: {len(m['sounds'])} sounds from {len(m['parts'])} parts")

def check(only=None):
    bad = 0; size = 0; seconds = 0
    for name, p in parts().items():
        if only and name != only: continue
        for id, e in p.get("sounds", {}).items():
            loops = e.get("loop") or "stems" in e or e.get("bus") == "music"; got = []
            for f in files_of(e):
                path = OUT / f; notes = []
                if not path.exists(): print(f"MISSING {id}: {f}"); bad += 1; continue
                sr = int(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=sample_rate", "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.split()[0].strip(",") or 0)
                x = load(path); size += path.stat().st_size; seconds += x.size / SR; m = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1); lu = loudness(x, None if e.get("bus") in ("music", "ambience") and len(x) > SR * 4 else 0.1); got.append(lu)
                if sr != SR: notes.append(f"{sr} Hz")
                if peak_db(x) > -0.3: notes.append(f"peak {peak_db(x):.1f}")
                if loops: # the step across the seam must look like any other step in the file
                    d = np.abs(np.diff(x, axis=0)); j = np.abs(x[0] - x[-1]).max()
                    if j > 4 * np.percentile(d, 99.5) + 1e-3: notes.append(f"loop seam jumps {j:.3f}")
                else:
                    if m[-48:].max() > 0.01: notes.append("ends loud (click)")
                    if m[0] > 0.02: notes.append("starts with a step (click)")
                    if np.argmax(m > m.max() * 0.05) > 0.03 * SR and e.get("bus") in ("own", "weapons", "ui", "impacts"): notes.append("late start")
                if notes: bad += 1
                print(f"{'!!' if notes else 'ok'} {id:28s} {f:44s} {len(x) / SR:6.2f} s {lu:6.1f} LUFS {peak_db(x):5.1f} dB  {', '.join(notes)}")
            single = "layers" not in e and "stems" not in e
            if single and len(got) > 1 and max(got) - min(got) > 3: print(f"!! {id}: variants differ by {max(got) - min(got):.1f} dB"); bad += 1
    print(f"{size / 1e6:.1f} MB on disk, {seconds * SR * 4 / 1e6:.0f} MB decoded, {bad} problems"); return bad

def look(png, *files):
    """One row per file: waveform and spectrogram."""
    os.makedirs(os.path.dirname(os.path.abspath(png)), exist_ok=True); n = len(files); cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y"]
    for f in files: cmd += ["-i", str(f)]
    g = "".join(f"[{i}:a]aformat=channel_layouts=mono,asplit[a{i}][b{i}];[a{i}]showwavespic=s=700x220:scale=sqrt[w{i}];[b{i}]showspectrumpic=s=700x220:legend=0:scale=log:fscale=log[s{i}];[w{i}]format=rgb24[x{i}];[s{i}]scale=700:220,format=rgb24[y{i}];[x{i}][y{i}]hstack[r{i}];" for i in range(n))
    g += "".join(f"[r{i}]" for i in range(n)) + f"vstack=inputs={n}[o]" if n > 1 else "[r0]null[o]"
    subprocess.run(cmd + ["-filter_complex", g, "-map", "[o]", "-frames:v", "1", str(png)], check=True); print(png)

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["merge"]: merge()
    elif a[:1] == ["check"]: sys.exit(1 if check(*a[1:2]) else 0)
    elif a[:1] == ["look"] and len(a) > 2: look(a[1], *a[2:])
    else: print(__doc__)
