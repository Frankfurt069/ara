"""Sewn, filled fabric: a closed shape in flat pouch space (mm: u across, v up, w outwards) is remeshed, blown up by a real cloth simulation with some extra
cloth, and handed back as a dense mesh (for the normal map) and a light one (for the game)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
K = 0.01                                                                                 # simulation units per mm: a 100 mm pouch is one metre of cloth

def co(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def setco(o, a): o.data.vertices.foreach_set('co', np.asarray(a, 'f').ravel()); o.data.update(); return o
def normals(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def done(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def remesh(o, voxel):
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; return done(o)
def tidy(o, n=2):
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = n; return done(o)
def light(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n <= tris: return o
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; return done(o)

def fill(o, voxel, pin, press=1.0, extra=0.03, frames=26, bend=0.6, seed=1, sag=0.0, hold=None):
    """pin(P) -> 0..1 per vertex, 1 = sewn down. press: filling. extra: surplus cloth, gives the wrinkles. sag: weight pulling down (-v)."""
    remesh(o, voxel); tidy(o, 2); P = co(o); w = np.clip(pin(P), 0, 1); r = np.random.default_rng(seed); N = normals(o)
    j = np.array([noise.noise(Vector(p) * 0.045 + Vector((seed * 7.3, 0, 0))) + 0.5 * noise.noise(Vector(p) * 0.11 + Vector((0, seed * 3.1, 0))) for p in P]); setco(o, (P + N * (j * voxel * 0.45 * (1 - w))[:, None]) * K)
    g = o.vertex_groups.new(name='pin'); lv = np.round(w * 20) / 20
    for x in np.unique(lv):
        if x > 0.02: g.add(np.flatnonzero(lv == x).tolist(), float(x), 'REPLACE')
    m = o.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 5; s.mass = 0.3; s.tension_stiffness = s.compression_stiffness = 30; s.shear_stiffness = 12; s.bending_stiffness = bend; s.air_damping = 3; s.tension_damping = s.compression_damping = 8
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = s.shrink_max = -extra; s.use_pressure = True; s.uniform_pressure_force = press; s.effector_weights.gravity = sag; m.collision_settings.use_collision = False; m.collision_settings.use_self_collision = False
    sc = bpy.context.scene; sc.gravity = (0, -9.81, 0); m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1): sc.frame_set(f)
    done(o); o.vertex_groups.clear(); setco(o, co(o) / K); sc.frame_set(1); return o
