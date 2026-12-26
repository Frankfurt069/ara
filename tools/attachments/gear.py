"""Shared helpers of the parts that are no sights. Millimetres, x right, y to the muzzle, z up, origin on the socket."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
class Turned:
    """Model seen through a transform: build something upright on z = 0 and hang it below the handguard."""
    def __init__(s, m, M): s.m, s.M, s.R = m, M, M.to_3x3()
    def add(s, node, o, mat, **k): return s.m.add(node, move(o, s.M), mat, **k)
    def mark(s, art, at, normal, up=(0, 0, 1), **k): s.m.mark(art, s.M @ Vector(at), s.R @ Vector(normal), up=s.R @ Vector(up), **k)
def below(m): return Turned(m, rot('Y', 180))
def ports(ys, w, z0, z1, x=40, lean=0): return join([prism(slant(y, (z0 + z1) / 2, w, z1 - z0, lean, w * 0.45), 'x', -x, x) for y in ys])
def size(m, s, *extra):
    m.node('fit' + s); m.node('housing' + s, (0, 0, 0), 'fit' + s, moves=True)
def model(id, d, n=2048): return Model(id, kind='attachment', size=n, density=d)
