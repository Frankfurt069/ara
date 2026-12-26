"""UI and match-feedback sounds of ARA: every one is cut and layered from real CC0 recordings, see docs/credits/audio-ui.md.

  PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
  $PY tools/audio/ui.py fetch     download the recordings used here (about 25 MB) into WORK
  $PY tools/audio/ui.py [name]    build public/audio/ui/* and ui.json (or only the sounds whose name starts with name)

Idea: the salt works itself answers. Menu = switches of a control desk; hits = a dry salt crack; head = struck steel;
kill = a latch falling shut over a low thud; round = the bell and gong of the shift change. Everything with a pitch is tuned to D and A.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
from build import *

WORK = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-ui/src")
VCSL = "https://raw.githubusercontent.com/sgossner/VCSL/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/"
SFX = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/813cc8a0956de622a273504a2d173e1462894e3b/sounds/lavender-cc0-sounds/"
IDIO, MEMB = VCSL + "Idiophones/Struck Idiophones/", VCSL + "Membranophones/Struck Membranophones/"
SRC = {
    **{f"key{i}": f"{SFX}bb - Keyboard Sounds (Mar 2021)/Model D - Switch {i}.wav" for i in range(1, 8)},
    **{f"torch{i}": f"{SFX}bb - Toolbox Rummaging (Sept 2021)/Flashlight Clicky {i}.wav" for i in (1, 2)},
    **{f"ting{i}": f"{SFX}BB_Retail Therapy Sample Pack/Silverware Ting {i}.wav" for i in range(1, 5)},
    **{f"keys{i}": f"{SFX}100-CC0-wood-metal-SFX/keys_0{i}.ogg" for i in range(1, 6)},
    **{f"metal{i}": f"{SFX}100-CC0-wood-metal-SFX/metal_hit_0{i}.ogg" for i in range(1, 6)},
    "lock": SFX + "100-CC0-wood-metal-SFX/lock_open_01.ogg", "close": SFX + "100-CC0-wood-metal-SFX/metal_close_01.ogg", "slam": SFX + "100-CC0-wood-metal-SFX/metal_slam_01.ogg",
    **{f"anvil{h}": f"{IDIO}Anvil/Anvil_Hit{h}_v3_rr1_Mid.wav" for h in (1, 2, 3)}, "anvil1b": IDIO + "Anvil/Anvil_Hit1_v2_rr1_Mid.wav",
    "drum1": IDIO + "Brake Drum/BrakeDrum1_Hammer_v3_rr1_Mid.wav", "drum1b": IDIO + "Brake Drum/BrakeDrum1_Hammer_v2_rr1_Mid.wav", "drum2": IDIO + "Brake Drum/BrakeDrum2_Hammer3_v3_rr1_Mid.wav",
    "drum1soft": IDIO + "Brake Drum/BrakeDrum1_YarnM_v3_rr1_Mid.wav",
    **{f"slap{i}": f"{IDIO}Slapstick/slapstick_rr{i}.wav" for i in (1, 2, 3)},
    "gong": IDIO + "Gong 1/gong_f.wav", "gongbig": IDIO + "Gong 1/gong_fff.wav",
    "bellD3": IDIO + "Tubular Bells 1/chimes_D3_ff_rr1.wav", "bellD4": IDIO + "Tubular Bells 1/chimes_D4_ff_rr2.wav", "bellAs3": IDIO + "Tubular Bells 1/chimes_A#3_ff_rr1.wav", "bellGs3": IDIO + "Tubular Bells 1/chimes_G#3_ff_rr1.wav",
    "chimeD4": IDIO + "Hand Chimes/sus_D4_r01_main.wav", "chimeA4": IDIO + "Hand Chimes/sus_A4_r01_main.wav", "chimeD5": IDIO + "Hand Chimes/sus_D5_r01_main.wav", "chimeAs5": IDIO + "Hand Chimes/sus_A#5_r01_main.wav",
    "bassA": MEMB + "Bass Drum 1/BDrumNew_hit_v7_rr1_Sum.wav", "bassB": MEMB + "Bass Drum 1/BDrumNew_hit_v7_rr2_Sum.wav", "bassbig": MEMB + "Bass Drum 2/bassdrum_hit_ff.wav",
    "swell": MEMB + "Bass Drum 2/bassdrum_cresc_short.wav",
}

def path_of(k): return WORK / f"{k}{Path(SRC[k]).suffix}"
def fetch():
    WORK.mkdir(parents=True, exist_ok=True)
    def one(k):
        p = path_of(k)
        if p.exists(): return
        h, rest = SRC[k][:8], SRC[k][8:]; tmp = p.with_suffix(".part"); r = subprocess.run(["curl", "-sf", "-m", "60", "-o", str(tmp), h + quote(rest)])
        if r.returncode: print("FAILED", k, r.returncode)
        else: tmp.rename(p)
    with ThreadPoolExecutor(6) as ex: list(ex.map(one, SRC))

_cache = {}
def raw(k, ch=1):
    if (k, ch) not in _cache:
        x = load(path_of(k), mono=ch == 1); _cache[k, ch] = (x if ch == 1 else stereo(x)) / max(1e-9, np.abs(x).max())
    return _cache[k, ch]
def norm(x): return x / max(1e-9, float(np.abs(x).max()))
def hit(k, n=0, length=0.2, ch=1, pre=0.001, gap=0.06, tail=None):
    """The n-th stroke in a recording, from its first edge, peak 1. tail = s to -60 dB."""
    x = raw(k, ch); t = onsets(x, gap); i = t[min(n, len(t) - 1)] if t else 0
    y = trim(cut(x, max(0, i - 0.004), length + 0.06), -16, pre)[: int(length * SR)]; y = fades(y, 0.0003, min(0.03, length / 3))
    return norm(decay(y, tail, 0.002) if tail else y)
def partial(k, about, wide=0.04):
    """Exact frequency of the strongest partial near `about`."""
    x = trim(raw(k)); x = x[: SR]; S = np.abs(np.fft.rfft(x * np.hanning(len(x)), 2 ** 19)); f = np.fft.rfftfreq(2 ** 19, 1 / SR); m = (f > about * (1 - wide)) & (f < about * (1 + wide)); return float(f[m][S[m].argmax()])
D = lambda octave: 440 * 2 ** ((octave - 4) + (2 - 9) / 12)
A = lambda octave: 440 * 2 ** (octave - 4)
def tuned(x, k, about, to): return norm(pitch(x, to / partial(k, about)))
def hall(seconds, seed, lo=180, hi=5200):
    """Stereo tail of a big wet room, 18 ms after the sound."""
    n = np.stack([noise(seconds, 0.3, seed), noise(seconds, 0.3, seed + 1)], 1); n = bandpass(n, lo, hi, 1); t = np.arange(len(n)) / SR
    n = n * (10 ** (-3 * t / seconds))[:, None] * np.minimum(1, t / 0.012)[:, None]; n = np.concatenate([silence(0.018, 2), n]); return (n / np.sqrt((n ** 2).sum(0).mean())).astype(np.float32)
def room(x, seconds, gain_db, seed=1): return mix((stereo(x), 0), (convolve(x, hall(seconds, seed)), gain_db))
def grit(seed, count=9, spread=0.03, lo=3800):
    """Salt: a few grains, each a sliver of a recorded steel or switch tick, scattered over some milliseconds."""
    r = np.random.default_rng(seed); parts = []
    for i in range(count):
        k = ["ting1", "ting2", "ting4", "key5", "torch2", "keys1"][r.integers(6)]; g = norm(highpass(pitch(hit(k, 0, 0.02, tail=0.012), r.uniform(0.9, 1.5)), lo, 2)); parts.append((g, r.uniform(-14, -2) - 9 * i / count, 0.0 if i == 0 else spread * r.random() ** 1.5))
    return norm(mix(*parts))

# ---------- menu ----------
def hover(i):
    k, n = [("key5", 1), ("key4", 1), ("key6", 1), ("key7", 1)][i]
    x = mix((highpass(pitch(hit(k, n, 0.08, tail=0.1), 1.22 + 0.03 * i), 900), 0), (grit(20 + i, 4, 0.012, 5000), -13)); return fades(lowpass(saturate(norm(x), 5), 9000), 0.0008, 0.01)
def click(i):
    t, n = [("torch1", 0), ("torch2", 0), ("torch1", 2)][i]
    return mix((highpass(hit(t, n, 0.07, tail=0.09), 500), -1), (highpass(hit(f"key{[1, 2, 4][i]}", 0, 0.12, tail=0.13), 170), -1), (highpass(hit(t, n + 1, 0.05, tail=0.05), 1500), -13, 0.055))
def back(i):
    return mix((lowpass(highpass(pitch(hit(["key1", "key3"][i], 1, 0.12, tail=0.13), 0.84), 140), 6500), 0), (highpass(hit(["torch1", "torch2"][i], 1, 0.05, tail=0.05), 1200), -9, 0.004))
def open_():
    latch = highpass(hit("lock", 0, 0.3), 260); ring = tuned(hit("drum1soft", 0, 0.7, tail=0.5), "drum1soft", 1447, D(6)); ring5 = tuned(hit("drum1soft", 0, 0.6, tail=0.45), "drum1soft", 1447, A(6))
    return room(mix((latch, 0), (highpass(hit("key2", 0, 0.12, tail=0.12), 150), -2), (ring, -15, 0.05), (ring5, -18, 0.11)), 0.5, -19)
def error():
    a = lowpass(highpass(tuned(hit("drum1soft", 0, 0.2, tail=0.16), "drum1soft", 1050, A(4)), 160), 2600); k = lowpass(highpass(hit("key3", 0, 0.1, tail=0.1), 180), 3000)
    b = tuned(a, "drum1soft", 1050, partial("drum1soft", 1050) * 0.89); return mix((a, 0), (k, -4), (b, -1, 0.115), (k, -5, 0.115))

# ---------- hits ----------
def hitmarker(i):
    """65 ms: slap edge, one salt crack, a damped edge of steel around 2.5 and 5 kHz, where a rifle leaves room."""
    slap = peak(highpass(hit(f"slap{i % 3 + 1}", 0, 0.05, tail=0.045), 900), 1900, 5); steel = tuned(hit("anvil3", 0, 0.12, tail=0.085), "anvil3", 4930, D(8) * [1, 1.03, 0.97, 1.015, 0.985][i])
    return lowpass(saturate(mix((slap, 0), (highpass(steel, 1500), -5), (grit(40 + i, 8, 0.026), -8), (peak(highpass(hit(f"key{[4, 5, 6, 4, 5][i]}", 0, 0.06, tail=0.06), 500), 1300, 5), -1)), 4), 11000)
def headshot(i):
    """The same crack, then struck steel ringing on D: heard at once as something better than a body hit."""
    ring = tuned(hit("anvil1", 0, 0.75, tail=[0.62, 0.58, 0.66, 0.6][i]), "anvil1", 6093, D(8)); low = tuned(hit("drum1", 0, 0.45, tail=0.34), "drum1", 1445, A(6)); t = tuned(hit(f"ting{[2, 4, 2, 4][i]}", 0, 0.4, tail=0.3), f"ting{[2, 4, 2, 4][i]}", 4460, D(8))
    x = mix((hitmarker(i), 1), (highpass(ring, 1800), -1, 0.004), (highpass(low, 700), -4, 0.004), (highpass(t, 2500), -9, 0.007)); return room(saturate(x, 2), 0.35, -21, 7 + i)
def kill(i, head=False):
    """Low thud plus a heavy latch that falls shut in two steps; 0.45 s."""
    thud = pitch(raw(["bassA", "bassB", "bassA", "bassB"][i]), 1.19); thud = norm(lowpass(fades(decay(cut(trim(thud), 0, 0.42), 0.36, 0.05), 0.0005, 0.1), 900))
    body = highpass(hit("slam", 0, 0.12, tail=0.16), 90); steel = tuned(hit(["drum1", "drum2", "drum1b", "drum2"][i], 0, 0.5, tail=0.3), ["drum1", "drum2", "drum1b", "drum2"][i], [1040, 1059, 1050, 1059][i], D(6))
    latch = highpass(hit(["metal5", "metal1", "metal4", "metal1"][i], 0, 0.12, tail=0.12), 350); snap = highpass(hit(f"torch{i % 2 + 1}", 0, 0.05, tail=0.05), 900)
    x = mix((thud, -3), (body, -4), (snap, -2), (latch, -1, 0.012), (highpass(steel, 500), -2, 0.045), (latch, -5, 0.062), (grit(60 + i, 7, 0.09, 4200), -9, 0.05))
    if head:
        two = tuned(hit("drum1", 0, 0.6, tail=0.45), "drum1", 1040, A(6)); top = tuned(hit("anvil1", 0, 0.8, tail=0.7), "anvil1", 6093, A(7)); x = mix((x, 0), (highpass(two, 700), -2, 0.115), (highpass(top, 1500), -7, 0.115))
    return room(saturate(x, 4), 0.55 if head else 0.4, -19, 30 + i)

# ---------- rounds ----------
def bell(k, about, to, length, tail, ch=2): x = raw(k, ch); x = fades(cut(trim(x), 0, length), 0.0004, 0.4); return norm(decay(pitch(x, to / partial(k, about)), tail, 0.01))
def thump(k): return fades(decay(cut(trim(raw(k, 2)), 0, 0.9), 0.9, 0.05), 0.0005, 0.3)
def tick():
    return room(mix((highpass(hit("key1", 0, 0.12, tail=0.12), 170), 0), (tuned(hit("drum1soft", 0, 0.3, tail=0.2), "drum1soft", 1447, D(6)), -9), (highpass(hit("torch1", 0, 0.05, tail=0.04), 1500), -8)), 0.3, -20)
def count():
    """The last three seconds on the screen. It falls on the same moment as `tick`, so it only gives that tick a floor: a soft drum and a low D."""
    drum = norm(lowpass(fades(decay(cut(trim(raw("bassB")), 0, 0.4), 0.34, 0.03), 0.0005, 0.12), 700)); low = tuned(hit("drum1soft", 0, 0.4, tail=0.3), "drum1soft", 1050, D(5)); return room(mix((drum, 0), (lowpass(low, 2400), -9), (highpass(hit("key2", 0, 0.08, tail=0.07), 200), -10)), 0.35, -22, 61)
def announce():
    """A plate slides in below the compass: switch, a short brush of salt, one soft D. Quiet, the bell of the round may still ring."""
    a = highpass(hit("torch2", 0, 0.06, tail=0.06), 700); d = tuned(hit("drum1soft", 0, 0.7, tail=0.55), "drum1soft", 1447, D(6)); f = tuned(hit("drum1soft", 0, 0.6, tail=0.45), "drum1soft", 1447, A(6))
    return room(mix((a, -3), (highpass(hit("key4", 0, 0.1, tail=0.1), 200), -4), (grit(70, 12, 0.11, 4200), -14, 0.02), (d, -7, 0.03), (f, -11, 0.12)), 0.7, -18, 62)
def warn():
    """The same plate with bad news: two dull strokes on low steel, a semitone apart."""
    s = lambda to: lowpass(highpass(tuned(hit("drum2", 0, 0.6, tail=0.4), "drum2", 1059, to), 120), 3200); k = highpass(hit("key3", 0, 0.1, tail=0.1), 150)
    return room(mix((k, -2), (s(D(5) * 2 ** (1 / 12)), -2), (k, -5, 0.17), (s(D(5)), -1, 0.17), (norm(lowpass(cut(thump("bassA"), 0, 0.5), 500)), -7, 0.17)), 0.7, -17, 63)
def swell(length, seed_gain=0):
    """The rising end of a drum roll, stopped by the stroke that follows."""
    x = raw("swell", 2); e = np.convolve(mono(x) ** 2, np.ones(4800) / 4800, "same"); t = int(e.argmax()) / SR; return norm(fades(highpass(cut(x, t - length, length), 38), length * 0.8, 0.03))
def round_start():
    """Shift bell: two strokes, D and A, over a gong and a big drum. The first stroke is on the first sample."""
    big = norm(highpass(fades(decay(cut(trim(raw("bassbig", 2)), 0, 2.6), 2.8, 0.05), 0.0005, 0.6), 32)); g = norm(highpass(fades(cut(trim(raw("gongbig", 2), -30), 0, 3.2), 0.0005, 1.6), 60)); g = lowpass(decay(pitch(g, 440 / 478.5), 5.0, 0.1), 5200)
    b1 = bell("bellD4", 1178, D(6), 3.2, 4.2); b2 = bell("bellD4", 1178, A(6), 2.8, 3.8); low = bell("bellD3", 1196, D(5) * 2, 3.2, 4.5)
    an = tuned(hit("drum1", 0, 0.9, tail=0.7), "drum1", 1040, D(6)); slam = highpass(hit("slam", 0, 0.4), 60)
    x = mix((big, -1), (norm(pitch(thump("bassA"), 0.95)), -5), (g, -7), (b1, -9), (low, -11), (an, -12), (slam, -10), (b2, -9, 0.42), (norm(thump("bassB")), -9, 0.42), (an, -17, 0.42))
    return fades(room(pad(x, 3.3 * SR), 1.8, -17, 90), 0.0005, 1.1)
def round_alarm():
    """For hard shifts: a short roll into three strokes on low steel, no friendly fifth."""
    g = lowpass(norm(highpass(fades(cut(trim(raw("gongbig", 2), -30), 0, 3.0), 0.0005, 1.4), 45)), 3600); g = norm(pitch(g, 0.84))
    steel = lambda to: tuned(hit("drum2", 0, 1.0, tail=0.75), "drum2", 1059, to); d = norm(highpass(fades(decay(cut(trim(raw("bassbig", 2)), 0, 2.4), 1.9, 0.05), 0.0005, 0.6), 34)); s = 0.5; first = highpass(hit("close", 0, 0.3), 120)
    b = bell("bellD4", 1178, D(5), 2.6, 3.4); b2 = bell("bellD4", 1178, D(5) * 2 ** (1 / 12), 2.4, 3.2)
    x = mix((first, -12), (swell(s), -9), (d, -1, s), (g, -5, s), (b, -8, s), (steel(D(5)), -7, s), (highpass(hit("slam", 0, 0.4), 60), -8, s), (b2, -11, s + 0.32), (steel(D(5)), -10, s + 0.32), (d, -7, s + 0.32), (steel(D(5)), -9, s + 0.64), (d, -5, s + 0.64), (b, -9, s + 0.64))
    return fades(room(pad(x, 3.6 * SR), 1.8, -16, 95), 0.0005, 1.2)
def chime(k, about, to, length, tail): return bell(k, about, to, length, tail)
def round_end():
    """Work done: the fifth falls home to D, soft drum, warm hand chimes, no gong."""
    big = norm(highpass(fades(decay(cut(trim(raw("bassbig", 2)), 0, 1.8), 1.7, 0.03), 0.0005, 0.5), 34)); a, d, d5 = chime("chimeA4", 880, A(5), 2.4, 3.4), chime("chimeD4", 587, D(5), 2.6, 4.0), chime("chimeD5", 1173, D(6), 2.2, 3.0)
    b1 = bell("bellD4", 1178, A(5), 2.4, 3.0); b2 = bell("bellD4", 1178, D(5), 3.0, 4.0); latch = highpass(hit("close", 0, 0.5), 120)
    x = mix((b1, -10), (a, -5), (norm(thump("bassB")), -9), (latch, -13), (b2, -8, 0.36), (d, -3, 0.36), (big, -5, 0.36), (d5, -11, 0.36), (chime("chimeA4", 880, A(5), 2.2, 3.0), -11, 0.38))
    return fades(room(pad(x, 3.3 * SR), 1.7, -15, 100), 0.0005, 1.2)
def flawless():
    """Laid over the end of the round: three small steps upwards."""
    c = lambda to: chime("chimeD5", 1173, to, 1.6, 1.5); x = mix((c(A(5)), -4), (c(D(6)), -3, 0.13), (c(A(6)), -5, 0.26), (highpass(tuned(hit("anvil1b", 0, 0.9, tail=0.8), "anvil1b", 6093, D(8)), 2500), -17, 0.26)); return fades(room(pad(x, 2.0 * SR), 1.3, -14, 105), 0.0005, 0.7)
def match_end():
    """Last signal of the shift: one deep bell and the gong, open fifth, long."""
    g = lowpass(norm(highpass(fades(cut(trim(raw("gong", 2), -24), 0, 4.6), 0.002, 2.4), 60)), 4200); big = norm(highpass(fades(decay(cut(trim(raw("bassbig", 2)), 0, 3.0), 3.2, 0.05), 0.0005, 0.8), 32))
    x = mix((big, -1), (g, -5), (bell("bellD4", 1178, D(5), 4.6, 6.0), -6), (bell("bellD4", 1178, A(5), 4.2, 5.4), -11, 0.02), (chime("chimeD4", 587, D(4), 4.2, 5.5), -5, 0.02), (chime("chimeA4", 880, A(4), 4.0, 5.2), -8, 0.05))
    return fades(room(pad(x, 4.8 * SR), 2.2, -15, 110), 0.0005, 1.8)

# name: (functions of the variants, loudness kind, manifest entry)
MENU, FEED = dict(bus="ui", load="boot"), dict(bus="ui", load="match")
LIST = {
    "hover": ([lambda i=i: hover(i) for i in range(4)], "casing", dict(MENU, gain=1, gainVar=1, rate=[0.97, 1.03], max=2, minGap=0.035)),
    "click": ([lambda i=i: click(i) for i in range(3)], "ui", dict(MENU, gain=1, gainVar=0.5, rate=[0.985, 1.015], max=2, minGap=0.04)),
    "back": ([lambda i=i: back(i) for i in range(2)], "ui", dict(MENU, gain=0, gainVar=0.5, rate=[0.985, 1.015], max=2, minGap=0.04)),
    "open": ([open_], "ui", dict(MENU, gain=1, max=1, minGap=0.08)),
    "error": ([error], "ui", dict(MENU, gain=1, max=1, minGap=0.1)),
    "hitmarker": ([lambda i=i: hitmarker(i) for i in range(5)], "ui_big", dict(FEED, gain=8, gainVar=0.7, rate=[0.98, 1.02], max=3, minGap=0.03, priority=90)),
    "headshot": ([lambda i=i: headshot(i) for i in range(4)], "ui_big", dict(FEED, gain=9, gainVar=0.5, rate=[0.995, 1.005], max=2, minGap=0.03, priority=92)),
    "kill": ([lambda i=i: kill(i) for i in range(4)], "ui_big", dict(FEED, gain=9, gainVar=0.5, rate=[0.99, 1.01], max=2, minGap=0.05, priority=94)),
    "kill_head": ([lambda i=i: kill(i, True) for i in range(2)], "ui_big", dict(FEED, gain=9, rate=[0.995, 1.005], max=2, minGap=0.05, priority=95)),
    "tick": ([tick], "ui", dict(FEED, gain=2, max=2)),
    "count": ([count], "ui", dict(FEED, gain=0, max=2)),
    "announce": ([announce], "ui", dict(FEED, gain=-1, max=1, minGap=0.2)),
    "warn": ([warn], "ui", dict(FEED, gain=1, max=1, minGap=0.2)),
    "round_start": ([round_start], "ui_big", dict(FEED, gain=4, max=1, minGap=1, priority=96)),
    "round_alarm": ([round_alarm], "ui_big", dict(FEED, gain=4, max=1, minGap=1, priority=96)),
    "round_end": ([round_end], "ui_big", dict(FEED, gain=3, max=1, minGap=1, priority=96)),
    "flawless": ([flawless], "ui", dict(FEED, gain=4, max=1, minGap=1, priority=95)),
    "match_end": ([match_end], "ui_big", dict(FEED, gain=4, max=1, minGap=1, priority=96)),
}

def short(x):
    """Cut the inaudible end off (62 dB under the peak), with a soft edge."""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1); n = int(np.flatnonzero(m > m.max() * 10 ** (-62 / 20))[-1]) + 1; return fades(x[:n], 0.0003, min(0.08, n / SR / 4))
def build(only=""):
    part = Part("ui")
    for name, (makers, kind, entry) in LIST.items():
        rel = [f"ui/{name}_{i + 1}.ogg" for i in range(len(makers))]
        if name.startswith(only):
            for f, make in zip(rel, makers): save(f, short(make()), kind)
        part.sound(f"ui.{name}", **entry, files=rel)
    part.write()

if __name__ == "__main__":
    if sys.argv[1:2] == ["fetch"]: fetch()
    else: fetch(); build(*sys.argv[1:2])
