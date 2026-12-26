"""The pieces. PIECES: list of dicts name, obj, gen(q)->Mesh, dens (texel density factor), ext (bake cage), copies (extra copies: 'mx' = mirror x). Man faces +Y, his right is +X, metres."""
from kit import *
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__)); PIECES=[]
HEADS=np.load(HERE+'/heads.npz')          # cloud of all slim heads: outermost surface as BVH is done with this table
def piece(obj,name,dens=1.,ext=.004,copies=(),bone='head',uv='auto'):
    def d(f): PIECES.append(dict(obj=obj,name=name,gen=f,dens=dens,ext=ext,copies=copies,bone=bone)); return f
    return d
MX='mx'
mx=lambda m:m.scale(-1,1,1)
def headr(d):
    """distance of the outermost head surface from HC along unit directions (n,3)"""
    d=nz(np.asarray(d,float)); az=np.degrees(np.arctan2(d[...,0],d[...,1]))%360; el=np.degrees(np.arcsin(np.clip(d[...,2],-1,1))); T=HEADS['R']; n,m=T.shape; a=az/360*n; e=(el+90)/180*(m-1); i=np.floor(a).astype(int); k=np.clip(np.floor(e).astype(int),0,m-2); f=a-i; g=e-k; i0=i%n; i1=(i+1)%n
    return (T[i0,k]*(1-f)+T[i1,k]*f)*(1-g)+(T[i0,k+1]*(1-f)+T[i1,k+1]*f)*g
HC=A(*HEADS['C'])
def onhead(P,off): d=nz(np.asarray(P,float)-HC); return HC+d*(headr(d)+off)[...,None],d
# ---- high cut helmet -----------------------------------------------------------------------------------
HCUT=Dome(.114,.135,.128,.1185,.17,[(0,1.783),(28,1.783),(45,1.786),(58,1.797),(72,1.8045),(95,1.804),(112,1.794),(128,1.768),(142,1.742),(158,1.727),(180,1.724)])
band=lambda P:sm(np.abs(P[...,0]),.056,.0525)           # raised middle band
def cutdisp(P,az,N):
    x=np.abs(P[...,0]); y=P[...,1]-.055; b=band(P)*sm(y,-.118,-.108)*sm(-y,-.118,-.112); return .0014*b
def vel(D,O,p,turn=0,h=.0013,mat='loop',fill=8,c=None):
    """hook and loop field glued on the dome (high version only)"""
    return puck(O,bev(h,.0008,1),fill,mat,c).map(D.on(p,turn=turn))
@piece('helmet_cut','shell',1.,.005)
def f(q):
    if not q: return HCUT.mesh(44,9,cutdisp,ease=.9,el0=80)
    m=HCUT.mesh(420,150,cutdisp,el0=89,ease=.95); o=[m]; D=HCUT
    o+=[vel(D,rpoly([(-.036,-.014),(.036,-.014),(.046,.012),(.030,.026),(-.030,.026),(-.046,.012)],.004,6,10),(0,.10,1.876))]
    o+=[vel(D,rrect(.05,.062,.006,6,10),(0,.035,1.89))]
    side=rpoly([(-.034,-.013),(.028,-.013),(.037,.004),(.024,.018),(-.024,.018),(-.040,.004)],.004,6,10)
    for s in (1,-1): o+=[vel(D,side*[s,1] if s>0 else (side*[-1,1])[::-1],(s*.105,.062,1.855))]
    o+=[vel(D,rpoly([(-.040,-.018),(.040,-.018),(.032,.018),(-.032,.018)],.005,6,10),(0,-.07,1.80))]
    for s in (1,-1):                                       # bolts with washers
        for p in ((s*.10,.128,1.806),(s*.093,-.028,1.776)): o+=[total([rlathe([(.0062,0),(.0062,.0012),(.0046,.0014)],48,1,.0004,mat='polymer'),hexscrew(.0044,.0024)]).map(D.on(p))]
    for s in (1,-1):                                       # small vents behind
        for k in (0,1): o+=[ring(rrect(.020,.006,.0028,6,3),rrect(.0172,.0032,.0015,6,3),.0009,.0004,1,'shell').map(D.on((s*(.062+.006*k),-.045+.004*k,1.842-.013*k)))]
    return total(o)
def rimpiece(D,q,nu,t=.0095,w=.0036,off=0.,mat='rubber',hang=.0012):
    """rubber edge round the rim plus a strip of the inner side"""
    n=nu if not q else 420; az=np.arange(n)*360/n; e=D.rimel(az); d=D.dir(az,e); P=D.pt(d); N=D.nrm(d); d2=D.dir(az,e+1.); Dn=nz(P-D.pt(d2)); P=P+N*off
    if q: a=np.linspace(0,math.pi,12); S=[(.0014*0,-.0075),(w*.42,-.0072),(w*.42+.0002,-.004)]+[(-t/2+(t/2+w*.42)*math.cos(x),hang+.0022*math.sin(x)) for x in a]+[(-t-w*.42,-.0072),(-t,-.0075),(-t,-.05)]
    else: S=[(w*.42,-.0068),(w*.42,hang),(-t-w*.42,hang+.0012),(-t,-.045)]
    R=[P+N*x+Dn*y for x,y in S]; dl=D.dir(az,D.rimel(az,.042)); R[-1]=D.pt(dl)-D.nrm(dl)*(t-off); R=np.stack(R,1); l=np.r_[0,np.cumsum(np.linalg.norm(np.roll(P,-1,0)-P,axis=1))]; w_=np.r_[0,np.cumsum([math.dist(S[i],S[i+1]) for i in range(len(S)-1)])]
    uv=np.stack(np.broadcast_arrays(l[:,None],-w_[None]*1.),-1); m=grid(R,True,None,None,mat,uv); k=len(S)-1; m.M=[ID['liner'] if i%k==k-1 else ID[mat] for i in range(len(m.F))]; m.uv=[tuple(np.asarray(u)-A(0,.006) for u in f) if i%k==k-1 else f for i,f in enumerate(m.uv)]; return m      # inner strip = own island with a hard edge
@piece('helmet_cut','rim',.7,.003)
def f(q): return rimpiece(HCUT,q,44)
# rails: outline in (s,t) mapped on the shell above the ear
RP=(.118,.052,1.8215)
def rail(q,D=HCUT,p=RP,turn=0.):
    O=rpoly([(-.069,-.0135),(-.050,-.0155),(.040,-.0150),(.062,-.0175),(.072,-.010),(.069,.002),(.050,.0125),(-.052,.0125),(-.071,.003)],[.004,.006,.006,.004,.004,.005,.007,.007,.005],7 if q else 2,14 if q else 3)
    b=puck(O,[(0,-.0015),(0,.0030),(.0002,.0036),(.0010,.0042)] if q else [(0,-.0015),(.0007,.0042)],10 if q else 0,'polymer',c=(0,-.0015)); o=[b]
    for t,h in ((.0072,.0105),(-.0092,.0105)):               # two lips that form the dovetail channel
        S=[(-.0024,.003),(.0024,.003),(.0024,.0062),(.0034,.0078),(.0034,h-.0008),(.0026,h),(-.0026,h),(-.0034,h-.0008),(-.0034,.0078),(-.0024,.0062)] if q else [(-.003,.003),(.003,.003),(.0032,h),(-.0032,h)]
        xs=np.linspace(-.050,.046,120 if q else 7); hh=[1-.10*sm(math.cos((x+.05)/.0128*2*math.pi),.80,.86)*(abs(x)<.043) if q else 1 for x in xs]
        P=np.stack([np.column_stack([xs,np.full(len(xs),t+a),np.full(len(xs),b_)*np.where(b_>.0065,hh,1.)]) for a,b_ in S],1); m=grid(P[:, ::-1],False,None,None,'polymer'); m=grid(np.swapaxes(P,0,1),True,P[0].mean(0),P[-1].mean(0),'polymer'); o.append(m)
    if q:
        for x in (-.0585,.0565): o+=[ring(circ(.0062,40),circ(.0044,40),.0056,.0006,1,'polymer',.003).move(x,-.002,0),hexscrew(.0040,.0018).move(x,-.002,.0036)]
        for x in np.arange(-3,4)*.0128-.002: o+=[puck(rrect(.0062,.0058,.001,4,2),bev(.0052,.0007,1,.003),2,'polymer').move(x,-.001,0)]
        o+=[puck(rrect(.018,.0028,.0008,4,2),bev(.0050,.0005,1,.003),2,'polymer').move(0,.0002,0)]
    return total(o).map(D.on(p,turn=turn))
@piece('helmet_rails','rail',1.25,.0035,(MX,))
def f(q): return rail(q)
# shroud for the night vision
SP=(0,.16,1.822)
@piece('helmet_shroud','plate',1.3,.0035)
def f(q):
    O=rpoly([(-.022,-.022),(.022,-.022),(.0275,-.010),(.0245,.016),(.014,.026),(-.014,.026),(-.0245,.016),(-.0275,-.010)],.004,7 if q else 2,10 if q else 1); I=rpoly([(-.0125,-.0155),(.0125,-.0155),(.0135,-.012),(.0125,.009),(.0095,.012),(-.0095,.012),(-.0125,.009),(-.0135,-.012)],.0016,7 if q else 2,10 if q else 1)
    D=HCUT; o=[ring(O,I,.0085,.0016 if q else .0014,q,'metal',-.002)]
    o+=[puck(I,[(0,.0016),(0,.0022)],4 if q else 0,'metal')]
    if q:
        o+=[puck(rrect(.0125,.0165,.0016,6,3),bev(.0046,.0006,1,.002),2,'metal').move(0,-.004,0),ring(circ(.0045,40),circ(.0024,40),.0062,.0005,1,'metal',.002).move(0,.0045,0)]
        for x,y in ((-.0185,-.0135),(.0185,-.0135),(0,.0195)): o+=[ring(circ(.0050,40),circ(.0042,40),.0089,.0003,1,'metal',.007).move(x,y,0),hexscrew(.0040,.0016).move(x,y,.0078)]
        for x in (-.0195,.0195):
            for y in (.001,.0075): o+=[puck(rrect(.0062,.0024,.001,5,2),bev(.0092,.0005,1,.007),1,'metal').move(x*.98,y,0)]
    return total(o).map(D.on(SP))
# elastic cords from the shroud to the rails, seen on nearly every helmet of this kind
@piece('helmet_shroud','bungee',.8,.003,(MX,))
def f(q):
    D=HCUT; o=[]
    for a in ([(.022,.158,1.832),(.060,.15,1.828),(.098,.112,1.824)],[(.022,.158,1.814),(.062,.145,1.806),(.100,.112,1.812)]):
        P,N=D.path(a,60 if q else 6,.0032); s=circ(.0017,12 if q else 4); o+=[sweep(P,s,N,mat='cord',size=None)]
    if q: o+=[puck(rrect(.007,.020,.002,6,4),bev(.0062,.001,1),2,'polymer').map(D.on((.100,.112,1.819)))]
    return total(o)
# pads and liner
@piece('helmet_pads','pads',.45,.003)
def f(q):
    D=HCUT; o=[]
    for az,w,h,dz in ((0,.085,.036,.018),(38,.04,.034,.019),(-38,.04,.034,.019),(100,.055,.03,.015),(-100,.055,.03,.015),(148,.05,.04,.02),(-148,.05,.04,.02)):
        el=D.rimel(A(az),dz)[0]; d=D.dir(az,el); p=D.pt(d)
        m=puck(rrect(w,h,.009,6 if q else 2,6 if q else 1),[(0,.008),(0,.013),(.0015,.0165),(.004,.0185),(.007,.0192)] if q else [(0,.008),(.0005,.0145),(.005,.0192)],5 if q else 0,'foam'); m=m.scale(1,1,-1).map(D.on(p)); o.append(m)
    return total(o)
# chin strap -----------------------------------------------------------------------------------------------
def strapline(pts,off,n): P=spline(np.array(pts),n); Q,d=onhead(P,0); return Q+d*np.asarray(off).reshape(-1,1),d
def hstrap(q,pts,w=.017,t=.0022,n=9,off=.0025,o0=None,mat='webbing',lift=None):
    N=90 if q else n; L=np.linspace(0,1,N); of=np.full(N,off) if lift is None else off+np.interp(L,*lift); P,d=strapline(pts,of,N); P=spline(P,N); d=nz(P-HC); m=ribbon(P,d,w,t,q,mat); o=[m]
    if q:
        T,X,Y=frames(P,d)
        for s in (1,-1): o+=[stitch(P+Y*s*w*.40+X*t*.5,X,.0036,.0009,mat,.0004)]
    return total(o)
JR=(.088,.071,1.655)     # where front and rear strap meet, under the ear
@piece('helmet_strap','front',.8,.0025,(MX,))
def f(q): return hstrap(q,[(.091,.112,1.800),(.086,.110,1.765),(.082,.098,1.715),JR],lift=([0,.25,1],[.016,.006,.0015]),n=8)
@piece('helmet_strap','rear',.8,.0025,(MX,))
def f(q): return hstrap(q,[(.088,-.012,1.765),(.084,.012,1.725),(.080,.043,1.685),JR],lift=([0,.3,1],[.013,.006,.003]),n=8)
@piece('helmet_strap','chin',.8,.0025,(MX,))
def f(q): return hstrap(q,[JR,(.070,.105,1.630),(.045,.140,1.616),(.022,.154,1.613)],lift=([0,1],[.0035,.0028]),n=8)
@piece('helmet_strap','nape',.6,.003)
def f(q):
    m=hstrap(q,[(.080,.0,1.735),(.055,-.032,1.712),(0,-.050,1.700),(-.055,-.032,1.712),(-.080,.0,1.735)],w=.032,t=.007,n=11,off=.005,mat='foam'); return m
@piece('helmet_strap','cup',1.,.003)
def f(q):
    """soft chin piece"""
    N=60 if q else 9; P,d=strapline([(.030,.150,1.614),(.012,.159,1.615),(-.012,.159,1.615),(-.030,.150,1.614)],np.full(N,.0036),N); w=.013+.009*np.sin(np.linspace(0,math.pi,N)); o=[]
    m=sweep(P,lambda i:rrect(.0055,w[i]*1.5,.0024,5 if q else 1,4 if q else 1) if q else A((-.0027,-w[i]*.75),(.0027,-w[i]*.7),(.0027,w[i]*.7),(-.0027,w[i]*.75)),d,mat='leather'); return m
@piece('helmet_strap','buckle',1.4,.003,(MX,))
def f(q):
    P,d=onhead(A(*JR),.0075); N=d; Y=nz(A(0,.62,-.42)-N*(A(0,.62,-.42)@N)); X=np.cross(Y,N); O=rpoly([(-.0115,-.015),(.0115,-.015),(.0135,.004),(.008,.017),(-.008,.017),(-.0135,.004)],.0035,6 if q else 2,5 if q else 1); o=[puck(O,bev(.0068,.0018,q,-.003),3 if q else 0,'polymer')]
    if q: o+=[ring(rrect(.017,.009,.002,6,4),rrect(.0138,.0058,.0012,6,4),.0078,.0004,1,'polymer',.006).move(0,-.004,0),puck(rrect(.012,.0024,.001,5,3),bev(.0084,.0005,1,.006),1,'accent').move(0,.0075,0)]
    return total(o).frame(P,X,Y,N)
# cloth cover: own shell a little larger, seams, folds, openings with loops -------------------------------------
def coverdisp(P,az,N):
    x=P[...,0]; y=P[...,1]-.055; z=P[...,2]; seam=lambda u,w=.0022:-.0011*np.exp(-(u/w)**2)+.0006*np.exp(-((np.abs(u)-.0042)/.0025)**2)
    s=seam(np.abs(x)-.054-.10*np.maximum(0,-y-.03))+seam(y-.052+.6*np.maximum(0,np.abs(x)-.054))*(np.abs(x)>.050); q=np.stack([x*26,y*20,z*34],-1); lowr=sm(z,1.86,1.79)
    fold=.0013*fbm(q,3,3)*(.4+.9*lowr)+.0011*lowr*np.sin(np.radians(az)*52+3*noise(q*.6,5))*sm(noise(q*.8,9),-.1,.5); return .0030+s+fold
@piece('helmet_cover','cover',1.,.005)
def f(q):
    D=HCUT
    if not q: return D.mesh(44,9,lambda P,a,N:0*P[...,0]+.0030,mat='cloth',ease=.9,el0=80,dz=-.001)
    m=D.mesh(520,200,coverdisp,'cloth',el0=89,ease=.95,dz=-.001); o=[m]; base=lambda p:D.on(p)
    lift=lambda m,p,turn=0:m.move(0,0,.0030).map(D.on(p,turn=turn))
    o+=[lift(puck(rrect(.082,.040,.004,6,12),bev(.0016,.0008,1),8,'loop'),(0,.09,1.885)),lift(puck(rrect(.055,.045,.004,6,12),bev(.0016,.0008,1),8,'loop'),(0,-.065,1.81))]
    for s in (1,-1): o+=[lift(puck(rrect(.056,.036,.004,6,12),bev(.0016,.0008,1),8,'loop'),(s*.1,.06,1.862))]
    for s in (1,-1):
        for k in (-1,1):
            P,N=D.path([(s*.054,.145,1.86),(s*.054,.055,1.90),(s*(.054+.0),-.04,1.84)],160,.0036); P=P+A(s*k*.0045,0,0); o+=[stitch(P,N,.0040,.0010,'cloth',.0005)]
        for y,z in ((.13,1.832),(.115,1.845),(-.02,1.838),(-.035,1.822)):             # foliage slots
            o+=[lift(ring(rrect(.026,.0062,.0028,6,4),rrect(.0205,.0020,.0009,6,4),.0012,.0005,1,'webbing'),(s*(.085 if y>0 else .083),y,z))]
    az=np.arange(420)*360/420; e=D.rimel(az,.0075); d=D.dir(az,e); P=D.pt(d); N=D.nrm(d); P=P+N*(coverdisp(P,az,N)+.0002)[:,None]; o+=[stitch(np.vstack([P,P[:1]]),np.vstack([N,N[:1]]),.0042,.001,'cloth',.0005)]
    return total(o)
@piece('helmet_cover','rim',.6,.0035)
def f(q): return rimpiece(HCUT,q,44,t=.012,w=.004,off=.0030,mat='webbing',hang=.0010)
# counterweight: battery box with pouch at the back ------------------------------------------------------------
CWP=(0,-.09,1.782)
@piece('counterweight','pouch',1.2,.004)
def f(q):
    D=HCUT; w,h,t=.082,.050,.024; O=rrect(w,h,.008,7 if q else 2,14 if q else 2); o=[]
    if not q: return puck(O,[(0,.000),(.0004,.017),(.0055,t)],0,'cloth').map(D.on(CWP))
    a=np.linspace(0,math.pi/2,7); m=puck(O,[(0,0),(0,.004),(0,.010),(0,.014)]+[(.006*(1-math.cos(x)),t-.006+.006*math.sin(x)) for x in a],14,'cloth')
    def soft(V): p=V.copy(); k=V[:,2]/t; f=fbm(V*[60,60,60],3,21); p[:,2]+=k*(.0008*f+.0012*(1-(V[:,0]/.041)**2)); p[:,1]+=.0006*f*k; return p
    o+=[m.map(soft)]
    fl=puck(rpoly([(-.0385,-.004),(.0385,-.004),(.0385,.0245),(-.0385,.0245)],[.006,.006,.003,.003],7,12),bev(.0024,.0010,1),8,'cloth').map(soft); o+=[fl.move(0,0,t-.0005)]
    o+=[puck(rrect(.014,.036,.0012,4,8),bev(.0020,.0006,1),4,'webbing').move(0,-.004,t+.0013),puck(rrect(.017,.010,.002,5,5),bev(.0034,.0012,1),2,'webbing').move(0,-.0225,t+.0008)]
    Zs=lambda pts:np.array([(x,y,t+.0021+.0012*(1-(x/.041)**2)) for x,y in pts]); N=np.tile(A(0,0,1.),(60,1))
    for pts in ([(-.0365,.022),(-.0365,-.0015),(.0365,-.0015),(.0365,.022)],):
        P=np.vstack([np.linspace(pts[i],pts[i+1],20) for i in range(3)]); o+=[stitch(Zs(P),N,.0036,.0009,'cloth',.0005)]
    for s in (1,-1): o+=[puck(rrect(.0095,h*.86,.001,4,8),bev(.0018,.0006,1),4,'webbing').move(s*.027,0,t+.0010)]
    return total(o).map(D.on(CWP))
@piece('counterweight','cable',.7,.003)
def f(q):
    """cable from the battery over the shell to the front, with clips"""
    D=HCUT; o=[]; n=130 if q else 12; L=np.linspace(0,1,n); P,N=D.path([(.030,-.078,1.812),(.040,-.045,1.85),(.047,.0,1.878),(.046,.06,1.888),(.040,.12,1.872),(.020,.16,1.848)],n,.0036); o+=[sweep(P,circ(.0019,14 if q else 4),N,mat='cord')]
    if q:
        for t in (.22,.5,.78): i=int(t*n); T=nz(P[i+1]-P[i-1]); X=np.cross(T,N[i]); o+=[puck(rrect(.013,.0075,.0016,5,5),bev(.0056,.0012,1),2,'polymer').frame(P[i]-N[i]*.0032,X,T,N[i])]
    return total(o)
# strobe -------------------------------------------------------------------------------------------------------
STP=(0.0,-.012,1.885)
@piece('strobe','body',1.5,.003)
def f(q):
    D=HCUT; O=rrect(.030,.056,.0085,8 if q else 3,6 if q else 1); o=[puck(O,[(0,0),(0,.004),(0,.0085)]+[(.0045*(1-math.cos(x)),.0085+.0045*math.sin(x)) for x in np.linspace(0,math.pi/2,6)] if q else [(0,0),(.0003,.0095),(.0040,.0130)],5 if q else 0,'polymer')]
    dome=[(.0098,.0115),(.0098,.0140),(.0088,.0172),(.0060,.0196),(.0025,.0204)] if q else [(.0098,.0120),(.0088,.0172),(.0040,.0203)]
    o+=[lathe(dome,40 if q else 8,'lens',(0,.013,0),cap=(0,1))]
    if q:
        o+=[ring(circ(.0118,48),circ(.0101,48),.0145,.0007,1,'polymer',.012).move(0,.013,0),puck(rrect(.013,.0115,.003,6,3),bev(.0150,.001,1,.012),2,'rubber').move(0,-.013,0)]
        o+=[puck(rrect(.0085,.0016,.0006,4,2),bev(.0155,.0003,1,.0145),0,'polymer').move(0,-.013+y,0) for y in (-.003,0,.003)]
        o+=[puck(rrect(.0315,.0042,.0008,4,3),bev(.0132,.0004,1,.011),1,'accent').move(0,-.0035,0)]
    return total(o).map(D.on(STP,up=(0,1,.2)))
