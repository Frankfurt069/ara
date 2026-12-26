"""assemble.py [show=1]  dresses the four men and writes vests.blend: vest_/belt_/pack_<leader|assault|heavy|scout> with _lod1, _lod2, skinned to the ARA rig, plus cover.json"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sets import *; from bake import sharpen; import pickle,time
WEAR={'leader':('head_beard','shirt_torso','sleeves_rolled','forearms_bare','gloves_full','trousers_pads','boots_tan'),'assault':('head_goatee','shirt_torso','sleeves_long','gloves_full','trousers_plain','boots_black'),'heavy':('head_balaclava','shirt_torso','sleeves_long','gloves_short','trousers_pads','boots_black'),'scout':('head_stubble','shirt_torso','sleeves_rolled','forearms_bare','gloves_full','trousers_plain','boots_tan')}
LOOK={'leader':'friend_1','assault':'friend_2','heavy':'friend_2','scout':'friend_1'}
SMALL1={'chemlight','cable','markerlong'}; SMALL2={'chemlight','cable','markerlong','ptt','buckle','web25','marker','tourniquet','beltbuckle'}
def material(look):
    m=bpy.data.materials.new('gear_'+look); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value=.4
    def tex(f,data): i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{HERE}/tex/{f}.png',check_existing=True); i.image.colorspace_settings.name='Non-Color' if data else 'sRGB'; return i
    c=tex('vests_color_'+look,0); o=tex('vests_orm',1); nm=tex('vests_normal',1); q=n.nodes.new('ShaderNodeNormalMap'); s=n.nodes.new('ShaderNodeSeparateColor'); mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.75
    n.links.new(o.outputs[0],s.inputs[0]); n.links.new(c.outputs[0],mx.inputs[6]); n.links.new(s.outputs[0],mx.inputs[7]); n.links.new(mx.outputs[2],b.inputs['Base Color']); n.links.new(s.outputs[1],b.inputs['Roughness']); n.links.new(s.outputs[2],b.inputs['Metallic']); n.links.new(nm.outputs[0],q.inputs['Color']); n.links.new(q.outputs[0],b.inputs['Normal']); return m
def weights(items):
    n=sum(len(q.V) for q,_,_ in items); names=sorted({k for _,_,w in items for k in w}); W=np.zeros((n,len(names))); o=0
    for q,_,w in items:
        for k,v in w.items(): W[o:o+len(q.V),names.index(k)]=v
        o+=len(q.V)
    r=np.argsort(-W,1)[:,4:]; np.put_along_axis(W,r,0,1); W[W<.01]=0; return names,W/W.sum(1,keepdims=True)
def group(o,names,W):
    for j,b in enumerate(names):
        w=np.round(W[:,j],4); i=np.flatnonzero(w>0)
        if not len(i): continue
        g=o.vertex_groups.new(name=b)
        for u in np.unique(w[i]): g.add(i[w[i]==u].tolist(),float(u),'REPLACE')
def shade(o,tree):
    """contact shading as vertex colour AO: what the shared pictures cannot know, how close the next pouch or the body is"""
    V=np.zeros(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',V); V=V.reshape(-1,3); N=np.zeros(len(V)*3); o.data.vertices.foreach_get('normal',N); N=N.reshape(-1,3); k=40; i=np.arange(k)+.5; z=1-i/k*.97; r=np.sqrt(1-z*z); p=np.pi*(1+5**.5)*i; H=np.stack([r*np.cos(p),r*np.sin(p),z],1); w=H[:,2]; A=np.zeros(len(V))
    for j,(v,n) in enumerate(zip(V,N)):
        t=unit(np.cross(n,[.31,.42,.85])); b=np.cross(n,t); s=0
        for h,x in zip(H,w):
            d=t*h[0]+b*h[1]+n*h[2]; q=tree.ray_cast(Vector(v+n*.0035),Vector(d),.11); s+=x*(1 if q[0] is None else min(1,q[3]/.11)**.7)
        A[j]=s/w.sum()
    A=np.clip(.30+.78*A,0,1); c=o.data.color_attributes.new('AO','FLOAT_COLOR','POINT'); c.data.foreach_set('color',np.stack([A,A,A,A*0+1],1).ravel()); o.data.color_attributes.active_color=c
def make(items,name,mat,rig,tree=None):
    q=Mesh.join([x[0] for x in items]); o=q.obj(name); assert len(o.data.polygons)==len(q.F); sharpen(o,q.isl); names,W=weights(items); group(o,names,W); o.data.materials.append(mat); shade(o,tree) if tree else None; o.parent=rig; m=o.modifiers.new('rig','ARMATURE'); m.object=rig; return o
def light(items,name,mat,rig,target,drop,tree=None):
    L=[x for x in items if x[1] not in drop]; o=make(L,name,mat,rig,tree); o.data.calc_loop_triangles(); n=len(o.data.loop_triangles)
    if n>target: m=o.modifiers.new('d','DECIMATE'); m.ratio=target/n; m.use_collapse_triangulate=True; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier='d',index=0); bpy.ops.object.modifier_apply(modifier='d')
    for v in o.data.vertices:                                         # the reduction may mix five bones
        g=sorted(v.groups,key=lambda g:-g.weight)
        if len(g)>4: L=[(x.group,x.weight) for x in g]; s=sum(w for _,w in L[:4]); [o.vertex_groups[k].remove([v.index]) for k,_ in L[4:]]; [o.vertex_groups[k].add([v.index],w/s,'REPLACE') for k,w in L[:4]]
    o.hide_render=True; o.hide_set(True); return o
def main():
    a=dict(x.split('=') for x in sys.argv[1:]); D=pickle.load(open(TMP+'/parts.pkl','rb')); bpy.ops.wm.read_factory_settings(use_empty=True); B=load_body(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; bpy.ops.outliner.orphans_purge(do_recursive=True)
    with bpy.data.libraries.load(BODY+'/body.blend') as (x,y): y.objects=['rig']
    rig=y.objects[0]; bpy.context.scene.collection.objects.link(rig); mats={}; cover={}; rep={}
    for name in WEAR:
        L=dress(D,B,name); look=LOOK[name]; mats[look]=mats.get(look) or material(look)
        al=Mesh.join([Mesh(q.V,q.F) for its in L.values() for q,_,_ in its]+[Mesh(B[p][0],B[p][1]) for p in WEAR[name] if p in B]); tree=BVHTree.FromPolygons([tuple(v) for v in al.V],al.F)
        for g,items in L.items():
            o=make(items,f'{g}_{name}',mats[look],rig,tree); share={'vest':(2100,560),'belt':(900,260),'pack':(700,200)}[g]; t=sum(q.tris() for q,_,_ in items); rep[o.name]=t
            for i,(n,dr) in enumerate(zip(share,(SMALL1,SMALL2))): light(items,f'{o.name}_lod{i+1}',mats[look],rig,n,dr,tree)
        # body faces that the gear hides: all rays from the face meet gear close by
        big=[q for its in L.values() for q,p,_ in its if p in ('bag_front','bag_back','bag_heavy','cummerbund','pack','rigpanel')]; q=Mesh.join(big); tr=BVHTree.FromPolygons([tuple(v) for v in q.V],q.F); V,F,_=B['shirt_torso']; N=Mesh(V,F).normals(); hid=[]
        for i,f in enumerate(F):
            c=V[list(f)].mean(0); n=unit(N[list(f)].mean(0)); t1=unit(np.cross(n,[.3,.2,1])); t2=np.cross(n,t1); ok=True
            for u,v in ((0,0),(.9,0),(-.9,0),(0,.9),(0,-.9)):
                h=tr.ray_cast(Vector(c+n*.001),Vector(unit(n+t1*u+t2*v)),.075); 
                if h[0] is None: ok=False; break
            if ok: hid.append(i)
        inn=np.zeros(len(F),bool); inn[hid]=True
        for _ in range(2):                                             # keep a margin of two faces along the edges of the gear
            v=np.zeros(len(V),bool); [v.__setitem__(list(F[i]),True) for i in np.flatnonzero(~inn)]; inn=np.array([inn[i] and not v[list(f)].any() for i,f in enumerate(F)])
        hid=[int(i) for i in np.flatnonzero(inn)]; cover[name]={'shirt_torso':hid}; print(name,rep and {k:v for k,v in rep.items() if k.endswith(name)},'covered shirt faces',len(hid),'of',len(F),flush=True)
    json.dump(cover,open(HERE+'/cover.json','w'))
    for i in bpy.data.images: i.filepath='//tex/'+os.path.basename(i.filepath)
    bpy.ops.wm.save_as_mainfile(filepath=HERE+'/vests.blend'); 
if __name__=='__main__': main()
