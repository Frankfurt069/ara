"""run.sh build.py <a|b|c|d> <steps...> [--quick=1] [--views=q,s,b,f]     steps: mesh clay uv bake paint glb look publish
a Wache: covered helmet, rails, headset, goggles pushed up.   b Stosstrupp: painted helmet, front mount, balaclava, goggles down.
c Truppfuehrer: cap, headset with band and microphone.        d Salzwerk: respirator, covered helmet, hood."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import helmet, headset, goggles
from helmet import *
def a(m):
    H = Heads(); face = H.radial(1.5); m.occluder(H.a); h = Helmet(m, H, face, cover=True, seed=2); h.rails(); b, lean = headset.cup(m, face, arm=h.rp[16]); headset.mic(m, face, lean); headset.lead(m, H); h.chin(face)
    goggles.goggles(m, (0, 146, 122), tilt=24, R=112, back=h.skin, lens=(.15, .11, .055)); z = [(k * 92, 82, 112) for k in (1, -1)]
    goggles.gstrap(m, h.skin, [z[0], (112, 30, 119), (106, -40, 116), (60, -98, 108), (0, -118, 104), (-60, -98, 108), (-106, -40, 116), (-112, 30, 119), z[1]], slider=(9, 36))
    h.velcro((0, 20, 180), 52, 60, up=(0, 1, 0), n=(0, .05, 1)); h.strobe((0, -58, 168)); h.battery(); [h.velcro((k * 90, -62, 128), 40, 30, n=(k * .8, -.45, .45), mark=marks.text('SW 04' if k > 0 else '0 POS', 8) if k > 0 else marks.crystal(20)) for k in (1, -1)]
BUILD = {'a': a}
if __name__ == '__main__':
    i = sys.argv[1]; HG(i).run(BUILD[i], sys.argv[2:])
