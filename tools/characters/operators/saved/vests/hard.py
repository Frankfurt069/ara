"""hard.py  solid parts: boxes, prisms, turned parts, tubes. hi=True gives rounded edges, hi=False a light mesh with UV islands."""
from gk import *
def from_bm(bm,m):
    bm.normal_update(); V=np.array([v.co[:] for v in bm.verts]); bm.verts.index_update(); F=[tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return Mesh(V,F,M[m] if isinstance(m,str) else m)
def boxuv(q,bias=(1,1.08,1.04)):
    """one island per connected group of faces that look the same way"""
    V=q.V; N=[]
    for f in q.F: P=V[list(f)]; n=sum((np.cross(P[i]-P[0],P[i+1]-P[0]) for i in range(1,len(f)-1)),np.zeros(3)); N.append(n/max(np.linalg.norm(n),1e-15))
    N=np.array(N); k=np.argmax(np.abs(N)*bias,1); s=np.sign(N[np.arange(len(N)),k]); lab=k*2+(s>0); E={}; par=list(range(len(q.F)))
    def fd(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for i,f in enumerate(q.F):
        for a,b in zip(f,f[1:]+f[:1]):
            e=(min(a,b),max(a,b)); j=E.setdefault(e,i)
            if j!=i and lab[j]==lab[i]: par[fd(i)]=fd(j)
    r=np.array([fd(i) for i in range(len(q.F))]); _,q.isl=np.unique(r,return_inverse=True); uv=[]
    for i,f in enumerate(q.F):
        P=V[list(f)]; a,b,c={0:(1,2,1),1:(0,2,-1),2:(0,1,1)}[k[i]]; uv.append(np.stack([P[:,a]*s[i]*c,P[:,b]],1))
    q.uv=uv; return q
def fin(q,hi):
    q.a,q.b=q.V[:,0].copy(),q.V[:,2].copy(); return q if hi else boxuv(q)
def rbox(w,d,h,r=.0015,hi=True,m='polymer',at=(0,0,0),rot=(0,0,0),lr=None,taper=(1,1)):
    """box centred on x, standing on y=0 (depth d) and z=0 (height h). lr: bevel of the light version (0 = none)"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.); 
    for v in bm.verts: t=v.co.z+.5; v.co=Vector((v.co.x*w*(1+(taper[0]-1)*t),(v.co.y+.5)*d*(1+(taper[1]-1)*t),(v.co.z+.5)*h))
    b=r if hi else (lr or 0)
    if b: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b,segments=3 if hi else 1,profile=.5,affect='EDGES',clamp_overlap=True)
    q=from_bm(bm,m); return fin(q if (at==(0,0,0) and rot==(0,0,0)) else q.move(at,rot),hi)
def prism(poly,y0,y1,r=.0015,hi=True,m='polymer',lr=0,back=True):
    """outline in x,z (any order), from depth y0 to y1; rims rounded with r"""
    p=np.asarray(poly,float); A=np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1]); p=p if A>0 else p[::-1]
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y1,z)) for x,z in p[::-1]]); e=bmesh.ops.extrude_face_region(bm,geom=[f]); 
    for v in e['geom']:
        if isinstance(v,bmesh.types.BMVert): v.co.y=y0
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); b=r if hi else lr
    if b:
        E=[e for e in bm.edges if (abs(e.verts[0].co.y-y1)<1e-9 and abs(e.verts[1].co.y-y1)<1e-9) or (back and abs(e.verts[0].co.y-y0)<1e-9 and abs(e.verts[1].co.y-y0)<1e-9)]
        bmesh.ops.bevel(bm,geom=E,offset=b,segments=3 if hi else 1,profile=.5,affect='EDGES',clamp_overlap=True)
    if not back: bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.9 and all(abs(v.co.y-y0)<1e-6 for v in f.verts)],context='FACES')
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); return fin(from_bm(bm,m),hi)
def lathe(prof,n=24,hi=True,m='polymer',axis='z'):
    """prof: (radius, height) from below to above"""
    p=np.asarray(prof,float); nr=len(p); a=np.linspace(0,2*np.pi,n+1); V=np.stack([(p[:,0][:,None]*np.cos(a)).ravel(),(p[:,0][:,None]*np.sin(a)).ravel(),np.repeat(p[:,1],n+1)],1); F=grid_faces(nr,n+1); L=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; R=p[:,0].max(); uv=[];isl=[]; k=0; seg=[]
    for i in range(nr-1): flat=abs(p[i+1,1]-p[i,1])<abs(p[i+1,0]-p[i,0])*.9; seg.append((flat,)); 
    ids=[0]
    for i in range(1,nr-1): ids.append(ids[-1]+(seg[i]!=seg[i-1] or seg[i][0] and np.sign(p[i+1,0]-p[i,0])!=np.sign(p[i,0]-p[i-1,0])))
    for q in F:
        i=q[0]//(n+1); flat=seg[i][0]
        uv.append(V[q][:,:2]*[1,1 if p[i+1,0]<p[i,0] else -1] if flat else np.stack([a[q%(n+1)]*R*.95,L[q//(n+1)]],1)); isl.append(ids[i])
    q=weld(Mesh(V,F,M[m],uv=uv,isl=isl)); q.a,q.b=np.arctan2(q.V[:,1],q.V[:,0])*R,q.V[:,2].copy()
    if axis=='x': q=q.map(lambda V:V[:,[2,0,1]])
    if axis=='y': q=q.map(lambda V:V[:,[1,2,0]])
    return q
def frames(P,up=None):
    T=unit(np.gradient(P,axis=0)); n=np.cross(T[0],[0,0,1] if up is None else up); n=n/np.linalg.norm(n) if np.linalg.norm(n)>1e-6 else unit(np.cross(T[0],[1,0,0])); N=[]
    for t in T: n=n-t*(n@t); n/=np.linalg.norm(n); N.append(n)
    N=np.array(N); return T,N,np.cross(T,N)
def curve(pts,n=16):
    """smooth line (Catmull-Rom) through points, evenly divided"""
    p=np.asarray(pts,float); q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); out=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,24,endpoint=False)[:,None]; a,b,c,d=q[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    o=np.vstack(out+[p[-1:]]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]; u=np.linspace(0,s[-1],n+1); return np.stack([np.interp(u,s,o[:,k]) for k in range(3)],1)
def tube(P,r,n=8,m='rubber',cap=True):
    """dense or light tube along points; uv = (run, girth) in metres, one island"""
    P=np.asarray(P,float); T,N,B=frames(P); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; a=np.linspace(0,2*np.pi,n+1); R=np.full(len(P),r) if np.isscalar(r) else np.asarray(r,float)
    V=(P[:,None]+(N[:,None]*np.cos(a)[None,:,None]+B[:,None]*np.sin(a)[None,:,None])*R[:,None,None]).reshape(-1,3); F=grid_faces(len(P),n+1,0,False); uvg=np.stack([np.repeat(s,n+1),np.tile(a*R.max(),len(P))],1)
    q=Mesh(V,F,M[m],uvg[:,0],uvg[:,1],uv=[uvg[f] for f in F],isl=[0]*len(F))
    if cap:
        for i,fl in ((0,False),(len(P)-1,True)):
            k=[len(q.V)+j for j in range(n)]; X=q.V[i*(n+1):i*(n+1)+n]; f=k if fl else k[::-1]; c=Mesh(X,[tuple(range(n)) if fl else tuple(range(n))[::-1]],M[m],s[i],0.,uv=[np.stack([np.full(n,s[i]+(.001 if i==0 else -.001)),a[:n]*R.max()],1)[::1 if fl else -1]],isl=[0]); q=Mesh.join([q,c]); q.isl[:]=0
    return weld(q)
def band(P,N,w,th,m='webbing',bottom=False):
    """light strap along points P with outward normals N: top and two edges (three quads a step). uv in metres (run, across), across -w/2..w/2, edges use the rim of the strip"""
    P=np.asarray(P,float); T=unit(np.gradient(P,axis=0)); N=unit(np.asarray(N,float)-T*np.sum(np.asarray(N,float)*T,1)[:,None]); B=np.cross(N,T); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; W=np.full(len(P),w) if np.isscalar(w) else np.asarray(w,float)
    c=[(-.5,0),(-.47,1),(.47,1),(.5,0)]+([(-.5,0)] if bottom else []); V=np.concatenate([P+B*(W*x)[:,None]+N*(th*y) for x,y in c]).reshape(len(c),len(P),3).transpose(1,0,2).reshape(-1,3); n=len(c); vv=np.array([-.5,-.44,.44,.5,-.5][:n])*w; F=grid_faces(len(P),n,0,True); uvg=np.stack([np.repeat(s,n),np.tile(vv,len(P))],1); q=Mesh(V,F,M[m],uvg[:,0],uvg[:,1],uv=[uvg[f] for f in F],isl=[0]*len(F)); 
    return q
