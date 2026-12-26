"""headset, night vision, cap, full helmet, goggles, glasses, radio, push-to-talk, glove guards, watch"""
from parts import *
import parts
BD=dict(np.load(HERE+'/body.npz')); bone=lambda n:BD['b_'+n][:3,3]
def cast(ob,O,D):
    """outermost hit distance from O along unit D on a body part (rays from outside: O + D*far looking back)"""
    V,F=BD['V_'+ob],BD['F_'+ob]; a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; e1,e2=b-a,c-a; O=np.atleast_2d(O); D=np.broadcast_to(np.atleast_2d(D),O.shape); r=np.full(len(O),np.nan)
    for i,(o,d) in enumerate(zip(O,D)):
        p=np.cross(d,e2); det=(e1*p).sum(1); k=np.abs(det)>1e-14; inv=np.where(k,1/np.where(k,det,1),0); t=o-a; u=(t*p).sum(1)*inv; q=np.cross(t,e1); v=(q@d)*inv; w=(e2*q).sum(1)*inv; h=k&(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0002)
        if h.any(): r[i]=w[h].max()
    return r
# ---- headset ---------------------------------------------------------------------------------------------
EC=A(.080,.050,1.728); side=lambda m,h=0:m.map(lambda V:EC+np.column_stack([V[:,2]+h-.10*0*V[:,1],V[:,0]-.0*V[:,2],V[:,1]]))   # local x forward, y up, z out
def egg(w,h,n,p=2.5,k=.10):
    a=np.arange(n)*2*math.pi/n; c,s=np.cos(a),np.sin(a); r=(np.abs(c/w)**p+np.abs(s/h)**p)**(-1/p); return np.stack([r*c*(1-k*s),r*s],1)
@piece('headset','cushion',.8,.003,(MX,))
def f(q):
    n=90 if q else 16; O=egg(.0345,.046,n); a=np.linspace(-math.pi*.5,math.pi*.5,14); L=[(-.0065*0+.0075*(1-math.cos(x)),.0085+.0085*math.sin(x)) for x in a] if q else [(.0035,.0005),(0,.006),(0,.013),(.004,.0170)]
    m=puck(O,L,0,'leather',bottom=False)
    if q: m=m.map(lambda V:V+np.column_stack([0*V[:,0],0*V[:,0],.0005*np.sin(np.arctan2(V[:,1],V[:,0])*46)*(np.hypot(V[:,0],V[:,1])>.02)+.0008*fbm(V*90,2,4)]))
    return side(m)
@piece('headset','cup',1.3,.004,(MX,))
def f(q):
    n=160 if q else 18; O=egg(.0335,.0445,n,2.8); o=[]
    L=[(.0025,.0150),(.0008,.0158),(0,.0170),(0,.0260),(.0006,.0268),(.0006,.0274),(0,.0282),(0,.0325),(.0008,.0350),(.0032,.0378),(.0070,.0398),(.0095,.0404),(.0100,.0398),(.0106,.0394),(.0118,.0394),(.0123,.0398)] if q else [(.0012,.0150),(0,.0175),(0,.0325),(.0030,.0378),(.0095,.0402)]
    o=[puck(O,L,14 if q else 0,'polymer')]
    if q:
        o+=[puck(rpoly([(-.0135,-.020),(.0135,-.020),(.0165,.000),(.0120,.021),(-.0120,.021),(-.0165,.000)],.004,7,8),bev(.0422,.0011,1,.039),6,'polymer')]
        o+=[puck(rrect(.0175,.0032,.0014,5,4),[(0,.0418),(.0003,.0426),(.0008,.0429)],1,'rubber').move(0,y,0) for y in (-.0125,-.0075,-.0025)]
        o+=[puck(rrect(.0105,.0060,.0012,5,3),bev(.0432,.0005,1,.041),1,'accent').move(0,.0135,0)]
        for x,y in ((-.0215,.024),(.0215,.024),(-.0215,-.026),(.0215,-.026)): o+=[ring(circ(.0036,32),circ(.0027,32),.0392,.0003,1,'polymer',.035).move(x*.86,y,0),hexscrew(.0026,.0012).move(x*.86,y,.0375)]
    # rubber buttons at the back edge, microphone port in front, battery cap below
    b=lambda w,h,z0,z1,y,s:puck(rrect(w,h,min(w,h)*.42,6 if q else 1,3 if q else 1),bev(z1,.0010,q,z0),2 if q else 0,'rubber' if s<0 else 'polymer').frame((0,0,0),(0,0,1),(0,1,0),(-1,0,0)).move(0,y,0)
    if q:
        for y in (-.012,.004): o+=[b(.0095,.0125,.028,.0362,y,-1).move(0,0,.0245)]
        g=puck(rrect(.011,.020,.004,6,3),bev(.0358,.0010,1,.028),2,'polymer').frame((0,0,0),(0,0,-1),(0,1,0),(1,0,0)).move(0,.013,.0245); o+=[g]+[puck(rrect(.0075,.0014,.0006,4,2),bev(.0366,.0003,1,.035),0,'rubber').frame((0,0,0),(0,0,-1),(0,1,0),(1,0,0)).move(0,.013+y,.0245) for y in (-.0055,-.0022,.0011,.0044)]
    o+=[rlathe([(.0082,-.005),(.0082,.0045),(.0070,.0060)],8,q,.0007,mat='polymer',o=(.010,-.0415,.0250),ax=(.25,-1,0),cap=(0,1))]
    return side(total(o))
@piece('headset_arm','arm',1.,.003,(MX,))
def f(q):
    """arm from the helmet rail to the ear cup, pivot disc"""
    D=HCUT; o=[]; P=spline([(.1265,.052,1.8215),(.1325,.052,1.806),(.1340,.051,1.780),(.1285,.050,1.752),(.1245,.050,1.738)],60 if q else 6); N=np.tile(A(1,0,.12),(len(P),1)); w=.0165; o+=[ribbon(P,N,w,.0042,q,'metal')]
    if q: o+=[ring(rrect(.0085,.034,.003,6,8),rrect(.0055,.031,.0022,6,8),.0009,.0003,1,'metal').map(lambda V:np.stack([np.interp(V[:,1],np.linspace(-.03,.03,60)[::1],P[::-1,i]) for i in range(3)],1)+np.column_stack([V[:,2]+.0021,V[:,0],0*V[:,0]]))]
    X,Y,Z=(0,1,0),(0,0,1),(1,0,0)
    o+=[puck(rrect(.030,.022,.004,6 if q else 2,6 if q else 1),bev(.0088,.0016,q,-.002),4 if q else 0,'polymer').frame((.1225,.052,1.8215),X,Y,Z),rlathe([(.0125,0),(.0125,.0045),(.0105,.0062),(.0045,.0062)],10,q,.0007,mat='polymer',o=(.1215,.050,1.738),ax=(1,0,0),cap=(0,1))]
    if q: o+=[hexscrew(.0042,.0018).frame((.1277,.050,1.738),X,Y,Z)]+[hexscrew(.0030,.0014).frame((.1313,.052+x,1.8215),X,Y,Z) for x in (-.0095,.0095)]
    return total(o).move(-.002,0,0)
def earpath(z):return A(.112,.05,z)
@piece('headset_boom','boom',1.2,.003)
def f(q):
    o=[]; P=spline([(-.112,.083,1.708),(-.107,.108,1.692),(-.089,.146,1.668),(-.061,.175,1.655),(-.037,.187,1.655)],260 if q else 11); k=1+.10*np.sign(np.sin(np.linspace(0,1,len(P))*2*math.pi*42)) if q else 1.05*np.ones(len(P)); o+=[sweep(P,circ(.0028,16 if q else 5),size=k*(1-.12*np.linspace(0,1,len(P))),mat='rubber')]
    d=nz(P[-1]-P[-3]); r=[(.0010,-.0155),(.0050,-.0138),(.0078,-.0085),(.0088,0),(.0078,.0085),(.0050,.0138),(.0010,.0155)]; e=P[-1]+d*.013
    m=lathe([(float(np.interp(h,[a[1] for a in r],[a[0] for a in r])),h) for h in np.linspace(-.0155,.0155,40)] if q else r,48 if q else 8,'foam',e,d); 
    if q: c=e; m=m.map(lambda V:V+nz(V-c)*(.0007*fbm(V*420,2,8))[:,None]); o+=[rlathe([(.0046,-.006),(.0060,-.0045),(.0060,.003)],24,1,.0006,mat='polymer',o=e-d*.0125,ax=d)]
    o+=[m,rlathe([(.0050,-.013),(.0068,-.009),(.0068,.006),(.0050,.010)],8,q,.001,mat='polymer',o=P[0],ax=nz(P[4]-P[0]))]
    if q: o+=[rlathe([(.0052,-.003),(.0052,.003)],32,1,.0006,mat='accent',o=P[60],ax=nz(P[64]-P[56]),cap=(0,0))]
    return total(o)
def neckskin(V):
    z=V[:,2]; h=sm(z,1.60,1.68); s=1-sm(z,1.52,1.60); n=np.clip(1-h-s,0,1); return dict(head=h,neck_01=n,spine_03=s)
@piece('headset_cable','cable',.8,.003,bone=neckskin)
def f(q):
    P=spline([(-.108,.040,1.690),(-.112,.044,1.655),(-.116,.066,1.612),(-.112,.115,1.582),(-.102,.165,1.545),(-.092,.196,1.495),(-.086,.206,1.452)],140 if q else 15); o=[sweep(P,circ(.0021,14 if q else 4),mat='cord')]
    if q: o+=[rlathe([(.0032,-.006),(.0040,0),(.0030,.009)],24,1,.0006,mat='rubber',o=P[0],ax=nz(P[3]-P[0])),rlathe([(.0032,-.008),(.0040,0),(.0030,.004)],24,1,.0006,mat='rubber',o=P[-1],ax=nz(P[-1]-P[-4]))]
    return total(o)
# ---- night vision, folded up ---------------------------------------------------------------------------------
NA=nz(A(0,-.30,1)); HG=HCUT.on(SP)(A(0,.013,.0245)[None])[0]; NO=A(0,.2165,1.845); nvg=lambda m:m.frame(NO,(-1,0,0),np.cross(NA,(-1.,0,0)),NA)      # local z = along the tubes upwards, y = away from the helmet
def tubeprof(q):
    k=lambda r,z0,z1:[(r,z0),(r,z1)]
    return [(.0135,.0035),(.0150,.0),(.0178,.0004)]+k(.0186,.003,.0125)+[(.0162,.0150)]+k(.0162,.0165,.0295)+k(.0186,.0305,.0405)+k(.0170,.0420,.0770)+k(.0206,.0785,.0955)+[(.0198,.0980)]+k(.0198,.0990,.1060)+[(.0172,.1062),(.0168,.0995)]
@piece('nvg','tube',1.25,.003,((-.068,0,0),))
def f(q):
    o=[]; pr=tubeprof(q); L=[(.0140,.0030),(.0178,.0002),(.0186,.0125),(.0162,.0150),(.0162,.0300),(.0186,.0305),(.0186,.0405),(.0170,.0420),(.0170,.0770),(.0206,.0785),(.0206,.0955),(.0198,.0985),(.0198,.1060),(.0174,.1060),(.0168,.0985)]
    m=rlathe(pr if q else L,14,q,.0007,mat='polymer',cap=(0,0),uv=not q); 
    if q:
        def kn(V):
            r=np.hypot(V[:,0],V[:,1]); a=np.arctan2(V[:,1],V[:,0]); z=V[:,2]; w=((z>.0795)&(z<.0945))*sm(np.cos(a*30),-.1,.3)*.0011+((z>.0315)&(z<.0395))*sm(np.cos(a*24),-.1,.3)*.0009; return np.column_stack([V[:,:2]*(1-w/np.maximum(r,1e-6))[:,None],z])
        pr2=[p for p in rlathe.__defaults__ or ()]; m=m.map(kn)
    o+=[m,lathe([(.0168,.0988),(.0120,.1002),(.0060,.1010)],40 if q else 14,'glass',cap=(0,1)),lathe([(.0060,.0030),(.0140,.0032)],40 if q else 14,'glass',cap=(1,0))]
    m=puck(rrect(.017,.030,.003,6 if q else 1,4 if q else 1),bev(.0225,.0022,q,.010),4 if q else 0,'polymer').frame((0,0,.0595),(0,-0.0,1),(1,0,0),(0,1,0)); m=puck(rrect(.013,.030,.003,6 if q else 1,4 if q else 1),bev(.0212,.0022,q,.010),4 if q else 0,'polymer').frame((0,0,.0595),(-1,0,0),(0,0,1),(0,1,0)); o+=[m]
    if q: o+=[hexscrew(.0026,.0012).frame((0,.0212,.0595+z),(-1,0,0),(0,0,1),(0,1,0)) for z in (-.010,.010)]
    return nvg(total(o).move(-.034,0,0))
@piece('nvg','bridge',1.2,.003)
def f(q):
    k=(6,6) if q else (2,1); B=lambda w,h,z0,z1,o,x,y,z,r=.003,b=.0016,m='polymer':puck(rrect(w,h,r,*k),bev(z1,b,q,z0),4 if q else 0,m).frame(o,x,y,z)
    o=[B(.040,.026,-.010,.0125,(0,0,.058),(-1,0,0),(0,0,1),(0,1,0))]
    for s in (1,-1): o+=[rlathe([(.0098,-.0145),(.0098,.0145)],8,q,.0012,mat='polymer',o=(s*.0185,-.004,.058),ax=(0,0,1))]
    o+=[B(.022,.020,.0,.0170,(0,-.004,.060),(1,0,0),(0,0,1),(0,-1,0),.002,.0012,'metal')]
    if q: o+=[ring(circ(.0062,40),circ(.0050,40),.0142,.0004,1,'polymer',.012).frame((0,0,.063),(-1,0,0),(0,0,1),(0,1,0)),puck(circ(.0048,40),bev(.0138,.0006,1,.012),2,'accent').frame((0,0,.063),(-1,0,0),(0,0,1),(0,1,0))]+[B(.016,.0016,.012,.0132,(0,0,.050+y),(-1,0,0),(0,0,1),(0,1,0),.0006,.0003) for y in (0,.0032)]
    m=nvg(total(o)); D=HCUT
    p=total([puck(rrect(.0225,.026,.003,*k),bev(.0165,.0016,q,.0015),3 if q else 0,'metal'),puck(rrect(.030,.0135,.003,*k),bev(.0215,.0020,q,.004),3 if q else 0,'metal').move(0,.011,0)]).map(D.on(SP)); m=m+p
    m=m+rlathe([(.0062,-.021),(.0062,.021)],8,q,.0009,mat='metal',o=HG,ax=(1,0,0))
    if q:
        for s in (1,-1): m=m+rlathe([(.0078,.019),(.0078,.0225),(.0060,.0235)],32,1,.0006,mat='steel',o=HG,ax=(s,0,0),cap=(0,1))
        m=m+total([puck(rrect(.010,.012,.002,6,4),bev(.0182,.0008,1,.015),2,'rubber').move(0,-.005,0)]).map(D.on(SP))
    # arm between hinge and bridge
    a,b=HG,NO+NA*.056+A(0,-.012,0); P=np.linspace(a,b,20 if q else 2); s=rrect(.0095,.020,.002,5 if q else 1,4 if q else 1) if q else A((-.0048,-.010),(.0048,-.010),(.0048,.010),(-.0048,.010)); return m+sweep(P,s,np.tile(A(0,1.,.1),(len(P),1)),mat='metal')
# ---- cap --------------------------------------------------------------------------------------------------------
CAP=Dome(.0905,.1205,.1095,.1085,.17,[(0,1.794),(35,1.789),(65,1.778),(90,1.771),(115,1.757),(145,1.738),(180,1.732)],p=2.2)
def capdisp(P,az,N):
    a=(az+30)%60-30; r=np.hypot(P[...,0],P[...,1]-.055); x=np.radians(a)*r; s=-.0009*np.exp(-(x/.0011)**2)+.0006*np.exp(-((np.abs(x)-.0032)/.0020)**2); z=P[...,2]; back=sm(np.cos(np.radians(az)),.3,-.4); q=np.stack([P[...,0]*24,P[...,1]*24,z*30],-1); lo=sm(z,1.865,1.80)
    return s+(.0022*fbm(q,3,11)+.0014*np.sin(z*520+4*noise(q*.5,3))*sm(noise(q*.7,6),0,.6))*(.35+.65*back)*(.3+.7*lo)+.0012*sm(z,1.803,1.800)*sm(P[...,1],0,.03)*0
@piece('cap','crown',1.1,.005)
def f(q):
    if not q: return CAP.mesh(36,8,None,'cloth',ease=.9,el0=80,off=.0004)
    D=CAP; o=[D.mesh(480,170,capdisp,'cloth',el0=89,ease=.95)]
    for k in range(6):
        az=np.full(120,k*60.); el=np.linspace(86,D.rimel(A(k*60.),.004)[0],120)
        for s in (-1,1):
            d=D.dir(az,el); P=D.pt(d); N=D.nrm(d); X=np.cross(N,np.gradient(P,axis=0)); P=P+nz(X)*s*.0032; o+=[stitch(P+N*(.0002+capdisp(P,az,N))[:,None],N,.0032,.0008,'cloth',.0005)]
        e=D.dir(k*60.+30,56); p=D.pt(e); o+=[ring(circ(.0036,32),circ(.0018,32),.0014,.0006,1,'cloth',-.001).map(D.on(p,up=(0,1,.3) if k in(0,5) else (0,0,1)))]
    o+=[lathe([(.0072,-.001),(.0070,.0018),(.0050,.0038),(.0022,.0047)],32,'cloth',D.pt(A(0,0,1.)),(0,0,1))]
    pp=(0,.17,1.826); o+=[puck(rrect(.078,.046,.004,6,12),bev(.0018,.0008,1),8,'loop').map(D.on(pp))]
    s=rrect(.073,.041,.003,8,20); P=D.on(pp)(np.column_stack([s,np.full(len(s),.0018)])); N=D.nrm(P-D.C); o+=[stitch(P,N,.0032,.0008,'cloth',.0004)]
    az=np.linspace(152,208,80)                                                  # opening behind with strap
    a=np.linspace(0,math.pi,40); O=np.vstack([np.column_stack([.031*np.cos(a),.032*np.sin(a)])]); O=rpoly(O[::4],.002,4,3); o+=[puck(O,bev(.0016,.0006,1),8,'cloth').map(D.on((0,-.06,1.7575))),puck(inset(O,.0045),[(0,.0014),(0,.0018)],6,'liner').map(D.on((0,-.06,1.7575)))]
    o+=[puck(rrect(.082,.017,.002,5,14),bev(.0032,.0008,1),2,'webbing').map(D.on((0,-.06,1.757))),puck(rrect(.030,.0165,.002,5,8),bev(.0050,.0010,1),2,'webbing').map(D.on((.018,-.06,1.757)))]
    return total(o)
@piece('cap','band',.5,.003)
def f(q): return rimpiece(CAP,q,36,t=.005,w=.0022,mat='cloth',hang=.0006)
@piece('cap','brim',1.1,.003)
def f(q):
    nu,nv=(200,60) if q else (15,3); t=np.linspace(-1,1,nu); az=t*63; I=CAP.pt(CAP.dir(az,CAP.rimel(az,.002)))-CAP.nrm(CAP.dir(az,CAP.rimel(az)))*.002; a=t*math.radians(90); X=.0900*np.sin(a); O=np.column_stack([X,.108+.138*np.cos(a)**.72,1.7885-.0045-.024*(X/.09)**2]); v=np.linspace(0,1,nv); th=.0032; rows=[]
    S=I[:,None]*(1-v[:,None])+O[:,None]*v[:,None]; S[...,2]+=.0065*np.sin(v*math.pi)*(1-.4*np.abs(t[:,None])); d=S.copy()
    if q:
        S[...,2]+=.0005*fbm(S*70,3,31); 
        for k in np.arange(1,8)/8.2: S[...,2]-=.0005*np.exp(-((v-k)/.006)**2)
    o=nz(O-I); o[:,2]=0; e=[S[:,i] for i in range(nv)]+([O+o*th*.5*math.sin(x)*1.+A(0,0,1)*(th*.5*(math.cos(x)-1)) for x in np.linspace(.3,math.pi-.3,8)] if q else [])+[S[:,i]-A(0,0,th) for i in range(nv)][::-1]; G=np.stack(e,1); G[0]=G[0]; m=grid(G,False,mat='cloth')
    if q:
        r=[m]
        for k in np.arange(1,8)/8.2:
            i=k*(nv-1); j=int(i); P=S[4:-4,j]*(1-(i-j))+S[4:-4,j+1]*(i-j); r+=[stitch(P+A(0,0,.0001),np.tile(A(0,0,1.),(len(P),1)),.0034,.0008,'cloth',.0005)]
        m=total(r)
    return m
@piece('headset_band','band',.9,.003)
def f(q):
    """head band over cap or bare head"""
    n=120 if q else 13; P,N=CAP.path([(.100,.050,1.795),(.088,.050,1.835),(.055,.050,1.866),(0,.050,1.878),(-.055,.050,1.866),(-.088,.050,1.835),(-.100,.050,1.795)],n,.0058); w=np.interp(np.abs(np.linspace(-1,1,n)),[0,.75,1],[.034,.032,.022])
    m=sweep(P,lambda i:(rrect(.0068,w[i],.003,5,6) if q else A((-.0032,-w[i]/2),(.0030,-w[i]*.46),(.0030,w[i]*.46),(-.0032,w[i]/2))),N,mat='cloth'); o=[m]
    if q:
        T,X,Y=frames(P,N)
        for s in (1,-1): o+=[stitch(P[8:-8]+Y[8:-8]*(s*w[8:-8]*.37)[:,None]+X[8:-8]*.0034,X[8:-8],.0036,.0009,'cloth',.0005)]
        for i in (30,60,89): R=np.linspace(-.5,.5,30)[:,None]*w[i]*.7; o+=[stitch(P[i]+Y[i]*R+X[i]*.0034,np.tile(X[i],(30,1)),.0036,.0009,'cloth',.0004)]
    return total(o)
@piece('headset_band','fork',.9,.003,(MX,))
def f(q):
    o=[]
    for s in (1,-1): P=spline([(.0985,.050+s*.007,1.802),(.1035,.050+s*.010,1.790),(.1165,.050+s*.021,1.772),(.1175,.050+s*.026,1.748),(.1165,.050+s*.027,1.730)],50 if q else 6); o+=[sweep(P,circ(.0016,12 if q else 4),mat='steel')]
    o+=[puck(rrect(.026,.012,.003,6 if q else 1,4 if q else 1),bev(.0050,.0012,q,-.004),2 if q else 0,'polymer').frame((.1005,.050,1.800),(0,1,0),nz(A(-.45,0,1)),nz(A(1,0,.45)))]
    return total(o)
# ---- full helmet with cloth cover ------------------------------------------------------------------------------------
HF=Dome(.1215,.1415,.133,.122,.20,[(0,1.787),(32,1.785),(50,1.777),(64,1.752),(78,1.717),(92,1.704),(115,1.702),(140,1.711),(180,1.717)])
def fulldisp(P,az,N):
    x=P[...,0]; y=P[...,1]-.055; z=P[...,2]; ax=np.abs(x); seam=lambda u,w=.0022:-.0011*np.exp(-(u/w)**2)+.0006*np.exp(-((np.abs(u)-.0042)/.0025)**2); q=np.stack([x*24,y*20,z*30],-1); lowr=sm(z,1.87,1.77)
    s=seam(ax-.050-.12*np.maximum(0,np.abs(y)-.06))+seam(z-1.800+.10*y)*(ax>.05); band=.0022*sm(np.abs(z-1.8085+.10*y),.0125,.0110)
    return .0008+s*(1-band/.0022)+band+(1-.7*band/.0022)*(.0017*fbm(q,3,13)*(.4+.9*lowr)+.0014*lowr*np.sin(np.radians(az)*46+3*noise(q*.6,5))*sm(noise(q*.8,19),-.1,.5))
@piece('helmet_full','cover',1.,.005)
def f(q):
    D=HF
    if not q: return D.mesh(44,10,lambda P,a,N:0*P[...,0]+.0012,'cloth',ease=.95,el0=80)
    def dsp(P,az,N): return fulldisp(P,az,N)
    m=D.mesh(560,240,dsp,'cloth',el0=89,ease=.97); y=m.V[:,1]-.055; b=np.abs(m.V[:,2]-1.8095+.10*y)<.0118; bf=[all(b[i] for i in f) for f in m.F]; m.M=[ID['webbing'] if k else v for k,v in zip(bf,m.M)]; o=[m]
    for az in np.arange(12,360,24):                                              # stitches that divide the band
        el=[D.rimel(A(float(az)),0)[0]]; g=np.linspace(-20,60,400); d=D.dir(float(az),g); P=D.pt(d); k=np.abs(P[:,2]-1.8085+.10*(P[:,1]-.055))<.0115; P=P[k]; N=D.nrm(d[k]); o+=[stitch(P+N*.0032,N,.0030,.0011,'webbing',.0006)]
    lift=lambda m,p,turn=0:m.move(0,0,.0012).map(D.on(p,turn=turn))
    o+=[lift(puck(rrect(.060,.050,.004,6,12),bev(.0018,.0008,1),8,'loop'),(0,.02,1.89))]+[lift(puck(rrect(.060,.034,.004,6,12),bev(.0018,.0008,1),8,'loop'),(s*.12,.05,1.850)) for s in (1,-1)]+[lift(puck(rrect(.070,.036,.004,6,12),bev(.0018,.0008,1),8,'loop'),(0,-.08,1.855))]
    for s in (1,-1):
        for y_,z_ in ((.12,1.855),(-.02,1.862),(.10,1.765),(-.045,1.755)): o+=[lift(ring(rrect(.028,.0066,.0028,6,4),rrect(.0215,.0020,.0009,6,4),.0014,.0005,1,'webbing'),(s*.11,y_,z_))]
    az=np.arange(420)*360/420; d=D.dir(az,D.rimel(az,.008)); P=D.pt(d); N=D.nrm(d); P=P+N*(fulldisp(P,az,N)+.0002)[:,None]; o+=[stitch(np.vstack([P,P[:1]]),np.vstack([N,N[:1]]),.0042,.001,'cloth',.0005)]
    return total(o)
@piece('helmet_full','rim',.6,.0035)
def f(q): return rimpiece(HF,q,44,t=.012,w=.0036,off=.0012,mat='webbing',hang=.0010)
# ---- goggles, pushed up on the helmet -------------------------------------------------------------------------------------
GP=(0,.2,1.850); GO=[(-.012,-.028),(.012,-.028),(.030,-.040),(.066,-.034),(.084,-.010),(.080,.020),(.050,.035),(-.050,.035),(-.080,.020),(-.084,-.010),(-.066,-.034),(-.030,-.040)]; GR=[.008,.008,.014,.016,.014,.016,.02,.02,.016,.014,.016,.014]
@piece('goggles','frame',1.1,.004)
def f(q):
    k=(7,8) if q else (1,1); O=rpoly(GO,GR,*k) if q else rpoly(GO,GR,2,1); I=inset(O,.0085); D=HF; o=[]
    prof=[(O,.0015,0),(O,0,.004),(O,.0003,.0085),(O,.0022,.0100),(O,.0022,.0112),(O,.0000,.0125),(O,0,.0240),(O,.0012,.0268),(O,.0040,.0282),(I,-.0010,.0276),(I,0,.0268),(I,0,.0200)] if q else [(O,.001,.0),(O,.0,.0095),(O,0,.0245),(O,.0030,.0282),(I,0,.0272),(I,0,.0215)]
    G=np.stack([np.column_stack([inset(o_,i),np.full(len(o_),z)]) for o_,i,z in prof],1); m=grid(G,True,mat='polymer'); r=len(prof)-1; m.M=[ID['foam'] if (i%r)<(3 if q else 1) else ID['polymer'] for i in range(len(m.F))]; o=[m]
    if q:
        for x in np.linspace(-.042,.042,7): o+=[puck(rrect(.0095,.0062,.0014,5,3),bev(.0008,.0003,1,-.0012),1,'foam').frame((x,.0353-.0002*abs(x),.0185),(1,0,0),(0,0,-1),(0,1,0))]
        for s in (1,-1): o+=[puck(rrect(.007,.0032,.001,4,2),bev(.0296,.0006,1,.026),1,'polymer').move(s*.058,-.0335,0),puck(rrect(.007,.0032,.001,4,2),bev(.0296,.0006,1,.026),1,'polymer').move(s*.055,.0300,0)]
    return total(o).map(D.on(GP))
@piece('goggles','lens',1.,.0035)
def f(q):
    O=rpoly(GO,GR,*((7,8) if q else (2,1))); I=inset(O,.0080); m=puck(I,[(0,.0222),(.0004,.0232)] if q else [(0,.0222)],10 if q else 1,'glass',c=(0,-.001)); return m.map(HF.on(GP))
@piece('goggles','strap',.8,.004)
def f(q):
    D=HF; n=150 if q else 21; pts=[(s*x,y,z) for s,x,y,z in ((1,.084,.155,1.850),(1,.112,.105,1.843),(1,.118,.05,1.836),(1,.095,-.03,1.828),(1,.045,-.075,1.822),(1,0,-.085,1.820),(-1,.045,-.075,1.822),(-1,.095,-.03,1.828),(-1,.118,.05,1.836),(-1,.112,.105,1.843),(-1,.084,.155,1.850))]; P,N=D.path(pts,n,.0032)
    if q: P=P+N*(.0010*noise(P*30,2))[:,None]
    m=ribbon(P,N,.034,.0026,q,'webbing'); o=[m]
    if q:
        T,X,Y=frames(P,N)
        for s in (-.0105,-.0035,.0035,.0105): o+=[sweep(P[2:-2]+Y[2:-2]*s+X[2:-2]*.0011,rrect(.0018,.0024,.0007,3,1),X[2:-2],mat='accent' if abs(s)<.005 else 'webbing')]
        for i in (18,131): o+=[ring(rrect(.018,.041,.003,6,6),rrect(.0115,.033,.0016,6,6),.0062,.0010,1,'polymer',0).frame(P[i]-X[i]*.001,-T[i],Y[i],X[i]),puck(rrect(.0032,.036,.001,4,6),bev(.0054,.0008,1),1,'polymer').frame(P[i]-X[i]*.001,-T[i],Y[i],X[i])]
    return total(o)
@piece('goggles','joint',1.,.004,(MX,))
def f(q): return puck(rrect(.022,.036,.005,6 if q else 2,6 if q else 1),bev(.0180,.0030,q,0),4 if q else 0,'polymer').map(HF.on((.0875,.148,1.850)))
# ---- ballistic glasses -----------------------------------------------------------------------------------------------------
def gcurve(u,z):
    """u -1..1 across the face, z height -> point on the lens sheet"""
    a=u*math.radians(80); return np.stack([.0785*np.sin(a),.1015+.0785*np.cos(a)**.85-.16*(1.768-z),z],-1)
gtop=lambda u:1.7655-.0035*np.abs(u)**3-.0015*np.exp(-(u/.08)**2)
gbot=lambda u:np.interp(np.abs(u),[0,.07,.16,.27,.42,.60,.78,.90,1.],[1.7440,1.7420,1.7315,1.7235,1.7215,1.7255,1.7350,1.7445,1.7530])
@piece('glasses_lens','lens',1.,.002)
def f(q):
    n,k=(160,24) if q else (25,3); u=np.linspace(-1,1,n)[:,None]; v=np.linspace(0,1,k)[None]; z=gbot(u)*(1-v)+gtop(u)*v; m=grid(gcurve(u*np.ones_like(v),z),False,mat='lens'); return m.flip()
@piece('glasses','brow',1.5,.0025)
def f(q):
    n=160 if q else 17; u=np.linspace(-1,1,n); P=gcurve(u,gtop(u)-.0005); N=nz(P-A(0,.07,1.7655)); s=lambda i:rrect(.0042,.0062+.002*abs(u[i])**4,.0014,5,4) if q else A((-.002,-.0031),(.002,-.0028),(.002,.0028),(-.002,.0031)); o=[sweep(P,s,N,mat='polymer')]
    if q:
        for x in (-.62,-.50,-.38,.38,.50,.62): p=gcurve(A(x),gtop(A(x)))[0]; q_=nz(p-A(0,.07,1.7655)); o+=[puck(rrect(.0060,.0014,.0006,4,2),bev(.0027,.0003,1,.0015),0,'rubber').frame(p+A(0,0,-.0002),nz(np.cross((0,0,1),q_)),(0,0,1),q_)]
    P=gcurve(np.linspace(-.17,.17,40 if q else 6),gbot(np.linspace(-.17,.17,40 if q else 6))); P=P-A(0,.0022,0); return total(o+[sweep(P,circ(.0022,12 if q else 4),mat='rubber')])
@piece('glasses','arm',1.4,.0025,(MX,))
def f(q):
    n=80 if q else 9; e=gcurve(A(1.),A(1.7595))[0]; P=spline([e+A(-.0010,.006,0),e+A(.0008,-.002,0),(.0835,.085,1.7600),(.0885,.055,1.7590),(.0900,.036,1.7540),(.0865,.018,1.7400)],n); h=np.interp(np.linspace(0,1,n),[0,.1,.45,.75,1],[.0125,.0115,.0060,.0060,.0075]); N=nz(P-A(0,P[:,1].mean(),1.75)); N=np.tile(A(1.,.15,.05),(n,1)); o=[sweep(P,lambda i:rrect(.0034,h[i],.0012,5,4) if q else A((-.0016,-h[i]/2),(.0016,-h[i]/2),(.0016,h[i]/2),(-.0016,h[i]/2)),N,mat='polymer')]
    if q: o+=[puck(rrect(.013,.0020,.0008,4,3),bev(.0024,.0004,1,.0010),0,'rubber').frame(P[24]+A(0,0,z),nz(P[28]-P[20]),(0,0,1),(1,0,0)) for z in (-.0016,.0016)]+[hexscrew(.0020,.0010).frame(P[8]+A(.0016,0,0),(0,1,0),(0,0,1),(1,0,0))]
    return total(o)
# ---- radio with antenna, pouch, push-to-talk ----------------------------------------------------------------------------------
RO=A(-.105,-.150,1.345); radio=lambda m:m.frame(RO,(1,0,0),(0,0,1),(0,-1,0))        # local x = his right, y up, z away from his back
@piece('radio','case',1.1,.003,bone='spine_03')
def f(q):
    k=(6,6) if q else (2,1); O=rrect(.064,.034,.005,*k); o=[puck(O,[(0,-.078),(0,.0),(0,.052),(.0004,.0535),(.0012,.0545),(.0012,.0575),(0,.0590),(0,.066),(.0006,.0675),(.0020,.0685)] if q else [(0,-.078),(0,.0660),(.0022,.0685)],6 if q else 0,'polymer',bottom=True)]     # stands along y
    T=lambda r,h0,h1,x,z,n=10,m='polymer',b=.0009:rlathe([(r,h0),(r*.96,h1)],n,q,b,mat=m,o=(x,z,0),cap=(0,1))
    K=[T(.0088,.066,.0800,.019,.0),T(.0070,.066,.0770,.0015,.002),T(.0078,.066,.0785,-.0195,.0,8,'metal')]
    if q:
        kn=lambda m,c,n,d:m.map(lambda V:np.column_stack([V[:,0]-(V[:,0]-c[0])*d*(np.cos(np.arctan2(V[:,1]-c[1],V[:,0]-c[0])*n)>.2),V[:,1]-(V[:,1]-c[1])*d*(np.cos(np.arctan2(V[:,1]-c[1],V[:,0]-c[0])*n)>.2),V[:,2]])); K=[kn(K[0],(.019,0),14,.07),kn(K[1],(.0015,.002),12,.07),K[2]]
        K+=[puck(rrect(.0014,.007,.0005,3,2),bev(.0806,.0003,1,.079),0,'accent').move(.019,.004,0)]
    o+=K; m=total(o).map(lambda V:np.column_stack([V[:,0],V[:,2],-V[:,1]]))                               # y up, z out
    if q:
        z=.017; o=[puck(rrect(.046,.024,.003,6,5),bev(z+.0012,.0006,1,z-.001),3,'rubber').move(0,.032,0),puck(rrect(.034,.0125,.0015,5,5),[(0,z+.001),(.0003,z+.0018),(.0010,z+.0018),(.0014,z+.0010)],3,'glass').move(0,.036,0)]
        o+=[puck(rrect(.0075,.0045,.0014,5,2),bev(z+.0024,.0006,1,z),1,'rubber').move(x,.0235-.0065*j,0) for x in (-.0135,-.0045,.0045,.0135) for j in range(2)]
        o+=[puck(rrect(.036,.0014,.0006,4,6),[(0,z),(0,z+.0004)],0,'liner').move(0,-.002-.004*j,0) for j in range(6)]
        o+=[puck(rrect(.012,.030,.003,6,4),bev(.0345,.001,1,.030),2,'rubber').frame((0,.012,0),(0,0,-1),(0,1,0),(1,0,0))]
        m=total([m]+o)
    return radio(m)
@piece('radio','antenna',1.,.003,bone='spine_03')
def f(q):
    P=spline([(-.0195,.077,.0),(-.0195,.12,.0),(-.0205,.20,-.001),(-.025,.30,-.005),(-.032,.385,-.012)],420 if q else 9); r=np.interp(np.linspace(0,1,len(P)),[0,.09,.10,.17,.18,.97,1],[.0062,.0062,.0052,.0050,.0042,.0030,.0022])
    if q: t=np.linspace(0,1,len(P)); r=r*(1+.10*np.sin(t*2*math.pi*120)*((t>.10)&(t<.17)))
    return radio(sweep(P,circ(1.,18 if q else 6),size=r,mat='rubber'))
@piece('radio_pouch','pouch',1.,.004,bone='spine_03')
def f(q):
    k=(7,10) if q else (2,2); z0,z1=-.0225,.0215; O=rrect(.074,.092,.007,*k); o=[]
    a=np.linspace(0,math.pi/2,7); m=puck(O,[(0,z0),(0,-.01),(0,.004),(0,.014)]+[(.006*(1-math.cos(x)),z1-.006+.006*math.sin(x)) for x in a] if q else [(0,z0),(0,z1-.0045),(.0045,z1)],14 if q else 0,'cloth').move(0,-.036,0)
    if q:
        soft=lambda V:V+np.column_stack([0*V[:,0],0*V[:,0],(V[:,2]>0)*(.0011*fbm(V*55,3,41)+.0012*(1-(V[:,0]/.037)**2))]); o=[m.map(soft)]
        N=lambda n:np.tile(A(0,0,1.),(n,1)); zz=z1+.0013
        for y in (-.062,-.037,-.012): o+=[puck(rrect(.071,.017,.001,3,30),bev(zz+.0014,.0005,1,z1-.003),3,'webbing').move(0,y,0)]+[stitch(np.linspace((x,y-.0085,zz+.0015),(x,y+.0085,zz+.0015),20),N(20),.0028,.0010,'webbing',.0005) for x in (-.030,-.010,.010,.030)]
        o+=[stitch(np.linspace((-.033,y,zz),(.033,y,zz),40),N(40),.0034,.0009,'cloth',.0005) for y in (.006,-.078)]
    else: o=[m]
    # strap over the front of the radio
    P=np.array([(-.034,-.004,.0),(-.0345,.010,.012),(-.030,.018,.0205),(0,.020,.0215),(.030,.018,.0205),(.0345,.010,.012),(.034,-.004,.0)]); P=spline(P,70 if q else 7); n=nz(P*A(1,0,1)+A(0,0,.004)); o+=[ribbon(P,n,.018,.0022,q,'webbing')]
    if q: o+=[puck(rrect(.022,.021,.003,6,5),bev(.0052,.0010,1),2,'webbing').move(.0,.020,.0205),puck(rrect(.010,.010,.002,5,4),bev(.0066,.0008,1),2,'accent').move(.0,.020,.0205)]
    return radio(total(o))
PO=A(-.085,.208,1.418); PX,PY,PZ=nz(A(-1,-.06,.10)),None,nz(A(-.10,1,.10)); PX=nz(PX-PZ*(PX@PZ)); PY=np.cross(PZ,PX); ptt=lambda m:m.frame(PO,PX,PY,PZ)
@piece('ptt','box',1.4,.003,bone='spine_03')
def f(q):
    k=(7,5) if q else (2,1); O=rpoly([(-.013,-.029),(.013,-.029),(.0205,-.014),(.0205,.012),(.012,.029),(-.012,.029),(-.0205,.012),(-.0205,-.014)],.005,*k); o=[puck(O,[(0,-.006),(0,.005),(.0007,.0056),(.0007,.0064),(0,.0070),(0,.0085),(.0010,.0105),(.0030,.0118)] if q else [(0,-.006),(0,.0088),(.0032,.0118)],5 if q else 0,'polymer')]
    o+=[rlathe([(.0135,.010),(.0135,.0150),(.0118,.0165)],12,q,.0008,mat='rubber',cap=(0,1))]
    if q:
        o+=[ring(circ(.0165,60),circ(.0140,60),.0140,.0008,1,'polymer',.011)]+[puck(rrect(.0145-abs(j)*.0022,.0013,.0006,4,3),bev(.0173,.0004,1,.0160),0,'rubber').move(0,j*.0035,0) for j in range(-2,3)]
        o+=[hexscrew(.0024,.0010).move(x,y,.0114) for x,y in ((-.0095,.0225),(.0095,.0225),(-.0095,-.0225),(.0095,-.0225))]+[puck(rrect(.007,.0028,.001,4,2),bev(.0128,.0004,1,.011),0,'accent').move(0,.0215,0)]
    for s in (1,-1): o+=[rlathe([(.0062,.026),(.0062,.033),(.0040,.041)] ,8,q,.0007,mat='rubber',o=(s*.004*0,0,.002),ax=(0,s,0),cap=(0,1))]
    return ptt(total(o))
@piece('ptt','curl',1.1,.004,bone='spine_03')
def f(q):
    """curly cord from the push-to-talk round his left side to the radio on the back"""
    a=PO-PY*.040+PZ*.002; W=[a,a-A(.004,-.001,.022),a-A(.030,.020,.062),(-.178,.115,1.335),(-.188,.040,1.330),(-.182,-.050,1.352),(-.158,-.120,1.392),tuple(RO+A(.019-.02,-.004,.083))]
    if not q: return sweep(spline(W,22),circ(.0043,5),mat='cord')
    n=2600; P=spline(W,n); T,X,Y=frames(P); L=np.linalg.norm(np.diff(P,axis=0),axis=1).sum(); t=np.linspace(0,1,n); s=sm(t,.06,.10)*sm(1-t,.06,.10); a=t*L/.0048*2*math.pi; H=P+(.0030*s)[:,None]*(np.cos(a)[:,None]*X+np.sin(a)[:,None]*Y); return sweep(H,circ(.00165,8),mat='cord',uv=False)
# ---- glove guards ----------------------------------------------------------------------------------------------------------------
FN=['index','middle','ring','pinky']; J=[bone(f'{n}_01_r') for n in FN]; HX=nz(J[3]-J[0]); HT=nz(sum(nz(bone(f'{n}_02_r')-bone(f'{n}_01_r')) for n in FN)); HT=nz(HT-HX*(HT@HX)); HN=np.cross(HX,HT); HO=sum(J)/4
swap=dict
def hgrid():
    s=np.linspace(-.052,.052,53); t=np.linspace(-.075,.05,63); S,T_=np.meshgrid(s,t,indexing='ij'); O=HO+S[...,None]*HX+T_[...,None]*HT; h=cast('gloves_full',O.reshape(-1,3),HN).reshape(S.shape); return s,t,h
_f=HERE+'/hgrid.npz'
if not os.path.exists(_f): np.savez(_f,**dict(zip('sth',hgrid())))
_g=np.load(_f); _h=_g['h'].copy()
def _fill(h):
    from scipy.ndimage import distance_transform_edt,gaussian_filter
    i=distance_transform_edt(np.isnan(h)|(h<.002),return_distances=False,return_indices=True); return gaussian_filter(h[tuple(i)],1.2)
_h=_fill(_h)
def onback(V):
    from scipy.ndimage import map_coordinates
    s=(V[:,0]-_g['s'][0])/(_g['s'][1]-_g['s'][0]); t=(V[:,1]-_g['t'][0])/(_g['t'][1]-_g['t'][0]); h=map_coordinates(_h,[s,t],order=1,mode='nearest'); e=1.; hs=(map_coordinates(_h,[s+e,t],order=1,mode='nearest')-map_coordinates(_h,[s-e,t],order=1,mode='nearest'))/.004; ht=(map_coordinates(_h,[s,t+e],order=1,mode='nearest')-map_coordinates(_h,[s,t-e],order=1,mode='nearest'))/.00403; n=nz(HN-hs[:,None]*HX-ht[:,None]*HT); return HO+V[:,:1]*HX+V[:,1:2]*HT+h[:,None]*HN+n*V[:,2:]
JS=[(j-HO)@HX for j in J]; JT=[(j-HO)@HT for j in J]
@piece('glove_guard','knuckles',1.7,.004,(MX,),bone='hand_r')
def f(q):
    """one hard shell with a hump over each knuckle"""
    lin=lambda x:np.interp(x,JS,JT); nu,nv=(200,60) if q else (17,5); u=np.linspace(-.0385,.0385,nu); v=np.linspace(0,1,nv) if q else A(0,.12,.5,.88,1); w=.0145+.002*np.cos(u*2*math.pi/.021)
    hump=lambda x:.55+.45*np.abs(np.cos((x-JS[1])/(JS[2]-JS[1])*math.pi))**.8; S=np.repeat(u[:,None],nv,1); T_=lin(u)[:,None]-.0105+(v[None]-.5)*2*w[:,None]*np.where(np.abs(u)>.030,np.sqrt(np.clip(1-((np.abs(u)-.030)/.0125)**2,.05,1)),1)[:,None]
    e=np.minimum(1,np.minimum(v,1-v)/(.10 if q else .12)); eu=np.clip((.0385-np.abs(u))/.004,0,1) if q else (np.abs(u)<.038)*1.; H=(.0010+.0058*hump(u)[:,None])*np.sqrt(np.clip(1-(1-e[None])**2,0,1))*np.sqrt(np.clip(1-(1-eu[:,None])**2,0,1))+.0004
    if q: g=sm(np.abs(v[None]-.5),.30,.27)*sm(hump(u)[:,None],.72,.80); H=H+.0011*g; H-= .0007*np.exp(-((v[None]-.12)/.012)**2)+.0007*np.exp(-((v[None]-.88)/.012)**2)
    m=grid(np.stack([S,T_,H],-1),False,mat='polymer'); r=[m]
    b=grid(np.stack([S,T_,H*0-.002],-1)[[0,-1]],False)
    if q: 
        for s in (-1,1): r+=[hexscrew(.0022,.0010).move(s*.0315,lin(s*.0315)-.0105,.0036)]
    m=total(r); m=m.map(onback); return m
def fplate(q,b,w,l,h,back=0.):
    H=BD['b_'+b][:3,3]; T_=BD['t_'+b]; d=nz(T_-H); X=nz(np.cross(d,HN)); X=-X if X@HX<0 else X; N=np.cross(X,d)
    if b.startswith('thumb'): N=nz(BD['b_'+b][:3,2]); X=nz(np.cross(d,N)); 
    C=(H+T_)/2-d*back; O=rrect(w,l,min(w,l)*.32,7 if q else 2,5 if q else 1); m=puck(O,bev(h,.0011,q,-.0015),6 if q else 0,'polymer'); 
    if q:
        m=total([m]+[puck(rrect(w*.62,.0010,.0004,4,4),bev(h+.0005,.0003,1,h-.0004),0,'rubber').move(0,y*l,0) for y in (-.22,0,.22)])
    hs=np.linspace(-1,1,9)*w*.62; ht=np.linspace(-1,1,9)*l*.6; S,Q=np.meshgrid(hs,ht,indexing='ij'); r=cast('gloves_full',(C+S[...,None]*X+Q[...,None]*d).reshape(-1,3),N).reshape(S.shape); r=np.where(np.isnan(r)|(r>.022),np.nan,r); c=np.nan_to_num(np.nanmedian(r),nan=.009); r=np.where(np.isnan(r),c-.004,r)
    from scipy.ndimage import gaussian_filter,map_coordinates
    r=gaussian_filter(r,1.,mode='nearest'); return m.map(lambda V:C+V[:,:1]*X+V[:,1:2]*d+(V[:,2]+map_coordinates(r,[(V[:,0]/(w*.62)+1)*4,(V[:,1]/(l*.6)+1)*4],order=1,mode='nearest'))[:,None]*N)
for _n,_w in (('index',.0150),('middle',.0155),('ring',.0150),('pinky',.0130)):
    for _k,_l in (('01',.0175),('02',.0135)):
        def _mk(b,w,l):
            @piece('glove_guard',b,1.5,.003,(MX,),bone=b+'_r')
            def f(q): return fplate(q,b+'_r',w,l,.0030)
        _mk(f'{_n}_{_k}',_w,_l)
@piece('glove_guard','thumb_02',1.5,.003,(MX,),bone='thumb_02_r')
def f(q): return fplate(q,'thumb_02_r',.0155,.022,.0030)
# wrist: rings round the forearm axis ---------------------------------------------------------------------------------------------------
LA,LB=bone('lowerarm_r'),bone('hand_r'); LD=nz(LB-LA); LN=nz(HN-LD*(HN@LD)); LX=np.cross(LN,LD)
def wring(t,n,parts_=('gloves_full','forearms_bare'),off=.0015):
    """closed loop round the lower arm t metres before the wrist"""
    a=np.arange(n)*2*math.pi/n; D=np.cos(a)[:,None]*LN+np.sin(a)[:,None]*LX; c=LB+LD*t; r=np.nanmax([np.nan_to_num(cast(p,c+0*D,D),nan=0.) for p in parts_],0); r=np.where(r<.015,np.median(r[r>.015]),r); f=np.fft.rfft(r); f[5:]=0; r=np.maximum(np.fft.irfft(f,n),0); return c+D*(r+off)[:,None],D
@piece('glove_guard','cuff',1.,.003,(MX,),bone='lowerarm_r')
def f(q):
    n=160 if q else 18; P,D=wring(-.014,n,('gloves_full',),.0022 if q else .0028); s=rrect(.0026,.024,.0010,4,8) if q else A((-.0013,-.012),(.0013,-.012),(.0013,.012),(-.0013,.012)); o=[sweep(P,s,D,closed=True,mat='webbing')]
    i0=int(n*.02); j=np.arange(-int(n*.13),int(n*.13)+1); o+=[sweep(P[j+i0]+D[j+i0]*.0018,rrect(.0034,.021,.0014,4,8) if q else A((-.0010,-.0105),(.0019,-.0105),(.0019,.0105),(-.0010,.0105)),D[j+i0],mat='rubber')]
    if q:
        T,X,Y=frames(P,D,True); o+=[stitch(np.vstack([P+Y*s_*.0095+D*.0013,(P+Y*s_*.0095+D*.0013)[:1]]),np.vstack([D,D[:1]]),.0034,.0009,'webbing',.0004) for s_ in (1,-1)]
        for k_ in np.arange(-4,5)*4: i=k_+i0; o+=[puck(rrect(.0014,.015,.0005,3,4),bev(.0046,.0005,1,.002),0,'rubber').frame(P[i],np.cross(LD,D[i]),LD,D[i])]
    return total(o)
# ---- watch on the left wrist --------------------------------------------------------------------------------------------------------------
def left(m): return m.scale(-1,1,1)
@piece('watch','strap',1.2,.003,bone='lowerarm_l')
def f(q):
    n=200 if q else 16; P,D=wring(-.052,n,off=.0016); w=.0205; s=rrect(.0030,w,.0012,4,6) if q else A((-.0015,-w/2),(.0015,-w/2),(.0015,w/2),(-.0015,w/2)); m=sweep(P,s,D,closed=True,mat='rubber')
    if q:
        o=[m]; h=n//2
        for i in range(h-34,h+35,6): o+=[puck(rrect(.0022,.0085,.0008,4,3),[(0,.0010),(.0003,.0019)],0,'liner').frame(P[i],np.cross(LD,D[i]),LD,D[i])]
        o+=[ring(rrect(.018,.027,.003,6,5),rrect(.0125,.0215,.0015,6,5),.0042,.0008,1,'steel',0).frame(P[h],np.cross(LD,D[h]),LD,D[h]),puck(rrect(.0055,.0225,.0012,4,5),bev(.0042,.0008,1),1,'rubber').frame(P[h-22],np.cross(LD,D[h-22]),LD,D[h-22])]; m=total(o)
    return left(m)
@piece('watch','case',1.8,.003,bone='lowerarm_l')
def f(q):
    P,D=wring(-.052,40,off=.0010); c,z=P[0],D[0]; X=np.cross(LD,z); n=16; k=(7,5) if q else (2,1); o=[]
    O=rpoly([(-.0125,-.0235),(.0125,-.0235),(.0205,-.0125),(.0205,.0125),(.0125,.0235),(-.0125,.0235),(-.0205,.0125),(-.0205,-.0125)],.004,*k); o+=[puck(O,[(.0015,0),(.0002,.0016),(0,.0030),(0,.0070),(.0008,.0084),(.0025,.0092)] if q else [(.001,0),(0,.0070),(.0025,.0092)],5 if q else 0,'polymer')]
    if q:
        a=np.arange(240)*2*math.pi/240; O1=circ(.0178,240)*(1-.035*(np.cos(a*12)>.55))[:,None]; o+=[ring(O1,circ(.0142,240),.0122,.0008,1,'metal',.008)]
        for a_ in range(12): o+=[puck(rrect(.0009,.0021 if a_%3 else .0030,.0003,3,2),[(0,.0119),(.0001,.0124)],0,'lens').frame((.0160*math.sin(a_*math.pi/6),.0160*math.cos(a_*math.pi/6),0),(math.cos(a_*math.pi/6),-math.sin(a_*math.pi/6),0),(math.sin(a_*math.pi/6),math.cos(a_*math.pi/6),0),(0,0,1))]
        o+=[puck(rrect(.017,.0085,.0012,5,4),[(0,.0106),(.0002,.0110)],0,'loop').move(0,-.0005,0)]
        for x,y in ((1,.009),(1,-.009),(-1,.009),(-1,-.009),(1,0)): o+=[rlathe([(.0027,.0185),(.0027,.0228),(.0021,.0234)],24,1,.0005,mat='steel',o=(0,y,.0050),ax=(x,0,0))]
    else: o+=[lathe([(.0178,.0085),(.0172,.0122),(.0142,.0122),(.0140,.0106)],n,'metal',cap=(0,0))]
    o+=[lathe([(.0141,.0106),(.0070,.0108)],48 if q else n,'glass',cap=(0,1))]
    return left(total(o).frame(c,X,LD,z))
