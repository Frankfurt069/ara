"""step 3: python -I paint.py size=4096 [pal=own,enemy]  bake/*.npy -> tex/*.png. No rendering. Colours: STYLE."""
import sys,os,json,time; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE]
import numpy as np; from kit import *; from PIL import Image,ImageDraw; from scipy.ndimage import gaussian_filter as gf, map_coordinates, zoom
a=dict(x.split('=',1) for x in sys.argv[1:]); Z=int(a.get('size',1024)); t0=time.time(); L=lambda n:np.load(f'{HERE}/bake/{n}_{Z}.npy').astype(np.float32); J=json.load(open(HERE+'/work.json')); px=1/(J['scale']*Z); os.makedirs(HERE+'/tex',exist_ok=True)     # px: metres a texel
N=L('N')*2-1
def up_(n,ch):                                   # occlusion may be baked at half size
    f=[g for g in (Z,Z//2) if os.path.exists(f'{HERE}/bake/{n}_{g}.npy')][0]; q=np.load(f'{HERE}/bake/{n}_{f}.npy').astype(np.float32); return np.stack([np.asarray(Image.fromarray(q[...,c]).resize((Z,Z),Image.BILINEAR)) for c in range(ch)],-1)
C=up_('C',2); I=np.rint(L('I')[...,0]).astype(np.int8); P=L('P'); R=nz(L('R')); G=up_('G',1)[...,0]; cov=np.abs(P).sum(-1)>.05
OBJ=np.zeros((Z,Z),np.int8); names=list(J['layout'])
for k,n in enumerate(names): x,y,w,h=J['layout'][n]['rect']; OBJ[int(y*Z):int((y+h)*Z)+1,int(x*Z):int((x+w)*Z)+1]=k+1
is_=lambda *n:np.isin(I,[ID[x] for x in n]); ob=lambda *n:np.isin(OBJ,[names.index(x)+1 for x in n])
def ns(f,o=3,seed=0,p=None):
    r=np.zeros((Z,Z),np.float32); q=(P if p is None else p)[cov]; r[cov]=np.concatenate([fbm(q[i:i+400000]*np.float32(f),o,seed) for i in range(0,len(q),400000)]); return r
rnd=np.random.RandomState(5); W1=rnd.rand(Z,Z).astype(np.float32)-.5
def scratches(n,l,w=1,seed=1):
    r=np.random.RandomState(seed); im=Image.new('L',(Z,Z)); d=ImageDraw.Draw(im); q=Z/4096
    for i in range(int(n)):
        x,y=r.rand(2)*Z; b=r.rand()*6.283 ; k=(r.rand()**2.2)*l*q+4; c=(r.rand()-.5)*.5; pts=[(x+math.cos(b+c*t)*k*t,y+math.sin(b+c*t)*k*t) for t in np.linspace(0,1,5)]; d.line(pts,fill=int(60+195*r.rand()**1.5),width=max(1,int(round(w*q))))
    return np.asarray(im,np.float32)/255
ao=np.clip(C[...,0],0,1); ed=np.clip(1-C[...,1],0,1); ed=np.clip(gf(ed,.7)-.75*gf(ed,.0022/px),0,1)*1.6*(~np.isin(I,[ID['loop'],ID['foam'],ID['liner']])); ed=np.clip(ed,0,1); n1=ns(55,4,1); n2=ns(420,3,2); n3=ns(18,3,3); up=np.clip(R[...,2],0,1); sc=scratches(9000,90,1); sc2=scratches(700,260,2,3)
del R; print('noise',round(time.time()-t0),flush=True)
hard=is_('shell','polymer','metal'); soft=is_('cloth','webbing','loop')
# fine height (metres) by material ----------------------------------------------------------------------------------------------
yy,xx=np.mgrid[0:Z,0:Z].astype(np.float32); X,Y=xx*px,yy*px; H=np.zeros((Z,Z),np.float32)
def weave(p): cx,cy=X/p,Y/p; s=(np.floor(cx)+np.floor(cy))%2; a1=np.abs(np.sin(np.pi*cx)); b1=np.abs(np.sin(np.pi*cy)); return np.where(s>0,a1*(.55+.45*b1),b1*(.55+.45*a1))
wv=weave(max(.00105,2.6*px)); q=.0016; web=np.abs(np.sin(np.pi*(X/q+.5*np.floor(Y/(q*.5))%1)))*np.abs(np.sin(np.pi*Y/(q*.5))) if px<.0005 else weave(.0016)
fz=gf(W1,.7)*3; gr=gf(W1,.9)*4
H+=is_('cloth')*(wv*.00016+n2*.00006); H+=is_('webbing')*wv*.00020; H+=is_('loop')*fz*.00030; H+=is_('shell')*(gr*.000045+n2*.00002)-is_('shell')*sc*.00005; H+=is_('polymer')*(gr*.00003)-is_('polymer')*sc*.00004; H+=is_('rubber','leather')*(n2*.00007+gr*.00002); H+=is_('foam')*(fz*.00012+n2*.0001); H+=is_('metal')*gr*.00002; H+=is_('cord')*weave(max(.0011,2.6*px))*.00016; H+=is_('liner')*wv*.0001
H=np.where(cov,H,0); gx,gy=np.gradient(H,px,axis=1),np.gradient(H,px,axis=0); inner=gf(cov.astype(np.float32),1)>.98; same=(I==np.roll(I,1,0))&(I==np.roll(I,-1,0))&(I==np.roll(I,1,1))&(I==np.roll(I,-1,1)); k=(inner&same).astype(np.float32); del inner,same,yy,xx,X,Y,W1,H,web
bad=~np.isfinite(N).all(-1)|(np.abs(N).sum(-1)<.2)|(N[...,2]<.02); N[bad]=(0,0,1); M=nz(np.stack([N[...,0]/np.maximum(N[...,2],.15)-gx*k,N[...,1]/np.maximum(N[...,2],.15)-gy*k,np.ones((Z,Z),np.float32)],-1)); 
def png(n,A_,mode=None): Image.fromarray((np.clip(A_,0,1)*255+.5).astype(np.uint8)[::-1]).save(f'{HERE}/tex/{n}.png',compress_level=3)
del N,gx,gy,k,bad,gr; png('hg_normal',M*.5+.5); del M,C; AO=np.clip(ao*.55+.45,0,1)*np.clip(ao**.6,0,1)*np.clip(G*1.05,0,1)**.9; png('hg_ao',AO); png('hg_wear',ed); Image.fromarray((I*16).astype(np.uint8)[::-1]).save(HERE+'/tex/hg_id.png')
S=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**np.float32(1/2.4)-.055).astype(np.float32)
# colours, linear ------------------------------------------------------------------------------------------------------------------
STYLE={'own':dict(base=dict(shell=(.150,.128,.082),polymer=(.030,.030,.030),metal=(.040,.040,.041),rubber=(.016,.016,.016),cloth=(.118,.108,.068),webbing=(.125,.112,.070),loop=(.098,.090,.056),foam=(.020,.020,.019),glass=(.016,.020,.022),cord=(.040,.040,.034),accent=(.020,.085,.26),steel=(.30,.29,.28),liner=(.018,.018,.017),lens=(.45,.45,.40),glove=(.1,.1,.07),leather=(.020,.019,.018)),
   camo=[(.205,.170,.105),(.066,.074,.040),(.060,.044,.028)],dust=(.235,.190,.125),chip=(.062,.058,.050),over={'cap':dict(cloth=(.170,.128,.075),loop=(.13,.10,.06)),'headset':dict(polymer=(.052,.055,.038)),'headset_band':dict(cloth=(.060,.062,.042)),'radio':dict(polymer=(.040,.044,.030)),'goggles':dict(polymer=(.12,.10,.062),glass=(.030,.028,.026)),'watch':dict(polymer=(.028,.028,.026),rubber=(.055,.058,.040),loop=(.17,.18,.145)),'glove_guard':dict(polymer=(.030,.030,.029),webbing=(.09,.08,.05)),'nvg':dict(polymer=(.027,.027,.027)),'ptt':dict(polymer=(.045,.047,.034))}),
 'enemy':dict(base=dict(shell=(.036,.037,.039),polymer=(.020,.020,.021),metal=(.034,.034,.035),rubber=(.014,.014,.014),cloth=(.042,.042,.043),webbing=(.038,.038,.038),loop=(.026,.026,.026),foam=(.015,.015,.015),glass=(.028,.018,.008),cord=(.016,.016,.016),accent=(.33,.155,.022),steel=(.26,.26,.26),liner=(.013,.013,.013),lens=(.40,.34,.27),glove=(.03,.03,.03),leather=(.016,.016,.016)),
   camo=[(.090,.088,.084),(.016,.016,.017),(.105,.066,.024)],dust=(.150,.132,.105),chip=(.115,.108,.098),over={'cap':dict(cloth=(.034,.034,.035)),'goggles':dict(glass=(.075,.040,.012),accent=(.26,.12,.018)),'watch':dict(loop=(.15,.155,.14))})}
RO=dict(shell=.62,polymer=.50,metal=.42,rubber=.72,cloth=.92,webbing=.86,loop=.97,foam=.95,glass=.07,cord=.80,accent=.62,steel=.34,liner=.95,lens=.22,glove=.8,leather=.46)
dustm=np.clip((1-ao)*1.1+.18*up+.25*n1+.10*sm(P[...,2],1.85,1.70)-.12,0,1)*np.where(is_('glass','lens'),.18,1.); chipm=sm(ed+.30*n1+.22*n2,.42,.60)*(ed>.10); 
wx=np.stack([P[...,0]*17,P[...,1]*17,P[...,2]*34],-1); w=ns(1,2,31,wx*.55)*1.3; wy=wx+w[...,None]; c1=ns(1,3,41,wy); c2=ns(1,3,53,wy*np.float32(1.25)); c3=ns(1,3,67,wy*np.float32(1.9)); fr=.05*n2; del wx,wy,w,P
for pal in a.get('pal','own,enemy').split(','):
    T=STYLE[pal]; B=np.zeros((Z,Z,3),np.float32)
    for n,i in ID.items(): B[I==i]=T['base'].get(n,(.1,.1,.1))
    for o,d in T['over'].items():
        for n,c in d.items(): B[(I==ID[n])&ob(o)]=c
    cl=is_('cloth')&ob('helmet_cover','helmet_full','counterweight') if pal=='own' else is_('cloth')&ob('helmet_cover','helmet_full')
    for c,th,f in ((c1,.10,T['camo'][0]),(c2,.13,T['camo'][1]),(c3,.33 if pal=='own' else .40,T['camo'][2])): m=(sm(c+fr,th,th+.035)*cl)[...,None]; B=B*(1-m)+np.array(f,np.float32)*m
    B*=(1+.16*n3+.12*n1+.05*n2)[...,None]
    B*=np.where(soft,(.62+.55*np.where(is_('webbing','cloth'),wv,.6+fz*.8)),1.)[...,None]
    r=np.zeros((Z,Z),np.float32); me=np.zeros((Z,Z),np.float32)
    for n,i in ID.items(): r[I==i]=RO[n]
    me[is_('steel')]=1; r+=.07*n1+.05*n2
    def mix(col,m): 
        global B; B=B*(1-m[...,None])+np.array(col,np.float32)*m[...,None]
    # paint and polymer: scratches, chipped edges, rubbed zones
    s=np.clip(sc*.42+sc2*.5*(n3>.1),0,1)*sm(n3+n1*.6,-.25,.35); m=is_('shell')*np.clip(s*.8,0,1); mix(np.array(T['base']['shell'])*1.9+.02,m*.95); rub=is_('shell')*sm(n1+.8*n2+.55*np.clip(ed*2+(1-G)*.5,0,1),.52,.66)*sm(n3,-.45,.2); mix(np.array(T['base']['shell'])*.55,is_('shell')*sm(n1+.8*n2+.55*np.clip(ed*2+(1-G)*.5,0,1),.44,.52)*.5); mix(T['chip'],np.maximum(rub*.75,is_('shell')*chipm*.9)); r-=is_('shell')*sm(n3,.1,.7)*.10
    po=is_('polymer','rubber','accent')&~ob('glasses_lens'); mix((.105,.102,.096),po*np.clip(s*.55+sm(ed+.25*n1,.18,.55)*.60,0,1)*np.where(is_('polymer'),1,.45)); r-=po*sm(ed,.2,.6)*.08
    m=is_('metal')*chipm; mix((.34,.33,.32),m); me+=m*.9; m=is_('metal')*s*.6; mix((.22,.21,.20),m); me+=m*.6; r-=is_('metal')*chipm*.08
    m=soft*sm(ed+.3*n1,.18,.7)*.30; B=B*(1+m[...,None]*1.6)+m[...,None]*.012                          # frayed, faded edges of cloth
    # dirt: dust in corners and on top, dark grease where hands go
    mix(np.array(T['base']['cloth'])*.25,np.clip((1-ao)*1.25-.10,0,1)*np.where(is_('glass','lens'),0,.55)); d=np.clip(sm(dustm,.12,.75)*(.55+.45*n2)+.05*sm(n1,.0,.6),0,1)*np.where(soft,.42,np.where(hard,.40,.34)); mix(T['dust'],d); r=r+d*.45*(1-r)
    gl=is_('glass'); r=np.where(gl,.06+.16*sm(n1,.05,.7)+.12*sc*.5,r); me=np.where(gl,.55,me); B=np.where((gl&ob('nvg'))[...,None],np.array((.030,.055,.075),np.float32)*(1+.8*n3[...,None]),B)
    m=ob('glasses_lens'); B=np.where(m[...,None],np.array((.024,.023,.021) if pal=='own' else (.075,.046,.012),np.float32),B); r=np.where(m,.08+.10*sm(n1,.1,.7),r); me=np.where(m,.25,me)
    B*=(.72+.28*np.clip(AO,0,1))[...,None]; B[~cov]=np.array(T['base']['polymer'])
    png(f'hg_{pal}_color',S(np.clip(B,0,1))); png(f'hg_{pal}_orm',np.stack([np.where(cov,AO,1),np.clip(r,.05,1),np.clip(me,0,1)],-1)); print(pal,round(time.time()-t0),'s',flush=True)

import resource; print('peak GB',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6)
