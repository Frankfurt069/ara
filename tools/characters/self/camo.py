# python -I tools/characters/self/camo.py   Cuts a seamless piece of cloth out of the sleeve texture of the arms: public/models/player/camo.webp (0.29 x 0.33 m)
import os, numpy as np
from PIL import Image
R = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../../public/models/')
a = np.asarray(Image.open(R + '/arms/tex/sleeve/2k/color.webp').convert('RGB'), float)[180:1040, 440:1200]
def wrap(a, tile):  # the end fades into what lies before the start
    n = len(a) - tile; w = np.linspace(0, 1, n); w = (w * w * (3 - 2 * w)).reshape(-1, 1, 1); o = a[:tile].copy(); o[:n] = a[tile:] * (1 - w) + a[:n] * w; return o
a = wrap(a, 700); a = wrap(a.transpose(1, 0, 2), 608).transpose(1, 0, 2); print(a.mean((0, 1)))
Image.fromarray(a.clip(0, 255).astype('uint8')).resize((512, 512), Image.LANCZOS).save(R + '/player/camo.webp', quality=86, method=6)
