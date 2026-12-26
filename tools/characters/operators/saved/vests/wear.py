"""wear.py  puts the pieces on the man: curves round chest, waist, thigh, shoulder, neck; rigid seats; weights. World = Blender space of body.blend (faces +Y, his right +X)."""
from hard import *
from scipy.spatial import ConvexHull
from mathutils.bvhtree import BVHTree
WT={}
def load_body(names=('shirt_torso','trousers_pads','trousers_plain','sleeves_long','sleeves_rolled')):
    with bpy.data.libraries.load(BODY+'/body.blend') as (a,b): b.objects=list(names)
    B={}
    for n,o in zip(names,b.objects):
        d=o.data; G={g.index:g.name for g in o.vertex_groups}; WT[n]=[{G[g.group]:g.weight for g in v.groups} for v in d.vertices]; V=np.zeros(len(d.vertices)*3); d.vertices.foreach_get('co',V); V=V.reshape(-1,3); F=[tuple(p.vertices) for p in d.polygons]; B[n]=(V,F,BVHTree.FromPolygons([tuple(v) for v in V],F))
    return B
def hit(tr,o,d):
    b=1e9
    for t in tr:
        h=t.ray_cast(Vector(o),Vector(d))
        if h[0] is not None: b=min(b,h[3])
    return b
def slice_out(tr,z,c,n=120,R=.45,amax=9):
    """outline of the body at height z seen from the axis c: outermost points"""
    P=[]
    for a in np.linspace(0,2*np.pi,n,endpoint=False):
        d=np.array([math.sin(a),math.cos(a),0]); o=np.array([c[0],c[1],z])+d*R; h=hit(tr,o,-d)
        if h<R: P.append((o-d*h)[:2])
    return np.array(P)
class Loop:
    """closed horizontal belt line: s = metres along it from the front middle, positive to his right; hull of all given outlines plus offset, may differ with height"""
    def __init__(s,levels,off=.003,front=None):
        s.z=np.array([z for z,_ in levels]); R=[]; s.c=np.array([0,np.mean([(p[:,1].max()+p[:,1].min())/2 for _,p in levels])]) if front is None else np.array(front); s.A=np.linspace(-np.pi,np.pi,361)
        for z,p in levels:
            q=p-s.c; h=q[ConvexHull(q).vertices]; e=np.roll(h,-1,0)-h; r=[]
            for a in s.A:
                d=np.array([math.sin(a),math.cos(a)]); dn=d[0]*e[:,1]-d[1]*e[:,0]; t=(h[:,0]*e[:,1]-h[:,1]*e[:,0])/np.where(abs(dn)<1e-12,1e-12,dn); u=(h[:,0]*d[1]-h[:,1]*d[0])/np.where(abs(dn)<1e-12,1e-12,dn); ok=(t>0)&(u>=-1e-6)&(u<=1+1e-6); r.append(t[ok].min() if ok.any() else np.nan)
            r=np.array(r); r=np.interp(s.A,s.A[~np.isnan(r)],r[~np.isnan(r)]); R.append(gaussian_filter1d(r,3.5,mode='wrap')+off)
        s.R=np.array(R); m=s.R.mean(0); P=np.stack([m*np.sin(s.A),m*np.cos(s.A)],1); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; s.S=L-np.interp(0,s.A,L); s.len=L[-1]
    def base(s,S,z):
        S=(np.atleast_1d(np.asarray(S,float))-s.S[0])%s.len+s.S[0]; a=np.interp(S,s.S,s.A); i=(a+np.pi)/(2*np.pi)*360; k=np.interp(z,s.z,np.arange(len(s.z))); r=map_coordinates(s.R,[np.broadcast_to(k,i.shape),i],order=1,mode='nearest'); return np.stack([r*np.sin(a)+s.c[0],r*np.cos(a)+s.c[1],np.broadcast_to(z,i.shape)],-1)
    def frame(s,S,z,e=.004):
        S,z=np.broadcast_arrays(np.atleast_1d(np.asarray(S,float)),np.asarray(z,float)); p=s.base(S,z); t=unit(s.base(S+e,z)-s.base(S-e,z)); u=np.zeros_like(t); u[...,2]=1; n=unit(np.cross(u,t)); return p,t,n
    def wrap(s,S0,z0,off=0.,kx=1.,kz=1.):
        """bends a flat part round the body"""
        def f(V): p,t,n=s.frame(S0+V[:,0]*kx,z0+V[:,2]*kz); return p+n*(V[:,1]+off)[:,None]
        return f
    def seat(s,S0,z0,off=0.,drop=0.,rx=0.,ry=0.,rz=0.,k=1.):
        """rigid place on the loop; drop > 0: the lower end hangs `drop` below and is tilted so that it clears the body there"""
        p,t,n=s.frame(S0,z0+drop if drop else z0); p,t,n=p.ravel(),t.ravel(),n.ravel(); u=np.array([0,0,1.])
        if drop: q=s.frame(S0,z0)[0].ravel(); u=unit(p-q); n=unit(np.cross(u,t)) if np.cross(u,t)@n>0 else unit(np.cross(t,u)); p=q
        from mathutils import Euler
        E=np.array(Euler([math.radians(x) for x in (rx,ry,rz)]).to_matrix()); R=np.stack([np.cross(n,u),n,u],1); return lambda V:(V*k@E.T)@R.T+p+n*off
class Plate(Loop):
    """front or back plate: a shallow arc, side=+1 front, -1 back. s to HIS RIGHT in front, to his left behind (x of the part = to the viewer's left/right as sewn)"""
    def __init__(s,y0,k,side=1,lean=0.): s.y0,s.k,s.side,s.lean=y0,k,side,lean
    def base(s,S,z): x=np.atleast_1d(np.asarray(S,float)); x=x*(1-.15*(s.k*x)**2); y=s.y0-s.side*s.k*x*x+s.lean*(np.asarray(z)-1.33); return np.stack(np.broadcast_arrays(x*s.side,y,np.asarray(z,float)),-1)
class Over:
    """path over the shoulder at x0: z of the part = along the path from front to back, x = outwards on his right"""
    def __init__(s,tr,x0,front,back,off=.004,z_c=1.44,y_c=.022,n=40):
        s.x0=x0; U=np.radians(np.linspace(18,162,49)); X=np.linspace(-.045,.045,7); R=np.zeros((len(X),len(U)))
        for i,dx in enumerate(X):
            for j,u in enumerate(U):
                d=np.array([0,math.cos(u),math.sin(u)]); o=np.array([x0+dx,y_c,z_c])+d*.4; h=hit(tr,o,-d); R[i,j]=.4-h if h<.4 else np.nan
            ok=~np.isnan(R[i]); R[i]=np.interp(np.arange(len(U)),np.flatnonzero(ok),R[i][ok])
        R=gaussian_filter(R,[1.,2.],mode='nearest'); s.X,s.U,s.R,s.o=X,U,R,np.array([y_c,z_c]); m=len(X)//2; P=np.stack([y_c+(R[m]+off)*np.cos(U),z_c+(R[m]+off)*np.sin(U)],1)
        q=np.vstack([[front],P[(P[:,1]>front[1]+.022)|(P[:,1]>back[1]+.022)],[back]]); h=ConvexHull(q).vertices; h=np.sort(h[(h>=0)]); q=q[h]                       # taut strap: hull of the way
        L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; t=np.linspace(0,L[-1],81); c=np.stack([np.interp(t,L,q[:,k]) for k in (0,1)],1); c=np.stack([gaussian_filter1d(c[:,k],3,mode='nearest') for k in (0,1)],1); s.P=c; s.t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; s.len=s.t[-1]
    def frame(s,t):
        t=np.asarray(t,float); f=lambda t:np.stack([np.interp(t,s.t,s.P[:,k]) for k in (0,1)],-1); p=f(t); T=unit(f(np.minimum(t+.01,s.len))-f(np.maximum(t-.01,0))); u=np.arctan2(p[...,1]-s.o[1],p[...,0]-s.o[0]); r=lambda i:np.interp(u,s.U,s.R[i]); slope=(r(5)-r(1))/(s.X[5]-s.X[1]); slope=np.clip(slope,-.55,.15)*np.clip(np.sin(u),0,1); w=np.stack([np.ones_like(t),slope*np.cos(u),slope*np.sin(u)],-1); w=unit(w); tt=np.stack([0*t,T[...,0],T[...,1]],-1); n=unit(np.cross(tt,w)); n=np.where((n*np.stack([0*t,np.cos(u),np.sin(u)],-1)).sum(-1,keepdims=True)<0,-n,n); P=np.stack([np.full_like(t,s.x0),p[...,0],p[...,1]],-1); return P,w,n,tt
    def wrap(s,off=0.,kz=1.,t0=0.,side=1):
        def f(V): P,w,n,_=s.frame(t0+V[:,2]*kz); Q=P+w*V[:,:1]+n*(V[:,1:2]+off); return Q*[side,1,1]
        return f
    def seat(s,t,off=0.,x=0.,k=1.,rz=0.):
        P,w,n,tt=[a.ravel() for a in s.frame(np.array([t]))]; a=math.radians(rz); w2=w*math.cos(a)+tt*math.sin(a); t2=np.cross(w2,n); t2=t2 if t2@tt>0 else -t2; R=np.stack([w2,n,np.cross(w2,n)],1); return lambda V:V*k@R.T+P+w*x+n*off
class Weights:
    """list of (bone, value) by world position"""
    CAR={'spine_03':.7,'spine_02':.3}; SIDE={'spine_02':.6,'spine_01':.25,'spine_03':.15}; HIP={'pelvis':1.}
    @staticmethod
    def const(n,w): return {b:np.full(n,v,float) for b,v in w.items()}
    @staticmethod
    def mix(a,b,t): t=np.clip(t,0,1); return {k:a.get(k,0*t)*(1-t)+b.get(k,0*t)*t for k in {*a,*b}}

def follow(B,part,sigma=.02,k=24):
    """weights of the cloth below, evened out over sigma metres: straps and belts move with it"""
    from scipy.spatial import cKDTree
    V=B[part][0]; T=cKDTree(V); names=sorted({b for v in WT[part] for b in v}); W=np.zeros((len(V),len(names)))
    for i,v in enumerate(WT[part]):
        for b,x in v.items(): W[i,names.index(b)]=x
    def f(X): d,i=T.query(X,k=k); g=np.exp(-((d-d[:,:1])/sigma)**2); r=(W[i]*g[...,None]).sum(1)/g.sum(1)[:,None]; return {b:r[:,j] for j,b in enumerate(names) if r[:,j].max()>.01}
    return f
