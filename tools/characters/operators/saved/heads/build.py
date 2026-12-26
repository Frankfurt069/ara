"""build.py -> heads.blend: heads of body.blend with new eyes, wet line, lashes, beard tufts and the painted skin. Objects (skinned, rig of body.blend): head_<face>[_slim], eyes_<face>, lashes_<face>, tufts_beard."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,bmesh,numpy as np,math; from mathutils import Vector; from mathutils.bvhtree import BVHTree
from geo import tri,FACES,BODY; from cards import EYE,LASH_UP,LASH_LOW,WET,TUFT,SHORT
VAR=next((a[4:] for a in sys.argv if a.startswith('var=')),'weathered')
def tex(n,p,c=False): i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p,check_existing=True); i.image.colorspace_settings.name='sRGB' if c else 'Non-Color'; i.image.alpha_mode='CHANNEL_PACKED'; return i
def material(name,stem,alpha=False,sheen=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; c,nn,o=[tex(n,f'{HERE}/tex/{stem}_{k}.png',k=='color') for k in ('color','normal','orm')]; q=n.nodes.new('ShaderNodeNormalMap'); s=n.nodes.new('ShaderNodeSeparateColor')
    n.links.new(c.outputs[0],b.inputs['Base Color']); n.links.new(nn.outputs[0],q.inputs['Color']); n.links.new(q.outputs[0],b.inputs['Normal']); n.links.new(o.outputs[0],s.inputs[0]); n.links.new(s.outputs[1],b.inputs['Roughness'])
    if alpha: r=n.nodes.new('ShaderNodeMath'); r.operation='GREATER_THAN'; r.inputs[1].default_value=.5; n.links.new(c.outputs[1],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Alpha'])
    return m
def mesh(name,V,F,UV,mat,bone='head',normals=None,rig=None):
    """UV per corner (list of lists)"""
    d=bpy.data.meshes.new(name); d.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,f)) for f in F]); l=d.uv_layers.new(name='UVChannel_1'); l.data.foreach_set('uv',np.array(UV,np.float32).ravel()); d.materials.append(mat); d.shade_smooth(); o=bpy.data.objects.new(name,d); bpy.context.scene.collection.objects.link(o); g=o.vertex_groups.new(name=bone); g.add(range(len(V)),1.,'REPLACE')
    if normals is not None: d.normals_split_custom_set_from_vertices([tuple(map(float,x)) for x in normals])
    if rig: o.parent=rig; m=o.modifiers.new('rig','ARMATURE'); m.object=rig
    return o
T2=lambda x,y:(x/2048,1-y/2048)
def eyes(face,g,mat,rig):
    V,F,UV,Nn=[],[],[],[]; 
    for s in 'rl':
        x0,y0,z0,r=g['eye_'+s]; r-=.0001; rings=np.r_[0,5,10,15,19,22,26,32,40,50,59]; seg=24; b=len(V); th=[]
        for i,t in enumerate(rings):
            for k in range(seg if i else 1):
                a=2*math.pi*k/seg; t_=math.radians(t); bulge=.0011*(1-min(1,(t/23)**2))**.8 if t<23 else 0; q=r+bulge; d=np.array([math.sin(t_)*math.cos(a),math.cos(t_),math.sin(t_)*math.sin(a)]); V.append(np.array([x0,y0,z0])+d*q); th.append(T2(EYE[0]+t*EYE[2]*math.cos(a),EYE[1]-t*EYE[2]*math.sin(a))); Nn.append(d)
        ix=lambda i,k:b+(0 if i==0 else 1+(i-1)*seg+k%seg)
        for i in range(len(rings)-1):
            for k in range(seg):
                f=[ix(i,k),ix(i+1,k),ix(i+1,k+1)] if i==0 else [ix(i,k),ix(i+1,k),ix(i+1,k+1),ix(i,k+1)]; F.append(f[::-1]); UV+=[th[j-b] for j in f[::-1]]
        # wet line on the lower lid
        L=g['lid_'+s]; a=np.linspace(0,2*np.pi,72,endpoint=False); low=[i for i in range(72) if math.sin(a[i])<.12]; low.sort(key=lambda i:-math.cos(a[i])); b=len(V); m=len(low)
        for j,i in enumerate(low):
            x,y,z,ye=L[i]; e=math.sin(math.pi*min(1,max(0,j/(m-1))))**.5; n=np.array([x-x0,y-y0,z-z0]); n/=np.linalg.norm(n); up_=np.array([(.0323*(1 if s=='r' else -1)-x),0,1.7432-z]); up_/=np.linalg.norm(up_)+1e-9; c=np.array([x0,y0,z0]); p=np.array([x,y,z])
            for t,(o1,h) in enumerate(((-.0005,.0003),(.0002,.00045),(.0010*e+.0001,-.0004))): q=p+up_*o1; d=q-c; ln=np.linalg.norm(d); q=c+d/ln*(max(ln,r)+h if t<2 else r+.0000-.0001); V.append(q); Nn.append(n*.7+up_*(.9 if t==1 else .4)-np.array([0,0,.0]))
        for j in range(m-1):
            for t in range(2):
                f=[b+j*3+t,b+j*3+t+1,b+j*3+t+4,b+j*3+t+3]; f=f if s=='r' else f[::-1]; F.append(f); UV+=[T2(WET[0]+8+(WET[2]-WET[0]-16)*((i-b)//3)/(m-1),WET[1]+4+7*((i-b)%3)) for i in f]
    o=mesh('eyes_'+face,V,F,UV,mat,normals=None,rig=rig); return o
def lashes(face,g,mat,rig,bvh):
    V,F,UV,Nn=[],[],[],[]
    for s,sg in (('r',1),('l',-1)):
        L=g['lid_'+s]; a=np.linspace(0,2*np.pi,72,endpoint=False); x0,y0,z0,r=g['eye_'+s]
        for lo in (0,1):
            idx=[i for i in range(72) if (math.sin(a[i])>.02 if not lo else math.sin(a[i])<-.12)]; idx.sort(key=lambda i:-math.cos(a[i])); idx=idx[::2]+([idx[-1]] if len(idx)%2==0 else []); m=len(idx); b=len(V); bx=LASH_LOW if lo else LASH_UP     # from the outer corner to the nose
            for j,i in enumerate(idx):
                p=np.array(L[i][:3]); u=j/(m-1); out=np.array([math.cos(a[i])*sg,0,math.sin(a[i])]); n=np.array([0,1.,0]); lat=np.array([sg*(.55-u),0,0]); ln=(.0068 if not lo else .0038)*(.55+.45*math.sin(math.pi*min(1,max(0,.95-u*.85))))
                p=p+n*.0002-out*.0003
                for t,(f1,h) in enumerate(((0,0),(.55,.06 if not lo else .10),(.92,.42 if not lo else .32))): q=p+(n*f1+lat*f1*.55+np.array([0,0,(1 if not lo else -1)*h]))*ln; V.append(q); Nn.append(np.array([0,.5,.8 if not lo else -.2])+out*.3)
            for j in range(m-1):
                for t in range(2):
                    f=[b+j*3+t,b+j*3+t+1,b+j*3+t+4,b+j*3+t+3]; F.append(f); w=bx[2]-bx[0]-8; h=bx[3]-bx[1]; UV+=[T2(bx[0]+4+w*(1-((i-b)//3)/(m-1)),bx[3]-2-(h-3)*((i-b)%3)/2) for i in f]
    return mesh('lashes_'+face,V,F,UV,mat,normals=[np.array(x)/np.linalg.norm(x) for x in Nn],rig=rig)
def tufts(o,mat,rig):
    """short layered tufts on the beard: they break the smooth outline; normals of the face below, so that they never look like cards"""
    V,nn,T,L,uv=tri(o); rng=np.random.default_rng(4); P=V[T]; ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); k=rng.choice(len(T),60000,p=ar/ar.sum()); r1,r2=np.sqrt(rng.random(60000)),rng.random(60000); W=np.stack([1-r1,r1*(1-r2),r1*r2],1); p=(P[k]*W[...,None]).sum(1); n=(nn[T[k]]*W[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]
    x,y,z=p.T; ax=np.abs(x); zb=np.interp(y,[.0,.03,.06,.10,.13,.15],[1.715,1.722,1.703,1.683,1.672,1.668]); mouth=np.hypot(ax/.027,(z-1.6705)/.0125)<1; jaw=(z<zb)&(z>1.592+.0*y)&(y>.022)&~mouth&~((ax<.016)&(z>1.655)); hm=np.load(f'{HERE}/tmp/beard_hair.npy'); uvp=(uv[L][k]*W[...,None]).sum(1); from scipy import ndimage as ni; hm=ni.gaussian_filter(hm,3); hv=hm[np.clip(((1-uvp[:,1])*512).astype(int),0,511),np.clip((uvp[:,0]*512).astype(int),0,511)]; jaw&=(hv>.62)&(z>1.606)&((n[:,2]<-.25)|(z>1.628))&(y>.040); tash=(hv>.5)&(ax<.030)&(z>1.6795-.12*np.maximum(ax-.012,0))&(z<1.690-.20*np.maximum(ax-.008,0))&(y>.145)&(ax>.002)
    keep=[]; dist=[]; 
    for i in np.flatnonzero(jaw|tash):
        d=.0055 if tash[i] else .0090-.0030*np.clip((1.66-z[i])/.04,0,1)
        if not keep or (np.linalg.norm(p[keep]-p[i],axis=1)>d).all(): keep.append(i)
    keep.sort(key=lambda i:p[i][2]); VV,F,UV,Nn=[],[],[],[]
    for i in keep:
        q,m,ta=p[i],n[i],tash[i]; g=np.array([np.sign(q[0])*.10,.10,-1.]) if not ta else np.array([np.sign(q[0])*1.25,.0,-.75]); g=g-m*(g@m); g/=np.linalg.norm(g)+1e-9; sd=np.cross(m,g); a=rng.normal()*.20; g=g*math.cos(a)+sd*math.sin(a); sd=np.cross(m,g)
        edge=np.clip((zb[i]-q[2])/.012,0,1); ln=(.0080 if ta else .0110+.0060*np.clip((1.665-q[2])/.045,0,1)+.002*rng.random())*(1 if ta else .55+.45*edge); w=(.0040 if ta else .0068+.0016*rng.random())*(1 if ta else .7+.3*edge); lift=.10 if ta else .07+.09*rng.random()+.20*np.clip((1.628-q[2])/.02,0,1); bx=SHORT[rng.integers(4)] if ta or edge<.8 else TUFT[rng.integers(6)]; fl=rng.random()<.5; b=len(VV); q=q-m*.0007
        for t,(d,h) in enumerate(((0,0),(.55,.75),(1.,1.0))):
            c=q+g*ln*d+m*ln*lift*h+np.array([0,0,-.0012*d*d]); 
            for e in (-1,1): VV.append(c+sd*w*e*(1-.12*d)+m*(-.0006)*1); Nn.append(m*.9+g*.12+sd*e*.28)
        for t in range(2):
            f=[b+t*2,b+t*2+2,b+t*2+3,b+t*2+1]; F.append(f); UV+=[T2((bx[0]+2 if ((j-b)%2)^fl else bx[2]-2),bx[3]-1-(bx[3]-bx[1]-2)*[0,.55,1][(j-b)//2]) for j in f]
    print('tufts',len(keep)); return mesh('tufts_beard',VV,F,UV,mat,normals=[x/np.linalg.norm(x) for x in Nn],rig=rig)
def head(o,mat,rig,cut=None):
    """old eyes away, neck cut"""
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen=set(); best=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); c=[]
        while st:
            q=st.pop(); c.append(q)
            for e in q.link_edges:
                w=e.other_vert(q)
                if w not in seen: seen.add(w); st.append(w)
        best.append(c)
    big=max(best,key=len); bmesh.ops.delete(bm,geom=[v for c in best if c is not big for v in c],context='VERTS')
    if cut: bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(0,0,cut),plane_no=(0,0,1),clear_inner=True); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(mat); l=o.data.uv_layers[0].data; print(o.name,len(o.data.polygons),'lowest v',min(q.uv[1] for q in l))
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(BODY) as (A,B): B.objects=['rig']+[n for n in A.objects if any(n in (h,h+'_slim') for h in FACES.values())]
    for o in B.objects: bpy.context.scene.collection.objects.link(o)
    rig=B.objects[0]
    for f,h in FACES.items():
        if not os.path.exists(f'{HERE}/tex/{f}_{VAR}_color.png'): continue
        g=np.load(f'{HERE}/tmp/{f}.npz'); m=material('skin_'+f,f'{f}_{VAR}'); mc=material('skin_'+f+'_cards',f'{f}_{VAR}',True)
        for n in (h,h+'_slim'):
            o=bpy.data.objects.get(n)
            if o: head(o,m,rig,1.566 if f=='goatee' else None)
        o=bpy.data.objects[h]; V,nn,T,L,uv=tri(o); eyes(f,g,m,rig); lashes(f,g,mc,rig,None)
        if f=='beard': tufts(o,mc,rig)
    for m in list(bpy.data.materials):
        if not m.users: bpy.data.materials.remove(m)
    for i in list(bpy.data.images):
        if not i.users: bpy.data.images.remove(i)
    for o in bpy.data.objects:
        if o.type=='MESH': o.data.calc_loop_triangles(); print(o.name,len(o.data.loop_triangles))
    bpy.ops.wm.save_as_mainfile(filepath=HERE+'/heads.blend',compress=True)
if __name__=='__main__': main()
