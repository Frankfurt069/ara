"""Every part of parts.py once, as a test and to look at. run.sh partsheet.py mesh clay:top   or all steps. Also tests several files in one set, fit nodes and glass."""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
def build(m):
    m.node('body'); x = 0
    for i, k in enumerate(('hex', 'torx', 'slot', 'cross', 'spanner')):
        for h, hd in enumerate(('cap', 'button', 'flat')): m.add('body', screw((i * 9, h * 9, 0), (0, 0, 1), 3.5, 2, k, hd), 'steel', dens=1.5)
    m.add('body', box((18, 9, -1.5), (48, 30, 3), 2), 'anodised'); m.add('body', nut((50, 0, -3), (0, 0, 1), 5, 4), 'steel'); m.add('body', rollpin((50, 12, 0), (0, 0, 1), 2), 'steel'); m.add('body', pin((50, 20, 0), (0, 0, 1), 3, 1), 'steel'); m.add('body', qd((62, 0, 0), (0, 0, 1)), 'phosphate')
    m.add('body', knurl((62, 18, -3), (0, 0, 1), 6, 9), 'nitride'); m.add('body', knurl((78, 18, -3), (0, 0, 1), 6, 9, 1.4, .5, 1, 'straight', bore=3), 'nitride'); m.add('body', gear((78, 0, -3), (0, 0, 1), 7, 8, 18), 'phosphate'); m.add('body', spring((90, -10, 0), (90, 26, 0), 3.2, .7, 10), 'steel')
    for i, k in enumerate(ROUNDS):
        c, b, p = cartridge(k, (i * 15, 34, 4)); m.add('body', c, 'brass', brush='ry', twin=None); m.add('body', b, 'copper'); m.add('body', p, 'brass')
    h, b, p = shotshell((-22, 34, 6)); m.add('body', h, 'polymer', color=(.25, .02, .015)); m.add('body', b, 'brass'); m.add('body', p, 'brass')
    c, _, p = cartridge('556', (-22, 0, 4), fired=True); m.add('body', c, 'brass'); m.add('body', p, 'brass')
    m.add('body', thread(130, 160, 7, 1.25, at=(0, 0, 4)), 'steel'); m.add('body', lens((24, 145, 6), 12, 2, (0, 0, 1)), 'glass'); m.add('body', tube(-4, 5, 14, 12.2, at=(24, 145, 0), axis='z'), 'anodised'); m.add('body', move(guard(smooth2([(0, 0), (-3, -18), (15, -22), (34, -16), (38, 0)])), (52, 135, 12)), 'anodised'); m.add('body', trigger((70, 150, 14)), 'steel')
    m.both('body', orient(plate(rect(0, 0, 14, 24), 'z', 0, 3, 0.8, holes=[circle(0, 5, 3), rect(0, -5, 6, 6, 1)], corner=3), (95, 150, 0), (0, 0, 1)), 'aluminium')
    m.file('parts/two'); m.node('fit_s'); m.node('muzzle_s', (0, 60, 0), 'fit_s'); m.node('fit_m'); m.add('fit_s', tube(0, 50, 10, 5, at=(0, 0, 30)), 'nitride', brush='ry'); m.add('fit_m', tube(0, 60, 12, 6, at=(0, 0, 60)), 'nitride', brush='ry')
M = Model('partsheet', kind='test', size=2048, density=7)
if __name__ == '__main__': M.run(build)
