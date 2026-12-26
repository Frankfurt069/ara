"""Loading and rendering helpers for the Rocketbox men (Blender as a module)."""
import bpy,sys,os,math,glob
import numpy as np
from mathutils import Vector,Matrix
RB='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/'
def load(path,name):
    """path: Professions/Military_Male_05"""
    before=set(bpy.data.objects); base=os.path.basename(path)
    bpy.ops.import_scene.fbx(filepath=f'{RB}{path}/Export/{base}.fbx')
    new=[o for o in bpy.data.objects if o not in before]; me=next(o for o in new if o.type=='MESH'); arm=next(o for o in new if o.type=='ARMATURE'); me.name=name; arm.name=name+'_rig'
    tex={os.path.basename(f)[:-4].lower():f for f in glob.glob(f'{RB}{path}/Textures/*.tga')}
    for k,m in enumerate(me.data.materials):
        key=m.name.split('.')[0].lower(); me.data.materials[k]=mat(f'{name}_{key.split("_",1)[1]}',{t:next((v for n,v in tex.items() if n.startswith(key+'_'+t)),None) for t in ('color','normal','specular')})
    return me,arm
def clean(path,name,keep=('body','head')):
    """Plain mesh object in world space: V (n,3), all needed layers, original weights as numpy (W, names)."""
    me,arm=load(path,name); d=me.data; dg=None
    V=np.zeros(len(d.vertices)*3); d.vertices.foreach_get('co',V); V=V.reshape(-1,3); M=np.array(me.matrix_world); V=V@M[:3,:3].T+M[:3,3]
    names=[g.name for g in me.vertex_groups]; W=np.zeros((len(V),len(names)))
    for v in d.vertices:
        for g in v.groups: W[v.index,g.group]=g.weight
    joints={b.name:(np.array(arm.matrix_world@b.head_local),np.array(arm.matrix_world@b.tail_local)) for b in arm.data.bones}
    o=bpy.data.objects.new(name,d); bpy.context.scene.collection.objects.link(o); bpy.data.objects.remove(me); bpy.data.objects.remove(arm); o.name=name
    d.vertices.foreach_set('co',V.ravel()); d.update()
    a=d.attributes.new('src','INT','POINT'); a.data.foreach_set('value',np.arange(len(V),dtype=np.int32))
    if d.has_custom_normals:
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.mesh.customdata_custom_splitnormals_clear(); o.select_set(False)
    d.shade_smooth()
    if keep:
        import bmesh; bm=bmesh.new(); bm.from_mesh(d); bad={i for i,x in enumerate(d.materials) if x.name.rsplit('_',1)[1] not in keep}; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in bad],context='FACES'); bm.to_mesh(d); bm.free()
    return o,V,W,names,joints
def mat(name,files,tint=None):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.75; b.inputs['Specular IOR Level'].default_value=.3
    if files.get('color'): i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(files['color'],check_existing=True); n.links.new(i.outputs[0],b.inputs['Base Color'])
    if files.get('normal'):
        i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(files['normal'],check_existing=True); i.image.colorspace_settings.name='Non-Color'; q=n.nodes.new('ShaderNodeNormalMap'); n.links.new(i.outputs[0],q.inputs['Color']); n.links.new(q.outputs[0],b.inputs['Normal'])
    return m
def studio(res=(960,540)):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=12; s.cycles.use_denoising=False; s.cycles.max_bounces=3; s.render.resolution_x,s.render.resolution_y=res; s.render.threads_mode='FIXED'; s.render.threads=3
    s.view_settings.view_transform='AgX'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.72,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
    for n,rot,e,c in (('key',(50,0,-40),3.2,(1,.95,.87)),('rim',(60,0,150),2.2,(.8,.9,1))):
        l=bpy.data.lights.new(n,'SUN'); l.energy=e; l.color=c; l.angle=.08; o=bpy.data.objects.new(n,l); o.rotation_euler=[math.radians(x) for x in rot]; s.collection.objects.link(o)
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); s.collection.objects.link(o); s.camera=o; return o
def shot(path,at,to,ortho=None,lens=50):
    s=bpy.context.scene; o=s.camera; o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    if ortho: o.data.type='ORTHO'; o.data.ortho_scale=ortho
    else: o.data.type='PERSP'; o.data.lens=lens
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
def islands(o):
    """UV island number per face (faces that share an edge with the same UVs on both ends)."""
    d=o.data; n=len(d.loops); uv=np.zeros(n*2); d.uv_layers[0].data.foreach_get('uv',uv); uv=np.round(uv.reshape(-1,2)*8192).astype(int); lv=np.zeros(n,int); d.loops.foreach_get('vertex_index',lv)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _,key=np.unique(np.column_stack([lv,uv]),axis=0,return_inverse=True); key=key.ravel(); a=[];b=[]
    for p in d.polygons:
        l=list(p.loop_indices); a+=[key[l[0]]]*(len(l)-1); b+=[key[i] for i in l[1:]]
    k=key.max()+1; _,lab=connected_components(coo_matrix((np.ones(len(a)),(a,b)),(k,k)),False); return np.array([lab[key[p.loop_start]] for p in d.polygons]),uv/8192
