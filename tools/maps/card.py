# card.py <picture> <out.webp>: cuts a picture to the strip of the map choice (960 x 400). Needs Pillow.
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); w, h = im.size; k = 960 / 400
cw, ch = (w, round(w / k)) if w / h < k else (round(h * k), h); x, y = (w - cw) // 2, round((h - ch) * 0.55)
im.crop((x, y, x + cw, y + ch)).resize((960, 400), Image.LANCZOS).save(sys.argv[2], quality=82, method=6)
