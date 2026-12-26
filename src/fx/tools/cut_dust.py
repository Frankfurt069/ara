"""python -I cut_dust.py <ara dir> <folder with blast.a.png>   Sheet `dust` for small hits: the torn puffs of the blast simulation (cells 38 to 47 of blast.a.png and blast.b.png from pack.py), 4 x 2 cells of 256 px."""
import sys, json
from PIL import Image
R = sys.argv[1]; O = R + '/src/fx/assets/'
for m in 'ab':
    a = Image.open(f"{sys.argv[2]}/blast.{m}.png").convert("RGBA").resize((2048, 1536), Image.LANCZOS); s = Image.new('RGBA', (1024, 512))
    for i, c in enumerate((38, 39, 40, 41, 42, 43, 46, 47)): s.paste(a.crop((c % 8 * 256, c // 8 * 256, c % 8 * 256 + 256, c // 8 * 256 + 256)), (i % 4 * 256, i // 4 * 256))
    if m == 'b': s.putalpha(0)
    s.save(f'{O}dust.{m}.1k.webp', quality=88, method=6, exact=True)
json.dump({'name': 'dust', 'kind': 'sixway', 'cols': 4, 'rows': 2, 'frames': 8, 'variants': 8, 'files': {'1k': {'a': 'dust.a.1k.webp', 'b': 'dust.b.1k.webp'}}}, open(O + 'dust.json', 'w'), indent=1)
