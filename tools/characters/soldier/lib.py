"""Shared code of the soldier build (see README.md). Blender space of src/characters/pipeline/mhlib.py: metres, Z up, faces +Y, his left is -X."""
import sys, os, time, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..'); sys.dont_write_bytecode = True
sys.path[:0] = [HERE, HERE + '/../uniform', PROJECT + '/src/characters/pipeline']
from ulib import *
import bmesh
W = os.environ.get('ARA_SOLDIER_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/finish/soldier/build'); os.makedirs(W, exist_ok=True)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def tris(ob):
    ob.data.calc_loop_triangles(); a = np.zeros(len(ob.data.loop_triangles) * 3, np.int32); ob.data.loop_triangles.foreach_get('vertices', a); return a.reshape(-1, 3)
def make(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V, float).tolist(), [], [list(map(int, f)) for f in F]); me.update(); me.shade_smooth(); return new_object(name, me)
def decimate(ob, n):
    t = len(tris(ob)); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / t); m.use_collapse_triangulate = True; apply_modifiers(ob); return ob
def bisect(ob, co, no, clear=True):
    """keeps the side the normal points away from"""
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no, clear_outer=clear); bm.to_mesh(ob.data); bm.free(); ob.data.update()
def rim_distance(ob):
    from scipy.spatial import cKDTree
    b = np.unique(boundary(ob)); c = coords(ob); return cKDTree(c[b]).query(c)[0]
def hard(ob, deg=58):
    """The light kit is shaded smooth except across box edges: averaged normals there make dark patches that no normal map can take back. Same rule in bake.py and export.py."""
    ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(deg)); return ob
