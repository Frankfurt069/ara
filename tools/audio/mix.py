"""Loudness check over every sound of the game, judged the way the player hears it. Owner: mix.

  PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
  $PY tools/audio/mix.py                 all parts: problems and the loudness of every id at the speakers
  $PY tools/audio/mix.py rifle ui        only these parts
  $PY tools/audio/mix.py --all           also list what is fine, file by file
  $PY tools/audio/mix.py --suggest       print the trims (dB) that would bring ids outside their window to its edge
  $PY tools/audio/mix.py --budget 80     stop measuring new files after 80 s; run again to go on (results are cached)
  $PY tools/audio/mix.py --json f.json   write all numbers
  $PY tools/audio/mix.py --wav a.wav ... loudness of recordings, for example from listen.mjs

Exit code 1 when a file is broken (ERROR). Balance remarks (WARN) do not fail the check.
`build.py check` looks at files alone. This one also adds up layers, gains, distance, bus trims and default sliders,
and compares with the windows in src/audio/mix-table.json, which the game itself uses for its levels.
"""
import concurrent.futures as cf, fnmatch, json, math, os, re, subprocess, sys, tempfile, time
from pathlib import Path
import numpy as np
from scipy import signal
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import OUT, ROOT, SR, _K, parts

TABLE = json.loads((ROOT / "src/audio/mix-table.json").read_text())
CACHE = Path(os.environ.get("ARA_MIX_CACHE") or Path(tempfile.gettempdir()) / "ara-mix-cache.json"); VERSION = 5
DB = lambda v: 10 * math.log10(max(1e-12, v))
POW = lambda d: 10 ** (d / 10)

# ---------- one file ----------
def measure(path):
    """Decode once and take every number the checks need."""
    head = path.read_bytes()[:256]; i = head.find(b"\x01vorbis") # reading the header here saves one process per file
    if i > 0: codec, ch, rate = "vorbis", head[i + 11], int.from_bytes(head[i + 12:i + 16], "little")
    else:
        pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate,channels,codec_name", "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout)["streams"]
        if not pr: return dict(broken="no audio stream")
        codec, ch, rate = pr[0]["codec_name"], int(pr[0]["channels"]), int(pr[0]["sample_rate"])
    ch = min(2, ch)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-threads", "1", "-i", str(path), "-vn", "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
    if len(x) < 48: return dict(broken="empty")
    if not np.isfinite(x).all(): return dict(broken="not finite")
    m = np.abs(x).max(axis=1); top = m.max()
    if top < 1e-4: return dict(broken="silent")
    p = np.concatenate([[0], np.cumsum((signal.sosfilt(_K, x, axis=0) ** 2).sum(axis=1))]); n = len(x)
    def loud(w): w = min(w, n); return float((p[w:] - p[:-w]).max() / w)
    w100 = int(0.1 * SR); m100 = -0.691 + DB(loud(w100) * min(1, n / w100))
    block, hop = int(0.4 * SR), int(0.1 * SR)
    if n >= block:
        i = np.arange(0, n - block + 1, hop); z = (p[i + block] - p[i]) / block; z = z[z > POW(-69.309)]
        if len(z): z = z[z > z.mean() * 0.1]
        whole = -0.691 + DB(float(z.mean())) if len(z) else -120.0
    else: whole = -0.691 + DB(p[-1] / n)
    # True peak: oversample only where the samples come near the top; long files stay cheap.
    tp = top
    for i in np.unique(np.flatnonzero(m > top * 0.7) // 4800)[:400]:
        a = max(0, i * 4800 - 64); tp = max(tp, float(np.abs(signal.resample_poly(x[a:(i + 1) * 4800 + 64], 4, 1, axis=0)).max()))
    flat = m > top * 0.9995; edges = np.flatnonzero(np.diff(np.concatenate([[0], flat.view(np.int8), [0]]))); runs = edges[1::2] - edges[::2]
    d = np.abs(np.diff(x, axis=0)); loudp = np.flatnonzero(m > top * 0.0316); audible = np.flatnonzero(m > 0.001)
    out = dict(rate=rate, ch=ch, codec=codec, sec=n / SR, m100=round(m100, 2), whole=round(whole, 2), tp=round(20 * math.log10(tp), 2),
               clipped=int((runs >= 6).sum()) if top > 0.7 else 0, dc=round(float(np.abs(x.mean(axis=0)).max()), 5), start=round(loudp[0] / SR, 4), rest=round((n - 1 - audible[-1]) / SR, 3) if len(audible) else 0,
               first=round(float(m[0]), 4), last=round(float(m[-48:].max()), 4), seam=round(float(np.abs(x[0] - x[-1]).max()), 4), step=round(float(np.percentile(d, 99.5)), 5), bytes=path.stat().st_size)
    if ch == 2:
        e = float((x ** 2).sum()); mid = float(((x[:, 0] + x[:, 1]) ** 2).sum() / 2); out["fold"] = round(DB(mid / max(e, 1e-12)), 2); l, r = (x ** 2).sum(axis=0); out["side"] = round(DB(float(l)) - DB(float(r)), 2)
    return out

def measure_all(files, budget):
    try: cache = json.loads(CACHE.read_text()); cache = cache if cache.get("v") == VERSION else {}
    except (OSError, ValueError): cache = {}
    cache["v"] = VERSION; got, todo = {}, []
    for f in files:
        path = OUT / f
        if not path.exists(): got[f] = None; continue
        s = path.stat(); key = f"{path}|{s.st_size}|{s.st_mtime_ns}"
        if key in cache: got[f] = cache[key]
        else: todo.append((f, path, key))
    t0 = time.time(); left = 0
    def one(j):
        if time.time() - t0 > budget: return j, "later"
        try: return j, measure(j[1])
        except Exception as e: return j, dict(broken=f"cannot be decoded: {str(e)[:80]}")
    with cf.ThreadPoolExecutor(2) as ex:
        for (f, _, key), r in ex.map(one, todo):
            if r == "later": left += 1
            else:
                got[f] = r
                if "cannot" not in r.get("broken", ""): cache[key] = r
    CACHE.write_text(json.dumps(cache)); return got, left

# ---------- one id, as heard ----------
_BUS = {k: (float(n), float(f)) for k, n, f in re.findall(r"(\w+): \{ near: ([\d.]+), far: ([\d.]+)", (ROOT / "src/audio/engine/manifest.js").read_text())}
def defaults(bus): return _BUS.get(bus, (1.0, 1.0)) # near and far per bus, read from the engine so both agree
def smooth(a, b, v):
    if a == b: return 0.0 if v < a else 1.0
    t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t)
def loss(e, d):
    n, f = defaults(e.get("bus")); n, f = e.get("near", n), e.get("far", f)
    if d <= n: return 1.0
    return 0.0 if d >= f else n / (n + e.get("rolloff", 1) * (d - n)) * (1 - smooth(f * 0.6, f, d))
def fade(l, d): # the same curve as layerFade in engine/voices.js
    r = l.get("range")
    if not r: return 1.0
    if d < r[1]: return 1.0 if r[0] == r[1] else math.sqrt(smooth(r[0], r[1], d))
    return 1.0 if d <= r[2] else math.sqrt(1 - smooth(r[2], r[3], d))
SLIDER = lambda bus: 40 * math.log10(TABLE["sliders"].get(bus, 1)) # squared taper
TRIMS = [(*(k + "@").split("@")[:2], v) for k, v in TABLE["trims"].items() if k != "_"] # pattern, view or "", dB
def trim_of(id, view=None): return sum(v for k, w, v in TRIMS if fnmatch.fnmatchcase(id, k) and (not w or w == view))
def window_of(id, bus):
    for w in TABLE["windows"]:
        if any(fnmatch.fnmatchcase(id, g) for g in w["ids"].split()) and w.get("bus", bus) == bus: return w
    return None
def heard(id, e, got, view, place, dist, whole):
    """Loudness of an id at the speakers in LUFS: layers added as powers, before the master slider. Louder of its variants is not used, their mean is."""
    total = 0.0; bus = "own" if view == "own" and e.get("bus") == "weapons" else e.get("bus", "foley")
    for l in e.get("layers") or e.get("stems") or [e]:
        if view and l.get("view", view) != view or place and l.get("place", place) != place: continue
        v = [got[f]["whole" if whole else "m100"] for f in l.get("files", []) if got.get(f) and "broken" not in got[f]]
        if not v: continue
        k = 1 if dist is None else fade(l, dist)
        if k < 0.02 or l.get("delay", 0) > 0.15: continue
        total += l.get("chance", 1) * POW(float(np.mean(v)) + (l.get("gain", 0) if l is not e else 0)) * k * k
    if not total: return None
    k = 1 if dist is None else loss(e, dist)
    return None if k <= 0 else DB(total) + e.get("gain", 0) + 20 * math.log10(k) + TABLE["buses"][bus] + SLIDER(bus) + trim_of(id, view)

# ---------- report ----------
def main(args):
    opt = lambda n: args.pop(args.index(n) + 1) if n in args and len(args) > args.index(n) + 1 else None
    out, budget = opt("--json"), float(opt("--budget") or 1e9); show, suggest, wav = "--all" in args, "--suggest" in args, "--wav" in args; names = [a for a in args if not a.startswith("--")]
    if wav:
        for f in names: r = measure(Path(f)); print(f"{f}: {r['whole']} LUFS integrated, {r['m100']} LUFS loudest 100 ms, true peak {r['tp']} dB, {r['sec']:.1f} s")
        return 0
    every = parts(); chosen = {n: p for n, p in every.items() if not names or n in names}; rows, errors, warns, ids = [], [], [], {}
    layers = lambda e: e.get("layers") or e.get("stems") or [e]
    files = {f: None for p in chosen.values() for e in p.get("sounds", {}).values() for l in layers(e) for f in l.get("files", [])}
    files.update({i["file"]: None for p in chosen.values() for i in p.get("impulses", {}).values() if i.get("file")})
    got, left = measure_all(list(files), budget)
    if left: print(f"{left} files not measured yet, run again")
    done, waste = set(), {}
    for name, p in chosen.items():
        for id, e in p.get("sounds", {}).items():
            if id in ids: errors.append(f"{id}: defined in {ids[id]} and in {name}")
            ids[id] = name; bus = e.get("bus", "foley")
            if bus not in TABLE["buses"]: errors.append(f"{id}: unknown bus {bus}"); continue
            loops = bool(e.get("loop") or "stems" in e); positioned = bus in ("weapons", "explosions", "impacts", "voice") or "near" in e; w = window_of(id, bus); whole = bool(w and w.get("whole"))
            for l in layers(e):
                if not l.get("files"): errors.append(f"{id} {l.get('name', '')}: no files")
                vals = []
                for f in l.get("files", []):
                    r = got.get(f, "later")
                    if r == "later": continue
                    if r is None: errors.append(f"{id}: {f} is missing"); continue
                    if "broken" in r: errors.append(f"{f}: {r['broken']}"); continue
                    vals.append(r["whole" if whole else "m100"])
                    if f in done: continue
                    done.add(f); bad, odd = [], []
                    if r["rate"] != SR: bad.append(f"{r['rate']} Hz")
                    if r["tp"] > -0.3: (bad if r["tp"] > 0.5 else odd).append(f"true peak {r['tp']:+.1f} dB")
                    if r["clipped"] > 2: odd.append(f"clipped in {r['clipped']} places")
                    if r["dc"] > 0.006: (bad if r["dc"] > 0.02 else odd).append(f"DC offset {r['dc']:.3f}")
                    if loops:
                        if r["seam"] > 4 * r["step"] + 0.002: bad.append(f"loop seam jumps {r['seam']:.3f}")
                    else:
                        if r["last"] > 0.01: bad.append("ends loud (click)")
                        if r["first"] > 0.02: bad.append("starts with a step (click)")
                        if r["start"] > 0.03 and bus in ("own", "weapons", "ui") and not id.startswith("ear."): odd.append(f"starts {r['start'] * 1000:.0f} ms late")
                        if r["rest"] > 0.3: waste[name] = waste.get(name, 0) + r["rest"] * r["ch"] * SR * 4 / 1048576
                    if r["ch"] == 2 and positioned and l.get("view") != "own" and not loops and not (window_of(id, bus) or {}).get("flat"): warns.append(f"{id} {l.get('name', '')}: stereo files at a place in the world")
                    if r["ch"] == 2 and r["fold"] < -4.5: odd.append(f"loses {-r['fold']:.1f} dB on a mono speaker")
                    if r["ch"] == 2 and abs(r["side"]) > 4 and bus != "own": odd.append(f"leans {r['side']:+.1f} dB to one side")
                    errors += [f"{f}: {b}" for b in bad]; warns += [f"{f}: {b}" for b in odd]
                    if show: print(f"   {f:46s} {r['sec']:6.2f} s {'st' if r['ch'] == 2 else 'mo'} {r['m100']:6.1f} {r['whole']:6.1f} LUFS {r['tp']:5.1f} dB  {', '.join(bad + odd)}")
                if len(vals) > 1 and max(vals) - min(vals) > (4 if loops else 3): warns.append(f"{id} {l.get('name', '')}: variants differ by {max(vals) - min(vals):.1f} dB")
            # What the player hears: own view, or the reference distance of the window; both places of shots.
            views = {l.get("view") for l in layers(e)}; places = sorted({l.get("place") for l in layers(e)} - {None}) or [None]
            for view in (["own", "world"] if len(views - {None}) > 1 else [next(iter(views - {None}), "world" if positioned and not (w or {}).get("flat") else "own")]):
                w = next((x for x in TABLE["windows"] if any(fnmatch.fnmatchcase(id, g) for g in x["ids"].split()) and x.get("view", view) == view), None); dist = None if view == "own" else (w or {}).get("at", 5)
                for place in places if view == "own" else [None]:
                    v = heard(id, e, got, view, place, dist, bool(w and w.get("whole")))
                    if v is None: continue
                    off = 0 if not w else v - w["lufs"][1] if v > w["lufs"][1] else v - w["lufs"][0] if v < w["lufs"][0] else 0
                    rows.append(dict(part=name, id=id, view=view, place=place, at=dist, lufs=round(v, 1), window=w and w["lufs"], role=w and w["role"], off=round(off, 1), trim=trim_of(id, view)))
                    if not w: warns.append(f"{id}: no window in mix-table.json fits")
    for g, _, v in TRIMS:
        if not names and not any(fnmatch.fnmatchcase(i, g) for i in ids): warns.append(f"mix-table.json: the trim for {g} fits no id")
    print(f"\n{'id':30s} {'heard':>18s} {'LUFS':>6s}  window")
    for r in sorted(rows, key=lambda r: ((r["role"] or "~"), -r["lufs"])):
        print(f"{'!!' if r['off'] else '  '} {r['id']:28s} {r['view'] + (' ' + r['place'] if r['place'] else '') + (f' {r['at']:g} m' if r['at'] is not None else ''):>17s} {r['lufs']:6.1f}  {r['window'][0] if r['window'] else '?':>5} .. {r['window'][1] if r['window'] else '?'}  {r['role'] or ''}{f'   {r['off']:+.1f} dB' if r['off'] else ''}")
    if suggest:
        fix = {}
        for r in rows:
            if r["off"]: fix.setdefault(r["id"], []).append(r["off"])
        print("\nsuggested trims:", json.dumps({k: round(trim_of(k) - (max(v) if min(v) >= 0 else min(v) if max(v) <= 0 else 0), 1) for k, v in fix.items()}, indent=1))
    ok = [r for r in got.values() if r and "broken" not in r]; mb = sum(r["bytes"] for r in ok) / 1e6; ram = sum(r["sec"] * SR * 4 * r["ch"] for r in ok) / 1048576
    warns += [f"{n}: {v:.1f} MB of silence (below -60 dB) at the ends of its files" for n, v in waste.items() if v > 3]
    lazy = {f for p in chosen.values() for e in p.get("sounds", {}).values() if e.get("load") == "lazy" for l in layers(e) for f in l.get("files", [])}; ramlazy = sum(got[f]["sec"] * SR * 4 * got[f]["ch"] for f in lazy if got.get(f) and "broken" not in got[f]) / 1048576
    if ram - ramlazy > TABLE["maxDecodedMB"]: warns.append(f"{ram - ramlazy:.0f} MB decoded in a match, budget {TABLE['maxDecodedMB']} MB")
    warns += [f"{r['id']} ({r['view']}{' ' + r['place'] if r['place'] else ''}): {abs(r['off']):.1f} dB too {'loud' if r['off'] > 0 else 'quiet'} for {r['role']}" for r in rows if r["off"]]
    print(); [print("ERROR", e) for e in dict.fromkeys(errors)]; [print("WARN ", x) for x in dict.fromkeys(warns)]
    print(f"\n{len(ids)} ids, {len(ok)} files, {mb:.1f} MB on disk, {ram - ramlazy:.0f} MB decoded in a match plus {ramlazy:.0f} MB of music on demand; {len(dict.fromkeys(errors))} errors, {len(dict.fromkeys(warns))} remarks")
    if out: Path(out).write_text(json.dumps(dict(rows=rows, errors=errors, warns=warns, files=got), indent=1))
    return 1 if errors else 0

if __name__ == "__main__":
    if set(sys.argv[1:]) & {"-h", "--help"}: print(__doc__); sys.exit(0)
    sys.exit(main(sys.argv[1:]))
