"""parts.py  all pieces of equipment, each in its own flat frame. PARTS[name]() -> dict(hi=Mesh, lo=Mesh, den=texture density, soft=bool)"""
from hard import *
PARTS={}
def part(den=1.,soft=True,ext=None):
    def deco(f): PARTS[f.__name__]=(f,den,soft,ext if ext else (.007 if soft else .004)); return f
    return deco
J=Mesh.join
def tacks(*a,**k): return None
def patch(s,x0,x1,z0,z1,m='velcro',th=.0009,step=.0022,bulge=0.,off=.0002,corner=.004):
    """flat piece of cloth sewn on the front panel"""
    s.press(x0,x1,z0,z1); na,nb=max(8,round((x1-x0)/step)),max(8,round((z1-z0)/step)); A,B=np.meshgrid(np.linspace(x0,x1,na+1),np.linspace(z0,z1,nb+1)); u=np.minimum(A-x0,x1-A); v=np.minimum(B-z0,z1-B); 
    c=np.minimum(u,v); q=np.hypot(np.maximum(corner-u,0),np.maximum(corner-v,0)); d=np.where((u<corner)&(v<corner),corner-q,c); O=np.where(d>1e-9,off+th*ss(-.0003,.0009,d)+bulge*ss(0,.03,d),-.001); P=s.at(A.ravel(),B.ravel(),O.ravel())
    return Mesh(P,grid_faces(nb+1,na+1,0,True),M[m],A.ravel(),B.ravel(),np.maximum(d,0).ravel(),np.where(u<v,B,A).ravel())
def hem(s,z,h=.012,m='binding',th=.0011,L=None):
    """binding tape round the whole panel at height z"""
    L=s.S[-1]/2-.001 if L is None else L; return s.webbing(z,-L,L,w=h,pitch=9.,puff=0,th=th,m=m)
def cordloop(P,r=.0021,m='cord'): return tube(curve(P,40),r,10,m),tube(curve(P,12),r,4,m)
# ---------------------------------------------------------------------------- carriers
def outline(w0,w1,t0=.6,p=1.): return lambda t:w0+(w1-w0)*ss(t0,1.,t)**p*1.
def bag(key,w0,w1,h,d,rows,velcro=None,cut=.58,wx=.0,top_rows=0,row0=.022):
    # plate edges narrower than the middle: the bag is a cushion with a hard plate inside
    s=Sock(outline(w0,w1,cut),h,lambda t:d*(.55+.45*ss(0,.07,t)*(1-ss(.93,1,t))),r=.013,cols=(8,1),rows=11,key=key,m='cordura',sim=dict(grow=.035,pressure=2.5,bend=.6,frames=26),step=.0033,cap=1,crumple=.0022)
    H=[s.hi(),hem(s,.0055),hem(s,h-.006)]
    for i in range(rows): z=row0+.0127+i*.0381; H.append(s.webbing(z,-w0/2+.012,w0/2-.012))
    z=row0+rows*.0381+.004
    for i in range(top_rows): zz=z+.0127+i*.0381; x=float(s.W(np.array([zz/h]))[0])/2-.014; H.append(s.webbing(zz,-x,x))
    if velcro: x,z0,z1=velcro; H.append(patch(s,-x,x,z0,z1))
    return s,J(H),s.lo(out=.0012)
@part(.95)
def bag_front():
    s,hi,lo=bag('bagf',.284,.172,.335,.031,4,velcro=(.082,.236,.318)); return hi,lo
@part(.9)
def bag_back():
    s,hi,lo=bag('bagb',.284,.180,.335,.031,4,top_rows=4); return hi,lo
@part(.85)
def bag_heavy():
    s,hi,lo=bag('bagh',.312,.215,.385,.038,5,velcro=(.098,.262,.352),cut=.68); return hi,lo
def slab(key,w,h,d,cols,rows,wrows=(),pitch=.038,puff=.0014,m='cordura',edge=True,x=None,r=.004,sim=None,ww=.0254,out=.0009,step=.003,extra=None,den=1):
    s=Sock(w,h,d,r=r,cols=(cols,1),rows=rows,key=key,m=m,sim=sim or dict(grow=.03,pressure=1.5,bend=.5,frames=20),step=step,crumple=.0016); H=[s.hi()]
    w0=float(s.W(np.array([.5]))[0])
    if edge: H+=[hem(s,.0055),hem(s,h-.0055)]
    for z in wrows: X=float(s.W(np.array([z/h]))[0])/2-.008; H.append(s.webbing(z,-X,X,w=ww,pitch=pitch,puff=puff))
    if extra: H+=extra(s)
    return s,J(H),s.lo(out=out)
@part(.8)
def cummerbund(): s,hi,lo=slab('cumm',.30,.138,.009,12,3,(.030,.069,.108)); return hi,lo
@part(.8)
def shoulder():
    def ex(s): return [patch(s,-.02,.02,.012,.10,'velcro'),s.webbing(.165,-.024,.024,w=.02,pitch=.044,puff=.002),s.webbing(.215,-.024,.024,w=.02,pitch=.044,puff=.002),patch(s,-.02,.02,.255,.30,'webbing',th=.0016)]
    s,hi,lo=slab('shou',.056,.312,.013,2,13,sim=dict(grow=.05,pressure=3,bend=.5,frames=22),extra=ex); return hi,lo
@part(.7)
def sideplate():
    s,hi,lo=slab('side',lambda t:.168-.03*ss(.7,1,t),.175,.026,3,3,(.032,.070,.108),r=.010,out=.0011); return hi,lo
@part(.75)
def collar():
    s,hi,lo=slab('coll',.46,.078,.015,18,3,(.040,),r=.006,sim=dict(grow=.06,pressure=5,bend=.4,frames=26),pitch=.046); return hi,lo
@part(.75)
def throat(): s,hi,lo=slab('thro',lambda t:.115+.02*ss(.0,.9,t),.105,.015,3,2,(.045,),r=.007,sim=dict(grow=.06,pressure=5,bend=.4,frames=26)); return hi,lo
@part(.75)
def deltoid():
    s,hi,lo=slab('delt',lambda t:.17-.035*(1-ss(0,.35,t))-.05*ss(.6,1,t),.205,.015,8,7,(.052,.090,.128),r=.007,sim=dict(grow=.05,pressure=4,bend=.4,frames=26)); return hi,lo
@part(.75)
def groin():
    s,hi,lo=slab('groi',lambda t:.13+.08*ss(0,.85,t),.215,.015,4,6,(.075,.113,.151),r=.007,sim=dict(grow=.05,pressure=4,bend=.4,frames=26)); return hi,lo
@part(.8)
def beltpad():
    s,hi,lo=slab('belt',.47,.052,.0085,20,1,(.026,),pitch=.0375,puff=.0018,ww=.034,r=.003); return hi,lo
@part(.8)
def rigpanel():
    s,hi,lo=slab('rigp',.40,.142,.010,14,3,(.032,.071,.110),r=.004); return hi,lo
# ---------------------------------------------------------------------------- magazines and their pouches
def mag(hi,z0=.0,cut=.0,w=.063,d=.0225,L=.182,x=0.,y=.004,sag=.016):
    """rifle magazine standing on its lips, floor plate above"""
    n=9 if hi else 4; z=np.linspace(cut,1,n); bend=lambda t:-sag*(2*t-1)**2+sag*.2; l=[(-w/2+bend(t),t*L) for t in z]; r=[(w/2+bend(t),t*L) for t in z]; q=[prism(l+r[::-1],0,d,.0022,hi,'polymer',lr=.0016,back=hi)]
    b=bend(1.); q.append(prism([(-w/2+b-.0035,L-.003),(w/2+b+.003,L-.003),(w/2+b+.003,L+.010),(-w/2+b-.0035,L+.013)],-.0018,d+.0018,.0022,hi,'polymer',lr=.0016,back=hi))
    if hi:
        for i in range(8):
            t=.42+i*.066; q.append(rbox(w*.60,.0016,.0052,.0007,True,'polymer',(bend(t)-.004,d-.0004,t*L)))
        for sx in (-1,1): q.append(prism([(sx*w*.40+bend(t)+e,t*L) for t in np.linspace(.35,.97,7) for e in [0]]+[(sx*w*.40+bend(t)+.0035,t*L) for t in np.linspace(.97,.35,7)],d-.0005,d+.0012,.0006,True,'polymer'))
        q.append(rbox(.020,.0012,.004,.0004,True,'polymer',(b,d+.0016,L+.002)))
    return J(q).move((x,y,z0))
def magsock(key,w,h,d,n=1,sim=None):
    s=Sock(lambda t:w-.004*t,h,lambda t:d*(.92+.10*ss(0,.25,t)-.05*t),r=.010,cols=(3 if n==1 else 5,1),rows=5,key=key,sim=sim or dict(grow=.05,pressure=2.2,bend=.4,frames=26),step=.0026,crumple=.0026); return s
def shock(x0,z,d,w,zt,seed=0):
    """elastic cord from the pouch front over the magazine, with a pull tab"""
    a,b=cordloop([(x0-w/2,d+.001,z),(x0-w/2+.002,d+.0025,z+.03),(x0-w*.30,d+.001,zt-.004),(x0-w*.16,d*.55,zt+.0045),(x0,d*.42,zt+.006),(x0+w*.16,d*.55,zt+.0045),(x0+w*.30,d+.001,zt-.004),(x0+w/2-.002,d+.0025,z+.03),(x0+w/2,d+.001,z)]); return a,b
@part(1.1)
def magpouch():
    """open pouch with one rifle magazine, shock cord and pull tab"""
    s=magsock('magp',.080,.118,.033); H=[s.hi(),hem(s,.112,.011),hem(s,.006,.010),s.webbing(.074,-.033,.033,w=.0254,pitch=.033,puff=.0016),s.webbing(.030,-.033,.033,w=.0254,pitch=.033,puff=.0016)]
    m=lambda hi:mag(hi,.004,.0 if hi else .52,y=.0065,x=.004); zt=.004+.182+.010; a,b=shock(.002,.066,.034,.052,zt); tab=rbox(.018,.0022,.034,.0009,True,'webbing',(.002,.0315,zt-.030),(6,0,0)); tl=rbox(.018,.0022,.034,.0009,False,'webbing',(.002,.0315,zt-.030),(6,0,0),lr=0)
    lo=s.lo(out=.0011); return J([*H,m(True),a,tab]),J([lo,m(False),b,tl])
@part(1.)
def flappouch():
    """closed double pouch with a lid"""
    s=Sock(.104,.150,lambda t:.046*(.9+.14*ss(0,.3,t)),r=.012,cols=(4,1),rows=6,key='flap',sim=dict(grow=.06,pressure=3,bend=.4,frames=28),crumple=.003); H=[s.hi(),hem(s,.006,.010),s.webbing(.030,-.045,.045)]
    f=Sock(.110,.072,lambda t:.0545*(.96+.04*t),r=.013,cols=(4,1),rows=3,key='flapl',sim=dict(grow=.05,pressure=2.4,bend=.4,frames=24),crumple=.002); q=[f.hi(),hem(f,.0055,.010),f.webbing(.030,-.0127,.0127,pitch=.0254,puff=.001,w=.05)]
    lo=J([s.lo(out=.0012),f.lo(out=.0012).move((0,0,.081))]); return J([*H,J(q).move((0,0,.081))]),lo
@part(1.05)
def utility():
    """zipped pouch, well filled"""
    s=Sock(lambda t:.118-.010*ss(.8,1,t),.150,lambda t:.048*(.84+.2*ss(0,.35,t)-.12*ss(.7,1,t)),r=.017,cols=(4,1),rows=8,key='util',sim=dict(grow=.075,pressure=5,bend=.35,frames=32),crumple=.004); H=[s.hi(),s.webbing(.030,-.052,.052),s.webbing(.068,-.052,.052),hem(s,.112,.022),s.webbing(.112,-s.S[-1]/2+.004,s.S[-1]/2-.004,w=.0065,pitch=9,puff=0,th=.0026,m='metal')]
    a,b=cordloop([(.040,.052,.112),(.044,.057,.102),(.042,.056,.088),(.038,.055,.080)],.0024); return J([*H,rbox(.007,.005,.012,.001,True,'metal',(.040,.049,.106)),a]),J([s.lo(out=.0014),b])
@part(1.05)
def admin():
    """flat chest pouch: loop field, pen sleeves, zip"""
    s=Sock(.158,.108,lambda t:.024*(.9+.16*ss(0,.4,t)-.2*ss(.7,1,t)),r=.010,cols=(5,1),rows=5,key='admi',sim=dict(grow=.05,pressure=3,bend=.4,frames=26),crumple=.0028); H=[s.hi(),patch(s,-.066,.028,.018,.076),hem(s,.092,.016),s.webbing(.092,-.085,.085,w=.006,pitch=9,puff=0,th=.0024,m='metal'),patch(s,.034,.052,.012,.074,'elastic',bulge=.0035),patch(s,.054,.072,.012,.074,'elastic',bulge=.0035)]
    pen=lathe([(0,0),(.0045,.001),(.0045,.082),(.003,.087),(0,.088)],14,True,'polymer').move((.043,.0245,.016)); li=lathe([(0,0),(.0062,0),(.0062,.060),(.0080,.066),(.0080,.084),(.0068,.084),(.0062,.081),(0,.081)],16,True,'metal').move((.063,.0255,.014)); pl=lathe([(.0045,.0),(.0045,.018),(0,.020)],5,False,'polymer').move((.043,.0245,.084)); ll=lathe([(.0070,0),(.0082,.008),(.0082,.026),(0,.024)],7,False,'metal').move((.063,.0255,.072))
    a,b=cordloop([(-.058,.0245,.092),(-.062,.030,.084),(-.060,.029,.070)],.0022); return J([*H,pen,li,a]),J([s.lo(out=.0012),pl,ll,b])
@part(1.)
def medical():
    """tear-off medical pouch, pull tab in the signal colour"""
    s=Sock(.158,.118,lambda t:.056*(.82+.22*ss(0,.4,t)-.10*ss(.75,1,t)),r=.018,cols=(5,1),rows=6,key='medi',sim=dict(grow=.07,pressure=5,bend=.35,frames=32),crumple=.004); H=[s.hi(),hem(s,.006,.010),s.webbing(.030,-.100,.100,pitch=.05),s.webbing(.086,-.100,.100,w=.020,pitch=9,puff=0),patch(s,-.024,.024,.044,.074,'velcro')]; tab=lambda h:rbox(.022,.0045,.044,.0016,h,'accent',(.052,.0585,.050),(0,8,0),lr=0)
    return J([*H,tab(True)]),J([s.lo(out=.0014),tab(False)])
def bowl(s,depth,m='lining'):
    """turns the upper cap into a sunk inner side: open pouch"""
    k=slice(s.o_top,s.o_top+s.ncap*s.nc); G=s.V[k].reshape(s.ncap,s.nc,3); t=np.linspace(0,1,s.ncap+1)[1:]; G[...,2]-=(depth*np.sin(np.pi*np.minimum(t*1.0,1))**.7)[:,None]; s.V[k]=G.reshape(-1,3); mm=np.full(len(s.V),float(s.m)); mm[k]=M[m]; s.m=mm; return s
@part(.85)
def dump():
    """half open sack"""
    s=Sock(lambda t:.165+.035*np.sin(np.pi*np.minimum(t*1.25,1))-.012*ss(.85,1,t),.215,lambda t:.030+.050*np.sin(np.pi*np.clip(t*.95+.08,0,1))**.8+.012*ss(.85,1,t),r=.022,cols=(6,1),rows=10,cap=3,key='dump',sim=dict(grow=.10,pressure=2.4,bend=.18,gravity=.8,frames=36),pin_z=.35,crumple=.008); bowl(s,.05)
    cord=s.webbing(.203,-s.S[-1]/2+.002,s.S[-1]/2-.002,w=.018,pitch=.022,puff=.0022,m='binding'); a,b=cordloop([(.058,.052,.204),(.066,.060,.190),(.062,.058,.168),(.064,.057,.150)],.0024)
    return J([s.hi(),cord,s.webbing(.06,-.05,.05),lathe([(0,0),(.006,.001),(.007,.008),(.006,.016),(0,.017)],14,True,'polymer').move((.063,.0575,.150)),a]),J([s.lo(out=.0014),b,rbox(.012,.011,.016,.001,False,'polymer',(.063,.052,.150),lr=0)])
@part(1.)
def smoke():
    """smoke canister in a short open pouch"""
    s=Sock(.068,.078,.060,r=.026,cols=(2,1),rows=3,key='smok',sim=dict(grow=.05,pressure=2.5,bend=.4,frames=24),crumple=.002); H=[s.hi(),hem(s,.072,.011),s.webbing(.036,-.045,.045,pitch=.045)]; at=(0,.031,.010)
    can=[(0,0),(.0285,0),(.0285,.052),(.0290,.053),(.0290,.066),(.0285,.067),(.0285,.112),(.0265,.116),(.0120,.118),(.0120,.126),(.0085,.128),(.0085,.140),(0,.141)]; c=lathe(can,40,True,'metal'); c.m[(c.V[:,2]>.0525)&(c.V[:,2]<.0665)]=M['accent']
    lev=lambda h:prism([(.0285,.066),(.0315,.066),(.0315,.120),(.0150,.146),(-.010,.146),(-.010,.141),(.012,.141),(.0285,.117)],-.006,.006,.0008,h,'gunmetal'); ring=[(-.010+.012*math.cos(t),-.004+.002*math.sin(t),.128+.012*math.sin(t)) for t in np.linspace(0,2*np.pi,17)]
    lo=lathe([(.0290,.050),(.0290,.112),(.0265,.117),(.0110,.118),(.0090,.140),(0,.141)],14,False,'metal'); return J([*H,c.move(at),lev(True).move(at,(0,0,55)),tube(np.array(ring),.0009,8,'gunmetal').move(at,(0,0,20))]),J([s.lo(out=.0011),lo.move(at),lev(False).move(at,(0,0,55))])
@part(1.1,False,.0045)
def radio():
    """hand-held radio in its pouch; aerial and cables are added when it is worn"""
    s=Sock(.074,.108,.044,r=.009,cols=(3,1),rows=4,key='radi',sim=dict(grow=.045,pressure=2.2,bend=.4,frames=24),crumple=.0018); H=[s.hi(),hem(s,.102,.011),hem(s,.006,.010),s.webbing(.052,-.052,.052,pitch=.050)]
    def r(hi):
        q=[rbox(.064,.034,.150,.0035,hi,'polymer',(0,.005,.006),lr=.003),lathe([(.0095,0),(.0095,.013),(.0085,.0155),(0,.0155)] if hi else [(.0095,0),(.0095,.0155),(0,.0155)],20 if hi else 9,hi,'polymer').move((-.020,.020,.155)),lathe([(.0075,0),(.0075,.010),(0,.0105)],18 if hi else 6,hi,'rubber').move((.000,.020,.155)),lathe([(.0085,0),(.0085,.008),(.0060,.009),(.0060,.022),(0,.022)] if hi else [(.0080,0),(.0065,.022),(0,.022)],18 if hi else 6,hi,'gunmetal').move((.021,.020,.155))]
        if hi:
            q+=[rbox(.040,.0012,.020,.0005,True,'screen',(-.004,.0385,.124)),rbox(.046,.0009,.026,.0005,True,'rubber',(-.004,.0385,.121))]
            q+=[rbox(.0085,.0014,.0045,.0008,True,'rubber',(-.018+j*.0125,.0385,.108+i*.0062)) for i in range(2) for j in range(4)]+[rbox(.0025,.0012,.003,.0004,True,'polymer',(-.020+a*math.cos(t),.020+a*math.sin(t),.1555)) for a in (.0098,) for t in np.linspace(0,6.28,13)[:-1]]
            q+=[rbox(.004,.004,.13,.001,True,'polymer',(sx*.031,.008+k*.011,.012)) for sx in (-1,1) for k in (0,1,2)]
        return J(q)
    a,b=cordloop([(-.030,.045,.085),(-.029,.044,.115),(-.026,.030,.158),(0,.012,.1605),(.026,.030,.158),(.029,.044,.115),(.030,.045,.085)],.0019); return J([*H,r(True),a]),J([s.lo(out=.0011),r(False),b])
@part(1.2,False,.004)
def tourniquet():
    """folded tourniquet with windlass, held by two elastic loops"""
    def q(hi):
        L=[prism([(-.078,.002),(-.072,-.0005),(.072,-.0005),(.078,.002),(.078,.013),(.070,.0165),(-.070,.0165),(-.078,.013)],-.019,.019,.0022 if hi else 0,hi,'webbing',lr=0)]
        L.append(rbox(.052,.034,.0045,.0012,hi,'polymer',(.012,-.017,.0165),lr=0)); L.append(lathe([(0,-.047),(.0040,-.0465),(.0046,-.040),(.0040,-.010),(.0040,.010),(.0046,.040),(.0040,.0465),(0,.047)] if hi else [(0,-.047),(.0046,-.044),(.0046,.044),(0,.047)],18 if hi else 6,hi,'polymer','x').move((.010,0,.0265),(0,0,14)))
        if hi: L+=[lathe([(.0048,-.036+i*.004),(.0051,-.0345+i*.004),(.0048,-.033+i*.004)],18,True,'polymer','x').move((.010,0,.0265),(0,0,14)) for i in range(18)]
        for x in (-.024,.030) if hi else (): L.append(rbox(.005,.032,.013,.0012,True,'polymer',(x+.004,-.016,.018)))
        for x in (-.050,.052): L.append(prism([(-.0205,-.002),(.0205,-.002),(.0215,.014),(.018,.0185),(-.018,.0185),(-.0215,.014)],-.010,.010,.0015 if hi else 0,hi,'elastic').move((x,0,0),(0,0,90)))
        return J(L).map(lambda V:np.stack([V[:,0],V[:,2],-V[:,1]],1))                      # lies flat: height towards the viewer (y)
    return q(True),q(False)
@part(1.1,False,.003)
def chemlight(): 
    p=[(0,0),(.0035,.0005),(.0045,.006),(.0068,.010),(.0072,.016),(.0072,.125),(.0060,.131),(0,.133)]; return J([lathe(p,24,True,'light'),lathe([(.0078,.050),(.0082,.052),(.0082,.066),(.0078,.068)],24,True,'elastic')]),lathe([(.0046,0),(.0074,.012),(.0076,.125),(0,.132)],8,False,'light')
@part(1.2,False,.0035)
def ptt():
    """press-to-talk switch box"""
    o=[(.021*math.copysign(abs(math.cos(t))**.7,math.cos(t)),.030*math.copysign(abs(math.sin(t))**.7,math.sin(t))) for t in np.linspace(0,2*np.pi,33)[:-1]]
    hi=J([prism(o,0,.017,.003,True,'polymer'),lathe([(.0165,.0),(.0165,.0030),(.0135,.0055),(0,.0062)],32,True,'rubber','y').move((0,.0165,.006)),lathe([(.0185,0),(.0185,.0022),(.0170,.0030)],32,True,'polymer','y').move((0,.0165,.006)),rbox(.022,.0015,.007,.0005,True,'polymer',(0,.0165,-.021)),*[lathe([(.0045,0),(.0045,.009),(.0030,.011),(0,.011)],14,True,'rubber').move((x,.0085,.028)) for x in (-.008,.008)],lathe([(.0045,0),(.0045,.009),(.0030,.011),(0,.011)],14,True,'rubber').move((0,.0085,-.040))])
    return hi,J([prism(o[::4],0,.017,0,False,'polymer',lr=.002),lathe([(.0165,0),(.0140,.0055),(0,.0060)],12,False,'rubber','y').move((0,.0165,.006))])
@part(1.15,False,.0035)
def buckle():
    """side release buckle, lies along x"""
    pr=[(-.030,-.017),(-.012,-.019),(-.010,-.0165),(.008,-.0165),(.012,-.019),(.030,-.018),(.030,.018),(.012,.019),(.008,.0165),(-.010,.0165),(-.012,.019),(-.030,.017)]
    hi=J([prism(pr,0,.0085,.0018,True,'polymer'),rbox(.016,.002,.022,.0008,True,'polymer',(-.001,.0075,-.011)),rbox(.004,.003,.030,.0008,True,'polymer',(-.024,.0075,-.015)),rbox(.004,.003,.030,.0008,True,'polymer',(.024,.0075,-.015))]); return hi,prism([pr[i] for i in (0,1,4,5,6,7,10,11)],0,.0088,0,False,'polymer',lr=.0015,back=False)
@part(1.3,False,.0035)
def beltbuckle():
    o=[(-.034,-.016),(-.022,-.023),(.022,-.023),(.034,-.016),(.034,.016),(.022,.023),(-.022,.023),(-.034,.016)]
    hi=J([prism(o,0,.011,.002,True,'metal'),prism([(x*.55,z*.62) for x,z in o],.010,.0128,.001,True,'gunmetal'),*[rbox(.010,.004,.016,.0012,True,'metal',(sx*.030,.0085,-.008)) for sx in (-1,1)],*[lathe([(.0028,0),(.0028,.0012),(.0016,.0018),(0,.0018)],14,True,'gunmetal','y').move((sx*.017,.0108,sz*.017)) for sx in (-1,1) for sz in (-1,1)]]); return hi,prism(o,0,.0118,0,False,'metal',lr=.002,back=False)
# ---------------------------------------------------------------------------- pistol and holster
def pistol(hi):
    """x backwards, z up (barrel points down), y away from the leg; origin: muzzle, middle of the slide"""
    b=.0016; Q=[]; P=lambda poly,y0,y1,r=b,m='gunmetal',lr=.0012: Q.append(prism(poly,y0,y1,r,hi,m,lr=lr if not hi else 0))
    P([(-.0145,0 if hi else .100),(.0125,0 if hi else .100),(.0125,.186),(-.0145,.186)],-.0135,.0135,.0025,'gunmetal',.0022)                                   # slide
    grip=[(.0125,.030 if hi else .1),(.0230,.030 if hi else .1),(.0235,.105),(.030,.112),(.112,.121),(.114,.163),(.060,.170),(.036,.180),(.030,.197),(.0125,.194)]; P(grip,-.0140,.0140,.0045,'polymer',.0035)
    P([(.110,.1195),(.1185,.1200),(.1200,.1655),(.112,.1650)],-.0150,.0150,.0015,'polymer',.0012)   # floor plate
    if hi:
        for i in range(7): Q.append(rbox(.020,.0282,.0021,.0006,True,'gunmetal',(-.001,-.0141,.148+i*.0044)))
        Q.append(prism([(.036,.118),(.106,.1245),(.108,.158),(.058,.165),(.040,.160)],-.0152,.0152,.0014,True,'rubber')); Q.append(rbox(.006,.009,.008,.001,True,'gunmetal',(-.0165,-.0045,.172))); Q.append(lathe([(0,-.0150),(.0035,-.0150),(.0035,.0150),(0,.0150)],16,True,'gunmetal','y').move((.030,0,.128)))
    else: Q.append(rbox(.007,.009,.009,.001,False,'gunmetal',(-.0165,-.0045,.172),lr=0))
    return J(Q)
@part(1.05,False,.004)
def holster():
    """hard thigh holster on its plate, pistol inside. x backwards, y away from the leg, z up"""
    at=(-.008,.032,.028); sh=[(-.030,.006),(-.024,-.004),(.018,-.004),(.026,.008),(.028,.040),(.058,.052),(.062,.092),(.052,.108),(.016,.112),(.010,.150),(-.026,.150),(-.030,.140)]
    pl=[(-.050,.010),(-.040,-.004),(.044,-.004),(.054,.010),(.054,.128),(.036,.150),(.028,.226),(-.026,.226),(-.036,.150),(-.050,.128)]
    def q(hi):
        L=[pistol(hi).move(at),prism(sh,.012,.052,.0045,hi,'kydex',lr=.004,back=hi).move((-.004,0,.020)),prism(pl,0,.0075,.002,hi,'polymer',lr=.0015,back=hi)]
        if hi:
            L+=[prism([(x*.62+.000,z*.80+.012) for x,z in sh],.051,.0535,.0012,True,'kydex').move((-.004,0,.020)),prism([(-.026,.010),(-.020,.010),(-.020,.120),(-.026,.120)],.049,.0540,.0015,True,'kydex').move((-.004,0,.020)),prism([(-.030,.118),(.016,.118),(.020,.150),(-.030,.160)],.010,.055,.004,True,'polymer').move((-.004,0,.020))]
            L+=[lathe([(.0052,0),(.0052,.0016),(.0036,.0026),(.0022,.0014),(0,.0014)],18,True,'metal','y').move((x,y,z)) for x,y,z in ((.020,.0525,.045),(-.028,.0535,.040),(.044,.0525,.085),(.044,.0075,.018),(-.040,.0075,.018),(.044,.0075,.118),(-.040,.0075,.118),(0,.0075,.205),(0,.0075,.180))]
            L+=[rbox(.006,.0012,.070,.0005,True,'polymer',(sx*.044,.0072,.034)) for sx in (-1,1)]
        else: L.append(prism([(-.030,.118),(.016,.118),(.020,.150),(-.030,.160)],.010,.055,0,False,'polymer',lr=.003,back=False).move((-.004,0,.020)))
        return J(L)
    return q(True),q(False)
@part(1.05,False,.004)
def pistolmags():
    """two pistol magazines in a hard double pouch"""
    def q(hi):
        L=[]
        for x in (-.020,.020): L+=[prism([(-.0170,0),(.0170,0),(.0178,.080),(-.0178,.086)],0,.029,.004,hi,'kydex',lr=.0032,back=hi).move((x,0,0),(0,0,0)),prism([(-.0135,.02 if hi else .078),(.0135,.02 if hi else .078),(.0135,.112),(-.0135,.112)],.004,.024,.0018,hi,'gunmetal',lr=.0014,back=hi).move((x,0,0)),prism([(-.0150,.111),(.0155,.111),(.0155,.119),(-.0150,.121)],.0028,.0255,.0016,hi,'polymer',lr=.0012,back=hi).move((x,0,0))]
        if hi: L+=[lathe([(.0045,0),(.0045,.0014),(.0030,.0022),(0,.0012)],16,True,'metal','y').move((x,.0288,z)) for x in (-.020,.020) for z in (.018,.066)]+[prism([(-.010,.026),(.010,.026),(.011,.058),(-.011,.058)],.028,.0302,.001,True,'kydex').move((x,0,0)) for x in (-.020,.020)]
        return J(L)
    return q(True),q(False)
# ---------------------------------------------------------------------------- pack
@part(.62)
def pack():
    s=Sock(lambda t:.262-.030*(1-ss(0,.14,t))-.050*ss(.72,1,t),.425,lambda t:.118*(.78+.24*ss(0,.25,t)-.34*ss(.66,1,t)),r=.040,cols=(7,1),rows=12,cap=2,key='pack',sim=dict(grow=.075,pressure=7,bend=.30,gravity=.3,frames=34),step=.0042,crumple=.007); L=s.S[-1]/2
    H=[s.hi(),*[s.webbing(z,-.096,.096) for z in (.236,.274,.312)],hem(s,.352,.026),s.webbing(.352,-L+.006,L-.006,w=.0075,pitch=9,puff=0,th=.0030,m='metal'),*[J([s.webbing(z,-L+.004,L-.004,w=.019,pitch=9,puff=0,th=.0020)]) for z in (.085,.205)]]
    a,b=cordloop([(.075,.108,.352),(.080,.114,.338),(.078,.115,.318),(.074,.113,.306)],.0026); return J([*H,a]),J([s.lo(out=.0022),b])
@part(.8)
def packpocket():
    s=Sock(lambda t:.198-.02*ss(.75,1,t),.165,lambda t:.046*(.75+.30*ss(0,.35,t)-.18*ss(.75,1,t)),r=.020,cols=(6,1),rows=6,key='pckp',sim=dict(grow=.075,pressure=5,bend=.35,frames=30),step=.0032,crumple=.004); L=s.S[-1]/2; return J([s.hi(),hem(s,.132,.022),s.webbing(.132,-L+.004,L-.004,w=.007,pitch=9,puff=0,th=.0026,m='metal'),patch(s,-.050,.050,.045,.105,'velcro'),hem(s,.006,.010)]),s.lo(out=.0013)
# ---------------------------------------------------------------------------- flat templates (straps and cables take their picture from these)
def flat(w,h,m,hi_extra=None,step=.002,bump=0.):
    n=max(2,round(w/step)); k=14; A,B=np.meshgrid(np.linspace(0,w,n+1),np.linspace(-h/2,h/2,k+1)); d=h/2-np.abs(B); y=-.0011*(1-ss(0,.0011,d))+(bump(A,B) if bump else 0); V=np.stack([A.ravel(),y.ravel(),B.ravel()],1); F=grid_faces(k+1,n+1); hi=Mesh(V,F,M[m],A.ravel(),B.ravel(),d.ravel(),A.ravel()); c=8
    X=np.linspace(0,w,c+1); L=np.concatenate([np.stack([X,0*X,0*X+z],1) for z in (-h/2,h/2)]); f=grid_faces(2,c+1); return hi,Mesh(L,f,M[m],uv=[L[q][:,[0,2]]*[1,1] for q in f],isl=[0]*len(f))
def flatx(*a,**k): hi,lo=flat(*a,**k); g=lambda q:Mesh(q.V,[f[::-1] for f in q.F],q.m,q.a,q.b,q.sd,q.sr,None if q.uv is None else [u[::-1] for u in q.uv],q.isl); return g(hi),g(lo)
@part(.9)
def web25(): return flatx(.42,.0254,'webbing')
@part(.9)
def web38(): return flatx(.42,.038,'webbing')
@part(.9)
def cable(): return flatx(.30,.0170,'rubber',bump=lambda a,b:.0006*np.sin(a/.0036*2*np.pi)*(ss(0,.004,.0085-np.abs(b))))
@part(.9)
def cord(): return flatx(.20,.0140,'cord')
@part(1.0)
def marker(): return [q.move((-.044,0,0)) for q in flatx(.088,.052,'accent')]
@part(1.0)
def markerlong(): return [q.move((-.030,0,0)) for q in flatx(.060,.040,'accent')]
def build(names=None):
    out={}
    for n,(f,den,soft,ext) in PARTS.items():
        if names and n not in names: continue
        hi,lo=f(); out[n]=dict(hi=hi,lo=lo,den=den,soft=soft,ext=ext)
    return out
