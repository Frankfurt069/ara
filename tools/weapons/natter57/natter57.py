"""Natter 57: compact personal defence weapon, 5.7x28. Magazine flat on top under a metal bridge, bolt behind the grip, cases fall out underneath, folding front grip.
Own design on the mechanics of that type. Run: tools/weapons/kit/run.sh tools/weapons/natter57/natter57.py [steps]"""
import sys; import os; sys.path[:0] = ['/home/user/ara/tools/weapons', os.path.dirname(os.path.abspath(__file__))]
from kit import *
from dims import *
from leanparts import lean
import chassis, upper, magazine
def build(m):
    m.node('body'); chassis.shell(m); chassis.grip_(m); chassis.controls(m); chassis.pad(m); chassis.bolt(m); chassis.foregrip(m)
    upper.body(m); upper.charge(m); upper.barrel(m); upper.hider(m); magazine.magazine(m)
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-6), TOP), sock_front=(0, slot(6), TOP), sock_canted=(0, slot(5), TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=(0, 100, 33), sock_side=(34.4, 105, 97.4), sock_stock=(0, -262, B), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(0, -151, 24), hand_r=(0, 0, 0), aim=(0, -100, TOP + 38), butt=(0, BUTT, 45)).items(): m.sock(n, at, 'body')
    m.sock('hand_l', (0, 121.5, -12), 'foregrip'); magazine.gross(m); magazine.schnell(m)
M = Model('natter57', density=7.0, out=os.environ.get('OUT_DIR'))        # OUT_DIR: work in another folder, then move model and textures in place together
def light(write):
    """First person: without the closed magazine. Soldiers: barrel, front grip and flash hider join the body as far as attachments allow."""
    def go(path, j, name, d, T, tp=False):
        pc = [dict(p) for p in j['pieces']]
        if name != 'natter57': return write(path, j, name, d, T, tp)
        for p in pc:
            if not tp and p['node'] == 'tp_mag': p['file'] = '-'
            if tp and p['node'] in ('tp_mag', 'std_magazine', 'follower', 'rounds'): p['node'] = 'magazine'
            if tp and p['node'] == 'std_barrel': p['node'] = 'body'
        return write(path, {**j, 'pieces': pc}, name, d, T, tp)
    return go
def even(load):
    """The chassis is cut into four pieces for the texture; they share one place in the grain, or the cuts would show."""
    def go(m, j): D = load(m, j); k = [p['i'] for p in j['pieces'] if p['label'].startswith('chassis_') and p['label'] != 'chassis_in']; D['off'][k] = D['off'][k[0]]; return D
    return go
def _low(A):
    """Shortest length an interpolated corner vector reaches along the edges of its triangle."""
    import numpy as np; t = np.linspace(0, 1, 9)[:, None, None]; return np.min([np.linalg.norm(A[:, i] * (1 - t) + A[:, k] * t, axis=2).min(0) for i, k in ((0, 1), (1, 2), (2, 0))], 0)
def steady(tangents):
    """Corners of one triangle must not have opposite tangents: in between their length passes zero, the shader divides by it, and one broken pixel blackens the whole picture through the glow."""
    import numpy as np
    def go(P, N, UV):
        T = tangents(P, N, UV); bad = np.flatnonzero(np.minimum(_low(T[..., :3]), _low(np.cross(N, T[..., :3]))) < .35); S = T[bad, :1, :3] - N[bad] * (T[bad, :1, :3] * N[bad]).sum(2, keepdims=True); L = np.linalg.norm(S, axis=2, keepdims=True); ok = (L > .2).all((1, 2)); T[bad[ok], :, :3] = (S / np.maximum(L, 1e-9))[ok]; return T
    return go
def flat(load):
    """The same for normals: a sliver whose corners look in opposite directions becomes flat."""
    import numpy as np
    def go(self, uv=True): d, j = load(self, uv); b = np.flatnonzero(_low(d['N']) < .3); f = np.cross(d['P'][b, 1] - d['P'][b, 0], d['P'][b, 2] - d['P'][b, 0]); d['N'][b] = (f / (np.linalg.norm(f, axis=1, keepdims=True) + 1e-12))[:, None]; return d, j
    return go
if __name__ == '__main__':
    from kit import bake, glb, paint; from types import SimpleNamespace as NS; Model.load = flat(Model.load); bake.tangents = glb.tangents = steady(bake.tangents); paint.load = even(paint.load); glb.write = light(glb.write); full = glb.run
    def slim(m, o): full(m, o); lean(m, small=.3, **{'y10-104': .35}, std_muzzle_mesh=.2, std_barrel_mesh=.2, bolt_mesh=1.2, mag_spring_mesh=1.6); lean(NS(work=m.work, out=m.out, id='parts/gross'), 14500, mag_spring_mesh=1.6)
    glb.run = slim; M.run(build)
