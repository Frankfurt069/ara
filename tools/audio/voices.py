"""Effort, pain, death and breathing: public/audio/voices/ and voices.json.

  $PY tools/audio/voices.py raw      raw vowels from the neural voice into WORK/raw (needs onnxruntime, slow, only when a raw is missing)
  $PY tools/audio/voices.py [name]   render all sounds, or only the ids that contain name, then write the json
  $PY tools/audio/voices.py calls [name]  shape the spoken calls (callouts.py) into finished files, then write the json; needs pyworld
  $PY tools/audio/voices.py cast [name]  draw new takes and let the classifier choose (needs WORK/judge.py), writes voices_takes.json

Nobody was recorded or copied. Kokoro-82M (Apache-2.0) speaks bare vowels with voices that are mixtures of three of its synthetic speakers; from these only the
single pitch cycles are kept. This file places them anew: own melody, own length, a longer or shorter throat, irregular vocal folds (jitter, shimmer, period
doubling) and pressed tone, which is what separates a cry of pain from a spoken vowel. Breath is noise through the same throat, plus CC0 recordings of gasps.
"""
import sys
from build import *

WORK = RAW.parent / "work/audio-voices"
GASPS = WORK / "npm/gse/package/public/sounds"  # npm: game-sound-effects 0.2.6, sounds are CC0
MIX = {  # synthetic speakers and shares; nobody of them is heard alone
    "player": dict(am_michael=1, am_fenrir=1, bm_george=0.4), "a": dict(am_onyx=1, bm_george=1, am_eric=0.5),
    "b": dict(am_puck=1, bm_lewis=1, am_liam=0.5), "c": dict(am_fenrir=1, bm_daniel=1, am_santa=0.4)}
VOWELS = dict(uh=("ˈʌ!", 1), ugh=("ˈʌɡh!", .9), ah=("ˈɑː!", 1), huh=("hˈʌː!", .9), hah=("hˈɑː!", .8), ae=("ˈæː!", .9), ng=("ˈʌŋː!", .8), mm=("hˈʌmː!", .8), er=("ˈɜːh!", .8), nn=("nˈnːŋː!", .7),
              oh=("ˈoːh!", .8), argh=("ˈɑːɹɡh!", .8), long=("ɑːˈɑːɑːɑːh!", .7), aeh=("ˈæːɑːh!", .6), uoh=("ʌˈʊːoːh…", .7), e=("ˈɛːh!", .9))
SPOKEN = dict(player=list(VOWELS), a=["huh", "ah", "ugh", "argh", "long", "er", "oh"], b=["huh", "ae", "ah", "ng", "aeh", "uh", "e"], c=["uh", "hah", "ah", "mm", "long", "argh", "oh"])

def raw():
    import onnxruntime as ort
    vocab = json.loads((WORK / "npm/konnx/kokoro_onnx/config.json").read_text())["vocab"]; o = ort.SessionOptions(); o.intra_op_num_threads = 2; o.log_severity_level = 3
    net = ort.InferenceSession(str(WORK / "npm/kokoro-q8.onnx"), o); (WORK / "raw").mkdir(parents=True, exist_ok=True)
    for who, mixture in MIX.items():
        style = sum(w * np.fromfile(WORK / f"npm/kjs/package/voices/{n}.bin", np.float32).reshape(-1, 256) for n, w in mixture.items()) / sum(mixture.values())
        for name in SPOKEN[who]:
            text, speed = VOWELS[name]
            f = WORK / f"raw/{who}_{name}.npy"
            if f.exists(): continue
            ids = [0] + [vocab[c] for c in text] + [0]
            np.save(f, net.run(None, dict(input_ids=np.array([ids], np.int64), style=style[len(ids) - 2][None].astype(np.float32), speed=np.array([speed], np.float32)))[0][0]); print(f.name, flush=True)

# ---------- throat ----------
_cycles = {}
def cycles(name):
    """Pitch marks of a raw vowel at 48 kHz: (signal, mark positions, period at each mark)."""
    if name in _cycles: return _cycles[name]
    x = signal.resample_poly(np.load(WORK / f"raw/{name}.npy"), 2, 1).astype(np.float32); x = highpass(x, 55); x /= np.abs(x).max()
    b = bandpass(x, 70, 900); env = np.sqrt(signal.oaconvolve(b ** 2, np.ones(1440) / 1440, "same").clip(0)); on = np.flatnonzero(env > 0.12 * env.max()); a, z = on[0], on[-1]
    def period(i, near=None): # autocorrelation around sample i
        w = b[max(0, i - 1200): i + 1200]
        if len(w) < 2000: return near or 340
        w = w * np.hanning(len(w)); c = signal.correlate(w, w, "full", "fft")[len(w) - 1:]; c = c / c[0]; lo, hi = (int(near * 0.8), int(near * 1.25)) if near else (200, 560) # 85 to 240 Hz
        lag = np.arange(len(c)); s = c * (1 - lag / len(c) * 0.3); k = lo + int(np.argmax(s[lo:hi])); return k
    mid = a + int(np.argmax(env[a:z])); T0 = period(mid); sign = 1 if b[mid - 2000: mid + 2000].max() > -b[mid - 2000: mid + 2000].min() else -1; y = b * sign
    first = mid - T0 + int(np.argmax(y[mid - T0: mid + T0])); marks = [(first, T0)]
    for way in (1, -1):
        p, T = first, T0; run = []
        while a < p + way * T < z:
            T = period(p + way * T, T); c = p + way * T; r = T // 5
            if c - r < 0 or c + r >= len(y): break
            p = c - r + int(np.argmax(y[c - r: c + r])); run.append((p, T))
        marks = marks + run if way == 1 else run[::-1] + marks
    marks = [m for m in marks if env[m[0]] > 0.3 * env.max()] # no half-voiced h at the ends, it would be blown up to full level
    _cycles[name] = (x, np.array([m[0] for m in marks]), np.array([m[1] for m in marks])); return _cycles[name]

def curve(points, n):
    """[(time 0..1, value), ...] -> n smooth values."""
    t, v = zip(*points); from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(t, v)(np.linspace(0, 1, n)) if len(t) > 1 else np.full(n, float(v[0]))

def envelope(x, at, size=4096):
    """Smooth spectrum of the raw vowel around sample `at` (cepstral), the shape of the throat."""
    w = pad(x[max(0, at - size // 2):], size) * np.hanning(size); c = np.fft.irfft(np.log(np.abs(np.fft.rfft(w)) + 1e-4)); k = int(0.0028 * SR); c[k: -k] = 0; return np.exp(np.fft.rfft(c).real)

def whisper(src, seconds, frm=0.5, to=0.9, warp=1.0, colour=1.0, seed=0):
    """Breath through the throat of a raw vowel. frm, to: the part of the vowel whose shape is used."""
    x, m, _ = cycles(src); n = int(seconds * SR); size, hop = 4096, 1024; r = np.random.default_rng(seed); src_n = r.standard_normal(n + size * 2); out = np.zeros(n + size * 3, np.float32); f = np.arange(size // 2 + 1) * SR / size
    lift = (np.clip(f / 450, 0.05, 1) ** 1.6) * (1 + (np.clip(f, 0, 3200) / 900) ** 1.1 * colour); air = 1 / (1 + (f / 9500) ** 4)
    count = (n + size) // hop + 1
    for i in range(count):
        q = m[min(len(m) - 1, int(len(m) * (frm + (to - frm) * i / count)))]; e = envelope(x, q); e = np.interp(f / warp, f, e); top = f > 9000; e[top] = np.maximum(e[top], e[np.searchsorted(f, 8500)] * (9000 / f[top]) ** 2)
        s = i * hop; out[s: s + size] += np.fft.irfft(np.fft.rfft(src_n[s: s + size] * np.hanning(size)) * e * lift * air).astype(np.float32) * np.hanning(size)
    y = out[size: size + n]; return (y / (np.sqrt((y ** 2).mean()) * 4 + 1e-9)).astype(np.float32)

def cry(src, seconds, hz, loud, throat=1.0, rough=0.2, doubling=0.0, press=0.5, use=(0.0, 1.0), air=0.12, grit=6, seed=0):
    """One vocal sound built from the pitch cycles of a raw vowel.
    hz, loud: curves [(0..1, value)]; throat < 1 longer (bigger man), > 1 opened up as in a shout; rough: jitter and shimmer; doubling: every second beat of the
    folds is weaker, curve or number 0..1; press: how much the tone is pushed; use: part of the vowel; air: breath mixed in; grit: overdrive in dB."""
    x, m, T = cycles(src); r = np.random.default_rng(seed + 77); n = int(seconds * SR); f0, vol = curve(hz, n), curve(loud, n).clip(0); dbl = curve(doubling if isinstance(doubling, list) else [(0, doubling)], n)
    thr = curve(throat if isinstance(throat, list) else [(0, throat)], n); out = np.zeros(n + 6000, np.float32); t, k, drift, body = 0.0, 0, 0.0, len(m) - 1
    tremble = 1 + 0.02 * np.sin(2 * math.pi * (5.5 + r.random()) * np.arange(n) / SR + r.random() * 6) # the hold is never steady
    while t < n:
        i = int(t); drift = 0.7 * drift + 0.3 * r.standard_normal(); hzn = f0[i] * tremble[i] * (1 + rough * 0.06 * drift + rough * 0.035 * r.standard_normal()); step = SR / max(50, hzn)
        at = use[0] + (use[1] - use[0]) * i / n; q = int(np.clip(round(at * body + rough * r.standard_normal()), 0, body)); c, per = m[q], T[q]; h = int(per * 1.05); g = x[max(0, c - h): c + h]
        if len(g) == 2 * h:
            g = g * np.hanning(2 * h); s = thr[i]; ln = int(2 * h / s); g = np.interp(np.arange(ln) * s, np.arange(2 * h), g); amp = vol[i] * (1 + rough * 0.45 * r.standard_normal()) * (1 - dbl[i] * (0.75 if k % 2 else 0)) / (np.sqrt((g ** 2).mean()) * 3 + 0.02) * 0.25
            p = i + (int(step * 0.10 * dbl[i]) if k % 2 else 0); a = p - ln // 2 + 1500; b0 = max(0, -a); out[a + b0: a + ln] += (g[b0:] * amp)[: max(0, len(out) - a - b0)]
        t += step; k += 1
    y = out[1500: 1500 + n + 2000]; y = highpass(y, 70); lo = lowpass(y, 650); y = y + press * (y - lo) * 1.4 + press * 1.6 * bandpass(y, 2100, 4200, 1) # pushed voices lose the hum and gain the "ring" at 3 kHz
    level_ = np.concatenate([vol, np.zeros(2000)]); y = y / np.abs(y).max(); y = saturate(y, grit)
    # Above 11 kHz the raw voice is empty: turbulent air in the rhythm of the voice takes its place.
    pulse = np.sqrt(signal.oaconvolve(y ** 2, np.ones(96) / 96, "same").clip(0)); hiss = noise(len(y) / SR + 0.01, 0, seed + 5)[: len(y)]; hiss = lowpass(highpass(hiss, 6500), 15000, 1); y = y + hiss * pulse * (0.07 + 0.11 * press)
    if air: y = y + pad(whisper(src, seconds + 0.04, *use, warp=float(thr.mean()), seed=seed + 9), len(y)) * level_ * air * (0.5 + 0.5 * pulse / (pulse.max() + 1e-9))
    return y.astype(np.float32)

def blow(src, seconds, shape, warp=1.0, colour=1.0, seed=0, use=(0.4, 0.95)):
    """Breath out (or in) through the same throat; shape = loudness curve."""
    return whisper(src, seconds, *use, warp=warp, colour=colour, seed=seed) * curve(shape, int(seconds * SR)).clip(0).astype(np.float32)

def clean(name, hp=250, cutoff=1.8):
    """CC0 recording with its room noise taken off (spectral gate against its quietest frames)."""
    x = load(GASPS / f"{name}.mp3", mono=True); x = highpass(x, hp, 4); f, t, Z = signal.stft(x, SR, nperseg=2048, noverlap=1536); A = np.abs(Z); floor = np.percentile(A, 12, axis=1, keepdims=True); g = np.clip(1 - (cutoff * floor / (A + 1e-9)) ** 2, 0.02, 1)
    from scipy.ndimage import uniform_filter
    g = uniform_filter(g, (5, 3)); y = signal.istft(Z * g, SR, nperseg=2048, noverlap=1536)[1].astype(np.float32); return y / np.abs(y).max()

# ---------- takes ----------
# A take is one drawn performance. `cast` draws many, a sound classifier (YAMNet, only used as a listener, see WORK/judge.py) rates how much each is heard as groan,
# grunt or gasp instead of speech or a machine, and the best different ones are written to voices_takes.json. Rendering needs only that list, not the judge.
TAKES = Path(__file__).with_name("voices_takes.json")
THROAT = dict(player=1.0, a=0.91, b=1.06, c=0.97)  # body size
PITCH = dict(player=1.0, a=0.84, b=1.14, c=0.95)
def u(r, a, b): return a + (b - a) * r.random()
def join(a, b, at): return mix((a, 0), (b, 0, max(0, at)))
def hiss_in(r, seconds, seed): # air sucked in between the teeth
    n = noise(seconds, 0, seed); return (bandpass(n, 3800, 9500) + 0.5 * bandpass(n, 1500, 2600)) * curve([(0, 0), (.55, 1), (.85, .8), (1, 0)], len(n)).astype(np.float32) * 0.6

def hurt(who, src, seed, heavy=False):
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .36, .62) if heavy else u(r, .17, .34); top = P * (u(r, 215, 320) if heavy else u(r, 165, 250)); peak_ = u(r, .08, .25)
    y = cry(f"{who}_{src}", d, [(0, top * u(r, .6, .85)), (peak_, top), (.6, top * u(r, .72, .92)), (1, top * u(r, .42, .62))], [(0, u(r, .35, .7)), (.07, 1), (.55, u(r, .65, .9)), (.85, .35), (1, 0)], th * u(r, 1.03, 1.14), u(r, .5, 1.1), [(0, u(r, 0, .3)), (.5, u(r, .05, .45)), (1, u(r, .4, .9))], u(r, .6, 1.1), (u(r, 0, .15), u(r, .6, 1)), u(r, .1, .3), u(r, 6, 12), seed)
    out = blow(f"{who}_{src}", u(r, .16, .34), [(0, .3), (.15, 1), (1, 0)], th, seed=seed) * u(r, .25, .6); y = join(y, out, d * u(r, .72, .9))
    return join(y, hiss_in(r, u(r, .22, .32), seed) * u(r, .12, .3), len(y) / SR + u(r, 0, .06)) if heavy and r.random() < .5 else y
def heavy(who, src, seed): return hurt(who, src, seed, True)
def effort(who, src, seed): # short push from a closed throat
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .12, .24); top = P * u(r, 125, 190)
    y = cry(f"{who}_{src}", d, [(0, top * .85), (.3, top), (1, top * u(r, .6, .8))], [(0, .3), (.18, 1), (.6, .6), (1, 0)], th * u(r, .98, 1.08), u(r, .4, .9), [(0, u(r, 0, .3)), (1, u(r, .3, .8))], u(r, .3, .8), (u(r, 0, .2), u(r, .5, .95)), u(r, .3, .7), u(r, 4, 9), seed)
    return join(y, blow(f"{who}_{src}", u(r, .16, .3), [(0, .4), (.2, 1), (1, 0)], th, seed=seed) * u(r, .5, 1.0), d * u(r, .55, .8))
def strike(who, src, seed): # breath first, then voice: a blow with full force
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .2, .32); top = P * u(r, 175, 240)
    y = cry(f"{who}_{src}", d, [(0, top * .8), (.25, top), (1, top * .6)], [(0, .25), (.15, 1), (.5, .7), (1, 0)], th * 1.08, u(r, .6, 1.1), [(0, .15), (1, u(r, .4, .8))], u(r, .7, 1.1), (0, u(r, .5, .9)), u(r, .3, .5), u(r, 7, 12), seed)
    return join(y, blow(f"{who}_{src}", .22, [(0, .5), (.2, 1), (1, 0)], th, seed=seed) * .6, d * .75)
def land(who, src, seed): # the fall pushes the air out
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .1, .18); top = P * u(r, 105, 145)
    y = cry(f"{who}_{src}", d, [(0, top), (1, top * .7)], [(0, .6), (.15, 1), (1, 0)], th, u(r, .5, 1), u(r, .2, .6), u(r, .2, .5), (.1, .8), u(r, .4, .8), u(r, 4, 8), seed)
    return join(y, blow(f"{who}_{src}", u(r, .2, .3), [(0, .5), (.12, 1), (1, 0)], th, seed=seed) * u(r, .8, 1.3), d * .4)
def death(who, src, seed):
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .5, .95); top = P * u(r, 190, 300); end = u(r, 72, 92)
    y = cry(f"{who}_{src}", d, [(0, top * u(r, .65, .85)), (u(r, .1, .22), top), (.55, top * u(r, .6, .8)), (1, end + 10)], [(0, u(r, .4, .8)), (.06, 1), (.5, .75), (.8, .4), (1, .18)], [(0, th * 1.1), (1, th * .98)], u(r, .6, 1.2), [(0, u(r, 0, .3)), (.5, u(r, .15, .5)), (1, .9)], u(r, .6, 1), (u(r, 0, .15), 1), u(r, .15, .3), u(r, 7, 12), seed)
    c = u(r, .22, .5); creak = cry(f"{who}_{src}", c, [(0, end), (1, end * .72)], [(0, .5), (.3, 1), (1, 0)], th * .97, 1.6, .9, .2, (.5, 1), .5, 4, seed + 1) * u(r, .12, .24); y = join(y, creak, d - .06)
    b = u(r, .45, .9); last = blow(f"{who}_{src}", b, [(0, .15), (.2, 1), (.5, .5), (1, 0)], th, .8, seed) * u(r, .25, .45)
    if r.random() < .45: n = len(last); bub = lowpass(noise(b + .01, 0, seed + 3)[:n], 26, 2); last = last * (0.35 + 2.2 * np.abs(bub / np.abs(bub).max())).astype(np.float32) # wet throat
    return join(y, last, d + c * u(r, .3, .7))
def choke(who, src, seed): # cut off: a closed throat and what air is left
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .07, .13); top = P * u(r, 130, 200)
    y = cry(f"{who}_{src}", d, [(0, top), (1, top * .6)], [(0, .8), (.2, 1), (1, .1)], th, 1.2, .5, .6, (0, .5), .3, 8, seed)
    return join(y, blow(f"{who}_{src}", u(r, .3, .55), [(0, .2), (.15, 1), (.4, .4), (1, 0)], th, .8, seed) * u(r, .4, .8), d * u(r, .8, 1.6))
def sigh(who, src, seed): # the pain lets go
    r = np.random.default_rng(seed); P, th = PITCH[who], THROAT[who]; d = u(r, .6, .95); i = u(r, .35, .5); top = P * u(r, 95, 125)
    y = blow(f"{who}_e", i, [(0, 0), (.6, 1), (.9, .5), (1, 0)], th * 1.12, 1.7, seed) * .45; o = blow(f"{who}_{src}", d, [(0, 0), (.12, 1), (.5, .45), (1, 0)], th, 1, seed + 1)
    v = cry(f"{who}_{src}", d * .5, [(0, top), (1, top * .75)], [(0, 0), (.3, 1), (1, 0)], th, .5, .3, 0, (.2, .8), .6, 2, seed) * u(r, .08, .2); return mix((y, 0), (o, 0, i + .08), (v, 0, i + .1))
def pant(who, src, seed): # two or three breaths after a long run
    r = np.random.default_rng(seed); th = THROAT[who]; y = silence(.01); t = 0
    for k in range(3):
        o, i = u(r, .28, .38), u(r, .26, .34); g = 1 - .22 * k
        y = join(y, blow(f"{who}_{src}", o, [(0, 0), (.14, 1), (.5, .5), (1, 0)], th, 1, seed + k) * g, t); t += o + u(r, .02, .06); y = join(y, blow(f"{who}_e", i, [(0, 0), (.55, 1), (.85, .6), (1, 0)], th * 1.12, 1.7, seed + 9 + k) * .4 * g, t); t += i + u(r, .05, .12)
    return y

KINDS = dict(hurt=hurt, heavy=heavy, effort=effort, strike=strike, land=land, death=death, choke=choke, sigh=sigh, pant=pant)
CLOSED, OPEN = ["ng", "mm", "nn", "er", "ugh", "uh"], ["ah", "argh", "ae", "aeh", "hah", "long", "oh", "uoh"]
CAST = [("player.hurt", "hurt", "player", ["uh", "ugh", "ah", "huh", "er", "ng", "e", "ae", "nn"], 9), ("player.hurt_heavy", "heavy", "player", ["ah", "argh", "ae", "aeh", "oh", "hah"], 6), ("player.effort", "effort", "player", CLOSED + ["huh", "hah"], 8),
        ("player.melee", "strike", "player", ["hah", "huh", "ah", "ae"], 4), ("player.land", "land", "player", ["uh", "mm", "oh", "huh"], 4), ("player.death", "death", "player", ["long", "argh", "aeh", "uoh", "oh"], 5), ("player.recover", "sigh", "player", ["hah", "huh", "uoh"], 3), ("player.pant", "pant", "player", ["hah", "huh"], 3)]
for w in "abc": S = SPOKEN[w]; CAST += [(f"enemy_{w}.hurt", "hurt", w, S, 5), (f"enemy_{w}.hurt_heavy", "heavy", w, S, 3), (f"enemy_{w}.death", "death", w, S, 5), (f"enemy_{w}.effort", "effort", w, S, 3), (f"enemy_{w}.choke", "choke", w, S, 2)]

def cast(only="", draws=20):
    sys.path.insert(0, str(WORK)); os.chdir(WORK); from judge import judge, names
    want = [names.index(n) for n in ("Grunt", "Groan", "Gasp", "Sigh", "Screaming", "Breathing", "Pant", "Wail, moan", "Cough", "Throat clearing", "Wheeze")]; weight = np.array([1.5, 1.5, 1, .8, 1, .8, 1, .7, .15, .3, .3])
    bad = [i for i, n in enumerate(names) if n in ("Speech", "Speech synthesizer", "Conversation", "Narration, monologue")]; odd = [i for i in range(521) if i not in want and i not in bad and names[i] not in ("Silence", "Sound effect", "Inside, small room")]
    done = json.loads(TAKES.read_text()) if TAKES.exists() else {}
    for id, kind, who, sources, count in CAST:
        if only not in id: continue
        pool = []; ready = [s for s in sources if (WORK / f"raw/{who}_{s}.npy").exists()]
        for s in ready:
            for k in range(draws):
                seed = 1000 * k + sum(map(ord, id + s)); x = KINDS[kind](who, s, seed); p = judge(x); pool.append((float((p[want] * weight).sum() - 0.8 * p[bad].max() - 0.7 * p[odd].max()), s, seed))
        pool.sort(reverse=True); limit = max(2, math.ceil(count / max(1, len(ready)))); used, chosen = {}, []
        for v, s, seed in pool:
            if used.get(s, 0) < limit and len(chosen) < count: used[s] = used.get(s, 0) + 1; chosen.append([s, seed, round(v, 2)])
        done[id] = chosen; TAKES.write_text(json.dumps(done, indent=0) + "\n"); print(id, chosen, "median of all", round(sorted(p[0] for p in pool)[len(pool) // 2], 2), flush=True)

def breath_loop():
    """Hurt and out of breath, about 13 s. Real CC0 breaths and the player's own throat in turns, now and then with a faint voice."""
    real = clean("opengameart/breath-3"); r = np.random.default_rng(4); out, t = silence(.01), .25
    parts_ = [(.08, .60, .58, .52), (1.24, .55, 1.78, .50), (2.40, .55, .58, .52)]  # breath out: start, length; breath in: start, length
    for k in range(9):
        a, b, c, d = parts_[k % 3]; p = u(r, .9, 1.02); g = u(r, .8, 1.05); src = ["huh", "hah", "uoh"][k % 3]
        o = fades(pitch(cut(real, a, b), p), .03, .15) * .55 * g; i = fades(pitch(cut(real, c, d), p * 1.05), .08, .1) * .9 * g; lo, li = len(o) / SR, len(i) / SR
        o = mix((o, 0), (blow(f"player_{src}", lo, [(0, 0), (.14, 1), (.5, .5), (1, 0)], 1, 1, 50 + k) * .5 * g, 0)); i = mix((i, 0), (blow("player_e", li, [(0, 0), (.5, 1), (.85, .6), (1, 0)], 1.12, 1.7, 80 + k) * .28 * g, 0))
        if k in (1, 4, 6): v = cry(f"player_{['mm', 'uh', 'er'][k // 3]}", .34, [(0, 118), (.3, 128), (1, 92)], [(0, 0), (.3, 1), (1, 0)], 1, .8, .4, .1, (.1, .8), .5, 3, k); o = mix((o, 0), (v, -13, .05))
        out = join(out, i, t); t += li + u(r, .0, .05); out = join(out, o, t); t += lo + u(r, .16, .34)
    out = pad(out, int((t + .3) * SR)); return loop(highpass(out, 110), .25)

def polish(x, who, kind):
    """Same chain for every voice: even density, a little warmth for the player (heard from inside the head), no rumble."""
    x = trim(x, -34, .002); x = highpass(x, 85 if who == "player" else 110); a = np.abs(x); e = signal.sosfiltfilt(signal.butter(1, 12, "low", fs=SR, output="sos"), a).clip(1e-4); x = x * ((e / e.max()) ** -.22).clip(0, 2.2) # soft compression, brings up the ends
    if who == "player": x = peak(x, 220, 1, .8); x = peak(x, 3000, -1.5, .8)
    x = peak(x.astype(np.float32), 5200, 2, .7); y = np.abs(x); last = np.flatnonzero(y > y.max() * .004)[-1]; return fades(x[: last + 1], .002, .06)

def build(only="", calls=None):
    done = json.loads(TAKES.read_text()); kinds = {id: (kind, who) for id, kind, who, _, _ in CAST}; files = {}
    for id, takes in done.items():
        kind, who = kinds[id]; name = id.replace(".", "_"); files[id] = [f"voices/{name}_{n + 1}.ogg" for n in range(len(takes))]
        if calls is None and only in id:
            for n, (src, seed, _) in enumerate(takes): save(files[id][n], saturate(polish(KINDS[kind](who, src, seed), who, kind), 3), "voice")
            print(id, len(takes), flush=True)
    if calls is None and only in "player.breath": save("voices/player_breath.ogg", level(breath_loop(), "voice"), fade=False)
    p = Part("voices"); own = dict(bus="voice", reverb=.12); f = files; en = dict(bus="voice", near=2.5, far=70, reverb=.45, gainVar=1.5, rate=[.97, 1.03])
    p.sound("voice.player.hurt", **own, gain=-3, gainVar=1, rate=[.97, 1.03], max=1, minGap=.3, files=f["player.hurt"]).sound("voice.player.hurt_heavy", **own, gain=0, gainVar=1, rate=[.97, 1.03], max=1, minGap=.4, files=f["player.hurt_heavy"])
    p.sound("voice.player.effort", **own, gain=-10, gainVar=2, rate=[.96, 1.04], max=1, minGap=.35, files=f["player.effort"]).sound("voice.player.melee", **own, gain=-6, gainVar=1, rate=[.97, 1.03], max=1, files=f["player.melee"])
    p.sound("voice.player.land", **own, gain=-7, gainVar=1, rate=[.96, 1.03], max=1, minGap=.3, files=f["player.land"]).sound("voice.player.death", **own, gain=2, priority=99, max=1, files=f["player.death"])
    p.sound("voice.player.recover", **own, gain=-13, max=1, minGap=6, files=f["player.recover"]).sound("voice.player.pant", **own, gain=-15, gainVar=1, rate=[.95, 1.05], max=1, minGap=3, files=f["player.pant"]).sound("voice.player.breath", **own, gain=-11, loop=True, files=["voices/player_breath.ogg"])
    for what, gain, most in (("hurt", 0, 3), ("hurt_heavy", 2, 3), ("death", 2, 4), ("effort", -1, 2), ("choke", 0, 2)):
        for w in "abc": p.sound(f"voice.enemy.{w}.{what}", **en, gain=gain, max=most, files=f[f"enemy_{w}.{what}"])
        p.sound(f"voice.enemy.{what}", **en, gain=gain, max=most, files=[x for w in "abc" for x in f[f"enemy_{w}.{what}"]])
    calls_into(p, calls)
    p.write()

# ---------- spoken calls ----------
KEYS = RAW.parent / "work/audio-ui/src"  # CC0 switch recordings, see audio-ui.md
def spoken(name): return np.load(WORK.parent / f"night/voices/raw/{name}.npy")
def full(x24): # 24 to 48 kHz; the top octave is empty in the raw voice, breath in the rhythm of the words fills it
    x = signal.resample_poly(x24, 2, 1).astype(np.float32); x = highpass(x / np.abs(x).max(), 95); e = np.sqrt(signal.oaconvolve(highpass(x, 3000) ** 2, np.ones(240) / 240, "same").clip(0)).astype(np.float32)
    return x + highpass(noise(len(x) / SR + .01, 0, 3)[: len(x)], 10500, 3) * e * .5
def even(x, amount=.3):
    a = np.abs(x); e = signal.sosfiltfilt(signal.butter(1, 9, "low", fs=SR, output="sos"), a).clip(1e-4); return (x * ((e / e.max()) ** -amount).clip(0, 2.2)).astype(np.float32)
def ends(x, pre=.004): # no silence in front, no dead air behind
    x = trim(x, -34, pre); e = np.sqrt(signal.oaconvolve(x ** 2, np.ones(480) / 480, "same").clip(0)); return fades(x[: min(len(x), int(np.flatnonzero(e > e.max() * .012)[-1]) + 1200)], .002, .05)
def call(who, kind, name): # shouted across a yard
    from callouts import shout
    calm = kind in ("lost", "inposition", "covering", "kill", "last"); hz = dict(a=205, b=240, c=222, player=192)[who] * (.86 if calm else 1); seed = sum(map(ord, name))
    x = full(shout(spoken(name), hz, 1.25 if calm else 1.45, dict(a=1.05, b=1.08, c=1.06, player=1.05)[who], 7.5 if calm else 10.5, 1.06, seed)); x = ends(saturate(even(x), 9)); x = peak(x, 1800, 2, .8)
    return peak(highpass(x, 130 if who != "player" else 100), 220, 1.5, .8) if who == "player" else highpass(x, 150)
def radio(x, seed=0, lo=330, hi=3600, drive=12, hiss=-31):
    """Through a hand-held set: key click, open carrier, narrow and overdriven speech, then the squelch shuts."""
    r = np.random.default_rng(seed); x = bandpass(even(x, .4), lo, hi, 4); x = saturate(x / np.abs(x).max(), drive); x = bandpass(x, lo, hi, 3); x = peak(x / np.abs(x).max(), 1700, 4, .9); x = x / np.abs(x).max(); lead, tail = .11, .075; n = len(x) + int((lead + tail) * SR)
    key = load(KEYS / f"torch{1 + seed % 2}.wav", mono=True); key = trim(key, -16)[: int(.05 * SR)]; key = bandpass(key / np.abs(key).max(), 500, hi, 2); key = fades(key / np.abs(key).max(), .0005, .02)
    bed = bandpass(noise(n / SR + .01, .3, seed + 1)[:n], lo * .9, hi * 1.1, 3); bed = bed / np.sqrt((bed ** 2).mean()); slow = .75 + .25 * np.interp(np.arange(n), np.linspace(0, n, 12), r.random(12)); bed = bed * slow * 10 ** (hiss / 20)
    shut = bandpass(noise(.2, 0, seed + 2), 700, hi * 1.25, 2); shut = shut[: int(.055 * SR)] / np.abs(shut).max(); shut = fades(shut, .001, .02)
    return mix((bed.astype(np.float32), 0), (x, -1, lead), (key, -10), (shut, -13, n / SR - .06), (key, -16, n / SR - .012)).astype(np.float32)
def control(name, seed): # the control room: calm, close to the microphone
    x = full(spoken(name)); q = np.abs(x) < 10 ** (-46 / 20); return radio(ends(even(x, .3)), seed, 290, 4300, 7, -37)

def calls_into(p, only):
    """only = None lists what is there; a text renders the calls that contain it."""
    from callouts import HQ, PLAYER, ENEMY, TAKES as SAID
    said = json.loads(SAID.read_text()) if SAID.exists() else {}; good = lambda n: n in said and said[n]["ok"] >= .77 and (WORK.parent / f"night/voices/raw/{n}.npy").exists()
    def make(rel, n, fn):
        if only is not None and good(n) and only in rel: save(rel, fn(), "voice"); print(rel, flush=True)
        return rel if (OUT / rel).exists() else None
    keep = lambda l: [f for f in l if f]; own = dict(bus="voice", reverb=.1, max=1, load="idle"); en = dict(bus="voice", near=3, far=80, reverb=.5, gainVar=1, rate=[.98, 1.02], load="idle")
    for kind, lines in PLAYER.items():
        f = keep([make(f"voices/player_call_{kind}_{i + 1}.ogg", f"player_{kind}_{i + 1}", lambda i=i: call("player", kind, f"player_{kind}_{i + 1}")) for i in range(len(lines))])
        if f: p.sound(f"voice.player.call.{kind}", **own, gain=-6, files=f)
    for kind, lines in ENEMY.items():
        for w in "abc":
            f = keep([make(f"voices/call_{w}_{kind}_{i + 1}.ogg", f"{w}_{kind}_{i + 1}", lambda i=i: call(w, kind, f"{w}_{kind}_{i + 1}")) for i in range(len(lines))])
            if f: p.sound(f"voice.enemy.{w}.call.{kind}", **en, gain=1, max=2, files=f)
    for kind in ("contact", "update", "mandown"): # what crackles out of the set on another soldier's chest
        f = keep([make(f"voices/radio_{kind}_{w}.ogg", f"{w}_{kind}_{i}", lambda: radio(call(w, kind, f"{w}_{kind}_{i}"), ord(w) + i, 420, 3000, 16, -27)) for w, i in (("a", 1), ("b", 2), ("c", 1))])
        if f: p.sound(f"voice.enemy.radio.{kind}", bus="voice", near=1.5, far=26, reverb=.3, load="idle", gain=-6, max=1, minGap=2, files=f)
    for n, (kind, lines) in enumerate(HQ.items()):
        f = keep([make(f"voices/hq_{kind}_{i + 1}.ogg", f"hq_{kind}_{i + 1}", lambda i=i: control(f"hq_{kind}_{i + 1}", n * 5 + i)) for i in range(len(lines))])
        if f: p.sound(f"voice.radio.{kind}", bus="voice", reverb=0, load="idle", gain=-4, priority=97, max=1, files=f)

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["raw"]: raw()
    elif a[:1] == ["cast"]: cast(*a[1:2])
    elif a[:1] == ["calls"]: build(calls=a[1] if len(a) > 1 else "")
    else: build(*a[:1])
