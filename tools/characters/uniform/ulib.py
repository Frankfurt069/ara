"""Shared code of the uniform pipeline (see README.md). Blender space as in src/characters/pipeline/mhlib.py: metres, Z up, soldier faces +Y, his left is -X."""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..')
sys.path[:0] = [HERE, PROJECT + '/src/characters/pipeline']
sys.dont_write_bytecode = True
from mhlib import *
from presets import BODIES
from mathutils.bvhtree import BVHTree
from mathutils import noise as mnoise
WORK = os.environ.get('ARA_UNIFORM_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/uniform')
os.makedirs(WORK, exist_ok=True)
T0 = time.time()
def log(*a): print('[%6.1f]' % (time.time() - T0), *a, flush=True)
def ss(a, b, x): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

def coords(ob):
    a = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def set_coords(ob, c): ob.data.vertices.foreach_set('co', np.asarray(c, float).ravel()); ob.data.update()
def vnormals(ob):
    a = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def edges(ob):
    e = np.zeros(len(ob.data.edges) * 2, np.int32); ob.data.edges.foreach_get('vertices', e); return e.reshape(-1, 2)
def laplace(values, e, n=1, k=.5, mask=None):
    v = np.array(values, float); deg = np.bincount(e.ravel(), minlength=len(v)).astype(float); shape = (-1,) + (1,) * (v.ndim - 1)
    for _ in range(n):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]])
        d = (s / np.maximum(deg, 1).reshape(shape) - v) * k; v += d if mask is None else d * np.asarray(mask).reshape(shape)
    return v
def tree(ob): return BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
def new_object(name, me): o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def copy(ob, name): o = ob.copy(); o.data = ob.data.copy(); o.name = name; bpy.context.collection.objects.link(o); return o
def subdivided(ob, levels, name=None, simple=False):
    o = copy(ob, name or ob.name + '_s')
    if levels:
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = levels; m.subdivision_type = 'SIMPLE' if simple else 'CATMULL_CLARK'; m.uv_smooth = 'NONE'; m.boundary_smooth = 'ALL'; apply_modifiers(o)
    return o
def human(): h = Human(BODIES['a']); h.weights(); return h
def joint(h, n): return h.co[h.joints['joint-' + n]].mean(0)
def boundary(ob):
    cnt = np.zeros(len(ob.data.edges), int); le = np.zeros(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('edge_index', le); np.add.at(cnt, le, 1); e = edges(ob)[cnt == 1]; return e
def limb_frame(P, a, b, c):
    """Position along the polyline a-b-c (metres from a), closest axis point, local direction."""
    a, b, c = map(np.asarray, (a, b, c)); u, v = b - a, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v)
    t1 = np.clip((P - a) @ u / lu ** 2, -.3, 1); t2 = np.clip((P - b) @ v / lv ** 2, 0, 1.4); q1 = a + t1[:, None] * u; q2 = b + t2[:, None] * v
    s = np.linalg.norm(P - q1, axis=1) < np.linalg.norm(P - q2, axis=1); t = np.where(s, t1 * lu, lu + t2 * lv)
    return t, np.where(s[:, None], q1, q2), np.where(s[:, None], u / lu, v / lv)
