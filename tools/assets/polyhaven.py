"""Fetch CC0 assets from Poly Haven. Usage: polyhaven.py <outDir> <kind: model|texture|hdri> <resolution> <id> [<id> ...]
Models land as <out>/models/<id>/<id>.gltf, textures as <out>/textures/<id>/<map>.jpg, skies as <out>/hdris/<id>.hdr. Existing files are kept."""
import concurrent.futures as cf, json, os, sys, urllib.request
out, kind, res, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
UA = {'User-Agent': 'game-asset-fetch/1.0'}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
def save(url, path):
    if not url.startswith('https://dl.polyhaven.org/'): raise ValueError('unexpected host ' + url)
    path = os.path.normpath(path)
    if not path.startswith(os.path.normpath(out) + os.sep): raise ValueError('path leaves the output folder')
    if os.path.exists(path): return 0
    os.makedirs(os.path.dirname(path), exist_ok=True); data = get(url); tmp = path + '.part'
    with open(tmp, 'wb') as f: f.write(data)
    os.replace(tmp, path); return len(data)
def best(d): return d.get(res) or d.get('2k') or d.get('1k') or next(iter(d.values()))
def one(i):
    try:
        f = json.loads(get(f'https://api.polyhaven.com/files/{i}')); n = 0
        if kind == 'hdri': n += save(best(f['hdri'])['hdr']['url'], f'{out}/hdris/{i}.hdr')
        elif kind == 'texture':
            for src, dst in {'Diffuse': 'color', 'nor_gl': 'normal', 'arm': 'arm', 'Displacement': 'height'}.items():
                if src in f: n += save(best(f[src])['jpg']['url'], f'{out}/textures/{i}/{dst}.jpg')
        else:
            g = best(f['gltf'])['gltf']; n += save(g['url'], f'{out}/models/{i}/{i}.gltf')
            for rel, x in g.get('include', {}).items(): n += save(x['url'], f'{out}/models/{i}/{rel}')
        return f'{i} {n / 1e6:.1f}MB'
    except Exception as e: return f'{i} FAILED {e}'
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(one, ids): print(r, flush=True)
