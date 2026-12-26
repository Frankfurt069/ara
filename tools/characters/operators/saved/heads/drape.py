"""drape.py [balaclava|mask|hood|shemagh] [show]: cloth solver in numpy (position based), on the field of field.py -> tmp/cloth_<name>.npz. More cloth than room -> folds; resistance to bending over a length `span` sets their width."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import numpy as np,math,time; from scipy import ndimage as ni; from PIL import Image
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1)); FL=np.load(HERE+'/tmp/field.npz')
def wav(NU,NV,su,sv,seed): a=np.random.default_rng(seed).normal(size=(NU,NV)); a=ni.gaussian_filter1d(ni.gaussian_filter1d(a,su,axis=0,mode='wrap'),sv,axis=1,mode='nearest'); return a/a.std()
def rad(which,a,z):
    """outside radius at the angle a (0..1, 0 = nape) and height z"""
    R=FL['R_'+which]; j=(z-FL['z'][0])/(FL['z'][1]-FL['z'][0]); return ni.map_coordinates(np.r_[R,R[:2]],[(a%1)*240,j],order=1,mode='nearest')
axy=lambda z:np.interp(z,FL['z'],FL['y'])
def drape(P,ru,rv,which,pin=None,steps=140,grav=1.2,span=4,kb=.35,ks=.35,gap=.0025,fric=.5,iters=14,shear=None,seed=0,keep=None):
    """ru (NU,NV) rest length to the next thread around, rv (NU,NV-1) down"""
    X=P.astype(np.float32).copy(); V=np.zeros_like(X); sd=FL['sdf_'+which]; o,h=FL['o'],float(FL['h']); NU,NV=X.shape[:2]; dt=1/60; w=np.ones((NU,NV,1),np.float32) if pin is None else (1-pin[...,None]).astype(np.float32); X0=X.copy(); ru,rv=ru.astype(np.float32),rv.astype(np.float32); gx=np.stack(np.gradient(sd),-1)
    def pair(A,B,wa,wb,L,k,only=False):
        d=B-A; l=np.sqrt((d*d).sum(-1,keepdims=True))+1e-9; c=(l-L[...,None])/l; c=(np.minimum(c,0) if only==1 else np.maximum(c,0)) if only else c; q=d*c*k/np.maximum(wa+wb,1e-3); return q*wa,-q*wb
    rs=np.sqrt(((ru[:,:-1]+ru[:,1:])/2)**2+rv**2); R2=lambda k:sum(np.roll(ru,-i,0) for i in range(k)); cr=np.concatenate([np.zeros((NU,1),np.float32),np.cumsum(rv,1)],1); spans=[2,span,2*span]; 
    for st in range(steps):
        Xp=X.copy(); V*=.92; V[...,2]-=grav*dt; X=X+V*dt*w
        for it in range(iters):
            D=np.zeros_like(X); C=np.zeros((NU,NV,1),np.float32)
            def add(ia,ib,qa,qb): D[ia]+=qa; D[ib]+=qb; C[ia]+=1; C[ib]+=1
            N1=np.roll(X,-1,0); w1=np.roll(w,-1,0); qa,qb=pair(X,N1,w,w1,ru,1.); D+=qa+np.roll(qb,1,0); C+=2
            a,b=np.s_[:,:-1],np.s_[:,1:]; qa,qb=pair(X[a],X[b],w[a],w[b],rv,1.); add(a,b,qa,qb)
            qa,qb=pair(X[a],N1[b],w[a],w1[b],rs,ks*.5); D[a]+=qa; D[b]+=np.roll(qb,1,0); qa,qb=pair(X[b],N1[a],w[b],w1[a],rs,ks*.5); D[b]+=qa; D[a]+=np.roll(qb,1,0); C+=1
            if it%3==0:
                for s in spans:
                    Ns=np.roll(X,-s,0); ws=np.roll(w,-s,0); qa,qb=pair(X,Ns,w,ws,R2(s)*.97,kb,True); D+=qa+np.roll(qb,s,0); a2,b2=np.s_[:,:-s],np.s_[:,s:]; qa,qb=pair(X[a2],X[b2],w[a2],w[b2],(cr[b2]-cr[a2])*.97,kb,True); D[a2]+=qa; D[b2]+=qb
            X=X+D/np.maximum(C*.42,1)
            for s in ((48,16,6) if it%2==0 else (24,9,3)):      # nothing gets longer than its thread: long reins, so that the net does not sag
                a2,b2=np.s_[:,:-s],np.s_[:,s:]; qa,qb=pair(X[a2],X[b2],w[a2],w[b2],cr[b2]-cr[a2],.8,2); D=np.zeros_like(X); D[a2]+=qa; D[b2]+=qb; X=X+D*.55
                if s<30: Ns=np.roll(X,-s,0); ws=np.roll(w,-s,0); qa,qb=pair(X,Ns,w,ws,R2(s),.8,2); X=X+(qa+np.roll(qb,s,0))*.5
            g=(X-o)/h; f=[g[...,i].ravel() for i in range(3)]; s=ni.map_coordinates(sd,f,order=1,mode='nearest').reshape(NU,NV); hit=s<gap
            if hit.any(): fh=g[hit].T; n=np.stack([ni.map_coordinates(gx[...,i],fh,order=1,mode='nearest') for i in range(3)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9; X[hit]+=n*(gap-s[hit])[:,None]; X[hit]+=(Xp[hit]-X[hit])*fric*.12
            if pin is not None: X=X+(X0-X)*pin[...,None]
        V=(X-Xp)/dt; l=np.linalg.norm(V,axis=-1,keepdims=True); V*=np.minimum(1,1.2/np.maximum(l,1e-6))
    return X
def lens(P): return np.linalg.norm(np.roll(P,-1,0)-P,axis=-1),np.linalg.norm(np.diff(P,axis=1),axis=-1)
def soft(P,a): return ni.gaussian_filter1d(ni.gaussian_filter1d(P,a,axis=0,mode='wrap'),a,axis=1,mode='nearest')
def hull_ring(P,k):
    from scipy.spatial import ConvexHull
    Q=P.copy()
    for j in range(P.shape[1]):
        c=np.array([0,axy(P[:,j,2].mean())]); q=P[:,j,:2]-c; l=np.linalg.norm(q,axis=1); eq=ConvexHull(q).equations; u=q/l[:,None]; t=1/np.maximum((u@eq[:,:2].T/(-eq[:,2])[None]).max(1),1e-6); Q[:,j,:2]=c+u*(l+(t-l)*k[j])[:,None]
    return Q
def cyl(NU,z,which,off,cap=9.):
    """z (NU,NV) -> points on the outside plus off"""
    a=np.arange(NU)[:,None]/NU*np.ones_like(z); r=np.minimum(rad(which,a,z),cap)+off; t=a*2*np.pi; return np.stack([np.sin(t)*r,axy(z)-np.cos(t)*r,z],-1)
def crown(NU,n,zc,which,off):
    """rows from the crown down to the height zc: rays from the middle of the head"""
    C=np.array([0,.052,zc]); a=np.arange(NU)/NU*2*np.pi; P=np.zeros((NU,n,3)); sd=FL['sdf_'+which]
    for j in range(n):
        e=math.radians(89-89*(j/n)**1.0); d=np.stack([np.sin(a)*math.cos(e),-np.cos(a)*math.cos(e),np.full(NU,math.sin(e))],-1); t=np.linspace(.03,.17,120); q=(C+d[:,None]*t[None,:,None]-FL['o'])/FL['h']; s=ni.map_coordinates(sd,[q[...,i] for i in range(3)],order=1,mode='nearest'); k=120-np.argmax((s<0)[:,::-1],1)-1; P[:,j]=C+d*(t[k]+off)[:,None]
    return P
def show(P,f):
    """quick shaded pictures: front, half, side (no Blender)"""
    B=np.concatenate([P,P[:1]],0); B=ni.zoom(B,(1600/len(B),1100/B.shape[1],1),order=1); du=np.gradient(B,axis=0); dv=np.gradient(B,axis=1); n=np.cross(dv,du); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-12; out=[]
    for yaw in (0,45,90,180):
        a=math.radians(yaw); M=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]); q=(B@M.T).reshape(-1,3); m=(n@M.T).reshape(-1,3); W=460; sc=1500; x=(W/2-q[:,0]*sc).astype(int); y=(20+(1.875-q[:,2])*sc).astype(int); ok=(x>=0)&(x<W)&(y>=0)&(y<560)&(m[:,1]>0); L=np.array([-.55,.5,.65]); s=np.clip(m@(L/np.linalg.norm(L)),0,1)*.8+.12+.08*m[:,2]; im=np.zeros((560,W),np.float32); o=np.argsort(q[ok,1]); im[y[ok][o],x[ok][o]]=s[ok][o]; h=im==0; g=ni.grey_dilation(im,size=3); im[h]=g[h]; out.append(im)
    Image.fromarray((np.concatenate(out,1)**.6*255).clip(0,255).astype(np.uint8)).save(f)
CAP=.143
def bot(NU,d=0.): f=1-np.abs(((np.arange(NU)/NU+.5)%1)*2-1); return ni.gaussian_filter1d(np.interp(f,[0,.25,.5,1],[1.594,1.602,1.611,1.606]),4,mode='wrap')-d
def lift(P,which,up):
    """rows that would start inside the shoulders are set on top of them"""
    sd=FL['sdf_'+which]; zz=np.arange(1.48,1.635,.0025); Q=np.stack([np.broadcast_to(P[...,0:1],P.shape[:2]+(len(zz),)),np.broadcast_to(P[...,1:2],P.shape[:2]+(len(zz),)),np.broadcast_to(zz,P.shape[:2]+(len(zz),))],0); g=(Q-FL['o'][:,None,None,None])/FL['h']; s=ni.map_coordinates(sd,list(g),order=1,mode='nearest')<up; top=np.where(s.any(-1),zz[len(zz)-1-np.argmax(s[...,::-1],-1)],0); r=np.hypot(P[...,0],P[...,1]-.022); top=np.where((r>.088)&(top<1.625),top,0); P=P.copy(); P[...,2]=np.maximum(P[...,2],ni.gaussian_filter(top,(2,1),mode=('wrap','nearest'))); return P
def make(name):
    if name=='mask':
        NU,NV=200,96; a=np.abs(np.arange(NU)/NU*2-1); a=1-a; a=1-a       # 1 at the nape, 0 at the nose
        a=np.abs(((np.arange(NU)/NU+.5)%1)*2-1); a=1-a; top=np.interp(a,[0,.08,.2,.34,.5,.62,1],[1.7245,1.7195,1.7130,1.7085,1.6985,1.6825,1.6640]); top=ni.gaussian_filter1d(top,3,mode='wrap'); t=np.linspace(0,1,NV); z=top[:,None]+(bot(NU)[:,None]-top[:,None])*t[None]; P=cyl(NU,z,'slim',.0028,CAP); zm=z.mean(0); P=hull_ring(P,S(1.60,1.63,zm)*.95); P=soft(P,1.6); q=P+0; r=cyl(NU,z,'slim',.0028,CAP); m=np.linalg.norm(r[...,:2],axis=-1)>np.linalg.norm(P[...,:2],axis=-1); P[m]=r[m]
        ru,rv=lens(P); ru=ru*np.interp(zm,[1.60,1.622,1.65,1.69],[1.10,1.12,1.07,1.035])[None]; rv=np.maximum(rv,.0012)*np.interp(zm,[1.60,1.62,1.645,1.68],[1.35,1.55,1.30,1.08])[None,1:]; pin=np.zeros((NU,NV)); pin[:,:2]=1; pin[:,-2:]=.8; d=P-np.stack([0*z,axy(z),z],-1); d/=np.linalg.norm(d,axis=-1,keepdims=True); P=P+d*(.0011*wav(NU,NV,7,3,4)*S(0,.10,t)[None])[...,None]
        return drape(P,ru,rv,'slim',pin,steps=80,span=5,kb=.5),.9
    if name=='balaclava':
        NU=200; A=crown(NU,46,1.772,'slim',.0030); zz=np.linspace(1.770,1.604,84); z=1.770+(bot(NU)[:,None]-1.770)*np.linspace(0,1,84)[None]; B=cyl(NU,z,'slim',.0030); B=hull_ring(B,S(1.60,1.63,zz)*S(1.775,1.755,zz)*.92); r=cyl(NU,z,'slim',.0030); m=np.linalg.norm(r[...,:2]-0,axis=-1)>np.linalg.norm(B[...,:2],axis=-1); B[m]=r[m]; P=np.concatenate([A,B],1); P=soft(P,1.5); NV=P.shape[1]; ru,rv=lens(P); zm=P[...,2].mean(0); ru=ru*np.interp(zm,[1.60,1.622,1.65,1.69],[1.10,1.12,1.07,1.04])[None]; rv=np.maximum(rv,.0008)*np.interp(zm,[1.60,1.62,1.645,1.68,1.76,1.80],[1.35,1.55,1.30,1.08,1.05,1.02])[None,1:]
        x,y,zc=P[...,0],P[...,1],P[...,2]; sl=((np.abs(x)/.052)**4+((zc-1.7465)/.021)**2)*np.where(y>.05,1,99); pin=np.clip(np.where(sl<1.35,.6,0)+S(1.80,1.83,zc)*.6,0,1); pin[:,-2:]=.8; d=P-np.stack([0*x,axy(zc),np.minimum(zc,1.77)],-1); d/=np.linalg.norm(d,axis=-1,keepdims=True); P=P+d*(.0011*wav(NU,NV,7,3,3))[...,None]
        return drape(P,ru,rv,'slim',pin,steps=80,span=5,kb=.5),.9
    if name=='hood':
        NU=200; A=crown(NU,44,1.772,'slim',.013); A=A+(np.array([0,-.012,.010])*S(.02,.06,A[...,2]-1.77)[...,None]); zz=np.linspace(1.770,1.600,70); z=np.ones((NU,1))*zz[None]; B=cyl(NU,z,'slim',.016+0*z); k=S(1.72,1.62,zz); B=hull_ring(B,np.ones(len(zz))); c=np.stack([0*z,axy(z),z],-1); d=(B-c); l=np.linalg.norm(d,axis=-1,keepdims=True); e=d/l; back=np.clip(-e[...,1:2],0,1); B=c+e*(np.maximum(l,.088+.012*S(1.66,1.60,zz)[None,:,None])+.010*back)
        n=26; t=np.arange(1,n+1)/n; Cc=np.zeros((NU,n,3)); rim=B[:,-1]; ez=e[:,-1]
        for j in range(n): Cc[:,j]=rim+ez*(.034*t[j]**.9)+np.array([0,0,-.040*t[j]**1.15])
        P=np.concatenate([A,B,lift(Cc,'slim',.008)],1); P=soft(P,2.5); NV=P.shape[1]; ru,rv=lens(P); zm=P[...,2].mean(0); low=S(1.74,1.62,zm); ru=ru*(1.04+.10*low)[None]; rv=np.maximum(rv,.001)*(1.03+.26*low*S(1.555,1.60,zm))[None,1:]; pin=np.zeros((NU,NV)); pin[:,-2:]=.6; P=P+(soft(np.random.default_rng(5).normal(size=P.shape),5)*.03)
        return drape(P,ru,rv,'slim',pin,steps=75,span=7,kb=.7,gap=.0045,fric=.5),1.2
    if name=='shemagh':
        # a square of cloth, folded and wound once and a half: here one band, 2 threads of height too much for the room, twisted
        NU=232; NV=110; a=np.arange(NU)/NU; t=np.linspace(0,1,NV); fr=np.abs(((a+.5)%1)*2-1); fr=1-fr; f0=np.interp(fr,[0,.3,.6,1],[1.650,1.655,1.662,1.655]); lo=np.interp(fr,[0,.25,.5,1],[1.512,1.548,1.592,1.556]); lo=ni.gaussian_filter1d(lo,6,mode='wrap'); z=np.zeros((NU,NV)); z[:]=np.where(t<.10,f0[:,None]-.018*(.10-t)/.10,f0[:,None]+(lo-f0)[:,None]*((t-.10)/.90)**1.05)
        r=rad('beard',a[:,None]*np.ones_like(z),z); b=np.interp(t,[0,.10,.30,.62,.85,1],[.078,.086,.110,.128,.128,.116])[None]*np.interp(fr,[0,.5,1],[1.13,1.0,.98])[:,None]; r=np.where(t<.10,np.maximum(np.minimum(r,.075)+.004,.074),np.maximum(np.minimum(r,.150)+.006,b)); r=np.minimum(ni.gaussian_filter(r,(5,3),mode=('wrap','nearest')),.134); th=a[:,None]*2*np.pi; P=lift(np.stack([np.sin(th)*r,axy(z)-np.cos(th)*r,z],-1),'beard',.008)
        ru,rv=lens(P); ru=ru*1.05; rv=np.maximum(rv,.0009)*np.interp(t,[0,.1,.2,.85,1],[1.0,1.0,1.55,1.5,1.05])[None,1:]; ph=2*np.pi*(t[None]**.9*4.3+a[:,None]*2+.22*wav(NU,NV,22,12,7)); amp=S(.10,.22,t)[None]*S(1,.93,t)[None]; e=np.stack([np.sin(th),-np.cos(th),0*th],-1); P=P+e*(amp*(.0105*(1-np.abs(np.sin(ph/2)))**.8*1.5-.004+.0034*wav(NU,NV,6,4,8)))[...,None]; P[...,2]+=amp*.006*np.cos(ph); pin=np.zeros((NU,NV)); pin[:,:2]=.25; pin[:,-2:]=.6
        return drape(P,ru,rv,'beard',pin,steps=34,span=6,kb=.6,gap=.004,fric=.9,ks=.2,grav=.8),1.0
def pole(P,k=7):
    c=P[:,k].mean(0); up=(P[:,k]-P[:,k+3]).mean(0)*np.array([0,0,1]); top=c+up*.12
    for j in range(k): t=(j/k); P[:,j]=top+(P[:,k]-top)*t+np.array([0,0,1])*(P[:,k,2:3]*0+up[2]*.10*(t*(1-t))*4)
    P[:,:k+6]=ni.gaussian_filter1d(P[:,:k+12],1.5,axis=1,mode='nearest')[:,:k+6]; P[:,0]=P[:,0].mean(0)+(P[:,1]-P[:,0].mean(0))*.05; return P
def main():
    for n in [a for a in sys.argv[1:] if a!='show'] or ['balaclava','mask','hood','shemagh']:
        t=time.time(); P,s=make(n); P=soft(P,s); P=P if n in('mask','shemagh') else pole(P); np.savez(f'{HERE}/tmp/cloth_{n}.npz',P=P); show(P,f'{HERE}/tmp/d_{n}.png'); print(n,P.shape,round(time.time()-t),'s',flush=True)
if __name__=='__main__': main()
