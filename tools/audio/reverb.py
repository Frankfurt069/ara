"""Impulse responses for every zone of SALZWERK -> public/audio/reverb/*.ogg and reverb.json.

  PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
  $PY tools/audio/reverb.py [zone ...] [--rays 12000]

1. The level is read from src/map/layout.js (walls with their openings, roofs, containers, heaps, the blocks outside).
2. Sound is traced through it in seven octave bands: mirror reflections up to third order at their exact time and direction, everything
   scattered as an energy curve per millisecond and ear. So an echo in the yard comes from the wall that really stands there.
3. Outdoors the scattered part is filled with noise. Indoors it is filled with a measured room (Konsa set, CC0): the recording keeps its
   natural texture, its decay is bent to the traced one.
The direct sound is left out (the game plays it), time 0 of a file is its arrival. All files carry the same K-weighted energy (see `gain`).
"""
import argparse, json, math, subprocess, sys, zlib
import numpy as np
from build import *

IR = Path("/tmp/claude-0/s/922367658858/scratchpad/work/audio-reverb/src/kajahdus/konsa")  # github.com/lehtoroni/kajahdus, CC0 1.0
C, BANDS = 343.0, np.array([125, 250, 500, 1000, 2000, 4000, 8000.0])
AIR = np.array([.0004, .001, .0024, .005, .010, .028, .09]) * math.log(10) / 10  # energy per metre

# absorption and scattering per band
MAT = {
    "brick": ([.03, .03, .03, .04, .05, .07, .09], [.12, .15, .22, .32, .42, .5, .55]),      # with piers, sills, ledges
    "facade": ([.12, .10, .08, .08, .08, .09, .11], [.15, .22, .32, .42, .5, .55, .6]),      # blocks outside: windows and all
    "plaster": ([.16, .15, .14, .13, .13, .14, .16], [.1, .12, .18, .25, .3, .35, .4]),     # crumbling, wallpaper, open doors
    "concrete": ([.01, .015, .02, .02, .03, .04, .05], [.08, .1, .15, .2, .3, .4, .5]),
    "ground": ([.02, .03, .03, .04, .05, .07, .1], [.1, .15, .22, .32, .42, .5, .55]),       # wet, rough, puddles
    "wood": ([.15, .11, .10, .08, .08, .09, .1], [.1, .15, .2, .25, .3, .4, .5]),
    "metal": ([.25, .18, .10, .07, .06, .06, .08], [.2, .25, .35, .45, .5, .55, .6]),        # corrugated sheet, containers
    "salt": ([.15, .25, .40, .55, .65, .70, .75], [.4, .5, .6, .7, .8, .8, .8]),
    "clutter": ([.12, .15, .18, .22, .25, .28, .32], [.4, .5, .6, .7, .75, .8, .8]),
    "window": ([.55, .52, .50, .50, .48, .48, .5], [.1, .1, .12, .15, .2, .2, .25]),         # half of the panes are gone
    "water": ([.01, .01, .01, .01, .02, .02, .03], [.05, .08, .15, .25, .35, .45, .5]),
}
NAMES = list(MAT); ALPHA = np.array([MAT[n][0] for n in NAMES]); SCAT = np.array([MAT[n][1] for n in NAMES])

# source, ear, seconds, measured texture; damp = extra loss per bounce for what is not in the boxes (pipes, damp walls, rubbish);
# horizon = roll of the skyline behind the walls, dB against the rest of the reverb
PLACES = {
    "siedehalle": dict(src=(-24, 1.5, -14), ear=(-30, 1.7, -12.2), sec=3.2, texture="KONSA_STAIRS_3.wav", indoor=(-40, -12, -32, -8, 11)),
    "kontor": dict(src=(27, 1.5, -17), ear=(31, 1.7, -21), sec=1.1, texture="KONSA_CAFE_1.wav", damp=.07, indoor=(14, 38, -32, -14, 7.2)),
    "pumpenhaus": dict(src=(-29, 1.5, 19), ear=(-31, 1.7, 24), sec=1.9, texture="KONSA_AULA_1.wav", damp=.075, indoor=(-40, -24, 16, 30, 4.4)),
    "kristallhof": dict(src=(2, 1.5, -5), ear=(-4, 1.7, -5.4), sec=2.4, horizon=-7),
    "verladestrasse": dict(src=(20, 1.5, 21), ear=(14, 1.7, 21.6), sec=2.4, horizon=-8),
    "kai": dict(src=(41, 1.5, 0), ear=(40.4, 1.7, -6), sec=2.4, horizon=-6),
    "foerderbruecke": dict(src=(-3, 6.5, -1.4), ear=(3, 6.7, -1.6), sec=2.6, horizon=-4),
}

# ---------- level as boxes: centre, half size, turn, material ----------
def layout():
    js = "import('file://%s').then(({layout:l})=>console.log(JSON.stringify(l)))" % (ROOT / "src/map/layout.js")
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)

def boxes(L):
    out = []
    def add(mat, x0, x1, y0, y1, z0, z1): 
        if x1 > x0 and y1 > y0 and z1 > z0: out.append(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, 0.0, NAMES.index(mat)))
    def wall(w):
        mat = "plaster" if w["mat"].startswith("plaster") else "brick"; y, h, t, at = w["y"], w["h"], w["t"] / 2, w["at"]
        def piece(a, b, lo, hi, m=mat): add(m, *((a, b, y + lo, y + hi, at - t, at + t) if w["axis"] == "x" else (at - t, at + t, y + lo, y + hi, a, b)))
        p = w["from"]
        for a, b, lo, hi, kind in sorted(w["openings"]):
            piece(p, a, 0, h); piece(a, b, 0, lo); piece(a, b, hi, h); p = max(p, b)
            if kind == "window": piece(a, b, lo, hi, "window")
        piece(p, w["to"], 0, h)
    B = L["buildings"]
    for w in L["perimeter"] + [w for b in B.values() for w in b["walls"]] + B["kontor"]["partitions"]: wall(w)
    g = L["ground"]; ap = L["outside"]["apron"]; K = L["kai"]
    add("ground", ap["x0"], K["edgeX"], -2, 0, ap["z0"], 11); add("ground", ap["x0"], K["edgeX"], -2, g["street"]["y"], 11, ap["z1"]); add("water", K["edgeX"], 500, -3, K["waterY"], -420, 420)
    h, r = B["siedehalle"], B["siedehalle"]["roof"]; add("concrete", *h["footprint"][:2], 0, h["floorY"], *h["footprint"][2:])
    for i in range(r["count"]):
        z = r["z0"] + i * r["strip"]
        if i not in r["open"]: add("metal", r["x0"], r["x1"], r["y"], r["y"] + .15, z, z + r["strip"])
        else:  # broken skylight: every second field still has glass
            for x in np.arange(r["x0"], r["x1"], 5.6): add("window", x, x + 2.8, r["y"], r["y"] + .05, z, z + r["strip"])
    for p in h["pans"]: add("metal", p["x"] - p["w"] / 2, p["x"] + p["w"] / 2, 0, p["y"] + p["rim"], p["z"] - p["d"] / 2, p["z"] + p["d"] / 2)
    for c in h["catwalks"]: add("metal", c["x0"], c["x1"], c["y"] - .1, c["y"], c["z0"], c["z1"])
    f = h["frames"]
    for x in f["xs"]:
        add("clutter", x - .15, x + .15, *f["trussY"][:1], f["trussY"][0] + .5, f["z0"], f["z1"])
        for z in f["columnZ"]: add("metal", x - .2, x + .2, 0, 9, z - .2, z + .2)
    k = B["kontor"]; x0, x1, z0, z1 = k["footprint"]; add("wood", x0, x1, 0, k["floorY"], z0, z1); add("metal", x0, x1, 7.2, 7.4, z0, z1)
    for s in k["slabs"]: add("plaster", s["x0"], s["x1"], 3.2, 3.41, s["z0"], s["z1"])
    for x, y, z, _ in k["desks"]: add("clutter", x - .9, x + .9, y, y + .78, z - .45, z + .45)
    p = B["pumpenhaus"]; x0, x1, z0, z1 = p["footprint"]; add("concrete", x0, x1, 4.4, 4.6, z0, z1)
    for q in p["pumps"]: add("clutter", q["x"] - 1.6, q["x"] + 1.6, 0, 1.7, q["z"] - .8, q["z"] + .8)
    b = L["foerderbruecke"]; add("metal", b["x0"], b["x1"], b["y"] - .25, b["y"], b["z"] - b["width"] / 2, b["z"] + b["width"] / 2)
    for q in L["outside"]["blocks"]: add("facade", q["x"] - q["w"] / 2, q["x"] + q["w"] / 2, 0, q["h"], q["z"] - q["d"] / 2, q["z"] + q["d"] / 2)
    q = L["outside"]["chimney"]; add("facade", q["x"] - 1.5, q["x"] + 1.5, 0, q["h"], q["z"] - 1.5, q["z"] + 1.5)
    q = K["barge"]; add("metal", q["x"] - q["width"] / 2, q["x"] + q["width"] / 2, -2, 1.6, q["z"] - q["length"] / 2, q["z"] + q["length"] / 2)
    for q in L["heaps"]:
        for s, lo, hi in ((1, 0, .25), (.75, .25, .5), (.5, .5, .75), (.22, .75, .95)): add("salt", q["x"] - q["r"] * s * .88, q["x"] + q["r"] * s * .88, lo * q["h"], hi * q["h"], q["z"] - q["r"] * s * .88, q["z"] + q["r"] * s * .88)
    for q in L["props"]:
        s = np.array(L["kinds"][q["kind"]]) * q.get("size", 1) / 2; s[1] *= q.get("n", 1) if q["kind"] in ("sacks", "pallets") else 1
        mat = {"container": "metal", "truck": "metal", "wagon": "metal", "barrier": "concrete", "bricks": "brick"}.get(q["kind"], "clutter")
        out.append((q["x"], q["y"] + s[1] + (g["street"]["y"] if q["z"] > 11 else 0), q["z"], *s, q["rot"], NAMES.index(mat)))
    return np.array(out, np.float64)

# ---------- tracer ----------
class Scene:
    def __init__(self, b, keep=None):
        if keep: x0, x1, z0, z1, h = keep; b = b[(b[:, 0] + b[:, 3] > x0 - 1) & (b[:, 0] - b[:, 3] < x1 + 1) & (b[:, 2] + b[:, 5] > z0 - 1) & (b[:, 2] - b[:, 5] < z1 + 1)]
        self.c, self.h, self.mat = b[:, :3].astype(np.float32), b[:, 3:6].astype(np.float32), b[:, 7].astype(int); self.co, self.si = np.cos(b[:, 6]).astype(np.float32), np.sin(b[:, 6]).astype(np.float32)
    def _slab(self, o, d):
        p = o[:, None] - self.c; q = np.broadcast_to(d[:, None], p.shape); co, si = self.co, self.si  # rotation.y = r: local x axis is (cos r, 0, -sin r)
        L = np.stack([p[..., 0] * co - p[..., 2] * si, p[..., 1], p[..., 0] * si + p[..., 2] * co], -1); D = np.stack([q[..., 0] * co - q[..., 2] * si, q[..., 1], q[..., 0] * si + q[..., 2] * co], -1)
        D = np.where(np.abs(D) < 1e-7, 1e-7, D); a = (-self.h - L) / D; b = (self.h - L) / D; lo = np.minimum(a, b); hi = np.maximum(a, b); near = lo.max(-1); far = hi.min(-1)
        return np.where((near <= far) & (near > 1e-3), near, np.inf), lo
    def cast(self, o, d):
        """distance, box, normal"""
        if not len(o): return np.zeros(0), np.zeros(0, int), np.zeros((0, 3))
        T, I, N = [], [], []
        for s in range(0, len(o), 1500):
            oo, dd = o[s: s + 1500].astype(np.float32), d[s: s + 1500].astype(np.float32); t, lo = self._slab(oo, dd); i = t.argmin(1); r = np.arange(len(i)); T.append(t[r, i]); I.append(i)
            ax = lo[r, i].argmax(1); n = np.zeros((len(i), 3)); co, si = self.co[i], self.si[i]
            n[:, 0] = np.where(ax == 0, co, np.where(ax == 2, si, 0)); n[:, 1] = ax == 1; n[:, 2] = np.where(ax == 0, -si, np.where(ax == 2, co, 0)); n *= -np.sign((n * dd).sum(1))[:, None]; N.append(n)
        return np.concatenate(T), np.concatenate(I), np.concatenate(N)

def trace(sc, src, ear, sec, rays, rng, damp=0.0):
    """scattered energy [ms, band, ear] and a list of mirror reflections (time, direction, band gains). Energy 1 = the direct sound at 1 m."""
    n = int(sec * 1000); E = np.zeros((n, 7, 2)); paths = {}; src, ear = np.array(src, float), np.array(ear, float)
    k = np.arange(rays) + .5; y = 1 - 2 * k / rays; a = k * math.pi * (1 + 5 ** .5); s = np.sqrt(1 - y * y); d = np.stack([np.cos(a) * s, y, np.sin(a) * s], 1)
    o = np.repeat(src[None], rays, 0); e = np.ones((rays, 7)); far = np.zeros(rays); odds = np.ones(rays); pure = np.ones(rays, bool); walls = np.full((rays, 3), -1); planes = np.zeros((rays, 3, 4)); d0 = np.linalg.norm(ear - src)
    for step in range(400):
        t, i, nn = sc.cast(o, d)
        if step and step <= 3 and pure.any():  # a mirrored ray that passes the ear names a valid path; its exact length comes from the mirror image
            v = ear - o; m = (v * d).sum(1); miss = np.linalg.norm(v - m[:, None] * d, axis=1); ok = np.flatnonzero(pure & (m > 0) & (m < t) & (miss < np.minimum(1.6, .3 + .04 * (far + m))))
            for r in ok:
                key = tuple(walls[r, :step])
                if key in paths: continue
                p = src.copy()
                for j in range(step): q = planes[r, j]; p = p - 2 * (p @ q[:3] - q[3]) * q[:3]
                l = np.linalg.norm(ear - p); paths[key] = ((l - d0) / C, (p - ear) / l, e[r] / l ** 2 * np.exp(-AIR * l), step)
        hit = np.isfinite(t) & (far + np.where(np.isfinite(t), t, 0) < sec * C)
        o, d, e, far, odds, pure, walls, planes, t, i, nn = (z[hit] for z in (o, d, e, far, odds, pure, walls, planes, t, i, nn))
        if not len(o): break
        o = o + d * t[:, None] + nn * 2e-3; far = far + t; al, sb = ALPHA[sc.mat[i]], SCAT[sc.mat[i]]; e = e * (1 - al) * (1 - damp)
        if step >= 3: e /= odds[:, None]; odds[:] = 1; pure[:] = False  # odds: how likely it was to stay mirrored so far
        sb = np.where(pure[:, None], sb, 1.0)
        # scattered part straight to the ear
        v = ear - o; r = np.linalg.norm(v, axis=1); v /= r[:, None]; cos = (v * nn).sum(1); see = np.flatnonzero(cos > 0); tt, _, _ = sc.cast(o[see], v[see]); see = see[tt > r[see]]
        w = e[see] * sb[see] / odds[see][:, None] * (4 * cos[see] / np.maximum(r[see], 1) ** 2 / rays)[:, None] * np.exp(-AIR * (far + r)[see][:, None]); ms = ((far + r - d0)[see] / C * 1000).astype(int); ok = (ms >= 0) & (ms < n); side = -v[see, 0] * FACE[0] - v[see, 2] * FACE[1]
        for ch, g in ((0, .5 - .3 * side), (1, .5 + .3 * side)): np.add.at(E[:, :, ch], ms[ok], w[ok] * g[ok, None])
        # onwards: mirrored while the path is still pure, scattered otherwise
        p = np.where(pure, sb.mean(1), 1.0); diff = rng.random(len(o)) < p; key = i * 8 + (np.abs(nn) @ [1, 2, 3]).round().astype(int)
        u = rng.normal(size=(len(o), 3)); u /= np.linalg.norm(u, axis=1)[:, None]; u = u + nn; u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; mir = d - 2 * (d * nn).sum(1)[:, None] * nn
        if step < 3: walls[:, step] = key; planes[:, step, :3] = nn; planes[:, step, 3] = (nn * o).sum(1)
        # a pure path keeps its exact band gains; the chance of being chosen is undone as soon as it scatters
        was = pure; pure = was & ~diff; loose = was & diff
        e = np.where(pure[:, None], e * (1 - sb), np.where(loose[:, None], e * sb / (p * odds)[:, None], e)); odds = np.where(pure, odds * (1 - p), 1.0)
        d = np.where(diff[:, None], u, mir)
        if step > 2 and len(o) > 400:  # weak rays end, a few live on with more weight
            m = e.max(1) / e.max(1).mean(); live = rng.random(len(o)) < np.minimum(1, m * 1.5); g = np.minimum(1, m * 1.5); o, d, far, odds, pure, walls, planes = (z[live] for z in (o, d, far, odds, pure, walls, planes)); e = e[live] / g[live][:, None]
    single = {}  # one wall made of several boxes gives the same mirror image more than once
    for q in paths.values(): single.setdefault((round(q[0], 4), *q[1].round(2) + 0.0), q)
    return E, sorted(single.values(), key=lambda q: q[0])

def horizon(E, paths, level, rng):
    """The skyline is outside the traced boxes: single facades 90 to 350 m away, bent over the walls, so mostly low and never bright."""
    ms = len(E); t = np.arange(ms) / 1000; r = np.zeros((ms, 2)); have = E.sum(2).sum(0)[3] / 2 + sum(q[2][3] for q in paths if q[0] > .005)
    for _ in range(70):
        at = .24 + rng.gamma(2.2, .19); w = .03 + .07 * at; side = rng.uniform(-.85, .85); r += (np.exp(-.5 * ((t - at) / w) ** 2) / w * 10 ** (rng.normal(-14 * at, 3) / 10))[:, None] * [1 - side, 1 + side]
    r /= r.sum() / 2; return E + (r[:, None, :] * 10 ** (np.array([6, 4, 2, 0, -5, -13, -26]) / 10)[None, :, None] * have * 10 ** (level / 10))
FACE = (1.0, 0.0)  # world direction of the right ear

# ---------- energy to sound ----------
def weights(n):
    """Band weights over frequency, adding up to 1."""
    f = np.log2(np.maximum(np.fft.rfftfreq(n, 1 / SR), 1) / 125); W = np.array([np.where(np.abs(f - b) < 1, np.cos((f - b) * math.pi / 2) ** 2, 0) for b in range(7)]); W[0][f < 0] = 1; W[6][f > 6] = 1; return W
def bands(x):
    W = weights(len(x)); X = np.fft.rfft(x, axis=0); return np.stack([np.fft.irfft(X * w[:, None], len(x), axis=0) for w in W])
def smooth(x, ms): k = np.hanning(int(ms) * 2 + 3)[1:-1]; k /= k.sum(); return signal.oaconvolve(np.concatenate([x[:len(k)][::-1] * 0 + x[:1], x, x[-1:] * np.ones((len(k),) + (1,) * (x.ndim - 1))]), k.reshape((-1,) + (1,) * (x.ndim - 1)), "same", axes=0)[len(k): len(k) + len(x)]
def slope(E):
    """decay time per band from an energy curve (fit from -5 to -30 dB of the backward sum)"""
    S = np.cumsum(E[::-1], 0)[::-1]; L = 10 * np.log10(S / S[0] + 1e-12); out = []
    for b in range(L.shape[1]): q = np.flatnonzero((L[:, b] < -5) & (L[:, b] > -30)); out.append(-60 / np.polyfit(q / 1000, L[q, b], 1)[0] if len(q) > 5 else np.nan)
    return np.array(out)

def render(name, E, paths, sec, texture, rng):
    n = int(sec * SR); ms = E.shape[0]; t = np.arange(ms) / 1000; at = np.arange(n) / SR * 1000 - .5
    # the late part of a trace is thin: widen the averaging with time and continue it with a straight decay
    late = E.sum(2); rt = slope(late); env = np.zeros_like(E); fine, mid, wide = E, smooth(E, 6), smooth(E, 40)
    a, b = np.clip((t - .03) / .05, 0, 1)[:, None, None], np.clip((t - .2) / .2, 0, 1)[:, None, None]; env = fine * (1 - a) + mid * a * (1 - b) + wide * a * b
    S = np.cumsum(late[::-1], 0)[::-1]
    for k in range(7) if texture else ():  # the skyline outdoors has its own end
        q = np.flatnonzero(S[:, k] < S[0, k] * 10 ** (-3.2)); q = q[0] if len(q) else ms; q = min(q, ms - 1); ref = env[max(0, q - 60): q + 1, k].mean(0) * 10 ** (-6 * .03 / rt[k]); fall = 10 ** (-6 * (t[q:] - t[q]) / rt[k])
        env[q:, k] = ref * fall[:, None]
    if not texture: env *= (.06 + .94 * np.clip(t / .025, 0, 1) ** 2)[:, None, None]  # ground scatter right around the ears only hisses
    if texture:
        x = stereo(load(IR / texture)); p = np.argmax(np.abs(mono(x))); x = pad(x[max(0, p - 48):], n); B = bands(x); ex = smooth((B ** 2).reshape(7, n, 2)[:, : ms * 48].reshape(7, ms, 48, 2).sum(2).transpose(1, 0, 2), 12)
        for k in range(7):  # flatten the recording: divide by its own smooth curve, and below its noise floor by the last good value
            c = ex[:, k]; floor = c[-100:].mean(0) * 0 + np.median(c[c.sum(1) > 0][-80:], 0); good = c.sum(1) > 4 * floor.sum(); last = np.flatnonzero(good)[-1] if good.any() else ms - 1; ex[last:, k] = np.maximum(ex[last:, k], c[last] * .05)
        share = np.sqrt((weights(n) ** 2).mean(1)); carrier = [share[k] * B[k] / np.sqrt(np.stack([np.interp(at, np.arange(ms), ex[:, k, c]) for c in (0, 1)], 1) + 1e-14) for k in range(7)]
    else:
        B = bands(rng.standard_normal((n, 2)).astype(np.float64) / math.sqrt(48)); carrier = [B[k] for k in range(7)]
    y = sum(carrier[k] * np.sqrt(np.maximum(np.stack([np.interp(at, np.arange(ms), env[:, k, c]) for c in (0, 1)], 1), 0)) for k in range(7))
    if texture:  # the first 60 ms are the traced room, the recording takes over
        nb = bands(rng.standard_normal((n, 2)) / math.sqrt(48)); early = sum(nb[k] * np.sqrt(np.maximum(np.stack([np.interp(at, np.arange(ms), env[:, k, c]) for c in (0, 1)], 1), 0)) for k in range(7)); f = np.clip((np.arange(n) / SR - .03) / .05, 0, 1)[:, None]; y = y * np.sin(f * math.pi / 2) + early * np.cos(f * math.pi / 2)
    m = 2 * n; W = weights(m); w = 2j * math.pi * np.fft.rfftfreq(m, 1 / SR); add = np.zeros((m // 2 + 1, 2), complex)
    for tau, dr, g, order in paths:
        if tau >= sec - .02 or tau < .005: continue  # the bounce off the floor is part of every dry recording
        side = dr[0] * FACE[0] + dr[2] * FACE[1]; amp = (np.sqrt(g)[:, None] * W).sum(0)
        late = np.append(0, rng.exponential(.0011 * order, 14)); size = np.append(.65, rng.normal(0, .76 / math.sqrt(14), 14)); amp = amp * (size[:, None] * np.exp(-w * late[:, None])).sum(0)  # sills, piers and joints blur a facade
        for c, sg in ((0, -1), (1, 1)): add[:, c] += amp * math.sqrt(2 * (.5 + .3 * sg * side)) * np.exp(-w * (tau + .0003 * (1 - sg * side)))
    y = y * math.sqrt(2) + np.fft.irfft(add, m, axis=0)[:n]
    y = highpass(y.astype(np.float32), 45); y = .5 * y + .5 * lowpass(y, 3500, 1); y[: int(.007 * SR)] *= np.clip(np.linspace(-.6, 1, int(.007 * SR)), 0, 1)[:, None]
    e = (y ** 2).sum(0); bal = np.clip(10 * np.log10(e[0] / e[1]), -30, 30) / 2; y = y * 10 ** (np.array([-bal, bal]) / 20)
    # cut where nothing is left, with a soft end
    S = np.cumsum((y ** 2).sum(1)[::-1])[::-1]; end = min(n, int(np.argmax(S < S[0] * 1e-6) or n) + 2400); return fades(y[:end], .00002, .12).astype(np.float32), rt

def energy(x): y = signal.sosfilt(_K_, x.astype(np.float64), axis=0); return float((y ** 2).sum() / (1 if x.ndim == 1 else 2))
from build import _K as _K_

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("zones", nargs="*"); ap.add_argument("--rays", type=int, default=40000); ap.add_argument("--wav"); a = ap.parse_args()
    b = boxes(layout()); part = Part("reverb"); old = OUT / "reverb.json"
    if old.exists(): part.impulses = json.loads(old.read_text()).get("impulses", {})
    for name in a.zones or PLACES:
        p = PLACES[name]; rng = np.random.default_rng(zlib.crc32(name.encode())); E, paths = trace(Scene(b, p.get("indoor")), p["src"], p["ear"], p["sec"], a.rays // (5 if p.get("indoor") else 1), rng, p.get("damp", 0)); E = horizon(E, paths, p["horizon"], rng) if "horizon" in p else E; y, rt = render(name, E, paths, p["sec"], p.get("texture"), rng)
        y *= 10 ** (-1.5 / 20) / np.abs(y).max(); gain = -10 * math.log10(energy(y))
        part.impulse(name, save(f"reverb/{name}.ogg", y, quality=8, fade=False), round(gain, 2))
        raw = E.sum(); print(f"{name:15s} {len(y) / SR:.2f} s  RT {' '.join(f'{v:.2f}' for v in rt)}  mirror paths {len(paths)}  room/direct at 1 m {10 * math.log10(raw / 7 + sum(q[2].mean() for q in paths)):.1f} dB  gain {gain:.1f}", flush=True)
        for q in paths[:9]: print(f"    {q[0] * 1000:6.1f} ms {10 * math.log10(q[2][3]):6.1f} dB from {q[1].round(1)}")
    part.write()
