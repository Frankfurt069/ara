"""Bakes and GLB export for falk7.py."""
import bpy, os, sys, time, math, json
import numpy as np
from mathutils import Matrix, Vector
RES = 4096
def run(step, argv, W, NODE):
    if step == 'bake': bake(argv[1], W)
    elif step == 'glb': glb(argv, W, NODE)
    else: raise SystemExit('unknown step ' + step)

def bake(kind, W):
    t0 = time.time(); bpy.ops.wm.open_mainfile(filepath=W + '/falk7_uv.blend'); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 4; S.cycles.use_adaptive_sampling = False
    res, spp = {'pos': (RES, 1), 'nrm': (RES, 1), 'info': (RES, 1), 'tan': (RES, 6), 'edge': (RES // 2, 12), 'ao': (RES // 2, 24)}[kind]; S.cycles.samples = spp
    im = bpy.data.images.new(kind, res, res, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0)
    m = bpy.data.materials['falk7']; m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new; out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); geo = N('ShaderNodeNewGeometry'); ti = N('ShaderNodeTexImage'); ti.image = im
    typ = 'EMIT'
    if kind == 'pos': L(geo.outputs['Position'], em.inputs[0])
    if kind == 'nrm': L(geo.outputs['Normal'], em.inputs[0])
    if kind == 'info': a = N('ShaderNodeAttribute'); a.attribute_name = 'info'; L(a.outputs['Color'], em.inputs[0])
    if kind == 'edge':                                                          # 1 - dot(wide bevel normal, normal): rounded edges and corners light up
        b = N('ShaderNodeBevel'); b.samples = 6; b.inputs['Radius'].default_value = 1.3; d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L(b.outputs[0], d.inputs[0]); L(geo.outputs['Normal'], d.inputs[1]); s = N('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[0].default_value = 1; L(d.outputs['Value'], s.inputs[1]); L(s.outputs[0], em.inputs[0])
    if kind == 'ao':
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 1; ao.inputs['Distance'].default_value = 45; L(ao.outputs['AO'], em.inputs[0])
    if kind == 'tan':
        typ = 'NORMAL'; p = N('ShaderNodeBsdfPrincipled'); b = N('ShaderNodeBevel'); b.samples = 4; b.inputs['Radius'].default_value = 0.42; L(b.outputs[0], p.inputs['Normal']); L(p.outputs[0], out.inputs[0])
    else: L(em.outputs[0], out.inputs[0])
    nt.nodes.active = ti; ti.select = True; S.render.bake.margin = 0; S.render.bake.use_clear = False; S.render.bake.use_selected_to_active = False
    # moving parts and attachments must not shade each other: each set sees only itself
    sets = [['body', 'sight', 'bolt', 'trigger'], ['magazine', 'att_schnellmagazin'], ['att_kompensator'], ['att_schalldaempfer'], ['att_langlauf'], ['att_vordergriff']]
    if kind not in ('ao', 'edge', 'tan'): sets = [sum(sets, [])]
    for s in sets:
        for o in bpy.data.objects:
            on = o.name in s; o.select_set(on); o.hide_render = not on
        bpy.context.view_layer.objects.active = bpy.data.objects[s[0]]; bpy.ops.object.bake(type=typ, normal_space='TANGENT', margin=0, use_clear=False); print(kind, s, f'{time.time() - t0:.0f}s', flush=True)
    a = np.empty(res * res * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(res, res, 4)[::-1]; os.makedirs(W + '/bake', exist_ok=True); np.save(f'{W}/bake/{kind}.npy', a[..., :1] if kind in ('ao', 'edge') else a[..., :4] if kind == 'pos' else a[..., :3]); print('saved', kind, a.shape, float(a[..., 3].mean()), f'{time.time() - t0:.0f}s', flush=True)
