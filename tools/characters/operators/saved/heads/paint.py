"""paint.py [face ...]: skin of the heads. Photo of the Rocketbox man without its light, plus pores, wrinkles, stubble, oil, and the variants weathered / dirt / sweat.
 -> tex/<face>_<variant>_{color,normal,orm}.png  2048 (color with alpha for the cards at the bottom; orm: AO, roughness, .4 = skin as in src/characters/materials.js)"""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import numpy as np; from PIL import Image; from scipy import ndimage as ni
R='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/Professions/'; N=2048
SRC=dict(beard='Delivery_Male_01/Textures/m112',goatee='Sports_Male_01/Textures/m021',stubble='Police_Male_07/Textures/m176',buzz='Military_Male_04/Textures/sm005')
# linear skin tone, hair colour, iris, amount of drawn stubble, age (wrinkles)
LOOK=dict(beard=dict(tone=(.345,.183,.115),hair=(.022,.015,.011),iris=((.115,.075,.030),(.05,.075,.045)),stub=.55,age=1.0),goatee=dict(tone=(.40,.222,.152),hair=(.060,.036,.022),iris=((.045,.080,.105),(.095,.120,.125)),stub=.9,age=.7),
          stubble=dict(tone=(.345,.195,.125),hair=(.018,.014,.012),iris=((.060,.030,.012),(.10,.055,.02)),stub=1.0,age=.8),buzz=dict(tone=(.175,.090,.052),hair=(.014,.011,.009),iris=((.035,.018,.009),(.07,.035,.014)),stub=.7,age=.8))
G=lambda a,s:ni.gaussian_filter(a,(s,s)+(0,)*(a.ndim-2),mode='nearest') if s<12 else up(ni.gaussian_filter(dn(a),(s/4,s/4)+(0,)*(a.ndim-2),mode='nearest'))
def dn(a): return a[:N,:N].reshape(N//4,4,N//4,4,*a.shape[2:]).mean((1,3))
def up(a,k=4): return ni.zoom(a,(k,k)+(1,)*(a.ndim-2),order=1,grid_mode=True,mode='nearest')
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
lin=lambda c:np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
mix=lambda a,b,t:a+(b-a)*(t[...,None] if np.ndim(t)==2 and np.ndim(a)==3 else t)
def noise(s,seed,oct=1):
    r=np.random.default_rng(seed); o=np.zeros((N,N),np.float32)
    for i in range(oct):
        m=max(2,int(N/s*2**i)); k=ni.zoom(r.normal(size=(m+3,m+3)).astype(np.float32),N/m,order=3 if m<600 else 1)[:N,:N]; o+=k[:N,:N]*.55**i
    return o/o.std()
def seg(px,pz,pts):
    """distance of every texel to a polyline in the front view, and the place along it 0..1"""
    best=np.full(px.shape,9.,np.float32); at=np.zeros(px.shape,np.float32); n=len(pts)-1
    for i in range(n):
        a,b=np.array(pts[i]),np.array(pts[i+1]); d=b-a; t=np.clip(((px-a[0])*d[0]+(pz-a[1])*d[1])/(d@d),0,1); q=np.hypot(px-a[0]-t*d[0],pz-a[1]-t*d[1]); m=q<best; best[m]=q[m]; at[m]=((i+t)/n)[m]
    return best,at
def splat(img,x,y,r,val,fall=2.):
    """round spots, summed"""
    R_=int(np.ceil(r.max()))+1; o=np.arange(-R_,R_+1); X,Y=np.meshgrid(o,o); xi,yi=np.round(x).astype(int),np.round(y).astype(int)
    for dx,dy in zip(X.ravel(),Y.ravel()):
        d=np.hypot(xi+dx-x,yi+dy-y)/r; w=np.clip(1-d**fall,0,1); m=(w>0)&(xi+dx>=0)&(xi+dx<N)&(yi+dy>=0)&(yi+dy<N); np.add.at(img,(yi[m]+dy,xi[m]+dx),(w*val)[m])
def scatter(rng,prob,n):
    """n places with the density prob (N,N)"""
    y=rng.random(n*4)*(N-1); x=rng.random(n*4)*(N-1); k=rng.random(n*4)<prob[y.astype(int),x.astype(int)]; return x[k][:n],y[k][:n]
def tilt(h,k): gx=ni.sobel(h,1,mode='nearest')/8; gy=ni.sobel(h,0,mode='nearest')/8; return np.stack([-gx*k,gy*k],-1)     # green up
def hairs(rng,prob,n,ln,wd,dirx,diry,bend=.35):
    """dark short strokes -> coverage image; dir = growth direction in the picture"""
    img=np.zeros((N,N),np.float32); x,y=scatter(rng,prob,n); m=len(x); a=rng.normal(size=m)*bend; dx0,dy0=dirx[y.astype(int),x.astype(int)],diry[y.astype(int),x.astype(int)]; dx=dx0*np.cos(a)-dy0*np.sin(a); dy=dx0*np.sin(a)+dy0*np.cos(a); L=ln*(.6+.8*rng.random(m)); st=int(ln*1.4*2)
    for i in range(st):
        t=i/st; px,py=x+dx*L*t,y+dy*L*t; w=wd*(1-t*.75); xi,yi=np.floor(px).astype(int),np.floor(py).astype(int); fx,fy=px-xi,py-yi
        for ox,oy,q in ((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)): k=(xi+ox>=0)&(xi+ox<N)&(yi+oy>=0)&(yi+oy<N); np.maximum.at(img,(yi[k]+oy,xi[k]+ox),(q*w)[k])
    return img
def base(face):
    L=LOOK[face]; g=np.load(f'{HERE}/tmp/{face}.npz'); rng=np.random.default_rng(abs(hash(face))%999 if False else len(face)*7); P=up(g['pos'],2); nor=up(g['nor'],2); ao=G(up(g['ao'],2),2); x,y,z=P[...,0],P[...,1],P[...,2]; ax=np.abs(x)
    rd=lambda t:np.asarray(Image.open(f'{R}{SRC[face]}_head_{t}.tga').convert('RGB'),np.float32)/255
    c=lin(rd('color')).astype(np.float32); nm=rd('normal')*2-1; lum=np.sqrt(c@np.float32([.3,.6,.1]))
    front=S(.02,.07,y); lips=S(1.05,.85,np.hypot(x/.0265,(z-1.6715)/np.where(z>1.6715,.0085,.0105)))*S(.13,.145,y); eyes=S(1.15,.95,np.maximum(np.hypot((ax-.0335)/.0145,(z-1.7425)/.0068),0))*front
    brow=S(.0095,.006,np.abs(z-(1.7655-.0028*((ax-.034)/.018)**2)))*S(.053,.049,ax)*S(.008,.012,ax)*front
    # beard: lower face and upper neck
    zb=np.interp(y,[-.01,.03,.06,.10,.13,.15],[1.715,1.728,1.712,1.692,1.681,1.690]); beard=S(zb+.004,zb-.010,z)*S(1.585,1.612,z)*S(-.002,.018,y)*(1-S(.8,.5,np.hypot(ax/.026,(z-1.6705)/.0105)))
    # hair and cloth of the photo = clearly darker than the skin around
    w=((lum>.33 if face!='buzz' else lum>.24)&(c[...,0]>c[...,2]*1.25)).astype(np.float32)*(1-lips)*(1-eyes); ref=G(lum*w,60)/np.maximum(G(w,60),1e-3); dark=1-S(.62,.86,lum/np.maximum(ref,.2))
    hairy=np.clip(dark,0,1)
    if face=='beard': bare=front*S(1.690,1.697,z)*S(1.797,1.793,z)*S(.069,.063,ax)*(1-np.clip(G(brow,5)*2.5,0,1))*(1-np.clip(G(eyes,5)*2.5,0,1))*(1-S(.0,.6,G(beard,4))*S(1.700,1.692,z)); hairy*=1-bare; w=np.maximum(w,bare); cap=((z>1.7950)|((z>np.interp(y,[-.05,.03,.06,.10,.14],[1.69,1.705,1.747,1.772,1.7795]))&(dark>.30))).astype(np.float32); cap=G(ni.binary_dilation(ni.binary_opening(ni.binary_closing(cap>.5,iterations=9),iterations=6),iterations=7).astype(np.float32),1.5); hairy=np.maximum(hairy,cap); w*=1-cap
    # delight: replace the slow colour waves by an even tone
    skinw=np.clip(w*(1-hairy),0,1); sg=13 if face=='beard' else 26; k=G(skinw,sg); slow=(G(c*skinw[...,None],sg)+G(c*skinw[...,None],110)*.02)/np.maximum(k+.02*G(skinw,110),1e-4)[...,None]; tone=np.float32(L['tone']); med=np.median(slow[(front>.9)&(k>.5)],0)
    flat=c/np.maximum(slow,.02); keep=(slow/med)**(.10 if face=='beard' else .22); scalp=S(.05,-.0,y)*S(1.70,1.74,z)+S(1.805,1.82,z); scalp=np.clip(scalp,0,1); sk=np.clip(flat,0,1.9)**.85*keep*tone; hair_c=c/np.maximum(med,.02)*tone*1.0
    if face=='beard': hair_c=mix(hair_c,np.float32([.030,.029,.022])*(lum/np.maximum(G(lum,40),.03))[...,None]**1.6,cap)
    col=mix(sk,hair_c,G(hairy,1.2)); np.save(f'{HERE}/tmp/{face}_hair.npy',dn(hairy*(1-(cap if face=='beard' else 0)))); b_=(beard>.8)&(hairy>.6); print('hair mean',col[b_].mean(0) if b_.any() else 0)
    # regions: blood in nose, cheeks, ears; olive forehead; tired eyes
    nose=np.exp(-(ax/.014)**2-((z-1.712)/.016)**2)*S(.14,.16,y); cheek=np.exp(-((ax-.048)/.017)**2-((z-1.708)/.017)**2)*front; ear=S(.077,.084,ax)*S(.05,.03,y)*S(1.70,1.71,z)*S(1.775,1.765,z); fore=S(1.768,1.782,z)*front; bag=np.exp(-((ax-.033)/.016)**2-((z-1.7315)/.0055)**2)*front; neck=S(1.635,1.60,z)
    n1,n2,n3=noise(170,1,3),noise(46,2,3),noise(14,3,3); blood=.55*nose+.42*cheek+.6*ear+.25*neck*S(.0,1.5,n1)+.10*n2*.5; free=(1-hairy)[...,None]
    def tint(col,rgb,a): return col*(1+(np.float32(rgb)-1)*np.clip(a,-1,1.5)[...,None])
    col=tint(col,(1.06,.80,.76),blood); col=tint(col,(.97,.98,.88),fore*.7); col=tint(col,(.80,.70,.76),bag*.62); col=tint(col,(.93,.90,.86),.35*np.clip(n1,-1.5,1.5)); col=tint(col,(1.03,.93,.90),.35*n3)
    # broken veins and freckles, moles
    fr=np.zeros((N,N),np.float32); px,py=scatter(rng,np.clip((cheek+nose*.6+fore*.35+neck*.2)*(.4+.6*(n2>0)),0,1)*.9,260); splat(fr,px,py,1.4+2.2*rng.random(len(px))**3,.25+.35*rng.random(len(px))); px,py=scatter(rng,front*.5+neck*.3,14); splat(fr,px,py,2.5+2.5*rng.random(len(px)),np.full(len(px),.7)); col=mix(col,tone*np.float32([.45,.36,.30]),np.clip(G(fr,.8),0,.75)*(1-hairy)*(1-lips))
    lip=(tone*np.float32([.80,.60,.62])) if face!='buzz' else tone*np.float32([.95,.72,.72]); fl=np.clip(c/np.maximum(G(c,14),.02),.4,1.6); col=mix(col,lip*fl,lips*.8)
    # shape: photo detail + pores + wrinkles (height in texel units)
    q=np.clip(lum/np.maximum(ref,.2),0,1.5)*(1-lips*.5); h=(G(q,.7)-G(q,5))*3.2*(1-hairy*.4); h*=(1-scalp*.3)
    pores=np.zeros((N,N),np.float32); dens=np.clip(.30+.7*nose+.55*cheek+.35*fore-.25*neck,0,1)*(1-lips)*(1-eyes)*(1-hairy)*(1-scalp); px,py=scatter(rng,dens,52000); splat(pores,px,py,.9+.95*rng.random(len(px)),.35+.65*rng.random(len(px)),1.6); pores=np.clip(pores,0,1.4)
    wr=np.zeros((N,N),np.float32); A=L['age']
    def line(pts,wid,dep,fade=.25):
        nonlocal wr
        jx=x+.0006*n2; jz=z+.0005*n2+.0002*n3; d,t=seg(jx,jz,pts); wr=np.maximum(wr,np.exp(-(d/wid)**2)*dep*S(0,fade,t)*S(1,1-fade,t)*front)
    for zz,de in ((1.7785,.7),(1.7875,.9),(1.797,.6)): line([(-.044,zz-.002),(-.022,zz+.0022),(0,zz-.0008),(.022,zz+.0018),(.045,zz-.003)],.0011,de*.85*A)
    for s in (-1,1):
        line([(s*.0080,1.753),(s*.0088,1.760),(s*.0075,1.768)],.0019,.45*A,.45)
        for dz,l in ((.004,.010),(.0005,.0125),(-.0035,.010)): line([(s*.0495,1.7425+dz*.35),(s*(.0495+l*.5),1.7425+dz*.8),(s*(.0495+l),1.7425+dz*1.5)],.0008,.8*A,.35)
        line([(s*.0165,1.7215),(s*.0225,1.708),(s*.0305,1.690),(s*.0335,1.676)],.0017,.85*A,.3); line([(s*.020,1.7365),(s*.030,1.7305),(s*.043,1.732)],.0010,.8*A,.35); line([(s*.022,1.7325),(s*.032,1.7265),(s*.044,1.7285)],.0010,.45*A,.4)
    for zz in (1.606,1.594): d=np.abs(z+.0015*n1*.6-zz); nk=np.exp(-(d/.0019)**2)*A*S(.02,.05,y)*np.clip(.55+.5*n1,0,1); h-=nk*1.1; col*=(1-.13*nk)[...,None]
    wr*=(1-hairy)*(1-lips); h-=pores*.38+wr*1.7; h+=.10*noise(3.2,8)*(1-lips)*(1-hairy)
    col*=(1-.20*np.clip(pores,0,1)*free[...,0]-.26*np.clip(wr,0,1))[...,None]
    # stubble: shade under the skin and single hairs, growing down and to the back
    gy=np.stack(np.gradient(z)[::-1],-1); gy/=np.maximum(np.linalg.norm(gy,axis=-1),1e-9)[...,None]; dx,dy=-gy[...,0]+.25*np.sign(np.arange(N)-N/2)[None],-gy[...,1]; l=np.hypot(dx,dy)+1e-6; dx/=l; dy/=l
    stb=beard*L['stub']*np.clip(.75+.35*n2,0,1.2); tash=S(.031,.026,ax)*S(1.6785,1.6805,z)*S(1.6965,1.692,z)*S(.14,.15,y); stb=np.clip(stb+tash*L['stub']*.6,0,1); hc=np.float32(L['hair']); shade=np.clip(G(stb,5),0,1)
    col=mix(col,col*np.float32([.70,.75,.80])+hc*.12,shade*.52*(1-hairy)); st=hairs(rng,np.clip(stb*(1-hairy*.5),0,1),26000,7.5,.95,dx,dy); st*=(1-lips); col=mix(col,hc,np.clip(st,0,1)*.80); h+=st*.9
    return dict(L=L,P=P,col=col,h=h,nm=nm,ao=ao,hairy=hairy,lips=lips,eyes=eyes,stb=stb,st=st,scalp=scalp,front=front,nose=nose,cheek=cheek,fore=fore,neck=neck,ear=ear,pores=pores,wr=wr,n=(n1,n2,n3),rng=rng,brow=brow,bag=bag,beard=beard,face=face)
def finish(B,var):
    P,L,rng=B['P'],B['L'],np.random.default_rng(5); x,y,z=P[...,0],P[...,1],P[...,2]; ax=np.abs(x); n1,n2,n3=B['n']; col=B['col'].copy(); h=B['h'].copy(); hair=B['hairy']; ao=B['ao']; cav=np.clip(1-ao,0,1)
    big=noise(300,21,4); mid=noise(90,22,4); fine=noise(7,23,3)
    rough=.60-.11*B['fore']-.17*B['nose']-.05*B['cheek']+.07*B['neck']+.045*n2+.03*n3+.10*np.clip(B['pores'],0,1)-.05*B['bag']; rough=mix(rough,.53,B['lips']); rough=mix(rough,.66,np.clip(hair+B['stb']*.25,0,1))
    if var!='clean':
        a=dict(weathered=.72,dirt=1.25,sweat=.85)[var]
        # soot and dust: sits in the folds, round the edge of the face, on the cheekbones; wiped off the nose and by fingers
        edge=np.clip(S(.035,.065,ax)*.7+S(1.785,1.81,z)*.6+S(1.63,1.60,z)*.9,0,1); Y_,X_=np.mgrid[0:N,0:N].astype(np.float32); sgn=np.where(X_<N/2,1,-1); q=np.random.default_rng(31).normal(size=(420,80)).astype(np.float32); u_=(X_*.86*sgn-Y_*.5); v_=(X_*.5*sgn+Y_*.86); sk=ni.map_coordinates(q,[(v_/11)%418,(u_/85)%78],order=1); sk=G(sk,3.2); sk/=sk.std()      # streaks of wiping hands, down and outwards
        d=.95*cav+.42*edge+.55*B['wr']+.22*B['bag']+.10*big+.10*mid+.075*sk+.05*fine-.08; d=S(.02,1.05,d)
        dirt=np.float32([.085,.054,.034])*(1 if B['face']!='buzz' else .75); dust=np.float32([.250,.178,.118])*(1 if B['face']!='buzz' else .6); am=np.clip(d*a*.80,0,.88)*(1-B['lips']*.7)*(1-B['eyes']); grain=np.clip(1+.16*fine+.45*B['pores']+.12*sk,0,1.8); am=np.clip(am*grain,0,.9)
        col=mix(col,dirt+col*.22,am*(1-.85*hair)); dm=np.clip(S(.2,1.6,-big+.5*mid)*a*.34*(1+.3*fine),0,.6)*(1-B['eyes'])*(1-.75*B['lips']); col=mix(col,dust,dm*(1-.86*hair)); rough+=am*.16+dm*.18
        sp=np.zeros((N,N),np.float32); px,py=scatter(rng,np.clip(B['front']*.6+.15,0,1)*(big>-.6),int(900*a)); splat(sp,px,py,.9+3.2*rng.random(len(px))**5,np.full(len(px),.8)); sp=np.clip(sp,0,1)*(1-B['eyes']); col=mix(col,dirt*.8,sp*.62); rough+=sp*.1; h+=sp*.35
        if var=='dirt':
            for (x0,z0,x1,z1,w,k) in ((.030,1.722,.066,1.700,.0052,.62),(.028,1.7125,.063,1.690,.0050,.52),(-.012,1.790,-.045,1.782,.0065,.55)):      # wiped with the hand: a dark smear, cleaner in the middle
                q,t=seg(x+.0022*n2,z+.0014*n2,[(x0,z0),((x0+x1)/2,(z0+z1)/2+.002),(x1,z1)]); m=S(w,w*.45,q)*S(0,.18,t)*S(1,.45,t)*B['front']*np.clip(.70+.30*sk+.12*fine,0,1.2); col=mix(col,dirt*.9+col*.1,np.clip(m*k,0,.9)*(1-hair*.6)); rough+=m*.08
    if var=='sweat':
        wet=np.clip(.75*B['fore']+.8*B['nose']+.55*B['bag']+.45*B['cheek']+.55*B['neck']+.35*S(.05,.075,ax)+.28*mid,0,1)*(1-hair*.6); rough=mix(rough,.24+.05*n3,wet*.8); col*=(1-.10*wet)[...,None]
        dr=np.zeros((N,N),np.float32); px,py=scatter(rng,np.clip(B['fore']*.8+B['nose']*.5+B['bag']*.4+S(.045,.06,ax)*B['front']*.7+B['neck']*.25,0,1)*(1-hair)*(1-B['eyes'])*(1-B['lips']),620); r=1.3+2.3*rng.random(len(px))**2.2; splat(dr,px,py,r,r*.42,2.2)
        # drops that ran down
        gz=np.stack(np.gradient(G(z,6))[::-1],-1); gz/=np.maximum(np.linalg.norm(gz,axis=-1),1e-9)[...,None]; k=rng.choice(len(px),16,replace=False)
        for i in k:
            X,Y=px[i],py[i]; ln=int(35+110*rng.random()); tx,ty=[],[]
            for _ in range(ln): v=gz[int(np.clip(Y,0,N-1)),int(np.clip(X,0,N-1))]; X-=v[0]+rng.normal()*.35; Y-=v[1]; tx.append(X); ty.append(Y)
            splat(dr,np.array(tx),np.array(ty),np.full(ln,2.0),np.full(ln,.20)); splat(dr,np.array(tx[-1:]),np.array(ty[-1:]),np.array([3.2]),np.array([1.5]),2.2)
        m=np.clip(dr*1.4,0,1); h+=np.clip(dr,0,1.6); rough=mix(rough,.10,m); col*=(1-.05*m)[...,None]
    ed=np.clip(G(B['h']*0+cav,1),0,1); col*=(1-.30*ed*(1-hair))[...,None]*np.float32([1,.97,.95])**1
    nm=B['nm']; t=tilt(h,.95); n=np.stack([nm[...,0]*1.0+t[...,0],nm[...,1]*1.0+t[...,1],np.maximum(nm[...,2],.25)],-1); n/=np.linalg.norm(n,axis=-1)[...,None]
    skin=np.clip(1-hair*1.3,0,1)*.4*(1-B['scalp']); orm=np.stack([np.clip(.35+.65*ao**1.2,0,1)-.25*np.clip(B['wr'],0,1),np.clip(rough,.08,.95),skin],-1); return col,n,orm
def main():
    import cards
    for f in ([a for a in sys.argv[1:] if '=' not in a] or list(SRC)):
        B=base(f)
        for v in next((a[4:].split(',') for a in sys.argv if a.startswith('var=')),['clean','weathered','dirt','sweat']):
            c,n,o=finish(B,v); c=srgb(np.clip(c,0,1)); al=np.ones((N,N),np.float32); cards.paint(f,LOOK[f],c,n,o,al,B)
            Image.fromarray((np.dstack([c,al])*255+.5).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/{f}_{v}_color.png',compress_level=1); Image.fromarray(((n*.5+.5)*255+.5).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/{f}_{v}_normal.png',compress_level=1); Image.fromarray((o*255+.5).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/{f}_{v}_orm.png',compress_level=1)
        print(f,'ok',flush=True)
if __name__=='__main__': main()
