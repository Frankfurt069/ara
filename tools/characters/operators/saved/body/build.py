"""build.py -> body.blend (parts skinned to the ARA rig), body_hi.blend (dense cloth for baking). See README.md"""
import sys; sys.path.insert(0,sys.argv[0].rsplit('/',1)[0])
from warp import *
import bmesh,json
from PIL import Image
HERE=os.path.dirname(os.path.abspath(sys.argv[0])); only=sys.argv[1:]
def heights(path,cache={}):
    """Height in pixels of a 1024 map from a tangent normal map (Poisson solve), only waves shorter than about 1/10 of the picture."""
    if path in cache: return cache[path]
    n=np.asarray(Image.open(path).convert('RGB').resize((1024,1024),Image.BOX),float)/127.5-1; z=np.maximum(n[:,:,2],.25); gx=-n[:,:,0]/z; gy=-n[:,:,1]/z   # slope along +u and along +v (v up)
    gy_img=-gy; a=np.fft.fft2(gx); b=np.fft.fft2(gy_img); f=np.fft.fftfreq(1024)*2*np.pi; fx,fy=np.meshgrid(f,f); d=fx**2+fy**2; d[0,0]=1; H=(-1j*fx*a-1j*fy*b)/d; H*=1-np.exp(-(np.sqrt(d)/(2*np.pi/110))**2); H*=np.exp(-(np.sqrt(d)/(2*np.pi/9))**2); H[0,0]=0
    h=np.real(np.fft.ifft2(H)); c1=np.corrcoef(np.gradient(gx,axis=0).ravel(),np.gradient(gy_img,axis=1).ravel())[0,1]; print('   normal map',os.path.basename(path),'curl match %.2f (positive = green up)'%c1); cache[path]=h; return h
def set_weights(o,N,bones):
    o.vertex_groups.clear()
    for k,n in enumerate(bones):
        i=np.flatnonzero(N[:,k]>.004)
        if len(i):
            g=o.vertex_groups.new(name=n)
            for v in i: g.add([int(v)],float(N[v,k]),'REPLACE')
def read_weights(o,bones):
    N=np.zeros((len(o.data.vertices),len(bones))); m={g.index:bones.index(g.name) for g in o.vertex_groups}
    for v in o.data.vertices:
        for g in v.groups: N[v.index,m[g.group]]=g.weight
    return N
def limit(N): N=N.copy(); r=np.argsort(-N,1)[:,4:]; np.put_along_axis(N,r,0,1); N[N<.01]=0; return N/np.maximum(N.sum(1,keepdims=True),1e-9)
def apply(o):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def coords(o): a=np.zeros(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def put(o,X): o.data.vertices.foreach_set('co',X.ravel()); o.data.update()
def ntri(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def prepare(path,name,rig,crease=65):
    o,V,W,names,J=clean(path,name,('body','head')); d=o.data; I,_=islands(o); d.attributes.new('isl','INT','FACE').data.foreach_set('value',I.astype(np.int32)); s=np.zeros(len(d.vertices),int); d.attributes['src'].data.foreach_get('value',s)
    X,N,bones=convert(V,W,names,J,rig); X,N=X[s],N[s]; put(o,X); set_weights(o,N,bones)
    bm=bmesh.new(); bm.from_mesh(d); bmesh.ops.join_triangles(bm,faces=bm.faces[:],cmp_seam=False,cmp_sharp=False,cmp_uvs=True,cmp_vcols=False,cmp_materials=True,angle_face_threshold=.6,angle_shape_threshold=1.0)
    cr=bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
    for e in bm.edges:
        if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(crease): e[cr]=.55
    bm.to_mesh(d); bm.free(); return o,bones
def subdivide(o,n):
    if n: m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=n; m.uv_smooth='PRESERVE_BOUNDARIES'; m.use_limit_surface=False; apply(o)
    return o
def part(o,name,isl,where=None):
    c=o.copy(); c.data=o.data.copy(); c.name=c.data.name=name; bpy.context.scene.collection.objects.link(c); d=c.data; I=np.zeros(len(d.polygons),int); d.attributes['isl'].data.foreach_get('value',I); keep=np.isin(I,isl); X=coords(c)
    if where: C=np.array([X[list(p.vertices)].mean(0) for p in d.polygons]); keep=keep|where(C,I) 
    bm=bmesh.new(); bm.from_mesh(d); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.flatnonzero(~keep)],context='FACES'); bm.to_mesh(d); bm.free(); used=sorted({p.material_index for p in d.polygons}); mats=[d.materials[i] for i in used]; mi=[used.index(p.material_index) for p in d.polygons]; d.materials.clear(); [d.materials.append(m) for m in mats]; d.polygons.foreach_set('material_index',mi); d.shade_smooth(); return c
def folds(o,gain,cap=.013):
    """moves the dense cloth by the height of its own normal map"""
    d=o.data; f=[n for n in d.materials[0].node_tree.nodes if n.type=='TEX_IMAGE' and 'normal' in n.image.filepath][0].image.filepath; H=heights(bpy.path.abspath(f)); n=len(d.loops); uv=np.zeros(n*2); d.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); lv=np.zeros(n,int); d.loops.foreach_get('vertex_index',lv); X=coords(o); d.calc_loop_triangles(); T=np.array([t.loops for t in d.loop_triangles]); p=X[lv[T]]; q=uv[T]*1024
    A=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1).sum(); e,g=q[:,1]-q[:,0],q[:,2]-q[:,0]; U=np.abs(e[:,0]*g[:,1]-e[:,1]*g[:,0]).sum(); k=math.sqrt(A/U)
    from scipy.ndimage import map_coordinates
    h=map_coordinates(H,[(1-uv[:,1])*1024-.5,uv[:,0]*1024-.5],order=1,mode='nearest')*k; s=np.bincount(lv,h,len(X))/np.maximum(np.bincount(lv,minlength=len(X)),1); s-=np.median(s); s=np.tanh(s*gain/cap)*cap; vn=np.zeros(len(X)*3); d.vertices.foreach_get('normal',vn); rim=np.zeros(len(X),bool)
    bm=bmesh.new(); bm.from_mesh(d); 
    for e in bm.edges:
        if e.is_boundary: rim[e.verts[0].index]=rim[e.verts[1].index]=True
    bm.free(); dd=cKDTree(X[rim]).query(X)[0] if rim.any() else np.full(len(X),1.); s*=.35+.65*sm(0,.03,dd); put(o,X+vn.reshape(-1,3)*s[:,None]); print('   folds %s  %.2f mm per px, rms %.1f mm, max %.1f mm'%(o.name,k*1000,s.std()*1000,np.abs(s).max()*1000))
def reduce(o,n):
    t=ntri(o)
    if t>n: m=o.modifiers.new('d','DECIMATE'); m.ratio=n/t; m.use_collapse_triangulate=True; apply(o)
    return o
def mirrored(o):
    """The right half (x>0) is mirrored to the left; UVs lie on top of each other."""
    c=o.copy(); c.data=o.data.copy(); bpy.context.scene.collection.objects.link(c); X=coords(c); X[:,0]*=-1; put(c,X); c.data.flip_normals()
    for g in c.vertex_groups: g.name='#'+g.name
    for g in c.vertex_groups: n=g.name[1:]; g.name=n[:-1]+{'l':'r','r':'l'}[n[-1]] if n[-2:] in('_l','_r') else n
    bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.join()
    bm=bmesh.new(); bm.from_mesh(o.data); v=[v for v in bm.verts if abs(v.co.x)<.006]; 
    for q in v: q.co.x=0
    bmesh.ops.remove_doubles(bm,verts=v,dist=.004); bm.to_mesh(o.data); bm.free(); return o
def loops_of(bm):
    es={e for e in bm.edges if e.is_boundary}; out=[]
    while es:
        e=es.pop(); l=[e.verts[0],e.verts[1]]; E=[e]
        while True:
            n=next((x for x in l[-1].link_edges if x in es),None)
            if n is None: break
            es.discard(n); E.append(n); l.append(n.other_vert(l[-1]))
        out.append((l,E))
    return out
def extend(o,pick,rings,uvstep,strip=None):
    """grows the open edge picked by pick(mean position) by rings [(dz, function(position)->position)], weights follow the edge"""
    bm=bmesh.new(); bm.from_mesh(o.data); uv=bm.loops.layers.uv.active; L=[x for x in loops_of(bm) if pick(np.mean([v.co for v in x[0]],0),len(x[0]))]; print('   extend',o.name,[len(x[0]) for x in L])
    for verts,E in L:
        cy=np.mean([(v.co.y) for v in verts])
        for ri,fn in enumerate(rings):
            old={e:next(iter(e.link_faces)) for e in E}; luv={}
            for e,f in old.items():
                for l in f.loops:
                    if l.vert in e.verts: luv[(e,l.vert)]=l[uv].uv.copy()
            mi=next(iter(old.values())).material_index; r=bmesh.ops.extrude_edge_only(bm,edges=E); g=r['geom']; nv=[x for x in g if isinstance(x,bmesh.types.BMVert)]; nf=[x for x in g if isinstance(x,bmesh.types.BMFace)]; ne=[x for x in g if isinstance(x,bmesh.types.BMEdge) and x.is_boundary]
            for f in nf:
                f.material_index=mi; f.smooth=True; base=next(e for e in f.edges if e in old); 
                for l in f.loops:
                    if l.vert in base.verts: l[uv].uv=luv[(base,l.vert)]
                    else: b=next(e.other_vert(l.vert) for e in l.vert.link_edges if e.other_vert(l.vert) in base.verts and e is not base); l[uv].uv=luv[(base,b)]+Vector((0,uvstep))
            if strip:   # new cloth lies on a plain patch of the same cloth, front to back twice (left and right)
                u0,du,v0,dv=strip; nvs=set(nv)
                for f in nf:
                    for l in f.loops: l[uv].uv=(u0+du*abs(math.atan2(l.vert.co.x,l.vert.co.y-cy))/math.pi,v0+dv*(ri+(l.vert in nvs)))
            for v in nv: v.co=fn(np.array(v.co))
            E=ne
    bm.normal_update(); bm.to_mesh(o.data); bm.free(); return o
def waist(z,pad=.014):
    """upper edge of the trousers: the outline of the body plus cloth"""
    X=ARA['V']; m=(np.abs(X[:,2]-z)<.03)&(np.abs(X[:,0])<.25); q=X[m][:,:2]; c=np.array([0,(q[:,1].max()+q[:,1].min())/2]); a=np.arctan2(q[:,0],q[:,1]-c[1]); r=np.linalg.norm(q-c,axis=1); o=np.argsort(a); a,r=a[o],r[o]; g=np.linspace(-np.pi,np.pi,49); rr=np.interp(g,a,r,period=2*np.pi); rr=np.convolve(np.r_[rr[-3:-1],rr,rr[1:3]],np.ones(5)/5,'valid')
    def f(p): t=math.atan2(p[0],p[1]-c[1]); R=np.interp(t,g,rr)+pad; return Vector((R*math.sin(t),c[1]+R*math.cos(t),z))
    return f
def tuck(o):
    """the shirt goes into the trousers"""
    X=coords(o); Y=X.copy(); zs=np.arange(1.04,1.30,.02); F=[waist(z,.003) for z in zs]
    for i in np.flatnonzero(X[:,2]<1.27):
        p=X[i]; k=float(sm(1.26,1.12,p[2]))
        if k<=0: continue
        a=min(int((p[2]-zs[0])/.02),len(zs)-2); a=max(a,0); t=np.clip((p[2]-zs[a])/.02,0,1); q=np.array(F[a](p))*(1-t)+np.array(F[a+1](p))*t; c=np.array([0,.035]); r=np.linalg.norm(p[:2]-c); rq=np.linalg.norm(q[:2]-c); bulge=.010*math.exp(-((p[2]-1.165)/.03)**2)
        Y[i,:2]=c+(p[:2]-c)*(1+(min(1,rq/r)-1)*k+bulge*k/r)
    put(o,Y); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z<1.075],context='FACES'); bm.to_mesh(o.data); bm.free()
def shirt(o):
    tuck(o); bm=bmesh.new(); bm.from_mesh(o.data); lay=bm.faces.layers.int['isl']   # the stub of its own sleeve becomes a lining below the camouflage sleeve
    X=coords(o); vn=np.zeros(len(X)*3); 
    bm.free(); o.data.vertices.foreach_get('normal',vn); k=sm(.200,.235,np.abs(X[:,0]))*(X[:,2]>1.3); put(o,X-vn.reshape(-1,3)*(k*.016)[:,None])
    def ring(up,inn):
        def f(p): c=np.array([0,.022]); d=p[:2]-c; r=np.linalg.norm(d); return Vector((*(c+d*(1-inn/r)),p[2]+up))
        return f
    extend(o,lambda m,n:m[2]>1.5 and abs(m[0])<.05,[ring(.009,-.001),ring(.009,.003),ring(.004,.004),ring(-.006,.004),ring(-.016,.0)],0,(.44,.12,.30,.006))
def leg_axis(p): s=1 if p[0]>0 else -1; return np.array([s*.193,-.008])
def drawn(dz,inn):
    def f(p): c=leg_axis(p); d=p[:2]-c; r=np.linalg.norm(d); return Vector((*(c+d*max(1-inn/r,.05)),p[2]+dz))
    return f
def shafts(o): extend(o,lambda m,n:m[2]>.15,[drawn(.03,-.002),drawn(.03,-.003)],.003)
def narrow(o):
    X=coords(o)
    for i in np.flatnonzero(X[:,2]>.15): c=np.array([.199*np.sign(X[i,0]),.012]); X[i,:2]=c+(X[i,:2]-c)*(1-.17*float(sm(.15,.21,X[i,2])))
    put(o,X)
def plain(o):
    mirrored(o); X=coords(o); c=np.array([0,.03]); d=X[:,:2]-c; k=sm(1.04,1.08,X[:,2]); r=np.linalg.norm(d,axis=1); X[:,:2]+=d/np.maximum(r,.01)[:,None]*(k*.008)[:,None]; put(o,X)
    extend(o,lambda m,n:m[2]>.9,[lambda p:waist(p[2]+.001,.004)(p)],0,(.03,.20,.86,.009))
    extend(o,lambda m,n:m[2]<.4,[drawn(-.010,.010),drawn(-.010,.016),drawn(.004,.012)],-.003)
def seam(o,sh,bones):
    """sews the sleeves onto the shirt: rim laid on the shirt, same weights there"""
    from mathutils.bvhtree import BVHTree
    X=coords(o); S=coords(sh); sh.data.calc_loop_triangles(); T=[tuple(t.vertices) for t in sh.data.loop_triangles]; tr=BVHTree.FromPolygons(S.tolist(),T); bm=bmesh.new(); bm.from_mesh(o.data); rim=[v.index for l,_ in loops_of(bm) if len(l)>8 and abs(np.mean([v.co.x for v in l]))<.25 for v in l]; bm.free(); d,j=cKDTree(X[rim]).query(X); N=read_weights(o,bones); M=read_weights(sh,bones); Y=X.copy(); print('   seam',o.name,len(rim))
    for i in np.flatnonzero(d<.09):
        p,n,f,_=tr.find_nearest(Vector(X[i])); k=math.exp(-(d[i]/.022)**2); t=np.array(p)+np.array(n)*(.0025+.10*d[i]); step=t-X[i]; l=np.linalg.norm(step); Y[i]=X[i]+step*k*min(1,.03/max(l,1e-6)); a=[np.linalg.norm(S[v]-np.array(p)) for v in T[f]]; w=1/np.maximum(a,.002); w/=w.sum(); kw=math.exp(-(d[i]/.035)**2); N[i]=N[i]*(1-kw)+(M[list(T[f])]*w[:,None]).sum(0)*kw
    put(o,Y); set_weights(o,limit(N),bones)
def cut_neck(o,z=1.525):
    X=coords(o); k=1-sm(1.545,1.60,X[:,2]); c=np.array([0,.022]); d=X[:,:2]-c; r=np.linalg.norm(d,axis=1); X[:,:2]=c+d*(1-.007*k/np.maximum(r,.03))[:,None]; put(o,X); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z<z],context='FACES'); bm.to_mesh(o.data); bm.free()
def slim(o,ref,ear=1.775):
    """hat or thick hair is pressed onto the short-haired skull, so that helmet and cap fit"""
    from mathutils.bvhtree import BVHTree
    X=coords(o); c=np.array([0,.062,1.735]); R=coords(ref); ref.data.calc_loop_triangles(); t=BVHTree.FromPolygons(R.tolist(),[tuple(q.vertices) for q in ref.data.loop_triangles]); Y=X.copy()
    for i in np.flatnonzero(X[:,2]>1.64):
        d=X[i]-c; r=np.linalg.norm(d); d/=r; h=t.ray_cast(Vector(c+d*.3),Vector(-d),.4)
        if h[0] is None: continue
        q=np.linalg.norm(np.array(h[0])-c)+.0015; front=sm(.10,.13,X[i,1]); back=sm(.035,-.02,X[i,1]); lo=1.69+.085*front-.045*back; k=sm(lo,lo+.02,X[i,2])*(1-sm(.068,.074,abs(X[i,0]))*sm(.0,.02,X[i,1])*sm(.10,.08,X[i,1])*(1-sm(ear,ear+.015,X[i,2])));
        if r>q: Y[i]=c+d*(r+(q-r)*k)
    if ear<1.2:   # the rolled edge of the knitted cap: smoothed, so that it lies flat
        d=o.data; im=[n for n in d.materials[0].node_tree.nodes if n.type=='TEX_IMAGE' and 'color' in n.image.filepath][0].image.filepath; px=np.asarray(Image.open(bpy.path.abspath(im)).convert('RGB').resize((1024,1024)),float)/255; n=len(d.loops); uv=np.zeros(n*2); d.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); lv=np.zeros(n,int); d.loops.foreach_get('vertex_index',lv); q=px[np.clip(((1-uv[:,1])*1024).astype(int),0,1023),np.clip((uv[:,0]*1024).astype(int),0,1023)]; dark=np.zeros(len(X),bool); dark[lv[(q.max(1)<.42)&(q.max(1)-q.min(1)<.07)]]=True
        E=np.array([e.vertices for e in d.edges]); on=dark&(X[:,2]>1.655)&(X[:,2]<1.728)&(X[:,1]<.085)
        for _ in range(14):
            s=np.zeros_like(Y); c0=np.zeros(len(Y)); np.add.at(s,E[:,0],Y[E[:,1]]); np.add.at(s,E[:,1],Y[E[:,0]]); np.add.at(c0,E[:,0],1); np.add.at(c0,E[:,1],1); Y[on]=.4*Y[on]+.6*(s/c0[:,None])[on]
    put(o,Y); return o
def cavity(o,path):
    """neutral cloth picture without camouflage, flags and names: only the depth of folds, seams and weave, from the normal map; 2048, grey, .5 = flat"""
    from scipy.ndimage import gaussian_filter as G
    n=np.asarray(Image.open(path).convert('RGB'),float)/127.5-1; z=np.maximum(n[:,:,2],.25); gx=-n[:,:,0]/z; gy=n[:,:,1]/z; f=np.fft.fftfreq(2048)*2*np.pi; fx,fy=np.meshgrid(f,f); d=fx**2+fy**2; d[0,0]=1; H=(-1j*fx*np.fft.fft2(gx)-1j*fy*np.fft.fft2(gy))/d; H[0,0]=0; h=np.real(np.fft.ifft2(H)); c=sum(w*np.tanh((h-G(h,s))/(s*.22)) for s,w in ((2,.18),(8,.3),(28,.42))); c-=.10*np.minimum(1,np.hypot(gx,gy)); p=HERE+'/tex/'+o+'_cavity.png'; Image.fromarray((np.clip(.55+.42*c,0,1)*255).astype(np.uint8)).save(p)
    h8=np.clip(.5+(h-G(h,60))/80,0,1); Image.fromarray((h8*65535).astype(np.uint16)).save(HERE+'/tex/'+o+'_height.png')
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); rig=get_rig(); parts=[]; hi=[]
    SRC=dict(m03='Professions/Military_Male_03',m05='Professions/Military_Male_05',p02='Professions/Police_Male_02',s01='Professions/Sports_Male_01',a06='Adults/Male_Adult_06',d01='Professions/Delivery_Male_01',m04='Professions/Military_Male_04',p07='Professions/Police_Male_07')
    HEAD=lambda o:[i for i in np.unique(ISL(o)) ]
    def ISL(o): I=np.zeros(len(o.data.polygons),int); o.data.attributes['isl'].data.foreach_get('value',I); return I
    def add(o,name,isl,where=None,hi_gain=0,tris=None,post=None):
        c=part(o,name,isl,where)
        if post: post(c)
        if hi_gain: folds(c,hi_gain)
        if tris:
            h=c.copy(); h.data=c.data.copy(); h.name=h.data.name=name+'_hi'; hi.append(h)
        if tris: reduce(c,tris)
        parts.append(c); print(name,ntri(c)); return c
    faceheads=dict(d01='head_beard',s01='head_goatee',m04='head_buzz',p07='head_stubble')
    for k,path in SRC.items():
        if only and k not in only: continue
        print('##',k); o,bones=prepare(path,k,rig)
        body=o.copy(); body.data=o.data.copy(); bpy.context.scene.collection.objects.link(body)
        one=subdivide(o,1); two=subdivide(body,2)
        I=ISL(one); mt=np.array([one.data.materials[p.material_index].name.endswith('_head') for p in one.data.polygons]); hd=np.unique(I[mt]).tolist()
        if k in faceheads:
            uv=np.zeros(len(one.data.loops)*2); one.data.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); big=[i for i in hd if (I==i).sum()>60*3]
            fu=np.array([uv[list(p.loop_indices)].mean(0) for p in one.data.polygons]); eye=[i for i in hd if .20<fu[I==i].mean(0)[0]<.33 and fu[I==i].mean(0)[1]<.14 and (I==i).sum()>150]; top=max(hd,key=lambda i:(I==i).sum()); print('   head islands',top,eye); hc=add(one,faceheads[k],[top]+eye,None,0,7600,cut_neck)
        if k=='a06': add(two,'shirt_torso',[3],lambda C,I:np.isin(I,[5,7])&(np.abs(C[:,0])<.255),1.2,3000,shirt)
        if k=='m05': add(two,'sleeves_long',[5,9],None,1.6,3400)
        if k=='m03':
            add(two,'sleeves_rolled',[4,39],None,1.6,2400); add(one,'forearms_bare',[47,48]); add(one,'gloves_full',[49,61],None,0,3800)
            add(two,'trousers_pads',[37,38],None,1.5,5600,lambda c:extend(c,lambda m,n:m[2]>.9,[waist(z) for z in (1.072,1.09,1.11,1.128)]+[waist(1.131,.004)],0,(.03,.20,.86,.009))); add(one,'boots_tan',[40,41,42,43,44,45],None,0,None,shafts)
        if k=='p02':
            add(two,'trousers_plain',[0],None,1.3,5000,plain); add(one,'boots_black',[1,5,38,39,40,41],None,0,None,narrow); add(one,'gloves_short',[15,16,17,18,19,20,21,22,23,24,27,28,29,30,31,32,33,34,35,36],None,0,4000); add(one,'head_balaclava',sorted(set(hd)|{10}),None,0,5200)
        if k=='s01':
            wr={s:np.array(rig.data.bones['hand_'+s].head_local) for s in 'lr'}; el={s:np.array(rig.data.bones['lowerarm_'+s].head_local) for s in 'lr'}
            def along(C): r=np.where(C[:,0:1]>0,wr['r'][None],wr['l'][None]); e=np.where(C[:,0:1]>0,el['r'][None],el['l'][None]); d=r-e; return ((C-e)*d).sum(1)/(d*d).sum(1)
            add(one,'hands_bare',[],lambda C,I:np.isin(I,[2,7])&(along(C)>.80),0,4400); add(one,'arms_bare',[],lambda C,I:np.isin(I,[2,7])&(along(C)<=.80)&(np.abs(C[:,0])>.20))
        bpy.data.objects.remove(one); bpy.data.objects.remove(two)
    D={c.name:c for c in parts}
    if 'shirt_torso' in D:
        for c in parts+hi:
            if c.name.startswith('sleeves'): seam(c,D['shirt_torso'],bones)
    if 'head_buzz' in D:
        for n in ('head_beard','head_stubble','head_goatee'):
            c=D[n].copy(); c.data=c.data.copy(); c.name=c.data.name=n+'_slim'; bpy.context.scene.collection.objects.link(c); slim(c,D['head_buzz'],1.0 if n=='head_beard' else 1.775); parts.append(c)
    for c in parts+hi:
        N=limit(read_weights(c,bones)); set_weights(c,N,bones)
    for c in parts: c.parent=rig; m=c.modifiers.new('rig','ARMATURE'); m.object=rig
    for n in ('src','isl'):
        for c in parts: 
            if n in c.data.attributes: c.data.attributes.remove(c.data.attributes[n])
    for h in hi:
        h.parent=rig
        if h.name in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.unlink(h)
    if hi and not only: bpy.data.libraries.write(HERE+'/body_hi.blend',set(hi)|{rig},fake_user=False); [bpy.data.objects.remove(h) for h in hi]
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=HERE+'/body.blend' if not only else HERE+'/try.blend')
    if 'tex' in only or not only:
        for k in ('m03','m05','p02','a06'):
            import glob; cavity(k,glob.glob(f'{RB}{SRC[k]}/Textures/*body_normal.tga')[0])
    print('SUM',{c.name:ntri(c) for c in parts})
