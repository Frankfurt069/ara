"""step 4: python -I final.py [tex=2048]  work.blend + textures -> headgear.blend (finished low parts, skinned by vertex groups)"""
import sys,os,json; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE]
import bpy,numpy as np; from bl import *; import parts,parts2; from nrm import *; from PIL import Image
a=dict(x.split('=',1) for x in sys.argv[1:]); T=int(a.get('tex',2048)); PC=parts.PIECES
for n in ('normal','own_color','own_orm','enemy_color','enemy_orm','ao','wear'):
    im=Image.open(f'{HERE}/tex/hg_{n}.png')
    if im.width<=T: im.save(f'{HERE}/tex/hg_{n}_2k.png'); continue
    if n=='normal': x=np.asarray(im,np.float32)[...,:3]/127.5-1; k=im.width//T; x=x.reshape(T,k,T,k,3).mean((1,3)); x/=np.linalg.norm(x,axis=-1,keepdims=True); Image.fromarray((x*127.5+128).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/hg_{n}_2k.png')
    else: im.resize((T,T),Image.BOX).save(f'{HERE}/tex/hg_{n}_2k.png')
bpy.ops.wm.open_mainfile(filepath=HERE+'/work.blend'); src=[o for o in bpy.data.objects if o.type=='MESH']; S=bpy.context.scene; mats={}
for p in ('own','enemy'):
    m=bpy.data.materials.new('hg_'+p); m.use_nodes=True; m.use_fake_user=True; n=m.node_tree; b=n.nodes['Principled BSDF']; mats[p]=m
    def tx(f,cs): i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{HERE}/tex/hg_{f}_2k.png',check_existing=True); i.image.colorspace_settings.name=cs; return i
    n.links.new(tx(p+'_color','sRGB').outputs[0],b.inputs['Base Color']); s=n.nodes.new('ShaderNodeSeparateColor'); n.links.new(tx(p+'_orm','Non-Color').outputs[0],s.inputs[0]); n.links.new(s.outputs[1],b.inputs['Roughness']); n.links.new(s.outputs[2],b.inputs['Metallic']); k=n.nodes.new('ShaderNodeNormalMap'); n.links.new(tx('normal','Non-Color').outputs[0],k.inputs[1]); n.links.new(k.outputs[0],b.inputs['Normal'])
swap=lambda n:n[:-2]+('_l' if n.endswith('_r') else '_r') if n[-2:] in('_l','_r') else n
rep={}; new=[]
for o in src:
    me=o.data; V,F,SH=meshdata(me); UV=np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',UV); UV=UV.reshape(-1,3,2); N=corner_normals(V,F,SH).reshape(-1,3,3); pc=np.array([d.value for d in me.attributes['piece'].data]); oV=[];oF=[];oU=[];oN=[];W={};nv=0
    for i in sorted(set(pc.tolist())):
        f=F[pc==i]; ids,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,3); v=V[ids]; u=UV[pc==i]; nn=N[pc==i]; bn=PC[i]['bone']
        for c in (None,)+tuple(PC[i]['copies']):
            v2,f2,u2,n2,mir=v,f,u,nn,c=='mx'
            if mir: v2=v*A(-1,1,1); f2=f[:,::-1]; u2=u[:,::-1]; n2=nn[:,::-1]*A(-1,1,1)
            elif c: v2=v+A(*c)
            w=bn(v2) if callable(bn) else {bn:np.ones(len(v))}
            for b_,x in w.items(): W.setdefault(swap(b_) if mir else b_,[]).append((nv,x))
            oV.append(v2); oF.append(f2+nv); oU.append(u2); oN.append(n2); nv+=len(v)
    oV,oF,oU,oN=map(np.vstack,(oV,oF,oU,oN)); m=bpy.data.meshes.new(o.name+'_m'); m.from_pydata(oV.tolist(),[],oF.tolist()); m.uv_layers.new(name='UVMap').data.foreach_set('uv',oU.ravel()); m.polygons.foreach_set('use_smooth',[True]*len(oF)); m.materials.append(mats['own']); m.update(); m.normals_split_custom_set(oN.reshape(-1,3).tolist()); nme=o.name; bpy.data.objects.remove(o); q=bpy.data.objects.new(nme,m); S.collection.objects.link(q); rep[nme]=len(oF); new.append(q)
    for b_,L in W.items():
        g=q.vertex_groups.new(name=b_)
        for s0,x in L:
            for j,y in enumerate(x):
                if y>1e-3: g.add([s0+j],float(y),'REPLACE')
print(rep,sum(rep.values())); J=json.load(open(HERE+'/work.json')); json.dump({n:dict(rect=J['layout'][n]['rect'],tris=rep[n]) for n in rep},open(HERE+'/layout.json','w'),indent=1); bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=HERE+'/headgear.blend')
