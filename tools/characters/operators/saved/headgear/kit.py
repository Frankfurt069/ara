"""Modelling kit: every piece is made twice by the same function, q=1 high (for baking) and q=0 low (for the game). numpy only."""
import numpy as np, math
MATS=['shell','polymer','metal','rubber','cloth','webbing','loop','foam','glass','cord','accent','steel','liner','lens','glove','leather']
ID={n:i for i,n in enumerate(MATS)}
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
A=lambda *v:np.array(v,float)
class Mesh:
    def __init__(s,V=None,F=None,M='polymer',uv=None):
        s.V=np.zeros((0,3)) if V is None else np.asarray(V,float); s.F=[] if F is None else [tuple(int(i) for i in f) for f in F]; s.M=[ID[M]]*len(s.F) if isinstance(M,str) else list(M); s.uv=uv
    def __add__(s,o):
        n=len(s.V); r=Mesh(np.vstack([s.V,o.V])); r.F=s.F+[tuple(i+n for i in f) for f in o.F]; r.M=s.M+o.M
        r.uv=(s.uv or [None]*len(s.F))+(o.uv or [None]*len(o.F)) if (s.uv or o.uv) else None; return r
    def map(s,fn): r=Mesh(fn(s.V)); r.F=list(s.F); r.M=list(s.M); r.uv=s.uv; return r
    def flip(s): s.F=[f[::-1] for f in s.F]; s.uv=[u[::-1] if u else None for u in s.uv] if s.uv else None; return s
    def move(s,*d): return s.map(lambda V:V+A(*d))
    def scale(s,*k): r=s.map(lambda V:V*A(*k)); return r.flip() if np.prod(k)<0 else r
    def rot(s,ax,deg):
        c,k=math.cos(math.radians(deg)),math.sin(math.radians(deg)); R={'x':[[1,0,0],[0,c,-k],[0,k,c]],'y':[[c,0,k],[0,1,0],[-k,0,c]],'z':[[c,-k,0],[k,c,0],[0,0,1]]}[ax]; return s.map(lambda V:V@A(*R).reshape(3,3).T)
    def frame(s,o,x,y,z): R=np.stack([A(*x),A(*y),A(*z)]); return s.map(lambda V:A(*o)+V@R)
    def mat(s,m): s.M=[ID[m]]*len(s.F); return s
def total(ms):
    r=Mesh()
    for m in ms: r=r+m
    return r
def grid(P,cu=False,cap0=None,cap1=None,mat='polymer',uv=None,capd=(0,0)):
    """P (nu,nv,3); faces look along dP/du x dP/dv. cu: closed in u. cap0/cap1: points that close v=0 / v=end. uv (nu+cu,nv,2)"""
    nu,nv=P.shape[:2]; V=P.reshape(-1,3); F=[];U=[]
    for i in range(nu if cu else nu-1):
        j=(i+1)%nu
        for k in range(nv-1):
            F.append((i*nv+k,j*nv+k,j*nv+k+1,i*nv+k+1))
            if uv is not None: U.append((uv[i,k],uv[i+1,k],uv[i+1,k+1],uv[i,k+1]))
    for c,k in ((cap0,0),(cap1,nv-1)):
        if c is None: continue
        V=np.vstack([V,c]); n=len(V)-1
        for i in range(nu):
            j=(i+1)%nu; f=(n,j*nv+k,i*nv+k) if k==0 else (n,i*nv+k,j*nv+k); F.append(f)
            if uv is not None: q=(uv[:,k].mean(0) if cu else uv[i,k])+A(-capd[0] if k==0 else capd[0],capd[1]); U.append((q,uv[i+1,k],uv[i,k]) if k==0 else (q,uv[i,k],uv[i+1,k]))
    return Mesh(V,F,mat,U if uv is not None else None)
def rpoly(pts,r=.004,k=6,e=1):
    """outline (counter clockwise) with round corners; k points a corner, e points a straight edge. r number or list"""
    P=np.asarray(pts,float); n=len(P); r=np.broadcast_to(r,n); out=[]; cor=[]
    for i in range(n):
        a,b,c=P[i-1],P[i],P[(i+1)%n]; u,w=nz(a-b),nz(c-b); ang=math.acos(np.clip(u@w,-1,1)); t=min(r[i]/max(math.tan(ang/2),1e-3),.48*np.linalg.norm(a-b),.48*np.linalg.norm(c-b)); p0,p1=b+u*t,b+w*t
        q=np.linspace(0,1,k)[:,None] if k>1 else A(.5)[:,None]
        if ang>3.1: arc=(1-q)*p0+q*p1
        else:
            R=t*math.tan(ang/2); C=b+nz(u+w)*(R/math.sin(ang/2)); a0,a1=nz(p0-C),nz(p1-C); om=math.acos(np.clip(a0@a1,-1,1)); arc=C+R*(np.sin((1-q)*om)*a0+np.sin(q*om)*a1)/max(math.sin(om),1e-6)
        cor.append(arc)
    for i in range(n):
        out.append(cor[i]); a,b=cor[i][-1],cor[(i+1)%n][0]
        for t in np.arange(1,e)/e: out.append(((1-t)*a+t*b)[None])
    return np.vstack(out)
def rrect(w,h,r,k=6,e=1): return rpoly([(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)],r,k,e)
def circ(r,n): a=np.arange(n)*2*math.pi/n; return np.stack([r*np.cos(a),r*np.sin(a)],1)
def inset(O,d):
    t=nz(np.roll(O,-1,0)-O)+nz(O-np.roll(O,1,0)); t=nz(t); return O+np.stack([-t[:,1],t[:,0]],1)*d
def puck(O,prof,fill=0,mat='polymer',c=None,bottom=False):
    """O outline (n,2), prof [(inset,h)...] from the base to the top edge, fill = extra rings to the middle"""
    c=O.mean(0) if c is None else A(*c); R=[np.column_stack([inset(O,i),np.full(len(O),h)]) for i,h in prof]; top=R[-1]; h=prof[-1][1]
    for f in range(1,fill+1): t=f/(fill+1); q=top*(1-t); q[:,:2]+=c*t; q[:,2]=h; R.append(q)
    return grid(np.stack(R,1),True,A(*c,prof[0][1]) if bottom else None,A(*c,h),mat)
def bev(h,b,q,h0=0.):
    """profile of a block of height h with a round (high) or cut (low) edge"""
    if not q: return [(0,h0),(0,h-b),(b,h)] if b>0 else [(0,h0),(0,h)]
    a=np.linspace(0,math.pi/2,6); return [(0,h0),(0,(h0+h-b)/2)]+[(b*(1-math.cos(x)),h-b+b*math.sin(x)) for x in a]
def ring(Oo,Oi,h,b,q,mat='polymer',h0=0.):
    """frame between two outlines with the same number of points"""
    a=np.linspace(0,math.pi/2,5 if q else 2); L=[(Oo,0,h0)]+[(Oo,b*(1-math.cos(x)),h-b+b*math.sin(x)) for x in a]+[(Oi,-b*(1-math.cos(x)),h-b+b*math.sin(x)) for x in a[::-1]]+[(Oi,0,h0)]
    return grid(np.stack([np.column_stack([inset(o,i),np.full(len(o),z)]) for o,i,z in L],1),True,mat=mat)
def lathe(prof,n,mat='polymer',o=(0,0,0),ax=(0,0,1),x=None,cap=(1,1),uv=False):
    """prof [(r,h)] along ax"""
    ax=nz(A(*ax)); x=nz(np.cross(ax,A(0,0,1) if abs(ax[2])<.9 else A(0,1,0))) if x is None else nz(A(*x)-ax*(A(*x)@ax)); y=np.cross(ax,x); a=np.arange(n)*2*math.pi/n; d=np.cos(a)[:,None]*x+np.sin(a)[:,None]*y
    P=np.stack([A(*o)+d*r+ax*h for r,h in prof],1); return grid(P,True,A(*o)+ax*prof[0][1] if cap[0] and prof[0][0]>1e-6 else None,A(*o)+ax*prof[-1][1] if cap[1] and prof[-1][0]>1e-6 else None,mat,np.stack(np.broadcast_arrays((np.arange(n+1)*2*math.pi/n)[:,None]*np.mean([r for r,_ in prof]),np.r_[0,np.cumsum([math.dist(prof[i],prof[i+1]) for i in range(len(prof)-1)])][None]),-1) if uv else None)
def rlathe(pts,n,q,b=.0008,**k):
    """like lathe, but in the high version every hard corner of the profile gets a small round edge"""
    if not q: return lathe(pts,n,**k)
    P=[A(*p) for p in pts]; out=[P[0]]
    for i in range(1,len(P)-1):
        u,w=P[i-1]-P[i],P[i+1]-P[i]; lu,lw=np.linalg.norm(u),np.linalg.norm(w)
        if lu<1e-7 or lw<1e-7 or (nz(u)@nz(w))<-.985: out.append(P[i]); continue
        t=min(b,.4*lu,.4*lw); p0,p1=P[i]+nz(u)*t,P[i]+nz(w)*t; out+=[(1-s)**2*p0+2*s*(1-s)*P[i]+s*s*p1 for s in (0,.25,.5,.75,1)]
    return lathe([tuple(p) for p in out+[P[-1]]],max(n,48),**k)
def spline(P,n,closed=False):
    """Catmull Rom through the points, n samples of equal length"""
    P=np.asarray(P,float); Q=np.vstack([P[-1],P,P[0],P[1]]) if closed else np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]
    for i in range(1,len(Q)-2):
        t=np.linspace(0,1,24,endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out=np.vstack(out+[Q[-2][None]]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(out,axis=0),axis=1))]; s=np.linspace(0,l[-1],n+closed)[:n]; return np.stack([np.interp(s,l,out[:,i]) for i in range(out.shape[1])],1)
def frames(P,N=None,closed=False):
    T=nz(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else nz(np.gradient(P,axis=0))
    if N is not None: X=nz(N-T*(N*T).sum(1)[:,None]); return T,X,np.cross(T,X)
    x=nz(np.cross(T[0],A(.31,.2,.9))); X=[x]
    for i in range(1,len(P)): x=nz(X[-1]-T[i]*(X[-1]@T[i])); X.append(x)
    X=np.array(X); return T,X,np.cross(T,X)
def sweep(P,sec,N=None,closed=False,cap=True,mat='cord',size=None,uv=True):
    """sec (n,2) outline in (X=normal side, Y) or a function i->outline; size: per point scale"""
    T,X,Y=frames(P,N,closed); S=[sec(i) if callable(sec) else sec for i in range(len(P))]; k=np.ones(len(P)) if size is None else np.asarray(size); Q=np.stack([p+k[i]*(s[:,:1]*x+s[:,1:]*y) for i,(p,x,y,s) in enumerate(zip(P,X,Y,S))],1)  # (n sec, n path, 3)
    if closed: Q=np.concatenate([Q,Q[:,:1]],1)
    pp=np.vstack([P,P[:1]]) if closed else P
    U=None
    if uv: l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pp,axis=0),axis=1))]; s=S[0]; w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.vstack([s,s[:1]]),axis=0),axis=1))]*k.mean(); U=np.stack(np.broadcast_arrays(l[None,:],w[:,None]),-1)
    m=grid(Q,True,P[0] if cap and not closed else None,P[-1] if cap and not closed else None,mat,U,(np.ptp(S[0],0).max()*.6*k.mean()+1e-4,0))
    if uv and cap and not closed:                                                      # end caps: flat picture of the section beside the strip
        n=len(S[0]); nf=len(m.F)-2*n; w0=w.max()*k.mean()+.012
        for e in (0,1):
            for i in range(n): f0=S[0][i]*k[0]; f1=S[0][(i+1)%n]*k[0]; o=A(.02+e*(np.ptp(S[0],0).max()*k.mean()+.006),w0+np.ptp(S[0],0).max()*k.mean()); c=S[0].mean(0)*k[0]; m.uv[nf+e*n+i]=(c+o,f1+o,f0+o) if e==0 else (c*A(-1,1)+o,f0*A(-1,1)+o,f1*A(-1,1)+o)
    if uv and len(S[0])==4 and np.ptp(S[0],0).max()>1.4*np.ptp(S[0],0).min():      # flat straps: every side is an island of its own
        n=len(pp); ns=(n-1)*4; m.uv=[tuple(np.asarray(u)+A(0,.004*(i//(n-1))+(0 if i<ns else .02)) for u in q) for i,q in enumerate(m.uv)]
    return m
def ribbon(P,N,w,t,q,mat='webbing',edge=None):
    """flat strap: width w, thickness t, N outward normals"""
    s=rrect(t,w,t*.45,4 if q else 1,1 if q==0 else 6) if q else A((-t/2,-w/2),(t/2,-w/2),(t/2,w/2),(-t/2,w/2)); return sweep(P,s,N,mat=mat)
# noise ------------------------------------------------------------------------------------------------
_r=np.random.RandomState(7); _T=_r.rand(1<<16).astype(np.float32)
def noise(p,seed=0):
    """smooth value noise -1..1 at points (...,3)"""
    p=np.asarray(p,np.float32); i=np.floor(p).astype(np.int64); f=p-i; f=f*f*f*(f*(f*6-15)+10); r=0
    h=lambda a,b,c:_T[((a*73856093)^(b*19349663)^(c*83492791)^(seed*2654435))&65535]
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+h(i[...,0]+a,i[...,1]+b,i[...,2]+c)*(f[...,0] if a else 1-f[...,0])*(f[...,1] if b else 1-f[...,1])*(f[...,2] if c else 1-f[...,2])
    return r*2-1
def fbm(p,o=4,seed=0): return sum(noise(np.asarray(p,np.float32)*2**i,seed+i*13)/2**i for i in range(o))/(2-2**(1-o))
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# helmet surface ---------------------------------------------------------------------------------------
class Dome:
    """superellipsoid round C; rim = [(azimuth in degrees 0 front .. 180 back, z)]; symmetric"""
    def __init__(s,a,bf,bb,ct,cb,rim,C=(0,.055,1.765),p=2.2): s.a,s.bf,s.bb,s.ct,s.cb,s.C,s.p=a,bf,bb,ct,cb,A(*C),p; s.rim=np.array(rim,float)
    def pt(s,d,off=0.):
        d=nz(np.asarray(d,float)); r=(np.abs(d[...,0]/s.a)**s.p+np.abs(d[...,1]/np.where(d[...,1]>0,s.bf,s.bb))**s.p+np.abs(d[...,2]/np.where(d[...,2]>0,s.ct,s.cb))**s.p)**(-1/s.p); return s.C+d*r[...,None]+(s.nrm(d)*np.asarray(off)[...,None] if np.any(off) else 0)
    def nrm(s,d):
        d=nz(np.asarray(d,float)); e=1e-3; x=nz(np.cross(d,A(.123,.37,.92))); y=np.cross(d,x); return nz(np.cross(s.pt(d+x*e)-s.pt(d-x*e),s.pt(d+y*e)-s.pt(d-y*e)))
    def dir(s,az,el): az,el=np.radians(az),np.radians(el); return np.stack(np.broadcast_arrays(np.sin(az)*np.cos(el),np.cos(az)*np.cos(el),np.sin(el)),-1)
    def rimz(s,az):
        from scipy.interpolate import PchipInterpolator
        a=np.abs((np.asarray(az,float)+180)%360-180); return PchipInterpolator(s.rim[:,0],s.rim[:,1])(a)
    def rimel(s,az,dz=0.):
        z=s.rimz(az)+dz; lo=np.full(np.shape(az),-75.); hi=np.full(np.shape(az),80.)
        for _ in range(40): m=(lo+hi)/2; b=s.pt(s.dir(az,m))[...,2]<z; lo=np.where(b,m,lo); hi=np.where(b,hi,m)
        return (lo+hi)/2
    def mesh(s,nu,nv,disp=None,mat='shell',off=0.,dz=0.,el0=88.,ease=1.,flip=False):
        """dome from the top to the rim with a flat (azimuthal) UV picture"""
        az=np.arange(nu)*360/nu; e=s.rimel(az,dz); t=np.linspace(0,1,nv)**ease; d=s.dir(az[:,None],el0+(e[:,None]-el0)*t); N=s.nrm(d); P=s.pt(d); P=P+N*off
        if disp is not None: P=P+N*disp(P,az[:,None]+0*t,N)[...,None]
        l=np.concatenate([np.zeros((nu,1)),np.cumsum(np.linalg.norm(np.diff(P,axis=1),axis=2),1)],1)+.004; a=np.radians(np.r_[az,360])[:,None]; l=np.vstack([l,l[:1]]); uv=np.stack([l*np.sin(a),l*np.cos(a)],-1); cap=s.pt(A(0,0,1.),0)+A(0,0,off+(disp(s.pt(A(0,0,1.))[None],A(0),A(0,0,1)[None])[0] if disp is not None else 0))
        m=grid(P,True,cap,None,mat,uv); m.uv=[tuple(np.zeros(2) if len(f)==3 and i==0 else u for i,u in enumerate(q)) for f,q in zip(m.F,m.uv)]; return m.flip() if flip else m
    def on(s,p,up=(0,0,1),turn=0.):
        """map (s right as seen from outside.. t up, h outward) near point p -> surface. use Mesh.map(dome.on(p))"""
        P0=s.pt(A(*p)-s.C); N=s.nrm(P0-s.C); U=A(*up); X=nz(np.cross(U,N)); Y=np.cross(N,X); c,k=math.cos(math.radians(turn)),math.sin(math.radians(turn)); X,Y=X*c+Y*k,Y*c-X*k
        def f(V): d=P0+V[:,:1]*X+V[:,1:2]*Y-s.C; return s.pt(d)+s.nrm(d)*V[:,2:]
        return f
    def path(s,pts,n,off=0.,closed=False):
        """curve over the dome through directions of points"""
        P=spline(np.array([s.pt(A(*p)-s.C) for p in pts]),n,closed); d=P-s.C; return s.pt(d)+s.nrm(d)*np.asarray(off).reshape(-1,1) if np.ndim(off) else s.pt(d)+s.nrm(d)*off, s.nrm(d)
def hexscrew(r=.0036,h=.0016):
    """screw head with a hexagon hole, along +z"""
    n=48; a=np.arange(n)*2*math.pi/n; hx=r*.52/np.cos((a+math.pi/6)%(math.pi/3)-math.pi/6); R=[(np.full(n,r*1.0),0),(np.full(n,r),h*.6),(np.full(n,r*.86),h),(hx*1.06,h),(hx,h*.85),(hx,h*.1)]
    P=np.stack([np.stack([q*np.cos(a),q*np.sin(a),np.full(n,z)],1) for q,z in R],1); return grid(P,True,None,A(0,0,h*.1),'steel')
def stitch(P,N,step=.0042,w=.0011,mat='cloth',h=.0006):
    """row of thread stitches (high version only) along a curve"""
    l=np.linalg.norm(np.diff(P,axis=0),axis=1).sum(); n=max(3,int(l/step)); Q=np.linspace(0,len(P)-1,n*2+1); I=lambda M,q:np.stack([np.interp(q,np.arange(len(M)),M[:,i]) for i in range(3)],-1); r=[]
    for i in range(n):
        q=np.linspace(Q[2*i],Q[2*i]+(Q[2*i+1]-Q[2*i])*1.45,5); p=I(P,q)+I(N,q)*(h*np.sin(np.linspace(.15,math.pi-.15,5)))[:,None]; r.append(sweep(p,circ(w/2,6),I(N,q),mat=mat,uv=False,size=[.5,1,1,1,.5]))
    return total(r)
