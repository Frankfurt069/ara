"""One small block per material and one plate per relief pattern, to judge and choose. run.sh swatches.py mesh uv bake paint glb look:top"""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
from kit.paint import MAT
def build(m):
    names = list(MAT); m.node('body')
    for i, n in enumerate(names):
        x, y = -(i // 3) * 26, (i % 3) * 44; o = bevel(cut(prism(rnd([(x - 11, y - 18), (x + 11, y - 18), (x + 11, y + 12), (x + 5, y + 18), (x - 11, y + 18)], 3), 'z', 0, 8), prism(rect(x, y - 9, 13, 9, 2.4), 'z', 5.5, 20)), 0.6, 2); p = m.add('body', o, n, brush='y' if n in ('steel', 'steel_dark', 'nitride', 'blued', 'aluminium') else None); m.add('body', lathe([(4, 0), (4, 5), (15, 5), (15, 0)], 48, (x, y + 7, 0), 'z', r=0.7), n, brush='rz', wear=1.2)
        m.mark(marks.text(n.replace('_', ' '), 1.9), (x, y - 2.2, 8), (0, 0, 1), (0, 1, 0), 'engrave', 0.12, on=p) if len(n) < 11 else m.mark(marks.text(n.replace('_', '\n'), 1.7), (x, y - 2.0, 8), (0, 0, 1), (0, 1, 0), 'engrave', 0.12, on=p)
    for i, (k, pi, de) in enumerate((('stipple', 1.6, .32), ('checker', 1.5, .4), ('ribs', 2.4, .6), ('dots', 2.2, .4), ('cubes', 3.0, .5), ('knurl', 1.2, .35))):
        x, y = -(i // 3) * 26 - 160, (i % 3) * 44; p = m.add('body', bevel(prism(rect(x, y, 23, 37, 3), 'z', 0, 8), 1.0, 3), ('polymer', 'wood', 'polymer', 'rubber', 'polymer', 'steel')[i]); p.pattern(k, rect(x, y + 2, 17, 26, 3), 'z', pi, de, border=0.9); m.mark(marks.text(k, 2.2), (x, y - 15, 8), (0, 0, 1), (0, 1, 0), on=p)
M = Model('swatches', kind='test', size=4096, density=7)
if __name__ == '__main__': M.run(build)
