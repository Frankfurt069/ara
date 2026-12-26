"""sets.py  dresses the four men. dress(D,B,name) -> list of items (mesh, part name, weights) ; see README"""
from wear import *
W_=Weights
FLATBACK={'pack','dump','utility','medical','flappouch','smoke','radio','magpouch','admin'}; BENTBACK={'collar','deltoid','throat','groin'}
def close(q,part):
    """rear side, sewn on when dressing: a plain panel (its picture is the cloth of the bottom) or, for armour seen from both sides, a second skin"""
    I=np.flatnonzero(q.isl==0); lo=np.concatenate([q.uv0[i] for i in I]); L,R=lo[:,0].min(),lo[:,0].max(); n=int(q.isl.max())+1
    if part in FLATBACK:
        e=[{},{}]
        for i in I:
            for v,u in zip(q.F[i],q.uv0[i]):
                for k,x in enumerate((L,R)):
                    if abs(u[0]-x)<1e-5: e[k][round(float(u[1]),6)]=v
        z=sorted(set(e[0])&set(e[1])); B=[(q.V[v][:2],a) for i in np.flatnonzero(q.isl==1) for v,a in zip(q.F[i],q.uv[i])]; A=np.linalg.lstsq(np.array([[*p,1] for p,_ in B]),np.array([a for _,a in B]),rcond=None)[0]; P=np.array([p for p,_ in B]); x0,x1=P[:,0].min()*.8,P[:,0].max()*.8; y0,y1=P[:,1].max()*.2,P[:,1].max()*.8; t=lambda v:y0+(y1-y0)*(v-z[0])/(z[-1]-z[0]); F=[];uv=[]
        for a,b in zip(z[:-1],z[1:]): F.append((e[0][a],e[1][a],e[1][b],e[0][b])); uv.append(np.array([[x,y,1] for x,y in ((x0,t(a)),(x1,t(a)),(x1,t(b)),(x0,t(b)))])@A)
        m=Mesh(q.V,F,q.m,uv=uv,isl=[0]*len(F)); fn=np.cross(m.V[F[0][1]]-m.V[F[0][0]],m.V[F[0][2]]-m.V[F[0][0]]); 
        if fn[1]>0: m.F=[f[::-1] for f in m.F]; m.uv=[u[::-1] for u in m.uv]
    else:
        V=q.V.copy(); V[:,1]=np.minimum(V[:,1],.0008); m=weld(Mesh(V,[q.F[i][::-1] for i in I],q.m,uv=[q.uv[i][::-1] for i in I],isl=[0]*len(I)),1e-4)
    m.isl=m.isl*0; return Mesh.join([q,m])
class Dress:
    def __init__(s,D,B,trousers): 
        s.D,s.B,s.L=D,B,{}; s.leg_w=follow(B,trousers,.03,40); s.tr=[B['shirt_torso'][2]]; s.leg=[B[trousers][2]]; s.group='vest'
        lv=lambda tr,zs,c:[(z,slice_out(tr,z,c)) for z in zs]
        s.waist=Loop(lv(s.leg+s.tr,(1.085,1.11,1.135),(0,.03)),.0035 if 'pads' in trousers else .008); s.hip=Loop(lv(s.leg+s.tr,(.86,.93,1.0,1.06,1.11),(0,.02)),.004)
        s.one={k:[(lambda V,F:BVHTree.FromPolygons([tuple(v) for v in V],[f for f in F if k*np.mean([V[i][0] for i in f])>.008]))(*B[trousers][:2])] for k in (1,-1)}
        s.thigh={k:Loop(lv(s.one[k],(.76,.80,.84),(k*.128,.02)),.0065,front=(k*.128,.02)) for k in (1,-1)}
        s.sleeve=[B['sleeves_long'][2],B['sleeves_rolled'][2],B['shirt_torso'][2]]
    def add(s,part,f,w,mirror=False,mesh=None,smooth=None):
        q=(s.D[part]['lo'] if mesh is None else mesh).copy(); q.uv=[u.copy() for u in (s.D[part]['atlas'] if mesh is None else mesh.uv)]
        if mesh is None and (part in FLATBACK or part in BENTBACK): q.uv0=s.D[part]['lo'].uv; q=close(q,part)
        if mirror: q=q.mirror()
        if f is not None:
            n=q.normals(); q2=q.map(f); d=f(q.V+n*.001)-q2.V
            if np.median((d*q2.normals()).sum(1))<0: q2.F=[k[::-1] for k in q2.F]; q2.uv=[u[::-1] for u in q2.uv]; print('   turned round',part)
            q=q2
        w=w(q.V) if callable(w) else W_.const(len(q.V),w); s.L.setdefault(s.group,[]).append((q,part,w)); return q
    def lay(s,part,f,w,lift=.0016,axis=None):
        """flat piece put on top of everything that is already there: every corner goes down along the normal until it touches"""
        q=s.D[part]['lo'].copy(); X=f(q.V); n=f(q.V+[0,.05,0])-X; n=unit(n); L=[x[0] for g in s.L.values() for x in g]; m=Mesh.join(L); t=BVHTree.FromPolygons([tuple(v) for v in m.V],m.F); g=np.linspace(0,1,5); 
        x0,x1=q.V.min(0),q.V.max(0); G=np.array([[x,0,z] for x in np.linspace(x0[0],x1[0],11) for z in np.linspace(x0[2],x1[2],9)]); XG=f(G); ng=unit(f(G+[0,.05,0])-XG); h=np.array([hit([t],x+k*.08,-k) for x,k in zip(XG,ng)]); h=np.where(h<.14,.08-h,0); B_=lambda P:np.c_[P[:,0],P[:,2],P[:,0]**2,np.ones(len(P))]
        k=np.linalg.lstsq(B_(G),h,rcond=None)[0]; r=B_(q.V)@k+max(0,(h-B_(G)@k).max())+lift; Y=X+n*r[:,None]; q.V=Y; q.uv=[u.copy() for u in s.D[part]['atlas']]; return s.add(part,None,w,mesh=q)
    def strip(s,part,P,N,w,th,W,bottom=False,phase=0.):
        """strap along points: takes its picture from a flat template, folded to and fro along its length"""
        q=band(P,N,w,th,bottom=bottom); s._tpl(q,part,w,phase); return s.add(part,None,W,mesh=q)
    def wire(s,part,P,r,W,n=5,seg=None,phase=0.,cap=True):
        P=np.asarray(P,float); L=[x[0] for g in s.L.values() for x in g if x[1] in('bag_front','bag_heavy','bag_back','cummerbund','rigpanel','shoulder','collar')]; m=Mesh.join(L); t=BVHTree.FromPolygons([tuple(v) for v in m.V],m.F); lay=part=='cable' and len(P)>4; P0=P
        P=curve(P,seg or max(6,round(np.sum(np.linalg.norm(np.diff(np.asarray(P),axis=0),axis=1))/.022)))
        if lay:                                                      # a cable that dips into the cloth is lifted out of it
            for i in range(1,len(P)-1):
                o=unit(np.array([P[i,0],P[i,1]-.02,max(0,(P[i,2]-1.47)*3)])); h=hit([t],P[i]+o*.07,-o)
                if h<.07+r: P[i]+=o*(.07+r*1.1-h)
            P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
        q=tube(P,r,n,cap=cap); s._tpl(q,part,2*np.pi*r,phase,girth=True); return s.add(part,None,W,mesh=q)
    def _tpl(s,q,part,w,phase,girth=False):
        d=s.D[part]; a=np.concatenate(d['lo'].uv); L=a[:,0].max(); H=np.ptp(a[:,1]); n=[]
        for u in q.uv:
            x=u[:,0]+phase; m=x.mean(); k=math.floor(m/L); x=x-k*L; x=np.clip(x if k%2==0 else L-x,0,L); y=u[:,1]/w*H*.96-(H*.48 if girth else 0); n.append(np.c_[x,y,np.ones(len(x))]@d['affine'])
        q.uv=n
# weights by place ------------------------------------------------------------
def w_side(V): t=ss(.105,.158,np.abs(V[:,0]))*ss(1.36,1.28,V[:,2]); return W_.mix(W_.const(len(V),W_.CAR),W_.const(len(V),W_.SIDE),t)
def w_strap(V): 
    c='clavicle_r' if V[:,0].mean()>0 else 'clavicle_l'; t=ss(1.50,1.56,V[:,2])*.28; return W_.mix(W_.const(len(V),W_.CAR),W_.const(len(V),{c:1.}),t)
def w_hang(k):
    def f(V): t=ss(1.05,.86,V[:,2])*.8; return W_.mix(W_.const(len(V),W_.HIP),W_.const(len(V),{'thigh_r' if k>0 else 'thigh_l':1.}),t)
    return f
def rigid(fn):
    """one weight for the whole part, read in its middle"""
    def f(V): w=fn(V.mean(0)[None]); return {k:np.full(len(V),float(v[0])) for k,v in w.items()}
    return f
def carrier(d,z0=1.160,heavy=False,front='bag_front',lean=0.):
    F=Plate(.1685,2.0); K=Plate(-.1085,1.5,-1,lean=.02); d.F,d.K,d.z0=F,K,z0; hf=.031 if not heavy else .038; d.of,d.ok=hf,.031
    d.add(front,F.wrap(0,z0),W_.CAR); d.add('bag_back',K.wrap(0,z0+.012,kx=1.06 if heavy else 1,kz=1.06 if heavy else 1),W_.CAR)
    # cummerbund: from under the front bag round the side to the back one
    xe=.128 if not heavy else .142; lv=[]
    for z in (1.16,1.23,1.30):
        p=slice_out(d.tr,z,(0,.03)); e=[(sx*x,F.base(np.array([x]),z)[0,1]+.010) for sx in (-1,1) for x in (xe-.02,xe)]+[(sx*x,K.base(np.array([x]),z)[0,1]-.006) for sx in (-1,1) for x in (.10,.120)]; lv.append((z,np.vstack([p[np.abs(p[:,1]-.03)<.09],e])))
    d.C=Loop(lv,.0025); C=d.C; q=lambda y,x:C.S[np.argmin(np.hypot(C.base(C.S,1.23)[:,0]-x,C.base(C.S,1.23)[:,1]-y))]; a=q(F.base(np.array([xe]),1.2)[0,1],xe-.012); b=q(K.base(np.array([.12]),1.2)[0,1],.112); d.sa,d.sb=a,b; k=(b-a)/.30
    d.add('cummerbund',C.wrap((a+b)/2,z0+.012,kx=k),w_side); d.add('cummerbund',C.wrap(-(a+b)/2,z0+.012,kx=k),w_side,mirror=True)
    # shoulder straps
    zt=z0+(.335 if not heavy else .385); x0=.083 if not heavy else .096
    d.O=Over(d.tr,x0,(F.base(np.array([x0]),1.4)[0,1]+hf*.85,zt-.060),(K.base(np.array([x0]),1.4)[0,1]-.028,z0+.012+(.335 if not heavy else .355)-.050),off=.004)
    for sx in (1,-1): d.add('shoulder',d.O.wrap(.0,kz=d.O.len/.312,side=sx),w_strap,mirror=False) if sx==1 else d.add('shoulder',lambda V,f=d.O.wrap(.0,kz=d.O.len/.312):f(V*[-1,1,1])*[-1,1,1],w_strap)
    return d
def left(f): return lambda V:f(V*[-1,1,1])*[-1,1,1]
def drag(d,z=1.475):
    K=d.K; x=np.linspace(-.05,.05,11); p,t,n=K.frame(x,np.full(11,z)); up=.030*np.sin(np.linspace(0,np.pi,11))**.7; d.strip('web25',p+n*(d.ok+.002+up*.55)[:,None]+np.array([0,0,1])*up[:,None]*.6,n,.022,.004,W_.CAR,bottom=True)
def belt(d,pouches):
    d.group='belt'; W=d.waist; L=W.len/2
    for sx in (1,-1): d.add('beltpad',W.wrap(sx*L/2,1.084,kx=(L-.004)/.47),d.leg_w,mirror=sx<0)
    d.add('beltbuckle',W.seat(0,1.110,.0085),rigid(d.leg_w))
    for p in pouches: p(d)
def onbelt(part,S,z=1.055,off=.009,drop=0.,w=None,**k): return lambda d:d.add(part,(d.hip if drop else d.waist).seat(S,z,off,drop=drop,**k),(lambda V:rigid(d.leg_w)(V+[0,0,1.105-V[:,2].mean()])) if w is None else rigid(w))
def holster(z=.785,S=None):
    def f(d):
        H=d.hip; x=.0; tr=d.leg
        T=d.thigh[1]; s0=T.S[np.argmin(np.hypot(T.base(T.S,.80)[:,0]-.235,T.base(T.S,.80)[:,1]-.030))]; pb=T.base(s0,.80).ravel(); top=hit(tr,(.6,pb[1],z+.20),(-1,0,0)); pt=np.array([.6-top,pb[1],z+.20]); low=hit(tr,(.6,pb[1],z+.02),(-1,0,0)); pl=np.array([.6-low,pb[1],z+.02]); mid=.6-hit(tr,(.6,pb[1],z+.11),(-1,0,0)); push=max(0,mid-(pt[0]+pl[0])/2); u=unit(pt-pl); n=unit(np.cross(np.array([0,-1.,0]),u)); n=n if n[0]>0 else -n; R=np.stack([np.cross(n,u),n,u],1); o=pl+n*(push+.007)-u*.02; g=lambda V:V@R.T+o; w={'thigh_r':.82,'pelvis':.18}; q=d.add('holster',g,w)
        # leg straps and hanger
        for zz,ph in ((z+.040,0.),(z+.082,.13)):
            S=np.linspace(0,T.len,27); a=T.base(s0+S,min(zz,.846)); a[:,2]=zz-.010*np.sin(S/T.len*np.pi)**2; p,t,nn=T.frame(s0+S,zz); e=np.exp(-(np.minimum(S,T.len-S)/.045)**2); a=a+nn*(.006*e)[:,None]; d.strip('web38',a,nn,.030,.0030,d.leg_w,phase=ph)
            i=5; tt=unit(a[i+1]-a[i-1]); m=nn[i]; Rb=np.stack([tt,m,np.cross(tt,m)],1); d.add('buckle',lambda V,Rb=Rb,c=a[i]+nn[i]*.003:V*.82@Rb.T+c,rigid(d.leg_w))
        top_=g(np.array([[0,.008,.222]]))[0]; b=d.waist.base(d.waist.S[np.argmin(np.abs(d.waist.base(d.waist.S,1.1)-[pb[0],pb[1],1.1]).sum(1))],1.10).ravel(); P=curve([top_-u*.030,top_+n*.001,(top_+b)/2+np.array([.016,0,0]),b+np.array([.012,0,-.012]),b+np.array([.011,0,.022])],9); N=np.tile([1.,0,.05],(10,1)); d.strip('web38',P,N,.046,.0032,lambda V:W_.mix(d.leg_w(V),W_.const(len(V),w),ss(1.10,top_[2],V[:,2])),bottom=True,phase=.05)
    return f
def aerial(d,base,W,L=.30,lean=(-.10,-.25),part='cable',r=.0042):
    b=np.asarray(base,float); P=[b,b+[0,0,.03],b+[lean[0]*L*.4,lean[1]*L*.4,L*.55],b+[lean[0]*L*1.2,lean[1]*L*1.2,L]]; d.wire(part,P,r,W,n=5,seg=7)
def dress(D,B,name):
    if name=='leader':
        d=Dress(D,B,'trousers_pads'); carrier(d); F,K,O,C=d.F,d.K,d.O,d.C; o=d.of+.001; car=W_.CAR
        for i,s in enumerate((-.086,.0,.086)): d.add('magpouch',F.seat(s,1.150,o,ry=(1.5,-1,.8)[i],rz=(0,1.5,-1)[i]),car)
        d.add('admin',F.seat(.004,1.362,o,rx=-1),car); drag(d)
        d.add('utility',C.seat(d.sa+.085,1.158,.010,rz=0),rigid(w_side)); r=C.seat(-(d.sa+.070),1.150,.011); d.add('radio',r,rigid(w_side)); aerial(d,r(np.array([[.021,.020,.175]]))[0],rigid(w_side)(np.array([[-.17,.05,1.3]])) and W_.CAR,L=.115,lean=(-.12,-.05))
        d.add('utility',K.seat(.062,1.185,d.ok+.001),car,mirror=True); d.add('utility',K.seat(-.062,1.185,d.ok+.001,k=1.0),car); d.lay('marker',K.wrap(0,1.415,d.ok),car)
        g=left(O.seat(.075,.0125)); d.add('ptt',g,car); d.add('chemlight',O.seat(.045,.0165,x=.004,k=.95),car); d.lay('markerlong',left(O.wrap(.0145,kz=.8,t0=O.len*.70)),w_strap)
        a=g(np.array([[0,.008,-.045]]))[0]; b=r(np.array([[.0,.020,.166]]))[0]; d.wire('cable',[a,a+[-.006,.004,-.03],[-.118,.176,1.37],[-.150,.140,1.345],b+[.010,.01,.030],b],.0030,car); c=g(np.array([[0,.008,.035]]))[0]; d.wire('cable',[c,c+[.0,.002,.02],left(O.seat(O.len*.42,.020,x=-.012))(np.zeros((1,3)))[0],[-.060,-.030,1.600],[-.045,-.045,1.585]],.0026,w_strap)
        belt(d,[holster(),onbelt('pistolmags',.150,1.040,k=1.),onbelt('pistolmags',-.115,1.040),onbelt('tourniquet',-.215,1.108,.011,k=.95),onbelt('dump',-.300,.905,.006,drop=.190,w=w_hang(-1)),onbelt('medical',d.waist.len/2,1.035,.012)]); return d.L
    if name=='assault':
        d=Dress(D,B,'trousers_plain'); carrier(d); F,K,O,C=d.F,d.K,d.O,d.C; o=d.of+.001; car=W_.CAR
        for i,s in enumerate((-.086,.0,.086)): d.add('magpouch',F.seat(s,1.150,o,ry=(-1.2,1,-.6)[i]),car)
        d.lay('marker',F.wrap(-.026,1.440,d.of),car); d.add('tourniquet',F.seat(.010,1.385,d.of+.001,rz=0,ry=2),car); drag(d)
        d.add('smoke',C.seat(-(d.sa+.050),1.165,.010),rigid(w_side)); d.add('smoke',C.seat(-(d.sa+.128),1.165,.010),rigid(w_side)); d.add('flappouch',C.seat(d.sa+.085,1.150,.010),rigid(w_side)); r=K.seat(-.092,1.235,d.ok+.001); d.add('radio',r,car); aerial(d,r(np.array([[.021,.020,.175]]))[0],car,L=.27,lean=(-.18,-.12)); d.add('medical',K.seat(.034,1.200,d.ok+.001),car); d.lay('marker',K.wrap(.03,1.405,d.ok),car)
        g=O.seat(.080,.0125); d.add('ptt',g,car); d.add('chemlight',left(O.seat(.050,.0165,x=.010,k=.95)),car); d.add('chemlight',left(O.seat(.046,.0165,x=-.008,k=.95)),car); d.lay('markerlong',left(O.wrap(.0145,kz=.8,t0=O.len*.70)),w_strap)
        b=r(np.array([[.0,.020,.166]]))[0]; c=g(np.array([[0,.008,.035]]))[0]; d.wire('cable',[c,O.seat(O.len*.3,.020,x=.010)(np.zeros((1,3)))[0],O.seat(O.len*.55,.020,x=.004)(np.zeros((1,3)))[0],O.seat(O.len*.85,.022,x=.006)(np.zeros((1,3)))[0],b+[.0,-.004,.035],b],.0030,w_strap); a=g(np.array([[0,.008,-.045]]))[0]; d.wire('cable',[a,a+[.002,.006,-.025],a+[-.022,.012,-.035],a+[-.055,.010,-.010],[.040,.176,1.49],[.038,.120,1.555]],.0026,car)
        belt(d,[holster(),onbelt('pistolmags',-.110,1.040),onbelt('utility',-.235,1.000,.011,drop=.12),onbelt('dump',-.325,.925,.006,drop=.172,w=w_hang(-1),k=.9),onbelt('utility',.335,.985,.011,drop=.125)]); return d.L
    if name=='heavy':
        d=Dress(D,B,'trousers_pads'); carrier(d,1.135,True,'bag_heavy'); F,K,O,C=d.F,d.K,d.O,d.C; o=d.of+.001; car=W_.CAR
        d.add('flappouch',F.seat(-.108,1.128,o),car); d.add('flappouch',F.seat(.000,1.126,o),car,mirror=True); d.add('flappouch',F.seat(.108,1.128,o),car); d.add('admin',F.seat(-.030,1.330,o),car); d.add('tourniquet',F.seat(.093,1.375,o,ry=88,k=.95),car); d.lay('marker',F.wrap(-.02,1.478,d.of),car); drag(d,1.485)
        for sx in (1,-1):
            f=C.wrap(d.sa+.125,1.135,.010); d.add('sideplate',f if sx>0 else left(f),w_side)
        d.add('radio',left(C.seat(d.sa+.040,1.150,.012)),rigid(w_side)); r=left(C.seat(d.sa+.040,1.150,.012)); aerial(d,r(np.array([[.021,.020,.175]]))[0],car,L=.115,lean=(-.12,-.05)); d.add('smoke',C.seat(d.sa+.035,1.165,.012),rigid(w_side))
        d.add('flappouch',K.seat(-.070,1.170,d.ok+.001),car); d.add('flappouch',K.seat(.070,1.170,d.ok+.001),car,mirror=True); d.lay('marker',K.wrap(0,1.425,d.ok,kx=1.1,kz=1.1),car)
        # collar: stands round the neck, open in front
        tr=d.tr; ce=np.array([0,.018]); hd=B['collar_guard'] if 'collar_guard' in B else None
        def col(V):
            a=V[:,0]/.230*math.radians(138); t=V[:,2]/.078; ra=.106+.008*t-.012*t*ss(0,1,1-np.abs(a)/2.4); rb=.100+.010*t; back=np.stack([np.sin(a),-np.cos(a)],1); P=np.c_[ce+back*np.stack([ra,rb],1)*[1,1],np.zeros(len(a))]; z=[]
            for x,y in ce+back*[.108,.102]: h=hit(tr,(x,y,1.9),(0,0,-1)); z.append(1.9-h if h<1 else np.nan)
            z=np.array(z); A=np.argsort(a); z=np.interp(a,a[A][~np.isnan(z[A])],z[A][~np.isnan(z[A])]); k=np.abs(a)/math.radians(138); z=np.clip(z,1.522,1.60)-.010; top=1.648-.050*k**1.6; P[:,2]=z+(top-z)*V[:,2]/.078; P[:,:2]+=back*V[:,1:2]*[1,1]; return P*[1,1,1]
        d.add('collar',lambda V:col(V*[1,1,1])*[-1,1,1] if False else col(V),{'spine_03':.75,'neck_01':.25}); th=F.wrap(0,1.500,.012,kz=.62,kx=.9); d.add('throat',lambda V:th(V)+np.outer(ss(0,.105,V[:,2]),[0,-.028,0]),{'spine_03':.85,'neck_01':.15})
        # shoulder caps
        for sx in (1,-1):
            a0,a1=np.array([.211,.022,1.497]),np.array([.389,.022,1.294]); ax=unit(a1-a0); n0=unit(np.array([-ax[2],0,ax[0]])); Y=np.array([0,1.,0]); tr2=d.sleeve; ts=np.linspace(-.035,.17,9); ph=np.radians(np.linspace(-80,80,13)); G=np.array([[(lambda h:.3-h if h<.3 else np.nan)(hit(tr2,a0+ax*t+(n0*math.cos(p)+Y*math.sin(p))*.3,-(n0*math.cos(p)+Y*math.sin(p)))) for p in ph] for t in ts]); G=np.where(np.isnan(G)|(G>.115),np.nanmedian(G),G); G=np.maximum(G,.058); G=np.maximum(G,gaussian_filter(G,[1.5,2],mode='nearest')); G=gaussian_filter(G,[1,1.5],mode='nearest')
            def cap(V,sx=sx):
                t=-.052+(.205-V[:,2])*.93; R0=.080; p=-V[:,0]/R0*.92; r=map_coordinates(G,[np.interp(t,ts,np.arange(9)),np.interp(p,ph,np.arange(13))],order=1,mode='nearest')+.003+V[:,1]+.006*ss(.09,.17,t); q=a0+np.outer(t,ax)+(np.outer(np.cos(p),n0)+np.outer(np.sin(p),Y))*r[:,None]; return q
            wd=lambda V,k='r' if sx>0 else 'l':W_.mix(W_.const(len(V),{'upperarm_'+k:.72,'clavicle_'+k:.28}),W_.const(len(V),{'clavicle_'+k:.7,'spine_03':.3}),ss(1.50,1.57,V[:,2])*.6)
            d.add('deltoid',cap if sx>0 else left(cap),wd)
            s1=O.seat(O.len*.45,.012)(np.zeros((1,3)))[0]; s2=cap(np.array([[0,.012,.185]]))[0]; mids=[(lambda q:[q[0],q[1],1.9-hit(d.sleeve,(q[0],q[1],1.9),(0,0,-1))+.006])(s1+(s2-s1)*k) for k in (.3,.55,.8)]; P=curve([s1,*mids,s2],5)*[sx,1,1]; d.strip('web38',P,np.tile([sx*.35,0,1.],(6,1)),.036,.003,lambda V,k='r' if sx>0 else 'l':W_.const(len(V),{'clavicle_'+k:.6,'spine_03':.4}))
        d.add('ptt',left(O.seat(.070,.0125)),car); g=left(O.seat(.070,.0125)); a=g(np.array([[0,.008,-.045]]))[0]; b=r(np.array([[.0,.020,.166]]))[0]; d.wire('cable',[a,a+[-.010,.008,-.03],[-.150,.165,1.39],[-.165,.120,1.36],b+[-.004,.01,.025],b],.0030,car); d.lay('markerlong',left(O.wrap(.0145,kz=.8,t0=O.len*.79)),w_strap)
        gr=Plate(.1880,2.6); 
        gw=follow(B,'trousers_pads',.05,80)
        def wg(V): X=V.copy(); X[:,2]=np.minimum(X[:,2],1.09); return W_.mix(W_.const(len(V),{'spine_02':.5,'spine_01':.5}),gw(X),ss(1.16,1.08,V[:,2]))
        d.group='belt'; d.add('groin',lambda V:gr.wrap(0,.935)(V)+np.outer(ss(1.02,1.15,V[:,2]+.935),[0,-.006,0]),wg)
        belt(d,[holster(),onbelt('flappouch',-.200,.985,.011,drop=.125),onbelt('flappouch',-.315,.985,.011,drop=.125),onbelt('medical',d.waist.len/2-.05,1.030,.012),onbelt('smoke',.285,1.035,.011),onbelt('pistolmags',.150,1.036)]); return d.L
    if name=='scout':
        d=Dress(D,B,'trousers_plain'); car=W_.CAR; tr=d.tr; lv=[(z,slice_out(tr,z,(0,.03))) for z in (1.16,1.23,1.30)]; C=d.C=Loop(lv,.004); W=w_side
        d.add('rigpanel',C.wrap(0,1.170,kx=1.),W)
        for i,s in enumerate((-.129,-.043,.043,.129)): d.add('magpouch',C.seat(s,1.166,.012,ry=(1,-1.4,1,-.7)[i]),rigid(W))
        d.add('smoke',C.seat(-.212,1.176,.011),rigid(W)); d.add('pistolmags',C.seat(.212,1.176,.011,k=1.),rigid(W))
        # back strap
        S=np.linspace(.195,C.len-.195,21); p,t,n=C.frame(S,1.235); d.strip('web38',p+n*.002,n,.036,.0028,W)
        O=d.O=Over(tr,.088,(.158,1.315),(-.108,1.30),off=.005); K=Plate(-.112,1.1,-1,lean=.03)
        for sx in (1,-1): f=O.wrap(.0,kz=O.len*.80/.312,t0=O.len*.13); d.add('shoulder',f if sx>0 else left(f),w_strap); T=np.linspace(0,O.len*.16,5); P,ww,n,_=O.frame(T); d.strip('web25',(P+n*.004)*[sx,1,1],n*[sx,1,1],.025,.0028,car); T=np.linspace(O.len*.90,O.len,4); P,ww,n,_=O.frame(T); d.strip('web25',(P+n*.004)*[sx,1,1],n*[sx,1,1],.025,.0028,car); f=O.seat(O.len*.10,.0055,rz=90,k=.8); d.add('buckle',f if sx>0 else left(f),car)
        P=np.array([[x,.1745-1.2*x*x,1.415] for x in np.linspace(-.075,.075,9)]); d.strip('web25',P,np.tile([0,1.,.1],(9,1)),.022,.0026,car); d.add('buckle',lambda V:V*.75+[.012,.176,1.415],car)
        # pack
        d.group='pack'; w={'spine_03':.75,'spine_02':.25}; pk=K.seat(0,1.150,.004,rx=1.5); d.add('pack',pk,w); d.add('packpocket',lambda V:pk(V*[1,1,1]+[0,.114,.030]),w); r=lambda V:pk(np.stack([.128+V[:,1]*.92,.052-V[:,0],V[:,2]+.055],1)); 
        d.add('radio',r,w); aerial(d,r(np.array([[.021,.020,.175]]))[0],w,L=.42,lean=(-.05,-.22)); d.add('tourniquet',lambda V:pk(np.stack([-.128-V[:,1]*.9,.055+V[:,2],V[:,0]+.17],1)),w); d.add('marker',lambda V:pk(V*[1,1,1]+[0,.123,.355]) ,w) if False else None
        d.add('utility',lambda V:pk(np.stack([-V[:,1]-.122,.055+V[:,0]*.85,V[:,2]*.9+.010],1)) if False else pk(V*[.9,.8,.6]+[0,.100,.225]),w)
        d.group='vest'; d.add('ptt',left(O.seat(O.len*.235,.0145)),car); g=left(O.seat(O.len*.235,.0145)); a=g(np.array([[0,.008,.035]]))[0]; b=r(np.array([[0,.020,.166]]))[0]; d.wire('cable',[a]+[left(O.seat(O.len*k,.021,x=.008))(np.zeros((1,3)))[0] for k in (.38,.55,.72)]+[[-.060,-.160,1.545],[.03,-.20,1.550],b+[.0,-.0,.03],b],.0030,car); a=g(np.array([[0,.008,-.045]]))[0]; d.wire('cable',[a,a+[.004,.004,-.02],a+[.03,.004,-.025],[-.040,.165,1.46],[-.045,.125,1.545]],.0026,car); d.add('chemlight',O.seat(O.len*.20,.0165,x=.004,k=.95),car); d.lay('markerlong',left(O.wrap(.0145,kz=.8,t0=O.len*.55)),w_strap); d.add('marker',C.seat(0,1.17,.02),car) if False else None
        belt(d,[holster(),onbelt('medical',-.235,.992,.012,drop=.115),onbelt('utility',.335,.985,.011,drop=.125)]); return d.L
