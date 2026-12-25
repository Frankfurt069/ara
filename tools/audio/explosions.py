"""Builds everything of the part "explosions" from CC0 recordings. Sources: docs/credits/audio-explosions.md.
  $PY tools/audio/explosions.py [close mid far shock tail_out tail_in debris bits water ring smoke bounce]     no argument = everything, "manifest" = only the json
explosion        positioned, mono: close -> mid -> far by distance
explosion.shock  flat, stereo: pressure wave and dirt wash around the head, only near the blast
explosion.tail   flat, stereo: what yard or hall answer, by the zone of the listener
explosion.debris shower of fragments (plus .metal, .wood), explosion.bit.* single pieces that land around the blast, explosion.water
ear.ring, smoke.hiss, grenade.bounce (plus .metal .wood .dirt .water)"""
from build import *
import rifle
from rifle import take, follow, lift, shape, width, norm, thump, darken, room, balance, smooth_hits, smooth_body, db
from scipy.ndimage import gaussian_filter1d

CC0 = LIBRARY / "lavender-cc0-sounds"
BANG, SFX2, WM = CC0 / "25-CC0-bang-sfx", CC0 / "100-cc0-sfx-2", CC0 / "100-CC0-wood-metal-SFX"
FALL = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-explosions/lib")  # copies of three more packs of the same library, see the credits
rifle.R.update({k: FIREARMS / v for k, v in dict(x_a="Nova/O_21P.wav", x_b="Mossberg/N_30P.wav", x_c="CD/H_21P.wav", x_d="Tikka/W_29P.wav",
    x_a_mid="Nova/O_17P.wav", x_b_mid="Mossberg/N_26P.wav", x_c_mid="CD/H_16P.wav", x_d_mid="Mosin Nagant/M_26P.wav").items()})
TARGET.update(blast=-11.0, blast_mid=-12.0, blast_far=-15.0, shock=-12.0, blast_tail=-18.0, debris=-19.0, bit=-19.0, ring=-24.0, hiss=-20.0, bounce=-19.0)

# ---------- helpers ----------
_cache = {}
def raw(path):
    if path not in _cache:
        x = stereo(load(path)); _cache[path] = x
        if path.name == "bfh1_rock_falling_01.ogg": _cache[path] = lowpass(x, 4200, 6)  # stones in it ring like glasses at 6.9 and 8.3 kHz
    return _cache[path]
def real(path, tune=1.0, seconds=2.0, threshold=-16):
    """A recording from its attack on, tape-pitched, filled up to `seconds`."""
    x = trim(raw(path), threshold, 0.0008); return norm(pad(pitch(x, tune) if tune != 1 else x, seconds * SR))
def field(seconds, rt, seed, colour=0.0): return np.stack([noise(seconds, colour, seed * 2 + c) * 10 ** (-3 * np.arange(int(seconds * SR)) / SR / rt).astype(np.float32) for c in range(2)], 1)
def smear(x, seconds, rt, seed, colour=0.0):
    """Scatter a sound over many short paths: single hits become a wash, the tone stays."""
    x = stereo(x); ir = field(seconds, rt, seed, colour); return norm(np.stack([convolve(x[:, c], ir[:, c]) for c in range(2)], 1))
def ch(x, n): return x if n == 2 else mono(width(x, 0))
def rnd(seed): r = np.random.default_rng(seed); return r, lambda a: 1 + (r.random() * 2 - 1) * a
def drift(r, n, seconds):
    """Smooth random curve, about one bend per 3 x `seconds`, standard deviation 1."""
    m = int(n / SR / seconds) + 8; return np.interp(np.arange(n) / SR / seconds, np.arange(m), (y := gaussian_filter1d(r.standard_normal(m), 1.1)) / y.std())

# ---------- the blast ----------
#            crack        body                     second body              tune
KITS = [(("x_a", 0), "cannon_01.ogg", 0.60, "bang_04.ogg", 0.50), (("x_c", 0), "cannon_04.ogg", 0.56, "fw_03.ogg", 0.52), (("x_b", 0), "bang_01.ogg", 0.58, "cannon_02.ogg", 0.50),
        (("x_a", 1), "cannon_03.ogg", 0.54, "fw_06.ogg", 0.55), (("x_d", 0), "bang_09.ogg", 0.62, "cannon_01.ogg", 0.47), (("x_c", 1), "bang_05.ogg", 0.55, "cannon_04.ogg", 0.50)]
ROCK = ["bfh1_rock_breaking_01.ogg", "bfh1_breaking_02.ogg", "bfh1_breaking_03.ogg", "bfh1_rock_falling_01.ogg", "bfh1_falling_04.ogg", "bfh1_rock_falling_03.ogg"]
CLOSE_TONE = [-7, -2.5, -2.5, -4, -5.5, -7, -8.5, -11, -17]
def sub(v, seconds=1.1):
    """The pressure under the recordings, which small microphones roll off: a falling push and slow, rough air."""
    r, j = rnd(40 + v); t = np.arange(int(seconds * SR)) / SR; a = thump(118 * j(0.08), 31 * j(0.06), 0.075, seconds, 0.75)
    b = shape(highpass(lowpass(noise(seconds, 1.4, 90 + v), 120, 2), 24), [(0, -22), (0.012, 0), (0.12, -2), (0.45, -16), (seconds, -60)]); return norm(mix((a, 0), (norm(b), -4)))
def blast(v, n, seconds=1.7):
    """Shock front (big bore, pitched down) + two real detonations far below their pitch + ground breaking up + fire + pressure, glued by saturation."""
    (key, shot), f1, t1, f2, t2 = KITS[v % len(KITS)]; r, j = rnd(10 + v); t1 *= j(0.03); t2 *= j(0.03)
    front = lift(highpass(pitch(take(key, shot, 0.5), 0.66 * j(0.04)), 90), 0.45); front = shape(pad(front, 0.5 * SR), [(0, 0), (0.012, 0), (0.05, -7), (0.18, -20), (0.5, -60)])
    a = lift(real(BANG / f1, t1, seconds), 0.4, ms=6, most=16, hold=14); b = lift(lowpass(real(BANG / f2, t2, seconds), 5000), 0.35, ms=8, most=14, hold=18)
    dirt = smear(real(FALL / ROCK[v % len(ROCK)], 0.62 * j(0.06), 0.9), 0.16, 0.2, 200 + v, 0.3); dirt = shape(highpass(dirt, 260), [(0, -20), (0.022, -3), (0.06, 0), (0.22, -5), (0.6, -22), (1.06, -60)])
    crackle = highpass(real(FALL / ROCK[(v + 2) % len(ROCK)], 0.8 * j(0.08), 0.8), 1800); crackle = shape(crackle, [(0, -14), (0.03, 0), (0.25, -8), (0.8, -50)])
    fire = np.stack([shape(bandpass(noise(0.9, 0.7, 60 + 2 * v + i), 180, 3800, 1), [(0, -30), (0.02, -8), (0.075, 0), (0.2, -6), (0.5, -24), (0.9, -60)]) for i in range(2)], 1)
    x = pad(mix((norm(front), 1.5), (a, -1), (b, -2, 0.004), (norm(dirt), -5, 0.002), (norm(crackle), -11, 0.012), (norm(fire), -7), (sub(v), 0.5, 0.002)), seconds * SR)
    x = shape(x, [(0, 3), (0.008, 3), (0.022, -1), (0.05, 0), (0.17, 0), (0.32, -3), (0.6, -10), (1.0, -22), (seconds, -60)])
    x = smooth_body(x, 4.5, 0.1, 0.16); x = balance(x, CLOSE_TONE, 10); x = saturate(norm(x), 9)
    # After the glue: the front stands alone for 10 ms, the ear gets a gap, then the mass arrives and crumbles away unevenly.
    snap = shape(highpass(stereo(pad(front, seconds * SR)), 1400), [(0, 0), (0.009, 0), (0.03, -26), (0.2, -70), (seconds, -90)]); x = shape(x, [(0, 4.5), (0.009, 4), (0.018, -2), (0.034, -1), (0.062, 0.5), (0.16, 0), (seconds, -8)])
    x = crumble(mix((norm(x), 0), (norm(snap), -7)), 7000 + v, 0.09)
    return width(x, 0.9, 170) if n == 2 else ch(x, 1)
def crumble(x, seed, start, depth=3.2):
    """Uneven decay: broken ground does not fade like a noise burst. Slow random level steps in dB, growing from `start` on."""
    r = np.random.default_rng(seed); g = drift(r, len(x), 0.01) * 0.55 + drift(r, len(x), 0.032) * 0.6
    k = np.clip((np.arange(len(x)) / SR - start) / 0.12, 0, 1); return rifle._apply(x, 10 ** (g * k * depth / 20))
def close(v): return tidy(blast(v, 1))
def tidy(x): return trim(x, -30, 0.0012)

def middle(v):
    """30 to 60 m: a hard but rounded knock, the ground coming through, the first answer of the walls."""
    (key, _), f1, t1, f2, t2 = KITS[v % len(KITS)]; L = 2.2; r, j = rnd(70 + v)
    a = lift(real(BANG / f1, 0.7 * j(0.04), L), 0.4, ms=8, most=16, hold=20); b = pad(lowpass(ch(blast(v + 1, 2), 2), 1500), L * SR); m = take(["x_a_mid", "x_c_mid", "x_b_mid", "x_d_mid"][v % 4], v // 4, 1.9, align=False); m = pad(pitch(lift(highpass(m, 80), 0.45, ms=6, most=20, hold=20), 0.72), L * SR)
    x = mix((a, -1), (norm(b), 0), (norm(m), -5, 0.003)); x = smear_keep(x, 0.018, 300 + v, 0.55); x = shape(pad(x, L * SR), [(0, 1), (0.02, 0), (0.18, 0), (0.4, -6), (0.9, -17), (1.5, -32), (L, -64)])
    x = crumble(smooth_body(x, 4, 0.1, 0.16), 7100 + v, 0.12, 2.5); x = darken(x, 7500, 1500, 1.5); x = balance(x, [-8, -2.5, -2, -4, -7, -11, -16, -23, -33], 9); return tidy(ch(saturate(norm(x), 6.5), 1))
def smear_keep(x, seconds, seed, amount): return mix((norm(x), 0), (smear(x, seconds * 5, seconds * 6, seed), 20 * math.log10(amount)))

THUNDER = SFX2 / "sfx100v2_thunder_01.ogg"
def distant(v):
    """Beyond 60 m: the attack is gone, a boom that is felt first and then rolls away. The roll is real thunder and real report echo."""
    L = 3.6; r, j = rnd(110 + v); b = pad(ch(blast(v + 2, 2), 2), L * SR); boom = smear(lowpass(b, 520), 0.12, 0.16, 400 + v, 0.6); boom = pad(boom, L * SR)
    th = raw(THUNDER); i = int((0.95 + 0.5 * (v % 3)) * SR); th = pitch(th[i: i + int(3.2 * SR)], 0.86 * j(0.08)); th = shape(pad(th if v % 2 else th[:, ::-1], L * SR), [(0, -30), (0.2, -4), (0.5, 0), (1.6, -5), (L, -40)])
    e = take(["x_c_mid", "x_a_mid", "x_d_mid", "x_b_mid"][v % 4], v // 4, 2.4, align=False)[int(0.1 * SR):]; e = pad(pitch(lift(highpass(e, 90), 0.4, ms=30, most=16, hold=40), 0.62), L * SR); e = shape(e, [(0, -20), (0.15, 0)])
    x = mix((boom, 0), (norm(th), -8), (norm(smooth_hits(e, 4)), -9)); x = shape(pad(x, L * SR), [(0, 0), (0.22, 0), (0.6, -6), (1.4, -15), (2.5, -30), (L, -62)]); x = darken(x, 2600, 420, 2.2)
    x = balance(x, [-6, -1.5, -2.5, -6, -11, -18, -28, -40, -50], 9); return trim(ch(saturate(norm(x), 5), 1), -26, 0.004)

# ---------- around the listener ----------
def shock(v):
    """Pressure wave and the dirt that is thrown past the head. Wide, very low and airy, hardly any middle: the middle belongs to the positioned blast."""
    L = 1.5; r, j = rnd(150 + v); push = stereo(sub(v + 7, 1.2)); b = pad(blast(v + 3, 2), L * SR); wide = width(highpass(b, 120), 2.2, 120); wide = (wide - np.repeat(mono(wide)[:, None] * 0.55, 2, 1)).astype(np.float32)
    grit = np.zeros((int(L * SR), 2), np.float32)
    for i in range(46):  # small stones fly past, close to the ears
        g = grain(r, ["bfh1_rock_falling_05.ogg", "bfh1_rock_falling_06.ogg", "bfh1_rock_falling_09.ogg", "bfh1_rock_breaking_03.ogg", "stones_01.ogg"], 0.05, 0.7, 1.4); t = 0.03 + 0.75 * r.random() ** 1.7; place(grit, g, t, r.uniform(-1, 1), -14 * t - 9 * r.random())
    air = np.stack([shape(bandpass(noise(0.7, 0.4, 500 + 2 * v + c), 900, 9000, 1), [(0, -20), (0.008, 0), (0.09, -7), (0.35, -26), (0.7, -60)]) for c in range(2)], 1)
    x = pad(mix((push, 0), (norm(wide), -5), (norm(grit), -8), (norm(air), -12)), L * SR); x = shape(x, [(0, -2), (0.01, 0), (0.25, 0), (0.7, -14), (L, -60)])
    x = balance(x, [-3, -1.5, -6, -10, -13, -13, -13, -14, -18], 8); return tidy(width(saturate(norm(x), 8), 1.25, 130))
def tail_out(v):
    """The yard: slaps from halls and quay wall, the echo of real reports, and a low roll that leaves over the sea."""
    L = 4.2; r, j = rnd(190 + v); src = blast(v + 1, 2)[: int(0.5 * SR)]; parts = []
    for i, (t, g) in enumerate([(0.13, -1), (0.24, -3), (0.41, -4.5), (0.68, -8), (1.05, -12)]):
        s = 0.03 + 0.03 * i; y = pad(smear(lowpass(src, 3800 * 0.66 ** i), s * 4, s * 5, 600 + 10 * v + i), 1.2 * SR); p = (0.4 + 0.45 * r.random()) * (1 if (i + v) % 2 else -1)
        parts.append((np.stack([y[:, 0] * min(1, 1 - p * 0.75), y[:, 1] * min(1, 1 + p * 0.75)], 1).astype(np.float32), g, t * j(0.12)))
    e = take(["x_c_mid", "x_a_mid", "x_d_mid", "x_b_mid"][v % 4], v // 4, 3.0, align=False)[int(0.12 * SR):]; e = lift(highpass(pitch(e, 0.68), 90), 0.36, ms=30, most=16, hold=40); hi = highpass(e, 2200); e = smooth_hits(smooth_hits(e - hi), 4) + smooth_hits(smooth_hits(hi, 4), 2); e = pad(e, L * SR)
    th = raw(THUNDER)[int((1.0 + 0.35 * v) * SR):]; th = pad(pitch(th, 0.9 * j(0.06)), L * SR); th = shape(th, [(0, -40), (0.35, -3), (0.8, 0), (L, -26)]); roll = smear(lowpass(src, 260), L, L * 0.75, 700 + v, 0.9); roll = pad(highpass(roll, 30), L * SR)
    x = pad(mix((norm(e), 0), (norm(th), -5), (roll, -3), (norm(mix(*parts)), -1)), L * SR); x = darken(width(x, 1.1, 110), 6000, 700, L * 0.65); x = balance(x, [-10, -4.5, -3, -3.5, -6, -10, -16, -24, -34], 9)
    return norm(shape(x, [(0, -16), (0.08, 0), (0.5, 0), (1.2, -6), (2.4, -17), (3.4, -32), (L, -62)]))
def tail_in(v):
    """The hall: hard early reflections from concrete and steel, then a dark, dense field with the full weight, and sheet metal that rattles along."""
    L = 2.9; src = highpass(ch(blast(v + 2, 2), 1)[: int(0.45 * SR)], 38); x = pad(convolve(src, room(L, 2.3, 900 + v, bright=4600, first=0.007, spread=0.05)), L * SR)
    sheet = smear(real(WM / f"metal_sheet_0{1 + v}.ogg", 0.7, 1.2), 0.5, 0.7, 960 + v); sheet = shape(pad(bandpass(sheet, 250, 3500, 1), L * SR), [(0, -30), (0.08, -3), (0.2, 0), (0.9, -14), (L, -60)])
    x = mix((norm(x), 0), (norm(sheet), -15)); x = balance(x, [-10, -4, -2.5, -3.5, -5.5, -8.5, -13, -19, -29], 8); return norm(saturate(norm(shape(x, [(0, -6), (0.04, 0), (0.5, -2), (1.6, -16), (2.4, -34), (L, -62)])), 4))

# ---------- fragments ----------
def gate(x, k=0.45):
    """Room noise between the hits goes down, so that many layered pieces stay clear."""
    e = follow(x, 3); return rifle._apply(x, gaussian_filter1d((e / e.max()) ** k, SR * 0.0008))
def grain(r, names, seconds, lo, hi, best=False):
    """A short piece of a falling or breaking recording, starting on one of its hits (best = the loudest one)."""
    p = FALL / names[int(r.integers(len(names)))]; x = raw(p); key = ("on", p)
    if key not in _cache: _cache[key] = onsets(x, 0.05, -20) or [0.0]
    h = _cache[key]; at = max(h, key=lambda t: np.abs(cut(x, t, 0.02)).max()) if best else h[int(r.integers(len(h)))]; s = cut(x, max(0, at - 0.0015), seconds * 1.6); s = pitch(mono(s), lo * (hi / lo) ** r.random())[: int(seconds * SR)]; s = fades(s, 0.0005, min(seconds * 0.6, len(s) / SR * 0.6)); return norm(gate(highpass(s, 90 if names is STONE else 200))) if len(s) > 200 and np.abs(s).max() > 0 else np.zeros(1, np.float32)
def place(out, s, t, pan, gain):
    i = int(t * SR); n = min(len(s), len(out) - i)
    if n <= 0: return
    if out.ndim == 1: out[i: i + n] += s[:n] * db(gain)
    else: a = (pan + 1) * math.pi / 4; out[i: i + n] += s[:n, None] * np.array([math.cos(a), math.sin(a)], np.float32) * 1.2 * db(gain)
STONE = ["bfh1_rock_falling_01.ogg", "bfh1_rock_falling_03.ogg", "bfh1_rock_falling_04.ogg", "bfh1_rock_falling_08.ogg", "bfh1_rock_breaking_01.ogg", "bfh1_rock_hit_01.ogg", "stones_02.ogg", "stones_03.ogg", "stones_04.ogg", "item_stone_01.ogg"]
FINE = ["bfh1_rock_falling_05.ogg", "bfh1_rock_falling_06.ogg", "bfh1_rock_falling_07.ogg", "bfh1_rock_falling_09.ogg", "bfh1_rock_breaking_02.ogg", "bfh1_rock_breaking_03.ogg", "item_stone_03.ogg", "stones_01.ogg"]
STEEL = ["bfh1_metal_falling_01.ogg", "bfh1_metal_falling_02.ogg", "bfh1_metal_falling_03.ogg", "bfh1_metal_hit_01.ogg", "bfh1_metal_hit_02.ogg", "bfh1_metal_hit_03.ogg", "bfh1_metal_hit_04.ogg", "bfh1_metal_hit_05.ogg", "bfh1_metal_hit_06.ogg"]
WOOD = ["bfh1_wood_breaking_02.ogg", "bfh1_wood_breaking_03.ogg", "bfh1_wood_breaking_04.ogg", "bfh1_wood_falling_01.ogg", "bfh1_wood_falling_02.ogg", "bfh1_wood_hit_01.ogg", "bfh1_wood_hit_02.ogg", "bfh1_wood_hit_03.ogg"]
GLASS = ["bfh1_glass_breaking_01.ogg", "bfh1_glass_breaking_03.ogg", "bfh1_glass_breaking_04.ogg", "bfh1_glass_falling_01.ogg", "bfh1_glass_falling_02.ogg", "bfh1_glass_falling_03.ogg", "bfh1_glass_falling_04.ogg"]
def shower(v, kind):
    """What comes down again. Small and light pieces are many and late, big ones few; the flight time spreads them over about two seconds."""
    L = 2.8; r, j = rnd(1000 + v + 50 * len(kind)); out = np.zeros(int(L * SR), np.float32); big = dict(stone=STONE, metal=STEEL, wood=WOOD)[kind]
    def rain(names, count, seconds, lo, hi, first, spread, loud, soft):
        for _ in range(count): t = first + spread * r.beta(1.6, 3.2); place(out, grain(r, names, seconds, lo, hi), t, 0, loud - (loud - soft) * r.random() - 7 * (t / L))
    rain(FINE, 150, 0.06, 0.75, 1.7, 0.04, 2.5, -15, -34); rain(big, 22 if kind == "stone" else 13, 0.18, 0.7, 1.25, 0.08, 2.2, -6, -20); rain(STONE, 6, 0.35, 0.5, 0.75, 0.12, 1.6, 0, -9)
    if kind != "stone": rain(big, 4, 0.4, 0.6, 0.9, 0.2, 1.3, 0, -6)
    sand = raw(FALL / "loop_rain.ogg"); i = int(r.uniform(0.2, max(0.3, len(sand) / SR - L - 0.2)) * SR); sand = shape(pad(highpass(mono(sand[i: i + int(L * SR)]), 1500), L * SR), [(0, -40), (0.12, -8), (0.5, 0), (1.2, -5), (2.2, -24), (L, -60)])
    x = mix((norm(out), 0), (norm(sand), -20)); x = highpass(shape(x, [(0, -8), (0.1, 0), (1.9, 0), (2.4, -10), (L, -50)]), 70); x = lift(x, 0.12, ms=4, most=8, hold=12); return norm(saturate(norm(limit(norm(x), -3)), 1.5))
def bit(v, kind):
    """One piece: it lands, jumps once or twice, lies still."""
    r, j = rnd(2000 + v * 7 + len(kind) * 100); names = dict(stone=STONE, metal=STEEL, glass=GLASS, wood=WOOD)[kind]; name = [names[(v * 2 + 1) % len(names)]]; lo, hi = dict(stone=(0.6, 0.85), metal=(0.62, 0.95), glass=(0.8, 1.05), wood=(0.65, 0.9))[kind]
    out = np.zeros(int(1.0 * SR), np.float32); tune = lo * (hi / lo) ** r.random(); t, gap, g = 0.0, 0.2 * j(0.3), 0.0
    for k in range(1 if kind == "glass" else 3): place(out, grain(r, name if k == 0 else [names[int(r.integers(len(names)))]] if kind == "glass" else name, [0.42, 0.2, 0.12][k], tune * (1 + 0.05 * k), tune * (1.02 + 0.08 * k), best=True), t, 0, g); t += gap; gap *= 0.62; g -= 7 + 3 * r.random()
    x = highpass(out, 180 if kind == "metal" else 80); x = lift(x, 0.1, ms=3, most=8, hold=8); return trim(norm(shape(x, [(0, 0), (0.5, -4), (0.95, -50)])), -30, 0.0008)
def water(v):
    """Under the surface: the crack is swallowed, a deep push, then the column falls back."""
    L = 3.0; r, j = rnd(1300 + v); b = pad(ch(blast(v, 2), 1), L * SR); b = shape(lowpass(b, 420, 2), [(0, -8), (0.02, 0), (0.5, -10), (1.2, -40), (L, -80)]); out = np.zeros(int(L * SR), np.float32)
    burst = [f"splash_0{k}.ogg" for k in (1, 3, 5, 7)] + ["splash_11.ogg", "splash_13.ogg"]
    for k in range(5): place(out, norm(mono(real(FALL / burst[(v + k) % 6], 0.55 * j(0.15), 1.6))), 0.01 + 0.05 * k * j(0.4), 0, -1.5 * k)
    for _ in range(60): t = 0.5 + 2.0 * r.beta(1.8, 2.6); place(out, grain(r, burst + ["splash_06.ogg", "splash_12.ogg", "splash_15.ogg"], 0.2, 0.6, 1.3), t, 0, -9 - 14 * r.random() - 4 * t)
    x = mix((norm(b), 0), (norm(shape(out, [(0, 0), (1.6, 0), (2.5, -14), (L, -50)])), -2)); return tidy(norm(saturate(norm(balance(x, [-8, -3, -4, -7, -8, -8, -8, -10, -17], 8)), 6)))

# ---------- ears, smoke, bounce ----------
def ring(v):
    """Ringing ears: a few close, slightly unsteady tones inside a very narrow hiss, different in each ear. It swells while the world goes dull, then fades for seconds."""
    L = 5.5; t = np.arange(int(L * SR)) / SR; out = []
    for c in range(2):
        r = np.random.default_rng(3000 + 10 * v + c); y = np.zeros(len(t))
        for f, g in ((3950, -10), (5230, 0), (5262, -5), (6910, -8), (8350, -15)):
            f = f * (1 + 0.012 * (r.random() - 0.5) + 0.03 * v); wob = np.cumsum(drift(r, len(t), 0.08)); wob *= 6 / np.abs(wob).max(); y += db(g) * np.sin(2 * math.pi * f * t + wob + 6.28 * r.random()) * (1 + 0.25 * np.sin(2 * math.pi * (0.7 + r.random()) * t + 6 * r.random()))
        n = noise(L, 0, 3100 + 10 * v + c); b, a = signal.iirpeak(5230 * (1 + 0.03 * v), 9, fs=SR); n = signal.lfilter(b, a, n); out.append(y / np.abs(y).max() + 0.5 * n / np.abs(n).max())
    x = norm(np.stack(out, 1).astype(np.float32)); m = mono(x)[:, None]; x = (x * 0.75 + m * 0.35).astype(np.float32); return norm(shape(x, [(0, -46), (0.12, -12), (0.35, 0), (1.0, -2), (2.5, -13), (4.2, -30), (L, -60)]))
def hiss(v):
    """The smoke pot: cap and fuse pop, then gas under pressure that gets weaker, lower and starts to sputter."""
    L = 11.0; r, j = rnd(4000 + v); n = int(L * SR); src = np.concatenate([mono(raw(SFX2 / "sfx100v2_air_01.ogg"))[int(0.25 * SR): int(1.6 * SR)], mono(raw(SFX2 / "sfx100v2_air_02.ogg"))[int(0.2 * SR): int(0.75 * SR)]]); out = np.zeros(n + SR, np.float32); w = np.hanning(int(0.18 * SR)).astype(np.float32) ** 0.5
    src = np.stack([src]); src = src[0]; e = follow(src, 25); src = norm(src / (e / e.max() + 0.03))  # even level, so the grains do not pump
    for k in range(int(L / 0.06)): q = pitch(src[(i := int(r.integers(len(src) - int(0.3 * SR)))): i + int(0.28 * SR)], 0.72 * j(0.1))[: len(w)]; i = int(k * 0.06 * SR * j(0.002)); out[i: i + len(q)] += q * w[: len(q)]
    air = norm(out[:n]); jet = norm(bandpass(noise(L, 0.35, 4100 + v), 1500, 9500, 1)); breath = norm(bandpass(noise(L, 1.0, 4200 + v), 140, 900, 1)); t = np.arange(n) / SR
    slow = drift(r, n, 0.055) / 3; fast = drift(r, n, 0.0055) / 3.5; spit = np.clip((t - 5) / 5, 0, 1); flutter = 1 + (0.2 + 0.5 * spit) * slow + (0.18 + 0.6 * spit) * fast
    x = (air * 0.8 + jet * 0.5 + breath * 0.5) * np.clip(flutter, 0.02, 3).astype(np.float32); x = darken(norm(x), 11000, 2600, L); x = shape(x, [(0, -30), (0.05, 1), (0.6, 2), (1.5, 0), (4, -3), (7, -9), (9.5, -20), (L, -60)])
    pop = mix((norm(shape(highpass(ch(take("x_c", 0, 0.2), 1), 200), [(0, 0), (0.02, -6), (0.12, -30), (0.2, -60)])), -3), (thump(210, 90, 0.015, 0.12, 0.1), -4), (norm(mono(real(WM / "metal_hit_04.ogg", 1.1, 0.2))), -10, 0.004)); return norm(mix((lift(norm(x), 0.1), 0), (pop, 1.5)))[: n]
def bounce(v, kind):
    """A heavy little steel body on the ground: knock of the shell plus the voice of the floor, sometimes a second, small touch."""
    r, j = rnd(5000 + v + 30 * len(kind)); shell = [WM / "metal_hit_01.ogg", WM / "metal_hit_05.ogg", CC0 / "100-CC0-SFX/metal_11.ogg", SFX2 / "sfx100v2_metal_04.ogg", WM / "metal_hit_04.ogg"][v % 5]
    s = highpass(mono(real(shell, 0.92 * j(0.07), 0.3)), 380); s = shape(s, [(0, 0), (0.03, -3), (0.12, -18), (0.3, -60)]); knock = thump(270 * j(0.1), 140, 0.012, 0.09, 0.07)
    floor = dict(concrete=(["bfh1_rock_hit_01.ogg", "bfh1_rock_falling_04.ogg", "stones_04.ogg"], 0.12, 0.8, -4), metal=(STEEL[3:], 0.4, 0.75, 1), wood=(["bfh1_wood_hit_01.ogg", "bfh1_wood_hit_02.ogg", "bfh1_wood_hit_03.ogg"], 0.2, 0.7, 2), dirt=(["bfh1_rock_falling_05.ogg", "bfh1_rock_falling_06.ogg"], 0.12, 0.55, -3), water=(["splash_02.ogg", "splash_08.ogg", "splash_14.ogg"], 0.6, 0.85, 4))[kind]
    f = grain(r, floor[0], floor[1], floor[2] * 0.93, floor[2] * 1.07); soft = dict(concrete=0, metal=1, wood=-5, dirt=-11, water=-14)[kind]; x = mix((norm(s), soft), (knock, -5 if kind != "dirt" else 0), (f, floor[3]))
    if kind in ("dirt", "water"): x = lowpass(x, 5200 if kind == "dirt" else 9000, 1)
    y = mix((x, 0), (pitch(x, 1.06 * j(0.03)), -11 - 5 * r.random(), 0.07 + 0.05 * r.random())) if kind in ("concrete", "metal") else x; return trim(norm(lift(shape(y, [(0, 0), (0.35, -12), (0.62, -60)]), 0.15)), -26, 0.0008)

# ---------- files ----------
def end(x, floor=-52):
    """Cut what nobody hears any more: decoded sound costs memory. A 60 ms fade closes the file."""
    e = follow(x, 10); i = int(np.flatnonzero(e > e.max() * db(floor))[-1]); return fades(x[: min(len(x), i + int(0.06 * SR))], 0.0002, 0.06)
JOBS = dict(close=(6, close, "blast"), mid=(5, middle, "blast_mid"), far=(5, distant, "blast_far"), shock=(5, shock, "shock"), tail_out=(4, tail_out, "blast_tail"), tail_in=(3, tail_in, "blast_tail"), water=(3, water, "blast_mid"), ring=(2, ring, "ring"), smoke=(2, hiss, "hiss"),
    **{f"debris_{k}": (c, lambda v, k=k: shower(v, k), "debris") for k, c in dict(stone=5, metal=3, wood=3).items()}, **{f"bit_{k}": (c, lambda v, k=k: bit(v, k), "bit") for k, c in dict(stone=6, metal=6, glass=4, wood=4).items()},
    **{f"bounce_{k}": (c, lambda v, k=k: bounce(v, k), "bounce") for k, c in dict(concrete=5, metal=5, wood=4, dirt=4, water=3).items()})
def files(job): return [f"explosions/{job}_{i + 1}.ogg" for i in range(JOBS[job][0])]
def manifest():
    p = Part("explosions"); one = dict(bus="explosions", travel=True)
    p.sound("explosion", bus="explosions", near=9, far=420, rolloff=0.5, gain=1, gainVar=0.5, rate=[0.97, 1.03], reverb=0.35, priority=96, max=4, minGap=0.04, layers=[
        dict(name="close", range=[0, 0, 24, 42], files=files("close")), dict(name="mid", range=[24, 42, 58, 84], files=files("mid")), dict(name="far", gain=3.5, range=[58, 84, 400, 420], files=files("far"))])
    p.sound("explosion.shock", bus="explosions", gain=-3, gainVar=0.5, rate=[0.97, 1.03], reverb=0, priority=95, max=2, files=files("shock"))
    p.sound("explosion.tail", bus="explosions", gain=0, gainVar=0.5, rate=[0.96, 1.04], reverb=0, priority=88, max=3, layers=[dict(name="yard", place="outdoor", files=files("tail_out")), dict(name="hall", place="indoor", files=files("tail_in"))])
    for id, job in (("explosion.debris", "debris_stone"), ("explosion.debris.metal", "debris_metal"), ("explosion.debris.wood", "debris_wood")): p.sound(id, bus="explosions", near=6, far=60, rolloff=0.8, gain=0, gainVar=1, rate=[0.93, 1.07], reverb=0.25, priority=60, max=3, files=files(job))
    for k in ("stone", "metal", "glass", "wood"): p.sound(f"explosion.bit.{k}", bus="impacts", near=2.5, far=45, rolloff=0.9, gain=3, gainVar=3, rate=[0.86, 1.14], reverb=0.3, priority=45, max=6, travel=True, minGap=0, files=files(f"bit_{k}"))
    p.sound("explosion.water", bus="explosions", near=9, far=300, rolloff=0.6, gain=0, gainVar=0.5, rate=[0.95, 1.05], reverb=0.3, max=3, files=files("water"))
    p.sound("ear.ring", bus="ui", gain=8, rate=[0.97, 1.03], reverb=0, priority=97, max=1, files=files("ring"))  # bus "ui": the only world-independent one, so the ringing is not muffled by itself
    p.sound("smoke.hiss", bus="impacts", near=3.5, far=55, rolloff=0.9, gain=-1, rate=[0.96, 1.04], reverb=0.25, priority=62, max=4, files=files("smoke"))
    for id, k in (("grenade.bounce", "concrete"), ("grenade.bounce.metal", "metal"), ("grenade.bounce.wood", "wood"), ("grenade.bounce.dirt", "dirt"), ("grenade.bounce.water", "water")): p.sound(id, bus="impacts", near=2.5, far=45, rolloff=0.8, gain=4, gainVar=1, rate=[0.94, 1.06], priority=75, max=4, files=files(f"bounce_{k}"))
    p.write()

if __name__ == "__main__":
    want = sys.argv[1:]
    for job, (count, make, kind) in JOBS.items():
        if want and not any(job == w or job.startswith(w + "_") for w in want): continue
        for i in range(count): save(f"explosions/{job}_{i + 1}.ogg", end(make(i)), kind, quality=6)
        print(job, count, flush=True)
    manifest()
