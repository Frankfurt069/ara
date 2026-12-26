"""Fernrohr 8x: 30 mm tube, 50 mm class objective, tall turrets, parallax drum, two rings on a long clamp base."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    m.node('tube', moves=True); T = 'tube'; ocular(m, -130, 19.5, 22.6, 90)
    foot(m, T, -46, 78, 8.5, w=14.2, lever=False, bolts=(-34, 66), sfx='f')
    for y in (-32, 64): scopering(m, T, y, 17, 15.2, 8.5, sfx=str(y))
    m.add(T, bevel(prism(rnd([(-24, 7.5), (-22, 11.5), (54, 11.5), (56, 7.5)], [0, 1.5, 1.5, 0]), 'x', -5.5, 5.5), 0.6, 2), 'anodised', dens=0.7, label='spine')
    # eyepiece with quick focus, lock ring, cone, tube, bell
    e = m.add(T, lathe([(-116.2, 18.6), (-116.2, 22.2), (-104, 22.2), (-103, 21.6), (-101.5, 21.6), (-100.5, 22.4), (-84, 22.4), (-80, 21.4), (-58, 15.6), (-54, 15.2), (-54, 12), (-98, 12), (-98, 18.6)], 64, (0, 0, AX), 'y', closed=True, r=[.2, .4, .3, 0, 0, .3, 3, 3, 6, 0, 0, 0, 0], rn=2), 'anodised', wear=1.1, label='eyepiece')
    m.add(T, gear((0, -114.6, AX), (0, 1, 0), 23.1, 9.4, 48, 0.8, 0.18, bore=20), 'anodised', wear=1.5, dens=1.1, label='focus'); m.add(T, lathe([(-56.5, 14), (-56.5, 17.2), (-50.5, 17.2), (-50.5, 14)], 64, (0, 0, AX), 'y', closed=True, r=.35, rn=2), 'anodised', wear=1.3, label='lockring')
    m.add(T, tube(-52, 100, 15.2, 13, 64, (0, 0, AX)), 'anodised', wear=1.0, label='maintube'); m.add(T, lathe([(97, 13), (97, 15.4), (112, 16.4), (134, 27.0), (140, 28.4), (172, 29.2), (173, 28.5), (174.4, 28.5), (175.4, 29.6), (180, 29.6), (180, 27.4), (164, 26.6), (164, 24), (150, 22), (150, 13)], 64, (0, 0, AX), 'y', closed=True, r=[0, 0, 8, 8, 6, .3, 0, 0, .4, .5, .4, 0, 0, 0, 0], rn=2), 'anodised', wear=1.1, label='bell')
    m.add(T, cyl(148, 149.5, 23, 'y', (0, 0, AX), 40), 'phosphate', dens=0.3, tp=False, label='stop'); m.add(T, cyl(-97, -96, 18.9, 'y', (0, 0, AX), 40), 'phosphate', dens=0.3, tp=False, label='stop2')
    # turret block
    b = prism(rnd([(-17.4, AX - 9), (-17.4, AX + 9), (-9, AX + 17.4), (9, AX + 17.4), (17.4, AX + 9), (17.4, AX - 9), (9, AX - 16.8), (-9, AX - 16.8)], 4), 'y', 0, 32); blk = m.add(T, bevel(b, 1.6, 3), 'anodised', wear=1.0, label='block')
    drum(m, T, (0, 16, AX + 17), (0, 0, 1), 11.2, 15, 'elev', 'HOCH', (0, -1, 0)); drum(m, T, (17, 16, AX), (1, 0, 0), 9.6, 12.5, 'wind', 'SEITE', (0, 0, 1)); drum(m, T, (-17, 16, AX), (-1, 0, 0), 10.4, 11, 'para', 'FERNE', (0, 0, 1))
    numbers(m, e, -92, 22.4, ['FERNROHR 8x50'], 2.9, 90, 1, up=(0, 1, 0)); m.mark(marks.crystal(6), (-22.3, -92, AX), (-1, 0, 0), kind='laser', on=e, wrap=22.4)
    m.mark(marks.text('ARA OPTIK\nNR. 80338', 1.8), (0, 27.6, AX + 17.4), (0, 0, 1), up=(0, -1, 0), kind='laser', on=blk)
    objective(m, 165.5, 29, 26.4); m.node('lens_rear', (0, 0, 0), T, moves=True); m.add('lens_rear', lens((0, -117.4, AX), 18.8, 1.6, (0, -1, 0), 56, 4), 'glass')
M = Model('fern8', kind='attachment', size=2048, density=4.5)
if __name__ == '__main__': M.run(build)
