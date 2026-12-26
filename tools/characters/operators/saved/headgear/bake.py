"""step 2: heavy.sh python -I bake.py size=4096 passes=N,C,I,P,G   -> bake/<pass>_<size>.npy (float16, row 0 = v 0)
N tangent normal, C (local occlusion, convex edges), I material number, P place and direction in the rest pose, G large occlusion with the pieces put together"""
import sys,os,time; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE]
import bpy,numpy as np; from bl import *; import parts,parts2
from nrm import *
a=dict(x.split('=',1) for x in sys.argv[1:]); Z=int(a.get('size',1024)); PS=a.get('passes','N,C,I,P,G').split(','); os.makedirs(HERE+'/bake',exist_ok=True); t0=time.time()
bpy.ops.wm.open_mainfile(filepath=HERE+'/work.blend'); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.use_denoising=False; S.cycles.use_adaptive_sampling=False; S.render.threads_mode='FIXED'; S.render.threads=4; S.cycles.max_bounces=0
S.world=bpy.data.worlds.new('w'); lo=[o for o in S.objects if o.type=='MESH']; PC=parts.PIECES; off=np.array([[(i%9-4)*.75+0.,(i//9-3)*.75,0] for i in range(len(PC))]); mid=[]
def emat(name,kind):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); out=n.nodes.new('ShaderNodeOutputMaterial'); e=n.nodes.new('ShaderNodeEmission'); n.links.new(e.outputs[0],out.inputs[0])
    if kind=='AO':
        c=n.nodes.new('ShaderNodeCombineColor')
        for k,(ins,d) in enumerate(((False,.022),(True,.0022))): x=n.nodes.new('ShaderNodeAmbientOcclusion'); x.inside=ins; x.samples=4; x.only_local=True; x.inputs['Distance'].default_value=d; n.links.new(x.outputs['AO'],c.inputs[k])
        n.links.new(c.outputs[0],e.inputs[0])
    elif kind=='BIG': x=n.nodes.new('ShaderNodeAmbientOcclusion'); x.samples=6; x.inputs['Distance'].default_value=.10; n.links.new(x.outputs['AO'],e.inputs[0])
    else: x=n.nodes.new('ShaderNodeAttribute'); x.attribute_name=kind; n.links.new(x.outputs['Color'],e.inputs[0])
    return m
def join(ms): return total(ms)
img=None
def target(z):
    global img; img=bpy.data.images.new('t',z,z,float_buffer=True,alpha=True); img.colorspace_settings.name='Non-Color'
def settarget(m): n=m.node_tree; x=n.nodes.get('T') or n.nodes.new('ShaderNodeTexImage'); x.name='T'; x.image=img; n.nodes.active=x
def save(name,ch,z): p=np.zeros(z*z*4,np.float32); img.pixels.foreach_get(p); np.save(f'{HERE}/bake/{name}_{Z}.npy',p.reshape(z,z,4)[...,ch].astype(np.float16)); print(name,round(time.time()-t0),'s',flush=True); bpy.data.images.remove(img)
def sel(act,others=()):
    for o in S.objects: o.select_set(o==act or o in others)
    bpy.context.view_layer.objects.active=act
if set(PS)&set('NCIP'):
    # low: one mesh, pieces pulled apart; rest place kept as attribute
    V=[];F=[];UV=[];nv=0;EX=[];SH=[];P_=[]
    for o in lo:
        me=o.data; n=len(me.vertices); v=np.zeros(n*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); pc=np.zeros(n,int)
        fp=np.array([d.value for d in me.attributes['piece'].data]); f=np.array([p.vertices[:] for p in me.polygons]); pc[f.ravel()]=np.repeat(fp,3); vn=np.zeros(n*3); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3)
        u=np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',u); V.append(v); F.append(f+nv); UV.append(u.reshape(-1,2)); nv+=n; EX.append(np.array([PC[i]['ext'] for i in pc])[:,None]*vn); P_.append(pc)
        sh=np.zeros(len(me.edges),bool); me.edges.foreach_get('use_edge_sharp',sh); e=np.zeros(len(me.edges)*2,int); me.edges.foreach_get('vertices',e); SH.append((e.reshape(-1,2)+nv-n)[sh])
    V=np.vstack(V); F=np.vstack(F); UV=np.vstack(UV); EX=np.vstack(EX); P_=np.concatenate(P_); SH={tuple(sorted(x)) for x in np.vstack(SH).tolist()}
    def mk(name,W):
        me=bpy.data.meshes.new(name); me.from_pydata(W.tolist(),[],F.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv',UV.ravel()); me.polygons.foreach_set('use_smooth',[True]*len(F)); e=np.zeros(len(me.edges)*2,int); me.edges.foreach_get('vertices',e); me.edges.foreach_set('use_edge_sharp',[tuple(sorted(x)) in SH for x in e.reshape(-1,2).tolist()]); me.update(); me.normals_split_custom_set(corner_normals(V,F,SH).tolist()); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
    W=V+off[P_]; L=mk('LO',W); C=mk('CAGE',W+EX); C.hide_render=True; lm=emat('lo','rest'); L.data.materials.append(lm)
    x=L.data.attributes.new('rest','FLOAT_VECTOR','POINT'); x.data.foreach_set('vector',V.ravel()); vn=np.zeros(len(V)*3); L.data.vertices.foreach_get('normal',vn); x=L.data.attributes.new('rn','FLOAT_VECTOR','POINT'); x.data.foreach_set('vector',vn)
    for o in lo: o.hide_render=True
    if set(PS)&set('NCI'):
        H=total([p['gen'](1).move(*off[i]) for i,p in enumerate(PC)]); me=to_mesh(H,'HI'); HM=np.array(H.M,float); nh=len(H.F); del H; import gc; gc.collect(); x=me.attributes.new('id','FLOAT','FACE'); x.data.foreach_set('value',HM); HI=bpy.data.objects.new('HI',me); S.collection.objects.link(HI); mi=emat('id','id'); ma=emat('ao','AO'); me.materials.append(mi); print('high',nh,round(time.time()-t0),'s',flush=True)
    b=S.render.bake; b.use_selected_to_active=True; b.use_cage=True; b.cage_object=C; b.max_ray_distance=.03; b.margin=max(4,Z//256); b.margin_type='EXTEND'; b.normal_g='POS_Y'
    for p in 'NCIP':
        if p not in PS: continue
        target(Z); settarget(lm); sel(L,(HI,)) if p!='P' else sel(L); S.cycles.samples={'N':int(a.get('n',6)),'C':int(a.get('c',12)),'I':1,'P':1}[p]
        if p=='P':
            b.use_selected_to_active=False; b.use_cage=False
            for k,at in (('P','rest'),('R','rn')):
                if k=='R': target(Z); settarget(lm)
                next(n for n in lm.node_tree.nodes if n.type=='ATTRIBUTE').attribute_name=at; bpy.ops.object.bake(type='EMIT'); save(k,slice(0,3),Z)
            b.use_selected_to_active=True; b.use_cage=True; continue
        if p!='N': HI.data.materials[0]=ma if p=='C' else mi
        bpy.ops.object.bake(type='NORMAL' if p=='N' else 'EMIT'); save(p,{'N':slice(0,3),'C':slice(0,2),'I':slice(0,1)}[p],Z)
if 'G' in PS:
    with bpy.data.libraries.load(HERE+'/../body/body.blend') as (x,y): y.objects=['head_goatee_slim','head_balaclava','shirt_torso','gloves_full','forearms_bare']
    bo={o.name:o for o in y.objects}
    for o in y.objects: S.collection.objects.link(o); [o.modifiers.remove(m) for m in list(o.modifiers)]
    mb=emat('big','BIG'); z=Z; target(z); settarget(mb); hs=['headset','headset_boom','headset_cable']; dev=['radio','radio_pouch','ptt','glove_guard','watch','headset_cable']; H1='helmet_rails helmet_shroud helmet_pads helmet_strap counterweight strobe nvg headset_arm glasses'.split()
    G=[(['helmet_cut']+H1+hs[:2],['head_goatee_slim','shirt_torso']),(['helmet_cover'],H1+hs+['head_goatee_slim','shirt_torso']),(['helmet_full','goggles'],['helmet_strap','head_balaclava','shirt_torso']),(['cap','headset_band'],hs+['head_goatee_slim','shirt_torso']),(['glasses_lens'],['glasses','head_goatee_slim']),(dev,['shirt_torso','gloves_full','forearms_bare'])]
    cop={}
    for o in lo:                                                     # mirrored copies stand there as neighbours only
        me=o.data; o.data.materials.clear(); o.data.materials.append(mb); fp=np.array([d.value for d in me.attributes['piece'].data]); f=np.array([p.vertices[:] for p in me.polygons]); v=np.array([x.co[:] for x in me.vertices]); m=[]
        for i in set(fp.tolist()):
            for c in PC[i]['copies']: q=Mesh(v,f[fp==i]); m.append(apply_copy(q,c))
        if m: c=bpy.data.objects.new(o.name+'_copy',to_mesh(total(m),o.name+'_copy')); S.collection.objects.link(c); cop[o.name]=c
    b=S.render.bake; b.use_selected_to_active=False; b.use_cage=False; b.margin=max(4,z//256); b.margin_type='EXTEND'; b.use_clear=False; S.cycles.samples=int(a.get('g',10)); by={o.name:o for o in lo}
    for X in ('LO','HI','CAGE'):
        if X in bpy.data.objects: bpy.data.objects[X].hide_render=True
    for act,oc in G:
        vis=set(act)|set(oc)
        for n,o in list(by.items())+list(bo.items()): o.hide_render=n not in vis
        for n,o in cop.items(): o.hide_render=n not in vis
        for n in act: sel(by[n]); bpy.ops.object.bake(type='EMIT',use_clear=False)
    save('G',slice(0,1),z)

import resource; print('peak GB',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6)
