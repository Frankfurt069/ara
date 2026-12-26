"""garment.py [names]: tmp/cloth_<name>.npz -> light mesh + 2048 maps (color, normal, orm) in tex/<name>_*.png and garments.blend (objects balaclava, half_mask, hood, shemagh; skinned).
The fine cloth and the light net share the grid, so the normal map is exact: no bake needed. UV: u around (seam at the nape), v from the top edge down."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,numpy as np,math; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from scipy import ndimage as ni; from PIL import Image
from geo import BODY; from build import mesh,material; from cloth import faces,S
N=2048; srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055); mix=lambda a,b,t:a+(b-a)*(t[...,None] if np.ndim(t)==2 and np.ndim(a)>=1 and np.shape(a)[-1:]==(3,) else t)
# light net (around, down), linear colour, kind of fabric, repeats of the weave per metre
KIND=dict(balaclava=(56,40,(.012,.0125,.0135),'knit',620),mask=(52,26,(.017,.0185,.0205),'jersey',900),hood=(56,42,(.062,.068,.042),'canvas',760),shemagh=(72,30,(.300,.215,.120),'shemagh',560))
NAME=dict(mask='half_mask')
def nrm(P):
    du=np.roll(P,-1,0)-np.roll(P,1,0); dv=np.gradient(P,axis=1); n=np.cross(dv,du); l=np.linalg.norm(n,axis=-1); n/=np.maximum(l,1e-12)[...,None]; return n
def img(A,order=1):
    """grid (NU,NV,k) -> picture (N,N,k): u right, v down; periodic in u"""
    A=A if A.ndim==3 else A[...,None]; NU,NV=A.shape[:2]; X,Y=np.meshgrid((np.arange(N)+.5)/N*NU,(np.arange(N)+.5)/N*(NV-1)); B=np.concatenate([A[-3:],A,A[:4]],0); return np.stack([ni.map_coordinates(B[...,k].astype(np.float32),[X+3,Y],order=order,mode='nearest') for k in range(A.shape[2])],-1).astype(np.float32)
def noise(s,seed,oct=3,ax=1.):
    r=np.random.default_rng(seed); o=np.zeros((N,N),np.float32)
    for i in range(oct): m=max(2,int(N/s*2**i)); mx=max(2,int(m*ax)); k=r.normal(size=(m+3,mx)).astype(np.float32); k=np.concatenate([k,k[:,:3]],1); o+=ni.zoom(k,((N/m),(N/mx)),order=2)[:N,:N]*.55**i
    return o/o.std()
def tilt(h,k): return np.stack([-(np.roll(h,-1,1)-np.roll(h,1,1))/2*k,(np.roll(h,-1,0)-np.roll(h,1,0))/2*k],-1)
def slot(x,y,z,g=0): return np.where(y>.045,((np.abs(x)/(.0515-g))**2.6+(np.abs(z-(1.7465+.0015*(np.abs(x)/.05)))/(.0185-g))**2.6)-1,9.)
def face_open(x,y,z,g=0): return np.where(y>.035,((np.abs(x)/(.072-g))**2.4+(np.abs(z-1.737)/(.092-g))**2.4)-1,9.)
def cut(V,U,F,f):
    """keeps f>0 of a triangle mesh, new points on the edge; returns V,U,F, ring of edge points in order"""
    V,U=list(map(np.array,V)),list(map(np.array,U)); new={}; out=[]; ed={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new: t=f[a]/(f[a]-f[b]); t=min(.97,max(.03,t)); ua,ub=U[a],U[b]; new[k]=len(V); V.append(V[a]+(V[b]-V[a])*t); U.append(ua+(ub-ua)*t)
        return new[k]
    for t in F:
        s=[f[i]>0 for i in t]; n=sum(s)
        if n==3: out.append(tuple(t))
        elif n==1: i=s.index(True); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; p,q=mid(a,b),mid(a,c); out.append((a,p,q)); ed[p]=q
        elif n==2: i=s.index(False); a,b,c=t[i],t[(i+1)%3],t[(i+2)%3]; p,q=mid(a,b),mid(a,c); out+=[(p,b,c),(p,c,q)]; ed[q]=p
    ring=[]
    if ed:
        k=next(iter(ed)); 
        while k in ed and len(ring)<9999: ring.append(k); k=ed.pop(k)
    return np.array(V),np.array(U),np.array(out),ring
def pattern(kind,P,L,cv,ao):
    """height (texels), colour factor of the weave; L = metres per texel in u and v (N,1)/(1)"""
    Y,X=np.mgrid[0:N,0:N].astype(np.float32); return X,Y
def paint(name,col,kind,rep,P,V3,ao,fold,nL):
    """P picture of positions, ao, fold (+ = ridge, - = valley), nL normal difference in tangent space"""
    x,y,z=P[...,0],P[...,1],P[...,2]; Y,X=np.mgrid[0:N,0:N].astype(np.float32); mu=V3[0]; mv=V3[1]       # metres of cloth all around / down
    cu=max(8,int(round(mu*rep/8))*8); cw=max(8,int(round(mv*rep/8))*8); a=X/N*cu*2*np.pi; b=Y/N*cw*2*np.pi; n1,n2,n3=noise(420,1),noise(110,2),noise(24,3); fz=noise(5,4,2); col=np.float32(col); c=np.ones((N,N,3),np.float32)*col
    if kind=='knit': rib=np.cos(a*.5); h=.75*rib+.35*np.cos(b+rib*1.2)*(rib>-.2); rough=.92; c=c*(1+.28*np.clip(h,-1,1))[...,None]
    elif kind=='jersey': h=.35*np.cos(a)*np.cos(b)+.15*np.cos(a*.5); rough=.84; c=c*(1+.14*h)[...,None]
    elif kind=='canvas': h=.55*np.sign(np.cos(a)*np.cos(b))*np.abs(np.cos(a)*np.cos(b))**.5; rough=.86; c=c*(1+.18*h)[...,None]
    else:
        h=.5*np.sign(np.cos(a)*np.cos(b))*np.abs(np.cos(a)*np.cos(b))**.5; rough=.93; k=int(round(cu/12)); m=int(round(cw/12)); fx,fy=(X/N*k)%1,(Y/N*m)%1; dx,dy=np.abs(fx-.5),np.abs(fy-.5); wz=.10*np.sin(b*.5)*np.cos(a*.25); q1=np.abs(((fx+fy+wz)%1)-.5); q2=np.abs(((fx-fy+wz)%1)-.5); net=np.maximum(S(.36,.43,q1),S(.36,.43,q2)); big_=S(.30,.44,np.abs(((X/N*k/6)%1)-.5))*0; line=np.clip(net,0,1); band=S(.80,.82,Y/N)*(1-S(.86,.88,Y/N))+S(.92,.93,Y/N)*(1-S(.955,.965,Y/N)); line=np.where(Y/N>.79,0,line); w=np.clip(line+band,0,1)*(.86+.10*n3)*(np.cos(a+b)>-.55); c=mix(c*(1+.12*h)[...,None],np.float32([.040,.030,.022])*(1+.3*h)[...,None],np.clip(w,0,1)*.74)
    # wear: ridges rubbed and bleached, dust in the valleys and low down, sweat rings, stains, lint
    rg=np.clip(fold,-1,1); fade=np.clip(.22+.30*np.clip(rg,0,1)+.10*n1+.07*n2,0,.7); g=c.mean(-1,keepdims=True); c=mix(c,(c*.6+g*.4)*1.9+.006,fade*dict(knit=.38,shemagh=.35,jersey=.4).get(kind,.5)); dust=np.clip(.10+.40*np.clip(-rg,0,1)+.16*n2+.10*n1+.25*S(1.66,1.56,z),0,.8)*(.55+.2*fz); c=mix(c,np.float32([.215,.160,.105]),np.clip(dust,0,.6)*dict(knit=.20,shemagh=.30,jersey=.16).get(kind,.26)); st=S(1.0,1.9,n2+.5*n1); c*=(1-.30*st)[...,None]; c*=(1+.05*fz)[...,None]
    if name in('mask','balaclava'): br=np.exp(-(x/.022)**2-((z-1.683)/.016)**2)*S(.12,.15,y); c*=(1-.38*br)[...,None]; rough=rough-.12*br
    if name=='shemagh': sw=S(1.625,1.65,z); c*=(1-.25*sw)[...,None]
    c*=(.30+.70*np.clip(ao,0,1)**.9)[...,None]*(1+.16*np.clip(rg,-1,.6))[...,None]
    t=tilt(h*.55+fz*.06+noise(11,9,2)*.10,1.); n=np.stack([nL[...,0]+t[...,0],nL[...,1]+t[...,1],np.maximum(nL[...,2],.2)],-1); n/=np.linalg.norm(n,axis=-1)[...,None]; o=np.stack([np.clip(ao,0,1),np.clip(rough+.05*dust+0*h,0,1)*np.ones_like(ao),np.zeros_like(ao)],-1)
    return srgb(np.clip(c,0,1)),n,o
FL=np.load(HERE+'/tmp/field.npz')
def dome(P,k=10):
    """the crown, where all columns meet: a clean cap that goes on from ring k"""
    P=P.copy(); c=P[:,k:k+8].mean((0,1))[:2]; r=np.linalg.norm(P[:,k:k+8,:2]-c,axis=-1); A=np.c_[np.ones(r.size),-(r.ravel()**2)]; z0,a=np.linalg.lstsq(A,P[:,k:k+8,2].ravel(),rcond=None)[0]; rk=P[:,k,:2]-c; res=P[:,k,2]-(z0-a*(rk**2).sum(-1))
    for j in range(k): t=max(j/k,.01); q=rk*t; P[:,j,:2]=c+q; P[:,j,2]=z0-a*(q**2).sum(-1)+res*t*t+max(0,1.8585-z0)*(1-t*t)
    print('  crown',round(float(z0),4)); return P
def lay(P,n=22):
    """the hem of the hood is laid anew: from the neck ring outwards on the shoulders"""
    P0=P.copy(); P=P.copy(); k=P.shape[1]-n; zm=P[...,2].mean(0); j=int(np.argmax(zm<1.612)); j=min(j,k); idx=np.linspace(0,j,k+1); P[:,:k+1]=ni.map_coordinates(np.concatenate([P,P[:1]],0),np.stack(np.broadcast_arrays(np.arange(len(P))[:,None,None],idx[None,:,None],np.arange(3)[None,None])),order=1)
    ring=ni.gaussian_filter1d(P[:,k],2,axis=0,mode='wrap'); c=np.array([0,.022]); e=ring[:,:2]-c; r0=np.linalg.norm(e,axis=1); e/=r0[:,None]; a=np.arange(len(P))/len(P)*2*np.pi; sd=FL['sdf_slim']; zz=np.arange(1.47,1.635,.002); r1=np.minimum(np.maximum(r0+.010,.112),.128)+.003*np.sin(5*a+1)+.002*np.sin(11*a)
    for q in range(1,n):
        t=q/(n-1); xy=c+e*(r0+(r1-r0)*t)[:,None]; Q=np.stack([np.repeat(xy[:,:1],len(zz),1),np.repeat(xy[:,1:],len(zz),1),np.repeat(zz[None],len(xy),0)],0); s=ni.map_coordinates(sd,list((Q-FL['o'][:,None,None])/FL['h']),order=1,mode='nearest')<.006; top=np.where(s.any(1),zz[len(zz)-1-np.argmax(s[:,::-1],1)],1.50); top=np.maximum(top,ring[:,2]-.075); z=np.minimum(ring[:,2]-.004*t,top); z=ring[:,2]+(z-ring[:,2])*S(0,.55,t); P[:,k+q]=np.c_[xy,ni.gaussian_filter1d(z,2.5,mode='wrap')+.0025*np.sin(9*a+3*t)*S(.2,.7,t)*S(1,.9,t)]
    old=np.linspace(j,P0.shape[1]-1,n)[1:]; O=P.copy(); O[:,k+1:]=ni.map_coordinates(P0,np.stack(np.broadcast_arrays(np.arange(len(P))[:,None,None],old[None,:,None],np.arange(3)[None,None])),order=1); f=np.abs(((a/(2*np.pi)+.5)%1)*2-1); f=1-f; w=S(.42,.66,f)[:,None,None]      # the front stays as it fell under the chin
    P=O+(P-O)*w; sm=ni.gaussian_filter1d(P,3.5,axis=1,mode='nearest'); sm=ni.gaussian_filter1d(sm,1.5,axis=0,mode='wrap'); near=np.exp(-((np.arange(P.shape[1])-k-1)/7.)**2)[None,:,None]*np.maximum(w,.25); return P+(sm-P)*near
def clear(V,T,which,gap):
    """no skin through the light net: pushes the corners of faces that dip below the skin"""
    sd=FL['sdf_'+which]; gr=np.stack(np.gradient(sd),-1); B=np.array([(a,b,1-a-b) for a in np.linspace(0,1,5) for b in np.linspace(0,1,5) if a+b<=1.001])
    for it in range(14):
        Q=np.einsum('qk,tkc->tqc',B,V[T]).reshape(-1,3); g=((Q-FL['o'])/FL['h']).T; s=ni.map_coordinates(sd,g,order=1,mode='nearest'); m=s<gap; 
        if not m.any(): break
        n=np.stack([ni.map_coordinates(gr[...,q],g[:,m],order=1,mode='nearest') for q in range(3)],-1); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; D=np.zeros_like(V); W=np.zeros(len(V)); t=np.repeat(np.arange(len(T)),len(B))[m]; b=np.tile(np.arange(len(B)),len(T))[m]; p=n*(gap-s[m])[:,None]
        for k in range(3): w=B[b,k]; np.add.at(D,T[t,k],p*w[:,None]); np.add.at(W,T[t,k],w)
        V=V+D/np.maximum(W,.25)[:,None]*1.1
    print('  still under',round(float(np.maximum(gap-s,0).max()*1e3),2),'mm of',gap*1e3,flush=True); return V
def main():
    todo=[a for a in sys.argv[1:] if '=' not in a] or list(KIND); bpy.ops.wm.open_mainfile(filepath=BODY); src=[bpy.data.objects[n] for n in ('head_buzz','head_beard_slim','shirt_torso')]; dg=bpy.context.evaluated_depsgraph_get()
    BV=[BVHTree.FromPolygons([v.co for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons]) for o in src]; rig=bpy.data.objects['rig']
    for o in list(bpy.data.objects):
        if o.name!='rig' : bpy.data.objects.remove(o)
    r=np.random.default_rng(1); dirs=r.normal(size=(56,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]
    for name in todo:
        nu,nv,col,kind,rep=KIND[name]; P=np.load(f'{HERE}/tmp/cloth_{name}.npz')['P'].astype(float); P=dome(P) if name in('balaclava','hood') else P; P=lay(P) if name=='hood' else P; NU,NV=P.shape[:2]; F=faces(NU,NV); nH=nrm(P); c0=P.mean((0,1)); 
        # light net: every k-th thread of the fine one, a little smoothed so that thin folds go to the normal map
        k=(NU/nu*.35,NV/nv*.35); Q=ni.gaussian_filter1d(ni.gaussian_filter1d(P,k[0],axis=0,mode='wrap'),k[1],axis=1,mode='nearest'); ui=np.arange(nu)*NU/nu; vi=np.linspace(0,NV-1,nv); I,J=np.meshgrid(ui,vi,indexing='ij'); B=np.concatenate([Q,Q[:4]],0); low=np.stack([ni.map_coordinates(B[...,q],[I,J],order=1,mode='nearest') for q in range(3)],-1); nl=nrm(low)
        # ambient occlusion of the folds
        bv=BVHTree.FromPolygons(P.reshape(-1,3).tolist(),F.tolist()); ao=np.ones((NU,NV)); 
        for i in range(0,NU,2):
            for j in range(0,NV,2):
                p=Vector(P[i,j]+nH[i,j]*.0008); d=dirs[(dirs@nH[i,j])>.05]; w=d@nH[i,j]; h=[min(b.ray_cast(p,Vector(e),.05)[3] or .05 for b in (bv,)) for e in d]; ao[i:i+2,j:j+2]=(w*np.clip(np.array(h)/.05,0,1)**.7).sum()/w.sum()
        ao=ni.gaussian_filter(ao,1.2,mode=('wrap','nearest')); sm=ni.gaussian_filter1d(ni.gaussian_filter1d(P,3.5,axis=0,mode='wrap'),3.5,axis=1,mode='nearest'); fold=((P-sm)*nH).sum(-1); fold=fold/max(np.percentile(np.abs(fold),92),1e-5)
        # tangent space of the light net
        LP=np.concatenate([low,low[:1]],0); Ln=np.concatenate([nl,nl[:1]],0); X,Y=np.meshgrid((np.arange(N)+.5)/N*nu,(np.arange(N)+.5)/N*(nv-1)); g=lambda A:np.stack([ni.map_coordinates(A[...,q].astype(np.float32),[X,Y],order=1,mode='nearest') for q in range(3)],-1); n0=g(Ln); n0/=np.linalg.norm(n0,axis=-1)[...,None]; du=np.roll(low,-1,0)-np.roll(low,1,0); du=np.concatenate([du,du[:1]],0); T=g(du); T-=n0*(T*n0).sum(-1)[...,None]; T/=np.maximum(np.linalg.norm(T,axis=-1),1e-9)[...,None]; Bt=np.cross(n0,T)
        hn=img(nH,1); hn/=np.linalg.norm(hn,axis=-1)[...,None]; nL=np.stack([(hn*T).sum(-1),(hn*Bt).sum(-1),(hn*n0).sum(-1)],-1); up=-(np.gradient(img(P),axis=0)); print(name,'bitangent up',np.sign((Bt*up).sum(-1)).mean().round(2),flush=True)
        circ=np.linalg.norm(np.roll(P,-1,0)-P,axis=-1).sum(0).mean(); tall=np.linalg.norm(np.diff(P,axis=1),axis=-1).sum(1).mean(); C,NN,O=paint(name,col,kind,rep,img(P),(circ,tall),img(ao)[...,0],img(fold)[...,0],nL); print('  cloth',circ.round(3),'x',tall.round(3),'m')
        stem=NAME.get(name,name)
        for t,a in (('color',C),('normal',NN*.5+.5),('orm',O)): Image.fromarray((a*255+.5).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/{stem}_{t}.png',compress_level=1)
        # mesh with the seam doubled, opening cut, hems turned in
        V=np.concatenate([low,low[:1]],0).reshape(-1,3); a,b=np.meshgrid(np.arange(nu+1)/nu,1-np.arange(nv)/(nv-1),indexing='ij'); U=np.stack([a,b],-1).reshape(-1,2); T_=[]
        ix=lambda i,j:i*nv+j
        for i in range(nu):
            for j in range(nv-1):
                q=(ix(i,j),ix(i,j+1),ix(i+1,j+1),ix(i+1,j)); T_+=[(q[0],q[1],q[2]),(q[0],q[2],q[3])] if (i+j)%2 else [(q[0],q[1],q[3]),(q[1],q[2],q[3])]
        V=clear(np.array(V,float),np.array(T_),'beard' if name=='shemagh' else 'slim',.0032 if name!='shemagh' else .004)
        rings=[]; fn=dict(balaclava=slot,hood=face_open).get(name)
        if fn: V,U,T_,rg=cut(V,U,T_,fn(*V.T)); rings.append((rg,'cut')); print('  opening',len(rg))
        else: rings.append(([ix(i,0) for i in range(nu+1)],'top'))
        if name in('hood','shemagh'): rings.append(([ix(i,nv-1) for i in range(nu+1)],'low'))
        Vn=np.zeros_like(V); T_=np.array(T_); 
        fnm=np.cross(V[T_[:,1]]-V[T_[:,0]],V[T_[:,2]]-V[T_[:,0]]); [np.add.at(Vn,T_[:,q],fnm) for q in range(3)]; Vn/=np.maximum(np.linalg.norm(Vn,axis=1),1e-12)[:,None]; o_=(V-c0); s=np.sign((Vn*o_).sum(1).mean()); print('  winding',s)
        if s<0: T_=T_[:,::-1]; Vn=-Vn
        V,U,T_=V.tolist(),U.tolist(),T_.tolist()
        for rg,k in rings:      # hem: rolled edge, then inwards, so that cloth has thickness and no gap shows
            rg=[i for i in rg]; cl=k=='cut'; ctr=np.mean([V[i] for i in rg],0); b=len(V); m=len(rg); base=np.array([V[i] for i in rg])
            if cl:
                for _ in range(2): base=(np.roll(base,1,0)+2*base+np.roll(base,-1,0))/4
                for i,q in zip(rg,base): V[i]=q.tolist()
            th=dict(balaclava=.0045,hood=.010,mask=.0035,shemagh=.006)[name]
            for i,q in zip(rg,base):
                n=Vn[i]; e=(ctr-q) if cl else np.array([0,0,1. if k=='top' else -1.]); e=e-n*(e@n); e/=np.linalg.norm(e)+1e-9
                for f1,f2 in ((.0010,-.0012),(.0002 if not cl else -.001,-th)): V.append((q+e*f1+n*f2).tolist())
                for d in (1,2): U.append([U[i][0],U[i][1]+(-.004*d if k!='low' else .004*d)])
            nx=(lambda t:(t+1)%m) if cl else (lambda t:t+1)
            for t in range(m if cl else m-1):
                w=nx(t); r1=[(rg[t],rg[w],b+2*w,b+2*t),(b+2*t,b+2*w,b+2*w+1,b+2*t+1)]
                for q in r1:
                    v=np.array([V[i] for i in q]); fnn=np.cross(v[1]-v[0],v[2]-v[0]); n=Vn[rg[t]]; e=(ctr-v[0]) if cl else np.array([0,0,1. if k=='top' else -1.]); q=q if fnn@(e/np.linalg.norm(e)+n*.5)>0 else q[::-1]; T_+=[(q[0],q[1],q[2]),(q[0],q[2],q[3])]
        V=np.array(V); me=material(stem,stem); o=mesh(stem,V,T_,[U[i] for t in T_ for i in t],me,'head',None,rig); o.vertex_groups.clear(); z=V[:,2]; hd=S(1.600,1.665,z); sp_=S(1.605,1.545,z); w=dict(head=hd*(1-sp_),neck_01=(1-hd)*(1-sp_*.75),spine_03=sp_*.75+0*z)
        if name=='shemagh': hd=S(1.63,1.72,z)*.55; sp_=.30+.55*S(1.60,1.54,z); w=dict(head=hd,neck_01=(1-hd)*(1-sp_),spine_03=(1-hd)*sp_)
        if name=='hood': hd=S(1.605,1.68,z); sp_=S(1.63,1.565,z)*.85; w=dict(head=hd,neck_01=(1-hd)*(1-sp_),spine_03=(1-hd)*sp_)
        tw=sum(w.values())
        for b,q in w.items():
            gq=o.vertex_groups.new(name=b)
            for i,e in enumerate(q/tw):
                if e>.004: gq.add([i],float(e),'REPLACE')
        o.data.calc_loop_triangles(); print('  ',stem,len(o.data.loop_triangles),'triangles',flush=True)
    f=HERE+'/garments.blend'
    if os.path.exists(f):
        have=set(o.name for o in bpy.data.objects)
        with bpy.data.libraries.load(f) as (A,B): B.objects=[n for n in A.objects if n!='rig' and n not in have]
        for o in B.objects:
            if o: bpy.context.scene.collection.objects.link(o); o.parent=rig; [setattr(m,'object',rig) for m in o.modifiers]
    for o in [o for o in bpy.data.objects if o.type=='ARMATURE' and o is not rig]: bpy.data.objects.remove(o)
    for a in (bpy.data.meshes,bpy.data.materials,bpy.data.images): [a.remove(x) for x in list(a) if not x.users]
    [bpy.data.libraries.remove(l) for l in list(bpy.data.libraries)]; bpy.ops.wm.save_as_mainfile(filepath=f+'.new',compress=True,copy=True); os.replace(f+'.new',f)
if __name__=='__main__': main()
