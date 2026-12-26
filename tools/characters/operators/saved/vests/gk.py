"""gk.py  gear kit: sewn soft parts (cloth simulated), straps, tubes, hard parts. Every part is modelled once in its own flat frame
(x along the width, y away from the body, z up, metres) as a dense "hi" and a light "lo" version, see parts.py. Blender as a module."""
import bpy,bmesh,sys,os,math,hashlib,json
import numpy as np
from mathutils import Vector,Matrix
from scipy.ndimage import gaussian_filter,gaussian_filter1d,map_coordinates
HERE=os.path.dirname(os.path.abspath(__file__)); TMP=HERE+'/tmp'; BODY=HERE+'/../body'; os.makedirs(TMP+'/sim',exist_ok=True)
# material numbers (hi vertices carry them, baked as a map, painted in paint.py)
MATS=['cordura','webbing','binding','velcro','polymer','metal','rubber','kydex','elastic','mesh','accent','light','gunmetal','screen','cord','lining']; M={n:i for i,n in enumerate(MATS)}
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
_g=np.random.default_rng(5).random((48,48,48)).astype('f4')
def noise(P,size,seed=0): return map_coordinates(_g,(np.asarray(P,'f4')/size+[seed*7.3+.37,seed*3.1+5.2,seed*11.7+9.1]).T,order=1,mode='grid-wrap',prefilter=False)*2-1
class Mesh:
    """V (n,3), F list of tuples, per vertex attributes: m material, a/b coordinates along/across the cloth, sd distance to the next seam, sr run along it.
    lo meshes also have per corner UVs in metres (uv, one per face corner) and an island number per face (isl)."""
    def __init__(s,V,F,m=0,a=None,b=None,sd=None,sr=None,uv=None,isl=None):
        n=len(V); f=lambda x,d:np.full(n,d,float) if x is None else (np.full(n,x,float) if np.isscalar(x) else np.asarray(x,float)); s.V=np.asarray(V,float); s.F=[tuple(map(int,q)) for q in F]
        s.m=f(m,0); s.a=f(a,0); s.b=f(b,0); s.sd=f(sd,1); s.sr=f(sr,0); s.uv=None if uv is None else [np.asarray(u,float) for u in uv]; s.isl=np.zeros(len(F),int) if isl is None else np.asarray(isl,int)
    def copy(s): return Mesh(s.V.copy(),s.F,s.m,s.a,s.b,s.sd,s.sr,s.uv,s.isl.copy())
    def map(s,f): c=s.copy(); c.V=np.asarray(f(c.V),float); return c
    def move(s,t=(0,0,0),r=(0,0,0),k=1.):
        from mathutils import Euler
        R=np.array(Euler([math.radians(x) for x in r]).to_matrix()); return s.map(lambda V:V*k@R.T+np.asarray(t,float))
    def mirror(s): c=s.map(lambda V:V*[-1,1,1]); c.F=[q[::-1] for q in c.F]; c.uv=None if c.uv is None else [u[::-1] for u in c.uv]; return c
    @staticmethod
    def join(L):
        L=[x for x in L if x is not None]; o=0; i0=0; V=[];F=[];uv=[];isl=[]
        for x in L:
            V.append(x.V); F+=[tuple(i+o for i in q) for q in x.F]; o+=len(x.V)
            uv+=x.uv if x.uv is not None else [np.zeros((len(q),2)) for q in x.F]; isl.append(x.isl+i0); i0+=(x.isl.max() if len(x.isl) else -1)+1
        c=lambda k:np.concatenate([getattr(x,k) for x in L]); return Mesh(np.concatenate(V),F,c('m'),c('a'),c('b'),c('sd'),c('sr'),uv,np.concatenate(isl))
    def tris(s): return sum(len(q)-2 for q in s.F)
    def normals(s):
        N=np.zeros_like(s.V)
        for n in {len(q) for q in s.F}:
            Q=np.array([q for q in s.F if len(q)==n]); P=s.V[Q]; c=np.zeros((len(Q),3))
            for i in range(n): c+=np.cross(P[:,i],P[:,(i+1)%n])
            for i in range(n): np.add.at(N,Q[:,i],c)
        return unit(N)
    def obj(s,name,smooth=True,attrs=False):
        me=bpy.data.meshes.new(name); me.from_pydata(s.V.tolist(),[],s.F); 
        if smooth: me.shade_smooth()
        if attrs:
            for n,k in (('A',(s.m/32,s.sd,s.sr)),('B',(s.a,s.b,s.b*0))): at=me.attributes.new(n,'FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.stack(k,1).ravel())
        if s.uv is not None: l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.concatenate(s.uv).ravel())
        o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def grid_faces(nr,nc,o=0,flip=False):
    i=np.arange((nr-1)*nc).reshape(nr-1,nc)[:,:-1].ravel()+o; q=np.stack([i,i+1,i+nc+1,i+nc],1); return q[:,::-1] if flip else q
def from_obj(o,**k): d=o.data; V=np.zeros(len(d.vertices)*3); d.vertices.foreach_get('co',V); return Mesh(V.reshape(-1,3),[tuple(p.vertices) for p in d.polygons],**k)
# ------------------------------------------------------------------------------------------- cloth
def simulate(V,F,pin,key,frames=26,grow=.05,pressure=2.,bend=.5,gravity=0.,hold=.012,n_it=8,floor=True,across=.3,patchy=.07):
    """Own small cloth solver (position based, Blender's modifier does not run in this module without a scene). The cloth is cut `grow` larger than the space it is
    sewn into, so it buckles into real folds. pin 0..1, pressure pushes outwards, hold = pull of the contents towards the plain shape (more = finer folds), bend 0..1 = stiffness over 2 and 4 meshes (long folds). Cached by content."""
    h=hashlib.md5(json.dumps([key,frames,grow,pressure,bend,gravity,n_it,hold,across,patchy,5]).encode()+np.round(V,5).tobytes()+np.round(pin,3).tobytes()).hexdigest()[:16]; f=f'{TMP}/sim/{h}.npy'
    if os.path.exists(f): return np.load(f)
    F=np.asarray(F); n=len(V); X=V.copy(); E={}; quads=[set() for _ in range(n)]
    for i,q in enumerate(F):
        for a in q: quads[a].add(i)
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); e=np.unique(np.sort(e,1),axis=0); nb=[[] for _ in range(n)]
    for a,b in e: nb[a].append(b); nb[b].append(a)
    nxt={}
    for b in range(n):
        if len(nb[b])<3: continue
        for a in nb[b]:
            c=[c for c in nb[b] if c!=a and not (quads[a]&quads[b]&quads[c])]
            if len(c)==1: nxt[(a,b)]=c[0]
    def far(k):
        o=[]
        for a,b in list(nxt):
            p,q=a,b
            for _ in range(k-1):
                r=nxt.get((p,q)); 
                if r is None: break
                p,q=q,r
            else:
                if a<q: o.append((a,q))
        return np.array(o,int).reshape(-1,2)
    dg=np.concatenate([F[:,[0,2]],F[:,[1,3]]]); L=lambda c:np.linalg.norm(V[c[:,0]]-V[c[:,1]],axis=1); f2,f4,f7=far(2),far(4),far(7); fld=ss(-.35,.45,noise(V,patchy,hash_(key)%97)); ex=grow*np.array([across,across,1.])
    def LG(c): d=V[c[:,1]]-V[c[:,0]]; return np.linalg.norm(d*(1+ex*((fld[c[:,0]]+fld[c[:,1]])/2)[:,None]),axis=1)
    C=np.concatenate([e,dg,f2,f4,f7]); R=LG(C); K=np.concatenate([np.full(len(e),1.),np.full(len(dg),.35),np.full(len(f2),.9*bend),np.full(len(f4),.7*bend),np.full(len(f7),.5*bend)]); push=np.concatenate([np.zeros(len(e)+len(dg),bool),np.ones(len(f2)+len(f4)+len(f7),bool)])
    w=1-np.clip(pin,0,1); wa,wb=w[C[:,0]],w[C[:,1]]; ws=np.maximum(wa+wb,1e-6); ok=(wa+wb)>1e-4; C,R,K,push,wa,wb,ws=C[ok],R[ok],K[ok],push[ok],wa[ok],wb[ok],ws[ok]; cnt=np.bincount(C[:,0],K,n)+np.bincount(C[:,1],K,n)+1e-6
    P=X.copy(); rng=np.random.default_rng(hash_(key)); X=X+np.stack([noise(V,.02,k+hash_(key)%50) for k in range(3)],1)*.0009*w[:,None]; step=float(np.median(L(e))); it=frames*3
    for k in range(it):
        N=np.zeros_like(X); c=np.cross(X[F[:,2]]-X[F[:,0]],X[F[:,3]]-X[F[:,1]])
        for i in range(4): np.add.at(N,F[:,i],c)
        N=unit(N); v=(X-P)*.90; P=X.copy(); X=X+(v+N*(pressure*2.2e-5)+np.array([0,0,-gravity*4e-5]))*w[:,None]
        for j in range(n_it):
            d=X[C[:,1]]-X[C[:,0]]; l=np.linalg.norm(d,axis=1)+1e-12; g=(l-R)/l; s_=np.where(push,np.minimum(g,0),g)*K; D=d*s_[:,None]; Z=np.zeros_like(X)
            for m in range(3): Z[:,m]=np.bincount(C[:,0],D[:,m]*wa/ws,n)-np.bincount(C[:,1],D[:,m]*wb/ws,n)
            X=X+Z/cnt[:,None]*1.7*w[:,None]
        X=X+(V-X)*hold*w[:,None]
        if floor: X[:,1]=np.maximum(X[:,1],0)
    print('   cloth',key,n,'moved mean %.1f max %.1f mm'%(np.linalg.norm(X-V,axis=1).mean()*1000,np.linalg.norm(X-V,axis=1).max()*1000),flush=True); np.save(f,X); return X
# ------------------------------------------------------------------------------------------- sewn pocket / slab
class Sock:
    """A box sewn from cloth: one panel round left side, front, right side (section U), closed below and above by caps. Used for pouches, plate bags, pads, packs.
    w,d: width and depth, numbers or functions of the height t 0..1. r corner radius. top 'cap'|'open'. shape(P,t)->P bends the finished form.
    cols/rows: numbers of quads of the light version (front, side) / (height). back: closed rear side (for flaps and pads that are seen from behind)."""
    def __init__(s,w,h,d,r=.008,step=.0028,cols=(4,1),rows=5,cap=1,top='cap',back=False,shape=None,seam=.0015,key='',sim=None,pin_z=1.,pin_c=0.,m='cordura',loose=0,capk=None,flat=0.,edge_r=None,rowt=None,crumple=.0012,pucker=.0011):
        W=w if callable(w) else lambda t:np.full_like(t,w,dtype=float); D=d if callable(d) else lambda t:np.full_like(t,d,dtype=float); s.W,s.D,s.h=W,D,h; w0=float(W(np.array([.4]))[0]); d0=float(D(np.array([.4]))[0]); r=min(r,d0*.95,w0*.45); s.r=r
        # columns: (piece, fraction); light columns are a subset of the dense ones
        cf,csd=cols; nf=max(2,round((w0-2*r)/step/cf))*cf; nsd=max(1,round(max(d0-r,.001)/step/csd))*csd; nc=max(4,2*round(r*1.57/step/2)); pcs=[('l',i/nsd) for i in range(nsd)]+[('cl',i/nc) for i in range(nc)]+[('f',i/nf) for i in range(nf)]+[('cr',i/nc) for i in range(nc)]+[('r',i/nsd) for i in range(nsd+1)]
        csub=2 if r>.0085 else 1
        lc=list(range(0,nsd,nsd//csd))+[nsd+i*nc//csub for i in range(csub)]+[nsd+nc+i for i in range(0,nf,nf//cf)]+[nsd+nc+nf+i*nc//csub for i in range(csub)]+[nsd+2*nc+nf+i for i in range(0,nsd+1,nsd//csd)]
        nz=max(2,round(h/step/rows))*rows; ncap=max(3,round(d0/step/cap))*cap
        T=np.linspace(0,1,nz+1); s.lr=list(range(0,nz+1,nz//rows))
        if rowt is not None: s.lr=[int(np.argmin(abs(T-x))) for x in rowt]
        def section(t):
            ww,dd=W(t),D(t); rr=np.minimum(r,np.minimum(dd*.95,ww*.45)); X=[];Y=[]
            for p,u in pcs:
                a=u*math.pi/2
                if p=='l': X.append(-ww/2); Y.append(u*(dd-rr))
                elif p=='cl': X.append(-ww/2+rr*(1-math.cos(a))); Y.append(dd-rr+rr*math.sin(a))
                elif p=='f': X.append(-ww/2+rr+u*(ww-2*rr)); Y.append(dd)
                elif p=='cr': X.append(ww/2-rr+rr*math.sin(a)); Y.append(dd-rr+rr*math.cos(a))
                else: X.append(ww/2); Y.append((1-u)*(dd-rr))
            return np.stack(X,1),np.stack(Y,1)                                        # (rows, cols)
        X,Y=section(T); Z=np.repeat(T[:,None]*h,len(pcs),1); s.nz,s.nc,s.ncap=nz,len(pcs),ncap; P=np.stack([X,Y,Z],2); s.lc=lc
        k=np.linspace(1,0,ncap+1)[1:]; s.lk=[(i+1)*ncap//cap-1 for i in range(cap)]; cap_=lambda row,z:np.stack([np.repeat(P[row,:,0][None],ncap,0),k[:,None]*P[row,:,1][None],np.full((ncap,len(pcs)),z)],2)
        G=[P]; s.top=top; G.append(cap_(0,0.)); 
        if top=='cap': G.append(cap_(nz,h))
        n1=P.shape[0]*P.shape[1]; V=np.concatenate([g.reshape(-1,3) for g in G]); nC=len(pcs); F=[grid_faces(nz+1,nC,0,True)]; s.o_bot=n1; s.o_top=n1+ncap*nC
        ring=lambda o0,first,flip:np.concatenate([(lambda q:q[:,::-1] if flip else q)(np.stack([np.arange(nC-1)+first,np.arange(nC-1)+first+1,np.arange(nC-1)+o0+1,np.arange(nC-1)+o0],1)),grid_faces(ncap,nC,o0,flip)])
        F.append(ring(s.o_bot,0,False)); 
        if top=='cap': F.append(ring(s.o_top,nz*nC,True))
        F=np.concatenate(F); s.F=F; rng=np.random.default_rng(abs(hash_(key))%2**31)
        V=V+np.stack([noise(V,.05,3+len(key)),noise(V,.06,8+len(key)),noise(V,.045,14+len(key))],1)*crumple*np.array([.7,1,1])*ss(0,.012,V[:,1])[:,None]
        if sim is not None:
            pin=np.zeros(len(V)); pin[V[:,1]<1e-6+0]=1; c=np.arange(nC)
            pin[np.r_[c*0+0]]=0; pin[c]=np.maximum(pin[c],pin_z); pin[nz*nC+c]=np.maximum(pin[nz*nC+c],pin_z); bk=np.r_[np.arange(nz+1)*nC,np.arange(nz+1)*nC+nC-1]; pin[bk]=1
            pin[s.o_bot+(ncap-1)*nC:s.o_bot+ncap*nC]=1
            if top=='cap': pin[s.o_top+(ncap-1)*nC:s.o_top+ncap*nC]=1
            if pin_c:
                for q in (nsd+nc//2,nsd+nc+nf+nc//2): pin[np.arange(nz+1)*nC+q]=pin_c
            sim=dict(sim); sim['grow']=sim.get('grow',.05)*1.5; sim['pressure']=sim.get('pressure',2)*.42; sim.setdefault('hold',.013); V=simulate(V,F,pin,key,**sim)
            if flat: V[:,1]=np.maximum(V[:,1],0)
        s.Vsim=V; s.nsd,s.ncn,s.nf=nsd,nc,nf
        # seam distance and run along the cloth
        Sx=np.r_[0,np.cumsum(np.hypot(np.diff(X[nz//2]),np.diff(Y[nz//2])))]; s.S=Sx; s.T=T; a=np.concatenate([np.tile(Sx,nz+1)]+[np.tile(Sx,ncap)]*(2 if top=='cap' else 1)); b=np.concatenate([np.repeat(T*h,nC)]+[np.repeat(-(1-k)*d0,nC)]+([np.repeat(h+(1-k)*d0,nC)] if top=='cap' else []))
        g=np.repeat(T*h,nC); sd=np.minimum(g,h-g); sdc=np.repeat((1-k)*d0,nC); s.sd=np.concatenate([sd]+[sdc]*(2 if top=='cap' else 1)); s.sr=a.copy(); s.a,s.b,s.m=a,b,M[m]
        # piped seam: a small ridge where the caps are sewn on
        if seam:
            q=Mesh(V,F); N=q.normals(); e=np.exp(-(s.sd/.0016)**2); pk=noise(np.stack([s.sr/.0055,s.sd/.03,s.sd*0+z0_(key)],1),1.)*np.exp(-s.sd/.008)*ss(.001,.005,s.sd)*pucker; V=V+N*(e*seam+pk)[:,None]
        s.V=V; s.shape=shape; s.key=key; s.back=back
    def g(s,a): return a[:(s.nz+1)*s.nc].reshape(s.nz+1,s.nc,-1)
    def at(s,x,z,off=0.,smooth=True):
        """points on the finished front panel: x across (0 = middle, along the cloth), z height"""
        V=s.g(s.V); V=np.maximum(np.stack([gaussian_filter(V[...,i],[2.2,3.5],mode='nearest') for i in range(3)],2),0 if False else -9) if smooth else V; q=Mesh(s.V,s.F); s._N=getattr(s,'_N',None) if getattr(s,'_N',None) is not None else q.normals(); N=s.g(s._N); N=np.stack([gaussian_filter(N[...,i],2) for i in range(3)],2); L=s.S[-1]; c=np.interp(np.asarray(x,float)+L/2,s.S,np.arange(s.nc)); r=np.asarray(z,float)/s.h*s.nz; f=lambda G:np.stack([map_coordinates(G[...,i],[r,c],order=1,mode='nearest') for i in range(3)],-1); return f(V)+unit(f(N))*np.asarray(off,float)[...,None] if np.ndim(off) else f(V)+unit(f(N))*off
    def hi(s): return Mesh(s.V,s.F,s.m,s.a,s.b,s.sd,s.sr)
    def lo(s,out=.0,sm=1.2,isl_caps=True):
        """the light version: rows and columns of the relaxed dense cloth"""
        G=s.g(s.V); G2=np.stack([gaussian_filter(G[...,i],sm*2,mode='nearest') for i in range(3)],2); r,c=s.lr,s.lc; n=len(c)
        P=G2[np.ix_(r,c)].copy(); P[0],P[-1]=G[0][c],G[-1][c]; P[:,0],P[:,-1]=G[r,0],G[r,-1]
        if out: q=Mesh(P.reshape(-1,3),grid_faces(len(r),n,0,True)); P=P+q.normals().reshape(P.shape)*out
        V=[P.reshape(-1,3)]; F=[grid_faces(len(r),n,0,True)]; S=s.S[c]-s.S[-1]/2; Zc=np.array(r)/s.nz*s.h; uvg=np.stack([np.tile(S,len(r)),np.repeat(Zc,n)],1); uv=[uvg[q] for q in F[0]]; isl=[0]*len(F[0]); o=len(V[0])
        def cap(o0,row,z,flip,i):
            nonlocal o
            C=[s.V[row*s.nc+np.array(c)]]+[s.V[o0+k*s.nc+np.array(c)] for k in s.lk]; X=np.concatenate(C); 
            if out: X[:n]=P[0 if row==0 else -1]
            q=grid_faces(len(C),n,0,flip); 
            # flat map: x across, y depth; shared rim vertices are doubled (own island, hard seam edge)
            u=np.stack([X[:,0],X[:,1]*(1 if flip else -1)],1); V.append(X); F.append(q+o); uv.extend([u[k] for k in q]); isl.extend([i]*len(q)); o+=len(X)
        cap(s.o_bot,0,0,False,1)
        if s.top=='cap': cap(s.o_top,s.nz,s.h,True,2)
        q=np.concatenate(F); m=Mesh(np.concatenate(V),q,s.m,uv=uv,isl=isl); return weld(m,1e-6)
    def press(s,x0,x1,z0,z1,m=.003,depth=.0007):
        """the cloth under something sewn on lies flat"""
        G=s.g(s.V); Q=np.stack([gaussian_filter(G[...,i],[2.2,3.5],mode='nearest') for i in range(3)],2); a=s.S-s.S[-1]/2; z=s.T*s.h; k=(ss(x0-m,x0,a)*ss(x1+m,x1,a))[None]*(ss(z0-m,z0,z)*ss(z1+m,z1,z))[:,None]; N=s.g(Mesh(s.V,s.F).normals()); n=(s.nz+1)*s.nc; s.V[:n]=(G*(1-k[...,None])+(Q-N*depth)*k[...,None]).reshape(-1,3); s._N=None
    def webbing(s,z,x0,x1,w=.0254,pitch=.038,puff=.0016,th=.0014,m='webbing',ends=True,off=.0002):
        """one row of MOLLE webbing sewn on the front panel: closed strip, lifted between the tacks"""
        s.press(x0,x1,z-w/2,z+w/2,m=.0022,depth=.0004); L=x1-x0; na=max(6,round(L/.0016)); nb=12; A=np.linspace(0,L,na+1); B=np.linspace(-1,1,nb+1); n=max(1,round(L/pitch)); u=(A/L*n)%1; lift=puff*np.sin(np.pi*u)**.6; prof=th*(1-np.clip((np.abs(B)-.9)/.1,0,1)**2*.95); 
        O=off+(lift[:,None]*(1-.0*B[None]**2)+prof[None]); ea=np.minimum(A,L-A); O*=ss(-.0004,.0008,ea)[:,None]; O[:, [0,-1]]=-.0008; O[[0,-1]]=-.0008
        P=s.at((x0+A)[:,None].repeat(nb+1,1).ravel(),(z+B*w/2)[None].repeat(na+1,0).ravel(),O.ravel()); t=np.abs((u+.5)%1-.5)*L/n
        F=grid_faces(na+1,nb+1); return Mesh(P,F,M[m],np.repeat(A,nb+1),np.tile(B*w/2,na+1),np.repeat(t,nb+1),np.tile(B*w/2,na+1))
def z0_(k): return hash_(k)%40+.5
def hash_(k): return int(hashlib.md5(str(k).encode()).hexdigest()[:8],16)
def weld(m,d=1e-6):
    """merges equal points (UVs stay per corner), drops empty faces"""
    _,i,inv=np.unique(np.round(m.V/d).astype(np.int64),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); F=[];uv=[];isl=[]
    for k,q in enumerate(m.F):
        p=[int(inv[j]) for j in q]; keep=[j for j in range(len(p)) if p[j]!=p[(j+1)%len(p)]]
        if len({p[j] for j in keep})<3: continue
        F.append(tuple(p[j] for j in keep)); isl.append(m.isl[k]); 
        if m.uv is not None: uv.append(m.uv[k][keep])
    return Mesh(m.V[i],F,m.m[i],m.a[i],m.b[i],m.sd[i],m.sr[i],uv if m.uv is not None else None,isl)
