"""step 1: low meshes with UVs, packed into one square, saved to work.blend / work.json. No rendering."""
import sys,os,json,time; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE]
import bpy,bmesh,numpy as np; from bl import *; import parts,parts2
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; OB={}; info=[]
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
GAP=.0022; LMAX=.30
def skyline(B,W,H):
    items=sorted(B,key=lambda n:-max(B[n])); sky=[(0.,0.,W)]; out={}; top=0
    for n in items:
        best=None
        for rot in (0,1):
            w,h=B[n][::-1] if rot else B[n]
            for x,y,_ in sky:
                for x in (x,):
                    if x+w>W+1e-9: continue
                    yy=max(b for a,b,c in sky if a<x+w-1e-9 and a+c>x+1e-9)
                    if yy+h<=H and (best is None or (yy+h,x)<best[0]): best=((yy+h,x),x,yy,w,h,rot)
        if best is None: return None
        _,x,y,w,h,rot=best; out[n]=(x,y,w,h,rot); new=[]; top=max(top,y+h)
        for a,b,c in sky:
            if a<x-1e-12: new.append((a,b,min(c,x-a)))
            if a+c>x+w+1e-12: t=max(a,x+w); new.append((t,b,a+c-t))
        sky=sorted(new+[(x,y+h,w)])
    return out,top
def uvget(me): a=np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',a); return a.reshape(-1,2)
def uvset(me,a): me.uv_layers[0].data.foreach_set('uv',a.ravel())
for i,p in enumerate(parts.PIECES):
    m=p['gen'](0); me=to_mesh(m,p['name']); me.uv_layers.new(name='UVMap'); a=me.attributes.new('id','INT','FACE'); a.data.foreach_set('value',m.M); a=me.attributes.new('piece','INT','FACE'); a.data.foreach_set('value',[i]*len(m.F)); o=bpy.data.objects.new(p['name'],me); S.collection.objects.link(o)
    uvs=m.uv or [None]*len(m.F); no=[u is None for u in uvs]
    if any(no):
        bpy.context.view_layer.objects.active=o; o.select_set(True); me.polygons.foreach_set('select',no); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.01,area_weight=.4,correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    U=uvget(me); area=lambda P,ii:0.; A3=0;A2=0
    for f,u,pl in zip(m.F,uvs,me.polygons):
        ls=pl.loop_start
        if u is not None: U[ls:ls+len(f)]=np.array(u)
        else:
            V=m.V[list(f)]; w=U[ls:ls+len(f)]; A3+=np.linalg.norm(sum(np.cross(V[k]-V[0],V[k+1]-V[0]) for k in range(1,len(f)-1)))/2; d=w-w[0]; A2+=abs(sum(d[k,0]*d[k+1,1]-d[k,1]*d[k+1,0] for k in range(1,len(f)-1)))/2
    k=np.sqrt(A3/A2) if A2>0 else 1.; big=0.
    for f,u,pl in zip(m.F,uvs,me.polygons):                       # everything to metres times density; own islands beside each other
        ls=pl.loop_start; U[ls:ls+len(f)]*= (1 if u is not None else k)*p['dens']
        if u is None and A2>0: U[ls:ls+len(f),0]+=50.
    if k>3 or k<.02: print('scale?',p['obj'],p['name'],k,A3,A2)
    uvset(me,U); OB.setdefault(p['obj'],[]).append(o); info.append((p['obj'],p['name'],len(m.F)))
objs=[]
for n,L in OB.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]
    if len(L)>1: bpy.ops.object.join()
    o=L[0]; o.name=n; o.data.name=n
    me=o.data; n=len(me.loops); U=uvget(me); lv=np.zeros(n,int); me.loops.foreach_get('vertex_index',lv); pc=np.array([d.value for d in me.attributes['piece'].data]); ls=np.array([p.loop_start for p in me.polygons]); ln=np.array([p.loop_total for p in me.polygons]); fl=np.repeat(np.arange(len(ls)),ln)
    def islands():
        key=np.column_stack([pc[fl],lv,np.round(U*2e5).astype(int)]); _,k=np.unique(key,axis=0,return_inverse=True); k=k.ravel(); lab=connected_components(coo_matrix((np.ones(n),(k,fl+k.max()+1)),shape=(k.max()+1+len(ls),)*2),False)[1]; return np.unique(lab[k.max()+1:],return_inverse=True)[1]
    isl=islands()
    for i in range(isl.max()+1):                                          # long strips are cut in pieces of at most LMAX
        g=isl[fl]==i; e=np.ptp(U[g],0)
        if e.max()>LMAX and e.min()<.3*e.max():
            ax=int(np.argmax(e)); q=int(np.ceil(e.max()/LMAX)); c=np.array([U[a_:a_+b_,ax].mean() for a_,b_ in zip(ls[isl==i],ln[isl==i])]); c=np.minimum(((c-U[g][:,ax].min())/e.max()*q).astype(int),q-1); U[g,1-ax]+=np.repeat(c,ln[isl==i])*(e.min()+.01)
    isl=islands(); rc=[]
    for i in range(isl.max()+1): g=isl[fl]==i; U[g]-=U[g].min(0); rc.append(U[g].max(0)+GAP)
    rc=dict(enumerate(rc)); ar=sum(np.prod(r) for r in rc.values()); w0=max(max(min(r) for r in rc.values()),0); best=None
    for w in np.linspace(np.sqrt(ar)*.8,np.sqrt(ar)*1.9,40):
        r=skyline(rc,w,9.)
        if r and (best is None or r[1]*w*(1+.10*abs(np.log(r[1]/w)))<best[0]): best=(r[1]*w*(1+.10*abs(np.log(r[1]/w))),r[0])
    for i,(x,y,w,h,rot) in best[1].items():
        g=isl[fl]==i; q=U[g]; U[g]=(np.column_stack([w-GAP-q[:,1],q[:,0]]) if rot else q)+[x,y]
    uvset(me,U); objs.append(o)
B={}
for o in objs: U=uvget(o.data); U-=U.min(0); uvset(o.data,U); B[o.name]=U.max(0)+.0022
pack=lambda s:(lambda r:r and r[0])(skyline({n:B[n]*s for n in B},1.,1.))
a,b=.1,5.
for _ in range(30): m=(a+b)/2; (a,b)=(m,b) if pack(m) else (a,m)
R=pack(a); print('texel mm at 4096:',1000/(a*4096)); lay={}
for o in objs:
    x,y,w,h,rot=R[o.name]; U=uvget(o.data)*a
    if rot: U=np.column_stack([w-GAP*a-U[:,1],U[:,0]])
    uvset(o.data,U+[x,y]); lay[o.name]=dict(rect=[round(v,6) for v in (x,y,w,h)],tris=int(sum(len(p.vertices)-2 for p in o.data.polygons)))
    bm=bmesh.new(); bm.from_mesh(o.data); ul=bm.loops.layers.uv[0]                                    # hard edges only where the UV picture is cut anyway
    for e in bm.edges:
        if len(e.link_loops)==2:
            l,r=e.link_loops; cut=(l[ul].uv-r.link_loop_next[ul].uv).length>1e-5 or (l.link_loop_next[ul].uv-r[ul].uv).length>1e-5; e.smooth=not(cut and e.calc_face_angle(0)>np.radians(38)); e.seam=cut
    bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
json.dump(dict(layout=lay,scale=a,info=info),open(HERE+'/work.json','w'),indent=1); bpy.ops.wm.save_as_mainfile(filepath=HERE+'/work.blend')
# layout picture
from PIL import Image,ImageDraw
im=Image.new('RGB',(1000,1000),(20,20,20)); d=ImageDraw.Draw(im); rnd=np.random.RandomState(3)
for o in objs:
    c=tuple(int(v) for v in rnd.randint(80,255,3)); U=uvget(o.data); 
    for p in o.data.polygons: d.polygon([(u*1000,1000-v*1000) for u,v in U[p.loop_start:p.loop_start+p.loop_total]],fill=c,outline=(0,0,0))
im.save(HERE+'/shots/layout.png')
