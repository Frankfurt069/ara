"""arms.py -> tex/arms_<face>_color.png, tex/arms_normal.png, tex/arms_orm.png (2048 x 1024) and arms.blend: arms_bare, hands_bare, forearms_bare with one common map, same skin as the faces."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,numpy as np; from PIL import Image; from scipy import ndimage as ni
import paint as K; from paint import S,G,lin,srgb,mix,noise,splat,scatter,tilt,hairs,LOOK,up,N; from geo import tri,raster,BODY; from build import material
SRC=dict(s='Sports_Male_01/Textures/m021_body',m='Military_Male_03/Textures/sm004_body'); H=.512
def newuv(o):
    """strip v 0-.512 of the sports map, the two forearms of the soldier turned into the empty middle -> new uv (v .5-1 of a square), source uv, source key"""
    d=o.data; uv=np.array([l.uv for l in d.uv_layers[0].data]); 
    if o.name!='forearms_bare': return np.c_[uv[:,0],uv[:,1]/H*.5],uv,'s'
    out=uv.copy(); fc=np.zeros(len(uv),bool)
    for p in d.polygons: q=list(p.loop_indices); fc[q]=uv[q,0].mean()>.5
    a=np.array([.365,.020]); b=np.array([.365,.215]); out[~fc]=uv[~fc]-[.037,.150]+a; out[fc]=uv[fc]-[.740,.150]+b; return np.c_[out[:,0],out[:,1]/H*.5],uv,'m'
def main():
    bpy.ops.wm.open_mainfile(filepath=BODY); obs=[bpy.data.objects[n] for n in ('arms_bare','hands_bare','forearms_bare')]; rig=bpy.data.objects['rig']
    for o in list(bpy.data.objects):
        if o not in obs and o is not rig: bpy.data.objects.remove(o)
    A=[];hit=None
    for o in obs:
        nu,su,k=newuv(o); d=o.data; d.uv_layers[0].data.foreach_set('uv',nu.astype(np.float32).ravel()); V,nn,T,L,uv=tri(o); T3=np.arange(len(L)*3).reshape(-1,3); val=np.concatenate([V[T].reshape(-1,3),nn[T].reshape(-1,3),su[L].reshape(-1,2),np.full((len(L)*3,1),float(k=='m'))],1); im,h=raster(T3,L,uv,val.astype(np.float32),1024); print(o.name,nu.min(0).round(3),nu.max(0).round(3)); A.append((im,h))
    im,hit=A[0][0].copy(),A[0][1].copy()
    for i,h in A[1:]: im[h]=i[h]; hit|=h
    i=ni.distance_transform_edt(~hit,return_distances=False,return_indices=True); im=im[i[0],i[1]]; far=ni.distance_transform_edt(~hit)>10
    P=up(im[...,:3],2); su=up(im[...,6:8],2); km=up(im[...,8:9],2)[...,0]>.5; x,y,z=P[...,0],P[...,1],P[...,2]; jump=np.hypot(*[np.maximum(np.abs(np.roll(su[...,q],1,0)-su[...,q]),np.abs(np.roll(su[...,q],1,1)-su[...,q])) for q in (0,1)])
    c=np.zeros((N,N,3),np.float32); nm=np.zeros_like(c)
    for k,f in SRC.items():
        m=km==(k=='m'); X=su[...,0]*2048-.5; Y=(1-su[...,1])*2048-.5
        for t,dst in (('color' if k=='s' else 'color_acu',c),('normal',nm)):
            a=np.asarray(Image.open(f'{K.R}{f}_{t}.tga').convert('RGB'),np.float32)/255; a=lin(a) if dst is c else a*2-1
            for q in range(3): dst[...,q][m]=ni.map_coordinates(a[...,q],[Y[m],X[m]],order=1,mode='nearest')
    rng=np.random.default_rng(3); lum=np.sqrt(c@np.float32([.3,.6,.1])); ones=np.ones((N,N),np.float32); slow=G(c,24); flat=np.clip(c/np.maximum(slow,.02),0,1.9); md=np.stack([np.median(slow[km==b],0) for b in (0,1)]); keep=np.where(km[...,None],(slow/md[1]),(slow/md[0]))**.25; ref=G(lum,16); q=lum/np.maximum(ref,.05)
    hand=S(1.19,1.165,z); fore=S(1.36,1.30,z)*(1-hand); n1,n2,n3=noise(170,41,3),noise(46,42,3),noise(14,43,3); fine=noise(7,44,3); wx=.527; tip=S(1.075,1.045,z); knuck=np.exp(-((z-1.118)/.012)**2)*hand
    nor=up(im[...,3:6],2); back=S(-.1,.5,nor[...,1]*.35+np.sign(x)*nor[...,0]*.8+.25*nor[...,2])   # back of hand and outer side of the arm
    h=(G(q,.7)-G(q,5))*3.6; po=np.zeros((N,N),np.float32); px,py=scatter(rng,ones*.5,42000); splat(po,px,py,.9+.8*rng.random(len(px)),.3+.6*rng.random(len(px)),1.6); po=np.clip(po,0,1.3); h=h-po*.45+.10*noise(3.2,48)
    gz=np.stack(np.gradient(z)[::-1],-1); gz/=np.maximum(np.linalg.norm(gz,axis=-1),1e-9)[...,None]; dx,dy=-gz[...,0]+.45,-gz[...,1]; l=np.hypot(dx,dy)+1e-6; hr=hairs(rng,np.clip(fore*(.25+.75*back)+hand*.10*back,0,1)*(1-tip),5200,16,.85,dx/l,dy/l,.55); h+=hr*.4
    vein=np.exp(-(np.abs(noise(210,51,2))/.075)**2)*back*np.clip(fore*.8+hand*.5,0,1)*(1-tip); h+=G(vein,3)*2.2
    big,mid=noise(300,61,4),noise(90,62,4); cav=np.clip((G(lum,1.2)/np.maximum(G(lum,9),.05)),.5,1.2); val=np.clip((1-cav)*4,0,1)
    d=np.clip(val*.8+.42*hand+.42*tip+.24*big+.20*mid-.12,0,1); d=S(.15,1.,d)*np.clip(1+.3*fine,0,1.6); dust=S(.2,1.6,-big+.5*mid)*.22
    rough=.56+.05*n2+.03*n3+.08*np.clip(po,0,1)-.05*knuck+.10*d
    for f,Lk in LOOK.items():
        t=np.float32(Lk['tone'])*.93; col=np.clip(flat,0,1.9)**.9*keep*t; b=.5*knuck+.45*tip+.10*n2+.15*hand; col=col*(1+(np.float32([1.06,.80,.77])-1)*np.clip(b,-1,1)[...,None]); col*=(1+(np.float32([.93,.90,.86])-1)*(.35*np.clip(n1,-1.5,1.5))[...,None]); col*=(1-vein*.10)[...,None]*np.float32([.98,1.,1.02]); col*=(1-.18*np.clip(po,0,1))[...,None]
        k=1 if f!='buzz' else .7; dk=np.float32([.055,.042,.030])*k; col=mix(col,dk+col*.2,np.clip(d*.80,0,.88)); col=mix(col,np.float32([.25,.178,.118])*k,dust); col=mix(col,np.float32(Lk['hair'])*1.3,np.clip(hr,0,1)*.62); Image.fromarray((srgb(np.clip(col,0,1))[N//2:]*255+.5).clip(0,255).astype(np.uint8)).save(f'{HERE}/tex/arms_{f}_color.png',compress_level=1)
    e=tilt(h,.95); nm[...,0]+=e[...,0]; nm[...,1]+=e[...,1]; nm[...,2]=np.maximum(nm[...,2],.25); nm/=np.linalg.norm(nm,axis=-1)[...,None]; Image.fromarray(((nm*.5+.5)[N//2:]*255+.5).clip(0,255).astype(np.uint8)).save(HERE+'/tex/arms_normal.png',compress_level=1); Image.fromarray((np.stack([np.clip(1-val*.5,0,1),np.clip(rough,.1,1),ones*.4],-1)[N//2:]*255+.5).clip(0,255).astype(np.uint8)).save(HERE+'/tex/arms_orm.png',compress_level=1)
    for f in LOOK:
        for t in ('normal','orm'):
            p=f'{HERE}/tex/arms_{f}_{t}.png'
            if os.path.lexists(p): os.remove(p)
            os.symlink(f'arms_{t}.png',p)
    m=material('skin_arms','arms_beard')
    for o in obs: l=o.data.uv_layers[0]; q=np.array([a.uv for a in l.data]); q[:,1]*=2; l.data.foreach_set('uv',q.astype(np.float32).ravel()); o.data.materials.clear(); o.data.materials.append(m)
    for a in (bpy.data.meshes,bpy.data.materials,bpy.data.images): [a.remove(x) for x in list(a) if not x.users]
    bpy.ops.wm.save_as_mainfile(filepath=HERE+'/arms.blend',compress=True)
if __name__=='__main__': main()
