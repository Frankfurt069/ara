"""check.py  numbers of vests.blend: triangles, weights, UVs, missing pictures"""
import bpy,os,sys; H=os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=H+'/vests.blend'); R=set(b.name for b in bpy.data.objects['rig'].data.bones)
for o in sorted((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:o.name):
    d=o.data; d.calc_loop_triangles(); w=[[g.weight for g in v.groups] for v in d.vertices]; uv=[c for l in d.uv_layers[0].data for c in l.uv]; print('%-20s tris %5d verts %5d  groups max %d  sum %.3f..%.3f  uv %.3f..%.3f  bones ok %s  empty tris %d  AO %s'%(o.name,len(d.loop_triangles),len(d.vertices),max(map(len,w)),min(map(sum,w)),max(map(sum,w)),min(uv),max(uv),all(g.name in R for g in o.vertex_groups),sum(t.area<1e-10 for t in d.loop_triangles),'AO' in d.color_attributes))
for i in bpy.data.images: print(i.name,i.filepath,os.path.exists(bpy.path.abspath(i.filepath)))
