"""Builds the lanze338 and brecher12 shots from CC0 field recordings.
  $PY tools/audio/heavy.py [lanze338 | brecher12] [own tail_out ...]     no argument = everything (about a minute on a free machine)
Own view (stereo): shot + action (ring of the receiver) + long tail, outdoor or indoor, replaced by the next shot.
World view (mono): close -> mid -> far by distance, plus an echo. Suppressed versions of both. Sources: docs/credits/audio-heavy.md.
The working of bolt and pump is not in here, that is "mechanics". Shaping helpers and take() come from rifle.py."""
from build import *
import rifle
from rifle import take, follow, lift, shape, width, norm, thump, darken, room, balance, smooth_hits, smooth_body, clack, db, METAL
from scipy.ndimage import gaussian_filter1d

# Neutral keys for the recordings: near = beside the shooter, mid = down the range with crack, report and the echo of the tree line.
rifle.R.update({k: FIREARMS / v for k, v in dict(
    h_long_a="Tikka/W_29P.wav", h_long_b="1917/B_24P.wav", h_long_c="Arisaka/E_25P.wav", h_long_d="Mosin Nagant/M_21P.wav",
    h_long_a_mid="Tikka/W_24P.wav", h_long_b_mid="1917/B_16P.wav", h_long_c_mid="Arisaka/E_18P.wav", h_long_d_mid="Mosin Nagant/M_26P.wav",
    h_bore_a="Nova/O_21P.wav", h_bore_b="Mossberg/N_30P.wav", h_bore_c="Model 12/K_22P.wav", h_bore_d="CD/H_21P.wav",
    h_bore_a_mid="Nova/O_17P.wav", h_bore_b_mid="Mossberg/N_26P.wav", h_bore_c_mid="Model 12/K_17P.wav", h_bore_d_mid="CD/H_16P.wav").items()})
TARGET["shot_mono"] = -13.5

LANZE = dict(name="lanze338", shots=6, length=0.62, tune=0.8, lift=0.6,
    crack=[("h_long_a", 0), ("h_long_b", 0), ("h_long_c", 0), ("h_long_a", 1), ("h_long_c", 1), ("h_long_b", 1)], colour=[("h_long_d", 0), ("h_long_d", 1), ("h_long_d", 2), ("h_long_d", 3)], colour_tune=1.0, colour_db=-4,
    chest=[("h_bore_a", 0), ("h_bore_b", 0), ("h_bore_c", 1), ("h_bore_d", 0), ("h_bore_a", 1)], chest_tune=0.62, chest_band=(45, 520), chest_db=-2,
    thump=(155, 45, 0.024, 0.36, 0.28), thump_db=-6, push_db=-2.5, push=(0.3, 1500), gas_db=-12, gas=(900, 9000, 0.2), snap_db=2,
    env=[(0.07, 0), (0.13, -4.5), (0.2, -11), (0.3, -22), (0.42, -36), (0.62, -64)], drive=13, tone=[-17, -6, -5, -7.5, -7.5, -6.5, -5.5, -6.5, -10.5],
    mids=[("h_long_a_mid", 0), ("h_long_c_mid", 0), ("h_long_b_mid", 1), ("h_long_a_mid", 1)],
    tails=[("h_long_a_mid", 0), ("h_long_d_mid", 0), ("h_long_b_mid", 1), ("h_long_c_mid", 1), ("h_long_d_mid", 1)], roll=["h_bore_a_mid", "h_bore_d_mid"], tail=2.95, slap_db=-3, slaps=[(0.19, 0), (0.33, -3.5), (0.56, -6), (0.93, -10)], indoor=(2.4, 2.5))
BRECHER = dict(name="brecher12", shots=7, length=0.55, tune=0.86, lift=0.6,
    crack=[("h_bore_a", 0), ("h_bore_b", 0), ("h_bore_c", 0), ("h_bore_d", 0), ("h_bore_a", 1), ("h_bore_c", 1), ("h_bore_b", 1)], colour=[("h_bore_c", 0), ("h_bore_d", 1), ("h_bore_a", 0), ("h_bore_b", 1), ("h_bore_d", 0)], colour_tune=0.9, colour_db=-3,
    chest=[("h_bore_d", 0), ("h_bore_a", 1), ("h_bore_d", 1), ("h_bore_b", 0)], chest_tune=0.66, chest_band=(55, 620), chest_db=-1,
    thump=(175, 48, 0.018, 0.26, 0.19), thump_db=-4, push_db=-5, push=(0.2, 1900), gas_db=-9, gas=(500, 7500, 0.13), snap_db=-3,
    env=[(0.055, 0), (0.1, -4.5), (0.17, -12), (0.26, -24), (0.38, -40), (0.55, -66)], drive=12, tone=[-17, -5.5, -4.5, -6, -7, -7.5, -8, -10, -15],
    mids=[("h_bore_a_mid", 0), ("h_bore_b_mid", 0), ("h_bore_b_mid", 2), ("h_bore_a_mid", 1), ("h_bore_b_mid", 1)],
    tails=[("h_bore_a_mid", 0), ("h_bore_b_mid", 0), ("h_bore_d_mid", 1), ("h_bore_b_mid", 2), ("h_bore_a_mid", 1)], roll=["h_long_d_mid", "h_long_b_mid"], tail=2.4, slap_db=-6, slaps=[(0.16, 0), (0.29, -4), (0.48, -8)], indoor=(1.9, 2.0))

def exp(seconds, rt, seed, colour=0.0): return noise(seconds, colour, seed) * 10 ** (-3 * np.arange(int(seconds * SR)) / SR / rt).astype(np.float32)

# ---------- the shot ----------
_done = {}
def blast(s, v, ch, crisp=0.0, low=0.0):
    k = (s["name"], v, ch, crisp, low)
    if k not in _done: _done[k] = _blast(s, v, ch, crisp, low)
    return _done[k].copy()
def _blast(s, v, ch, crisp, low):
    """Crack (main recording) + colour (second one) + chest (big bore, pitched far down) + push (the crack itself, spread out: mass) + gas + thump, glued by saturation."""
    L = s["length"]; n = int(L * SR); pick = lambda k: s[k][v % len(s[k])]; vary = 1 + 0.014 * ((v % 3) - 1)
    a = pitch(take(*pick("crack"), L), s["tune"] * vary); a = lift(highpass(a, 60), s["lift"]); b = lift(highpass(pitch(take(*pick("colour"), L), s["tune"] * s["colour_tune"]), 160), s["lift"] * 0.9)
    c = lift(bandpass(pitch(take(*pick("chest"), L), s["chest_tune"] * vary), *s["chest_band"]), 0.35)
    ps, phz = s["push"]; head = a[: int(0.05 * SR)]; push = np.stack([convolve(head[:, i], exp(ps, ps * 0.9, 500 + 2 * v + i, 0.4)) for i in range(2)], 1); push = lowpass(push, phz, 1)
    lo, hi, gs = s["gas"]; gas = np.stack([shape(bandpass(noise(gs, 0.3, 60 + 2 * v + i), lo, hi, 1), [(0, -18), (0.004, 0), (gs * 0.35, -7), (gs, -45)]) for i in range(2)], 1)
    snap = shape(highpass(a, 2800), [(0, 0), (0.007, 0), (0.024, -24), (L, -80)])
    x = pad(mix((norm(a), 0), (norm(b), s["colour_db"]), (norm(c), s["chest_db"] + low), (norm(push), s["push_db"]), (norm(gas), s["gas_db"], 0.001), (thump(*s["thump"]), s["thump_db"] + low, 0.0008), (norm(snap), s["snap_db"] + crisp)), n)
    x = shape(x, [(0, 4.5), (0.005, 3), (0.018, 0)] + s["env"]); x = balance(settle(smooth_body(x, 3, 0.04, 0.07), 3), s["tone"]); x = saturate(norm(x), s["drive"])
    x = shape(x, [(0, 0), (L * 0.75, 0), (L, -30)]); return width(x, 0.8, 180) if ch == 2 else mono(x)

def settle(x, over=5, start=0.05):
    """The ring-out may come back at most `over` dB above its lowest point so far: an early echo stays an echo and does not turn into a second shot."""
    e = follow(x, 9); i = int(start * SR); low = np.minimum.accumulate(e[i:]) * db(over); g = np.ones(len(x)); g[i:] = np.minimum(1, low / e[i:]); return _gain(x, gaussian_filter1d(g, SR * 0.004))
def diffuse(x, seed, start=0.0, full=0.0, length=0.03):
    """Spreads each single reflection over some milliseconds, like rough walls do. Without it small mirrors in the echo tick. Before `start` s the sound stays as it is."""
    ch = [x] if x.ndim == 1 else [x[:, 0], x[:, 1]]; wet = []
    for c, y in enumerate(ch): h = exp(length, length, seed * 2 + c); a = int(0.006 * SR); h[:a] *= np.linspace(0, 1, a); wet.append(convolve(y, h / np.sqrt((h ** 2).sum()))[: len(y)])
    w = wet[0] if x.ndim == 1 else np.stack(wet, 1); k = np.ones(len(x)) if not full else np.clip((np.arange(len(x)) / SR - start) / (full - start), 0, 1)
    return _gain(x, np.cos(k * math.pi / 2)) + _gain(w, np.sin(k * math.pi / 2))
def _gain(x, g): return (x * (g if x.ndim == 1 else g[:, None])).astype(np.float32)

def action(s, v):
    """What the gun itself does in the hands: receiver ring and rattle right after the blast."""
    r = np.random.default_rng(300 + v + len(s["name"])); j = lambda a: 1 + (r.random() * 2 - 1) * a; wood = "100-CC0-wood-metal-SFX"
    if s is LANZE: y = mix((clack(f"{wood}/metal_hit_0{1 + 4 * (v % 2)}.ogg", 0.55 * j(0.05), 0.16), 0, 0.0), (clack("100-cc0-sfx-2/sfx100v2_metal_04.ogg", 0.62 * j(0.05), 0.12), -5, 0.028 * j(0.1)))
    else: y = mix((clack(f"{wood}/metal_hit_04.ogg", 0.7 * j(0.06), 0.1), 0, 0.0), (clack("100-CC0-SFX/metal_11.ogg", 0.74 * j(0.05), 0.1), -5, 0.034 * j(0.1)), (clack("100-cc0-sfx-2/sfx100v2_metal_06.ogg", 0.8 * j(0.05), 0.08), -9, 0.071 * j(0.08)))
    y = lift(lowpass(peak(peak(y, 1900, 4, 0.9), 750, 4, 0.8), 4200, 1), 0.2); return stereo(norm(shape(pad(y, 0.26 * SR), [(0, 0), (0.1, -4), (0.26, -45)])), 0.5)

# ---------- what comes back ----------
OUT_TONE = [-24, -11, -7, -5.5, -5.5, -8, -13.5, -21, -31]
def slaps(s, v, seconds, ch):
    """Single answers of big walls and of the far quay: the blast, duller, softer and wider every time."""
    src = mono(blast(s, v, 1))[: int(0.3 * SR)]; r = np.random.default_rng(70 + v); parts = []
    for i, (t, g) in enumerate(s["slaps"]):
        t *= 1 + (r.random() - 0.5) * 0.16; side = (0.55 + 0.35 * r.random()) * (1 if (i + v) % 2 else -1); soft = 0.012 + 0.016 * i
        y = [lowpass(convolve(src, exp(soft * 5, soft * 6, 800 + 20 * v + 2 * i + c)), 3600 * 0.62 ** i, 2) for c in range(ch)]
        y = norm(np.stack([y[0] * (1 - max(0, side) * 0.7), y[1] * (1 + min(0, side) * 0.7)], 1) if ch == 2 else y[0]); parts.append((y, g, t))
    return pad(mix(*parts), seconds * SR)
def outdoor(s, i, seconds, ch):
    """The echo of the recording down the range (without its attack), slaps, a second and slower echo from a bigger space, and the low roll the microphones missed."""
    key, n = s["tails"][i]; x = take(key, n, seconds + 0.3, align=False); x = pad(pitch(x[int(0.11 * SR):], s["tune"]), seconds * SR); x = lift(highpass(x, 110), 0.32, ms=25, most=14, hold=30)
    hi = highpass(x, 2500); x = smooth_hits(smooth_hits(x - hi), 4) + smooth_hits(smooth_hits(hi, 4), 2); x = diffuse(x, 900 + i); x = norm(width(x, 0.85, 150) if ch == 2 else mono(x))
    y = take(s["roll"][i % 2], i // 2, 2.0, align=False)[int(0.16 * SR):]; y = lift(lowpass(highpass(pitch(y, 0.58), 90), 1600), 0.3, ms=40, most=14, hold=40); y = diffuse(smooth_hits(y, 4), 920 + i, length=0.05); y = norm(width(y[:, ::-1], 0.95, 150) if ch == 2 else mono(y)); y = shape(y, [(0, -40), (0.25, 0)])
    lows = lowpass(mono(blast(s, i, 1)), 300); roll = norm(highpass(pad(np.stack([convolve(lows, exp(seconds, seconds * 0.85, 700 + 2 * i + c, 0.8)) for c in range(2)], 1), seconds * SR), 38)); roll = roll if ch == 2 else mono(roll)
    x = pad(mix((x, 0), (y, -7, 0.35), (roll, -3), (slaps(s, i, seconds, ch), s["slap_db"])), seconds * SR); x = darken(x, 6500, 1100, seconds * 0.7); x = balance(x, OUT_TONE, 9)
    return norm(shape(x, [(0, -14), (0.06, 0), (0.45, -1), (seconds * 0.6, -9), (seconds * 0.86, -26), (seconds, -60)]))
def indoor(s, v, ch):
    """The hall: hard early reflections, then a dense, darker field with the full weight of the blast."""
    seconds, rt = s["indoor"]; x = highpass(mono(blast(s, v, 1))[: int(0.2 * SR)], 55); y = pad(convolve(x, room(seconds, rt, 60 + v + (0 if s is LANZE else 10), bright=5200, first=0.006, spread=0.045, ch=ch)), seconds * SR)
    y = balance(y, [-20, -8, -5.5, -6, -6.5, -8.5, -12, -18, -28], 8); return norm(saturate(norm(shape(y, [(0, -5), (0.035, 0), (seconds * 0.8, -9), (seconds, -60)])), 4))

# ---------- other shooters ----------
def middle(s, i):
    """20 to 50 m: crack, the report right after it, first echo. Recorded that way, only made denser and heavier."""
    key, n = s["mids"][i]; L = 0.85; x = mono(width(take(key, n, L + 0.1, align=False), 0)); x = pad(diffuse(pitch(lift(highpass(x, 70), 0.4, most=18), s["tune"] * 1.05), 940 + i, 0.045, 0.075), L * SR)
    x = mix((norm(x), 0), (norm(lowpass(mono(blast(s, i, 1)), 2200)), -2)); hi = highpass(x, 1500); x = (x - hi) + smooth_body(smooth_body(hi, 2, 0.05, 0.075), 2, 0.05, 0.075)
    x = settle(shape(pad(x, L * SR), [(0, 3), (0.014, 0), (0.09, 0), (0.15, -5), (0.42, -12), (L, -55)]))
    return norm(lowpass(saturate(norm(balance(smooth_body(x, 4, 0.06, 0.1), [-17, -6.5, -5.5, -6.5, -6.5, -8, -9.5, -14, -22], 7)), 6), 9500, 1))
def distant(s, i, seconds):
    """Beyond 50 m: soft attack, no top end, a boom and its long roll."""
    key, n = s["mids"][i]; x = mono(width(take(key, n, seconds + 0.2, align=False), 0)); x = pitch(lift(highpass(x, 50), 0.45, ms=8, most=20), s["tune"] * 0.95); hi = highpass(x, 900); x = (x - hi) + smooth_body(hi, 2.5, 0.05, 0.08); x = pad(convolve(x, exp(0.06, 0.07, 7 + i)), seconds * SR)
    boom = pad(lowpass(mono(blast(s, i, 1)), 380), seconds * SR); tail = pad(outdoor(s, i, seconds, 1), seconds * SR); y = mix((norm(x), 0), (norm(boom), -1.5), (tail, -9, 0.05))[: int(seconds * SR)]; y = darken(y, 3200, 750, seconds * 0.6)
    y = balance(y, [-16, -7, -5, -5, -6.5, -10, -19, -32, -45], 7); return norm(saturate(norm(shape(y, [(0, 0), (0.16, 0), (seconds * 0.5, -10), (seconds, -60)])), 4))
def quiet(s, v):
    """With suppressor: no blast, a deep knock and a long breath of gas. The long rifle's bullet is still faster than sound, so a thin crack stays."""
    long = s is LANZE; x = lowpass(blast(s, v, 2, low=2), 950 if long else 1250, 2); x = shape(x, [(0, -5), (0.006, 0), (0.06, -3), (0.16, -14), (0.4, -45), (s["length"], -80)])
    gas = stereo(shape(bandpass(noise(0.26, 0.5, 330 + v), 1100, 6000, 1), [(0, -26), (0.007, 0), (0.05, -9), (0.14, -24), (0.26, -60)]), 0.7); a = lift(take(*s["crack"][v % len(s["crack"])], 0.06), 0.2)
    tick = width(shape(highpass(a, 2600), [(0, 0), (0.004, -5), (0.03, -34), (0.06, -70)]), 0.5); return saturate(norm(mix((norm(x), 0), (gas, -8), (norm(tick), -7 if long else -12), (action(s, v), -13, 0.02))), 4)

# ---------- files ----------
def tidy(x): return trim(x, -34, 0.0008)
def recipes(s):
    """layer -> (count, builder, loudness target)"""
    return dict(own=(s["shots"], lambda i: tidy(blast(s, i, 2)), "shot"), action=(5, lambda i: action(s, i), "mechanic"), tail_out=(len(s["tails"]), lambda i: outdoor(s, i, s["tail"], 2), "tail"), tail_in=(4, lambda i: indoor(s, i, 2), "tail"),
        close=(s["shots"], lambda i: tidy(blast(s, i + 1, 1, crisp=2, low=-3)), "shot_mono"), mid=(len(s["mids"]), lambda i: tidy(middle(s, i)), "shot_mono"), far=(len(s["mids"]), lambda i: tidy(distant(s, i, 2.2 if s is LANZE else 1.8)), "shot_far"),
        echo=(4, lambda i: outdoor(s, i, 2.0 if s is LANZE else 1.7, 1), "tail"), quiet=(5, lambda i: tidy(quiet(s, i)), "shot"))
def name(s, layer, i): return f"heavy/{s['name']}_{layer}_{i + 1}.ogg"
def files(s, layer): return [name(s, layer, i) for i in range(recipes(s)[layer][0])]
def manifest():
    p = Part("heavy")
    for s, gain, near in ((LANZE, 2.5, 9), (BRECHER, 2, 6)):
        f = lambda layer: files(s, layer); long = s is LANZE
        p.sound(f"{s['name']}.fire", bus="weapons", near=near, far=420 if long else 300, rolloff=0.55 if long else 0.65, gain=gain, gainVar=0.6, rate=[0.985, 1.015], layers=[
            dict(name="shot", view="own", files=f("own")), dict(name="action", view="own", gain=-4 if long else -7, delay=0.03, files=f("action")),
            dict(name="tail", view="own", place="outdoor", solo=True, gain=3.5 if long else 1.5, files=f("tail_out")), dict(name="room", view="own", place="indoor", solo=True, gain=2.5 if long else 2, files=f("tail_in")),
            dict(name="close", view="world", range=[0, 0, 14, 30], files=f("close")), dict(name="mid", view="world", range=[14, 30, 46, 72], files=f("mid")),
            dict(name="far", view="world", range=[46, 72, 400, 420] if long else [46, 72, 280, 300], files=f("far")), dict(name="echo", view="world", place="outdoor", solo=True, range=[0, 0, 46, 72], gain=1.5, files=f("echo"))])
        p.sound(f"{s['name']}.fire_suppressed", bus="weapons", near=4, far=110 if long else 70, rolloff=1, gain=-7, gainVar=0.8, rate=[0.98, 1.02], reverb=0.2, layers=[
            dict(name="shot", files=f("quiet")), dict(name="tail", view="own", place="outdoor", solo=True, gain=-8, files=f("tail_out")), dict(name="room", view="own", place="indoor", solo=True, gain=-7, files=f("tail_in"))])
    p.write()

if __name__ == "__main__":
    want = sys.argv[1:]; guns = [s for s in (LANZE, BRECHER) if s["name"] in want] or [LANZE, BRECHER]; only = [w for w in want if w not in ("lanze338", "brecher12")]
    for s in guns:
        for layer, (count, make, kind) in recipes(s).items():
            if only and layer not in only: continue
            for i in range(count): save(name(s, layer, i), make(i), kind, quality=7 if layer == "own" else 6)
            print(s["name"], layer, count, flush=True)
    manifest()
