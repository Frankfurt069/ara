"""paint.py [size=2048|4096] [only=friend_1,...]   colour, normal, occlusion/roughness/metal and material map from tmp/bake.npz -> tex/"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,pickle,time
from scipy.ndimage import gaussian_filter,distance_transform_edt,zoom,map_coordinates
from PIL import Image,ImageDraw
from gk import MATS,M,ss,HERE,TMP
from pre import raster
_g=np.random.default_rng(21).random((64,64,64)).astype('f4')
def noise(P,size,seed=0): return map_coordinates(_g,(np.asarray(P,'f4')/np.asarray(size,'f4')+np.array([seed*7.3+.37,seed*3.1+5.2,seed*11.7+9.1],'f4')).T,order=1,mode='grid-wrap',prefilter=False)
def fbm(P,size,o=4,seed=0): return sum(noise(P,size/2**i,seed+3*i)*.5**i for i in range(o))/sum(.5**i for i in range(o))
lin=lambda h:np.array([(lambda c:c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in (0,2,4)],'f4')
# ----------------------------------------------------------------- cloth colours; every part has a role
MAIN='bag_front bag_back bag_heavy cummerbund shoulder sideplate collar throat deltoid groin rigpanel magpouch flappouch radio'.split(); SEC='utility medical dump beltpad smoke web38'.split(); PACK='pack packpocket'.split()
LOOKS={ # main cloth, second cloth, pack, hard polymer, magazines, accent, thread shade, metal paint
 'friend_1':dict(main='5d604b',sec='7c684c',pack='6e6a52',adm='6f6350',web='565945',poly='2b2c2b',mag='2d2d2c',acc='3a6690',can='5b6152',dust='93846a',glow='56703a'),
 'friend_2':dict(main='7a6a50',sec='565a47',pack='5d604b',adm='565a47',web='6f6048',poly='30302e',mag='6d5f49',acc='3a6690',can='4f5548',dust='9a8b70',glow='56703a'),
 'foe_1':dict(main='3b3d3f',sec='463f33',pack='37393a',adm='2f3031',web='333537',poly='1f2021',mag='232323',acc='b07a24',can='3c3e3c',dust='625b4d',glow='9a6428'),
 'foe_2':dict(main='28292a',sec='6b5836',pack='303132',adm='5f5033',web='2a2b2c',poly='1d1e1f',mag='232323',acc='b07a24',can='45443c',dust='625b4d',glow='9a6428')}
def main():
    a=dict(x.split('=') for x in sys.argv[1:]); S=int(a.get('size',2048)); t0=time.time(); d=np.load(TMP+'/bake.npz'); D=pickle.load(open(TMP+'/parts.pkl','rb')); names=list(D); S0=d['normal'].shape[0]; k=S//S0
    # which part, and which texels belong to a light face
    P=[];T=[];pid=[];o=0
    for i,n in enumerate(names):
        for u in D[n]['atlas']:
            P.append(np.c_[u[:,0]*S0,(1-u[:,1])*S0,u[:,0]*0]); m=len(u); T+=[(o,o+j,o+j+1) for j in range(1,m-1)]; pid+=[i]*(m-2); o+=m
    ID,_,_,_=raster(np.concatenate(P),np.array(T),(S0,S0)); inside=ID>=0; part=np.where(inside,np.array(pid)[ID],-1); hit=(d['C'][...,3]>.5)&(np.abs(d['C'][...,:3]).sum(2)>1e-6)&inside
    # a ray that missed, or met something steep, takes its neighbour
    nm=d['normal']*2-1; bad=~hit|(nm[...,2]<.25); print('texels %.0f %%, mended %.2f %%'%(inside.mean()*100,(bad&inside).sum()/inside.sum()*100)); near=distance_transform_edt(bad,return_distances=False,return_indices=True); g=lambda x:x[near[0],near[1]]; own=part[near[0],near[1]]; part=np.where(inside,part,own); nm,ao,A,B,C=g(nm),g(np.repeat(np.repeat(d['ao'].astype('f4'),2,0),2,1)),g(d['A']),g(d['B']),g(d['C'][...,:3]); C=C-(np.floor(C+.0))  # local place, 0..1 m round .5
    C=C-.5; mat=np.round(A[...,0]*32).astype(int)
    if k>1:
        up=lambda x:np.repeat(np.repeat(x,k,0),k,1); lin_=lambda x:np.stack([zoom(x[...,i],k,order=1,grid_mode=True,mode='nearest') for i in range(x.shape[2])],2) if x.ndim==3 else zoom(x,k,order=1,grid_mode=True,mode='nearest'); isl=up(mat*100+part); e=up(np.abs(np.gradient(part.astype('f4'))[0])+np.abs(np.gradient(part.astype('f4'))[1])+np.abs(np.gradient(mat.astype('f4'))[0])+np.abs(np.gradient(mat.astype('f4'))[1])+(~inside))>0; f=lambda x:np.where(e[...,None] if x.ndim==3 else e,up(x),lin_(x)); nm,ao,A,B,C=map(f,(nm,ao,A,B,C)); mat,part,inside=up(mat),up(part),up(inside)
    mpp=np.array([D[n]['mpp'] for n in names],'f4')[part]/k; sd,sr,aa,bb=A[...,1],A[...,2],B[...,0],B[...,1]; print('ready',round(time.time()-t0),flush=True)
    N3=lambda size,seed=0,o=4:fbm(C.reshape(-1,3)+part.reshape(-1,1)*.37,size,o,seed).reshape(S,S).astype('f4')
    is_=lambda *n:np.isin(mat,[M[x] for x in n]); nam=lambda L:np.isin(part,[names.index(x) for x in L if x in names]); h=np.zeros((S,S),'f4'); thr=np.zeros((S,S),'f4')
    # ---- threads
    w=max(.0021,.0008*3) if S==2048 else .0018; u,v=aa/w,bb/w; over=(np.floor(u)+np.floor(v))%2; yarn=np.where(over>0,np.abs(np.sin(np.pi*u)),np.abs(np.sin(np.pi*v))); var=np.random.default_rng(3).random(4096).astype('f4'); yv=np.where(over>0,var[np.floor(u).astype(int)%4096],var[(np.floor(v).astype(int)+997)%4096]); cl=is_('cordura','lining'); h+=cl*(yarn*.00010+yv*.00005); weave=np.where(cl,yarn*.5+yv*.5,.5)
    wb=is_('webbing','binding','elastic'); r1=np.abs(np.sin(np.pi*bb/.0021)); r2=np.abs(np.sin(np.pi*(aa/.0019+np.floor(bb/.0021)*.5))); h+=wb*(r1*.00015+r2*.00010); weave=np.where(wb,.6*r1+.4*r2,weave)
    cd=is_('cord'); br=np.abs(np.sin(np.pi*(aa/.0026+bb/.0040)))*np.abs(np.sin(np.pi*(aa/.0026-bb/.0040)))**.5; h+=cd*br*.00022; weave=np.where(cd,br,weave)
    rn=np.random.default_rng(8).random((S,S)).astype('f4'); fz=gaussian_filter(rn,.8*S/2048); fz=(fz-fz.mean())/fz.std(); vl=is_('velcro'); h+=vl*fz*.00016; weave=np.where(vl,.5+.22*fz,weave); pl=is_('polymer','kydex','rubber'); h+=pl*fz*.000022
    rb=is_('rubber')&~nam(['cable']); 
    # ---- seams: double row of stitches beside every edge, bar tacks on the webbing, teeth on the zips
    def stitch(dist,run,at,pitch=.0040,wd=.00062): q=np.abs((run/pitch)%1-.5)*2; return np.exp(-((dist-at)/wd)**2)*ss(1.,.72,q)
    st=np.zeros((S,S),'f4'); gr=np.zeros((S,S),'f4')
    for at in (.0135,.0162): m=is_('cordura')&(sd<.03)&~nam(['web25','web38']); st+=m*stitch(sd,sr,at); gr+=m*np.exp(-((sd-at)/.0016)**2)
    m=is_('velcro'); st+=m*stitch(sd,sr,.0026); gr+=m*np.exp(-((sd-.0026)/.0014)**2)
    hw=np.zeros((S,S),'f4'); m=is_('binding'); st+=m*(stitch(np.abs(bb),aa,.0028)); gr+=m*np.exp(-((np.abs(bb)-.0028)/.0012)**2)
    tw=is_('webbing')&~nam(['web25','web38']); bt=tw*ss(.0026,.0018,sd)*ss(.0118,.0108,np.abs(bb)); zz=np.abs(((bb/.0013+np.abs(((aa/.0036)%1)-.5)*.9)%1)-.5)*2; st+=bt*(.35+.65*zz); gr+=tw*np.exp(-(sd/.0045)**2)*.6; m=nam(['web25','web38']); st+=m*stitch(np.abs(bb),aa,.0085)*.0
    h+=st*.00030-gr*.00022*(~is_('polymer')); zip_=is_('metal')&nam(['utility','admin','pack','packpocket']); h+=zip_*(.0005*(np.abs((aa/.0030)%1-.5)<.27)*(np.abs(bb)<.0026)); thr=np.clip(st,0,1)
    # ---- relief picture: edges and hollows from the baked normal, own height for slots
    px=lambda q,s:gaussian_filter(q,s*S/2048); im=inside.astype('f4'); div=lambda s:(gaussian_filter(nm[...,0]*im,s*S/2048,order=(0,1))-gaussian_filter(nm[...,1]*im,s*S/2048,order=(1,0)))*s*S/2048; edge_ok=distance_transform_edt(inside)>3*S/2048; cu=(div(1.4)*.9+div(4)*.8)*edge_ok; ridge=np.clip(cu,0,1); hollow=np.clip(-cu,0,1); ao=np.clip(ao,0,1); occ=np.clip(ao*1.04,0,1); occ_s=occ*(1-.55*np.clip(hollow*1.3,0,1))*(1-.25*gr*(~is_('polymer')))
    nz=N3(.09,1); nf=N3(.018,5,3); ns=N3(.0045,9,2); big=N3(.25,12,3); wear=ridge*(.45+1.5*ss(.40,.60,nf)); wear=np.clip(wear*2.0,0,1); low=ss(.16,.0,C[...,2]); hard=is_('polymer','kydex','metal','gunmetal','rubber','screen'); scr=np.zeros((S,S),'f4'); print('relief',round(time.time()-t0),flush=True)
    rng=np.random.default_rng(4); img=Image.new('L',(S,S),0); dr=ImageDraw.Draw(img)
    for _ in range(int(5200)): x,y=rng.random(2)*S; L=(rng.random()**3*46+5)*S/2048; q=rng.random()*6.28; dr.line([x,y,x+np.cos(q)*L,y+np.sin(q)*L],fill=int(60+rng.random()*195),width=1 if S<=2048 else 1+int(rng.random()<.5))
    scr=np.asarray(img,'f4')/255*hard; h-=scr*.00006
    # ---- normal
    gy,gx=np.gradient(px(h,.45)); n=nm.copy(); n[...,0]-=gx/mpp*1.15; n[...,1]+=gy/mpp*1.15; n/=np.linalg.norm(n,axis=2,keepdims=True); 
    fill=distance_transform_edt(~inside,return_distances=False,return_indices=True); F=lambda x:x[fill[0],fill[1]]
    os.makedirs(HERE+'/tex',exist_ok=True); tag='' if S==2048 else '_4k'; out=lambda x,f:Image.fromarray((np.clip(x,0,1)*255+.5).astype('u1')).save(f'{HERE}/tex/{f}{tag}.png',compress_level=4)
    lens=mat==M['light']; rough=np.select([cl,wb,vl,is_('polymer'),is_('kydex'),is_('metal'),is_('gunmetal'),is_('rubber'),is_('accent'),lens,is_('screen'),cd],[.93,.86,.97,.56,.48,.55,.40,.74,.88,.24,.16,.85],.85).astype('f4'); metal=np.where(is_('gunmetal'),.75,0).astype('f4')
    dirt=np.clip(ss(.50,.74,nz*.45+nf*.3+ns*.25)*.55+hollow*.8+(1-occ)*.5+low*.35-.12,0,1); bare=is_('metal')&~zip_; chip=np.clip(ss(.30,.55,ridge*(.5+nf))+scr*.55*(nf>.5),0,1)*bare; metal=np.maximum(metal,chip*.9); metal=np.where(zip_,.55,metal)
    rough=rough+(ns-.5)*.14*hard+dirt*.22*hard-wear*.10*hard-scr*.10; rough=np.where(cl|wb,rough-ss(.62,.8,nz)*.10,rough); rough=np.where(chip>.3,.34,rough); out(F(np.stack([np.clip(occ_s,.12,1),np.clip(rough,.08,1),metal],2)),'vests_orm'); out(F(n*.5+.5),'vests_normal')
    ids=np.zeros((S,S,3),'f4'); ids[...,0]=mat*16/255; ids[...,1]=part*7/255; ids[...,2]=wear
    if S==2048: out(F(ids),'vests_id')
    # own mark: three rising bars and the letters ARA, read from outside
    dec=Image.new('L',(880,520),0); q=ImageDraw.Draw(dec); W=26
    for i,H in enumerate((120,190,260)): q.polygon([(90+i*70,400),(90+i*70+44,400),(90+i*70+44,400-H),(90+i*70,400-H+34)],fill=255)
    for i,ch in enumerate('ARA'):
        x=350+i*150; 
        if ch=='A': q.line([(x,400),(x+55,160),(x+110,400)],fill=255,width=W); q.line([(x+22,318),(x+88,318)],fill=255,width=W)
        else: q.line([(x+12,400),(x+12,160)],fill=255,width=W); q.line([(x,172),(x+80,172),(x+98,215),(x+80,268),(x,268)],fill=255,width=W); q.line([(x+50,268),(x+105,400)],fill=255,width=W)
    d2=Image.new('L',(880,520),0); q=ImageDraw.Draw(d2); c0=np.array([200,235]); R=165; hx=[tuple(c0+R*np.array([np.cos(t),np.sin(t)])) for t in np.radians(np.arange(6)*60+30)]
    for i in range(6): q.line([hx[i],hx[(i+1)%6]],fill=255,width=26)                              # salt crystal: a cube seen on its corner, and three slanting strokes
    for i in (0,2,4): q.line([tuple(c0),hx[(i+1)%6]],fill=255,width=22)
    for i in range(3): q.polygon([(450+i*125,390),(520+i*125,80),(590+i*125,80),(520+i*125,390)],fill=255)
    mk=nam(['marker']); uu=1-aa[mk]/.088; vv=.5-bb[mk]/.052
    def decal(p): p=np.asarray(p.resize((440,260),Image.LANCZOS),'f4')/255; o=np.zeros((S,S),'f4'); o[mk]=map_coordinates(p,[vv*260-.5,uu*440-.5],order=1,mode='constant'); return o
    decals={'friend':decal(dec),'foe':decal(d2)}
    for name,L in LOOKS.items():
        if 'only' in a and name not in a['only'].split(','): continue
        dcl=decals[name.split('_')[0]]; c={k:lin(v) for k,v in L.items()}; col=np.zeros((S,S,3),'f4'); col[:]=c['main']
        def put(m,v): col[m]=v
        put(nam(SEC),c['sec']); put(nam(PACK),c['pack']); put(nam(['admin','groin','pistolmags']),c['adm']); put(nam(['web38']),lin('343531')); put(is_('webbing')&nam(MAIN+['web25']),c['web']*1.06); put(is_('webbing')&nam([x for x in SEC+PACK if x!='web38']),(c['sec']*.6+c['web']*.4)); put(is_('binding'),0); col=np.where(is_('binding')[...,None],np.where(nam(SEC)[...,None],c['sec'],np.where(nam(PACK)[...,None],c['pack'],c['web']))*.80,col)
        put(vl,c['main']*.62); put(is_('polymer'),c['poly']); put(is_('polymer')&nam(['magpouch']),c['mag']); put(is_('kydex'),c['poly']*1.35+.004); put(is_('rubber'),lin('1c1c1c')); put(is_('gunmetal'),lin('343536')); put(is_('metal'),c['can']); put(is_('metal')&nam(['beltbuckle','holster','pistolmags','admin']),lin('2c2d2e')); put(zip_,lin('2a2a28')); put(cd,c['web']*.7); put(is_('elastic'),lin('242523')); put(is_('lining'),c['sec']*.35); put(lens,c['glow']); put(is_('screen'),lin('20271f')); put(nam(['tourniquet'])&is_('webbing'),lin('232425')); put(nam(['tourniquet'])&(np.abs(C[...,0])>.066)&is_('webbing'),c['acc']*.8); put(is_('accent'),c['acc']); put(nam(['markerlong']),c['acc']); put(mk,c['main']*.55); col=np.where((mk&(bb<-.0165)&(sd>.002))[...,None],c['acc'],col); col=col*(1-dcl[...,None])+lin('b9b4a4')*dcl[...,None]
        soft=(cl|wb|vl|cd|is_('accent'))[...,None]; f=(.86+.28*weave)*(.66+.68*big)*(.80+.40*nf)*(.90+.2*ns); col=np.where(soft,col*f[...,None],col*(.90+.2*nf)[...,None])
        # sun and rubbing: lighter, greyer on raised places; dust and grease
        g_=col.mean(2,keepdims=True); fade=(ss(.50,.75,nz)*.30+wear*.55)[...,None]*soft; col=col*(1-fade)+(col*.55+g_*.45)*1.65*fade; th=thr[...,None]*soft; col=col*(1-.8*th)+(col*1.8+.014)*.8*th
        col=col*(1-(.55*np.clip(hollow*1.3+(1-occ)*.9+gr*.42,0,1))[...,None]); dd=(dirt*np.where(soft[...,0],.52,.22))[...,None]; col=col*(1-dd)+c['dust']*(.55+.5*nf[...,None])*dd*.8+col*dd*.2; st_=(ss(.55,.74,N3(.05,31,4))*.50)[...,None]*soft; col*=1-st_
        e=(wear*hard*(~bare)*.45+scr*.30)[...,None]; col=col*(1-e)+(col*1.6+.045)*e; col=col*(1-chip[...,None])+lin('8d8a84')*chip[...,None]
        col=np.where(lens[...,None],c['glow']*(.75+.5*nf[...,None]),col); col=col*np.where(soft,.84,.78); col=col*.90+col.mean(2,keepdims=True)*.10; srgb=np.where(col<.0031308,col*12.92,1.055*np.maximum(col,1e-6)**(1/2.4)-.055); out(F(srgb),'vests_color_'+name); print(name,round(time.time()-t0),flush=True)
if __name__=='__main__': main()
