"""final.py : arms.blend and garments.blend into heads.blend, plus heads without the skin that a garment hides."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); import bpy,bmesh
bpy.ops.wm.open_mainfile(filepath=HERE+'/heads.blend'); rig=bpy.data.objects['rig']; sc=bpy.context.scene.collection
for f in ('arms','garments'):
    with bpy.data.libraries.load(f'{HERE}/{f}.blend') as (A,B): B.objects=[n for n in A.objects if n!='rig']
    for o in B.objects:
        old=bpy.data.objects.get(o.name.split('.')[0])
        if old and old is not o: n=old.name; bpy.data.objects.remove(old); o.name=n
        sc.objects.link(o); o.parent=rig
        for m in o.modifiers:
            if m.type=='ARMATURE': m.object=rig
for o in [o for o in bpy.data.objects if o.type=='ARMATURE' and o is not rig]: bpy.data.objects.remove(o)
def part(src,name,keep):
    old=bpy.data.objects.get(name)
    if old: bpy.data.objects.remove(old)
    c=bpy.data.objects[src].copy(); c.data=c.data.copy(); c.name=c.data.name=name; sc.objects.link(c); bm=bmesh.new(); bm.from_mesh(c.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if not any(keep(*v.co) for v in f.verts)],context='FACES'); bm.to_mesh(c.data); bm.free()
part('head_buzz','head_buzz_for_balaclava',lambda x,y,z:y>.06 and abs(x)<.066 and 1.712<z<1.782 or z<1.645)
part('head_goatee_slim','head_goatee_for_mask',lambda x,y,z:z>1.700-max(0,.05-y)*.5 or (z<1.62 and y<.04))
part('head_stubble_slim','head_stubble_for_hood',lambda x,y,z:y>.035 and abs(x)<.085 and 1.625<z<1.838)
for n in ('balaclava','hood','half_mask','shemagh'):
    o=bpy.data.objects.get(n)
    for v in o.data.vertices:
        t=sum(g.weight for g in v.groups)
        for g in v.groups: g.weight/=t
for a in (bpy.data.meshes,bpy.data.materials,bpy.data.images): [a.remove(x) for x in list(a) if not x.users]
bpy.ops.file.make_paths_absolute()
for o in sorted(bpy.data.objects,key=lambda o:o.name):
    if o.type!='MESH': continue
    d=o.data; d.calc_loop_triangles(); w=[sum(g.weight for g in v.groups) for v in d.vertices]; n=max(len(v.groups) for v in d.vertices); bad=[g.name for g in o.vertex_groups if g.name not in rig.data.bones]; print('PART',o.name,len(d.loop_triangles),'tris, weights',round(min(w),3),round(max(w),3),'max bones',n,bad,[m.name for m in d.materials],'empty tris',sum(t.area<1e-12 for t in d.loop_triangles))
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/heads.blend',compress=True)
