"""The free strip at the bottom of every head map (rows 1536-2047 of 2048): eye, lashes, wet line, beard tufts. LAYOUT in texels of 2048, (x0,y0,x1,y1) from the top left."""
import numpy as np; from scipy import ndimage as ni
N=2048; EYE=(256,1792,4.2)      # centre x, y, texels per degree away from the gaze axis
LASH_UP=(528,1540,1040,1636); LASH_LOW=(528,1652,1040,1700); WET=(528,1716,1040,1740); TUFT=[(1064+i*162,1544,1064+i*162+150,2036) for i in range(6)]; SHORT=[(528+i*130,1760,528+i*130+118,2036) for i in range(4)]
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1)); lin=lambda c:np.where(c<.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4); srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
def strands(w,h,items,k=3):
    """items: (points n x 2 in texels, root width, tip width, shade) painted one over the other -> alpha, shade, side (-1..1 over the hair), super sampled"""
    a=np.zeros((h*k,w*k),np.float32); sh=np.zeros_like(a); sd=np.zeros_like(a)
    for p,w0,w1,v in items:
        n=int(np.hypot(*np.diff(p,axis=0).T).sum()*k*.7)+2; t=np.linspace(0,1,n); s=np.linspace(0,1,len(p)); X=np.interp(t,s,p[:,0])*k; Y=np.interp(t,s,p[:,1])*k; dx,dy=np.gradient(X),np.gradient(Y); l=np.hypot(dx,dy)+1e-6; nx,ny=-dy/l,dx/l; W=(w0+(w1-w0)*t**1.6)*k/2
        for o in np.arange(-W.max(),W.max()+.5,.6):
            m=np.abs(o)<=W; xi=np.round(X+nx*o)[m].astype(int); yi=np.round(Y+ny*o)[m].astype(int); q=(xi>=0)&(xi<w*k)&(yi>=0)&(yi<h*k); a[yi[q],xi[q]]=1; sh[yi[q],xi[q]]=v*(1-.35*(np.abs(o)/np.maximum(W[m][q],.3))**2)*(.62+.5*t[m][q]); sd[yi[q],xi[q]]=(o/np.maximum(W[m][q],.3))*np.sign(nx[m][q]+1e-6)
    f=lambda i:i.reshape(h,k,w,k).mean((1,3)); A=f(a); return A,f(sh)/np.maximum(A,1e-3),f(sd)/np.maximum(A,1e-3)
def put(box,A,rgb,side,c,n,o,al,rough,aoroot):
    x0,y0,x1,y1=box; s=(slice(y0,y1),slice(x0,x1)); j=ni.distance_transform_edt(A<.35,return_distances=False,return_indices=True); rgb=rgb[j[0],j[1]]; side=side[j[0],j[1]]; c[s]=srgb(rgb); al[s]=A; n[s]=np.stack([side*.45,0*side,np.sqrt(1-(side*.45)**2)],-1); o[s]=np.stack([aoroot,np.full_like(A,rough),np.zeros_like(A)],-1)
def tuft(rng,w,h,hair,kind):
    it=[]; tips=[(w*x,h*(1-r)) for x,r in zip(np.linspace(.14,.86,8)+rng.normal(size=8)*.025,.97-1.5*np.abs(np.linspace(-.5,.5,8))**2-.30*rng.random(8))]      # y: root at the bottom row
    for i in range(520 if kind else 340):
        x0=w*(.10+.80*rng.random()); k=int(np.argmin([abs(x0-t[0])+rng.normal()*w*.05 for t in tips])); tx,ty=tips[k]; e=rng.random()**.6; x1=tx+(x0-tx)*(.42-.20*e)+rng.normal()*w*.022; y1=h-(h-ty)*(.55+.45*e); mid=((x0*.55+x1*.45)+rng.normal()*w*.03,h*.5+y1*.5); it.append((np.array([(x0,h+2),mid,(x1,y1)]),3.6,1.3,.45+1.1*rng.random()**1.5))
    it.sort(key=lambda q:-q[2]+q[3]*0+rng.random()); A,sh,sd=strands(w,h,it); v=np.repeat(sh[...,None],3,-1); rgb=np.float32(hair)*v*1.25; warm=S(1.05,1.4,sh)[...,None]; rgb=rgb*(1+warm*np.float32([.9,.55,.35])); return np.clip(ni.gaussian_filter(A,.8)*1.12,0,1),rgb,sd
def eye(L,c,n,o,al,B):
    x0,x1,y0,y1=0,514,1536,2048; Y,X=np.mgrid[y0:y1,x0:x1].astype(np.float32); dx,dy=(X-EYE[0])/EYE[2],-(Y-EYE[1])/EYE[2]; r=np.hypot(dx,dy); a=np.arctan2(dy,dx); rng=np.random.default_rng(3)
    ns=lambda s,q=1:ni.zoom(rng.normal(size=(int(512/s)+3,)*2),s,order=3)[:512,:514].astype(np.float32)
    wob=.35*ns(40); ri=19.4; scl=np.float32([.31,.255,.225])*(1+.05*ns(30))[...,None]; ex=S(13,42,np.abs(dx)); scl=scl*(1-ex[...,None]*np.float32([.12,.38,.42])); vein=np.zeros_like(r)
    for i in range(34):
        s=rng.choice((-1,1)); px,py=s*(44+8*rng.random()),rng.normal()*13; ang=np.arctan2(-py*.6,-px); 
        for t in range(int(60+90*rng.random())):
            ang+=rng.normal()*.16; px+=np.cos(ang)*.24; py+=np.sin(ang)*.24
            if np.hypot(px,py)<22: break
            xi,yi=int(px*EYE[2]+256),int(256-py*EYE[2]); 
            if 1<=xi<512 and 1<=yi<510: vein[yi-1:yi+1,xi-1:xi+1]+=.32*(1-t/160)
    vein=np.clip(ni.gaussian_filter(vein,.8),0,1); scl=scl*(1-vein[...,None]*np.float32([.12,.62,.62]))
    A=a/(2*np.pi)*180; q=np.zeros_like(r)
    for f,w in ((180,1.),(420,.7),(60,.8)): t=rng.normal(size=f); t=np.r_[t,t[:1]]; q+=w*np.interp((a+np.pi)/(2*np.pi)*f+.9*np.sin(r*.8+wob*3),np.arange(f+1),t)
    q=q/1.5; i1,i2=np.float32(L['iris'][0]),np.float32(L['iris'][1]); m=S(16,10,r+q*.9); ir=i1*(1-m[...,None])+i2*m[...,None]; ir=ir*np.clip(1+.34*q,.25,2.2)[...,None]; ir=ir*.50+ir.mean(-1,keepdims=True)*.30; ir*=(1-.80*S(15.8,19.3,r))[...,None]; ir*=(1+.75*S(4,-15,dy)*S(5,12,r))[...,None]
    pu=S(9.0,8.1,r+.15*q); ir=ir*(1-pu[...,None])+.0015; k=S(ri+.9,ri-.9,r+.25*wob)[...,None]; col=scl*(1-k)+ir*k
    # shade of the upper lid and its lashes, a little of the lower
    lid=12.4-.012*dx*dx; sh=(1-.74*S(-8.5,2.0,dy-lid))*(1-.25*S(-9,-16,dy)); col=col*sh[...,None]; s=(slice(y0,y1),slice(x0,x1)); c[s]=srgb(col); al[s]=1; n[s]=(0,0,1); rough=np.where(r<ri+2,.045,.13)+.04*vein; o[s]=np.stack([.35+.65*sh,rough,0*r],-1)
def paint(face,L,c,n,o,al,B):
    rng=np.random.default_rng(11); c[1536:]=srgb(np.float32(L['tone'])*.5); n[1536:]=(0,0,1); o[1536:]=(1,.6,0); al[1536:]=1; al[1536:,516:]=0
    eye(L,c,n,o,al,B)
    if '_c' not in B:       # strands take time: painted once per face
        hair=np.float32(L['hair']); C=[]
        for bx,lo in ((LASH_UP,0),(LASH_LOW,1)):
            w,h=bx[2]-bx[0],bx[3]-bx[1]; it=[]
            for i in range(120 if not lo else 60):
                x0=w*(i+.5+rng.normal()*.35)/(120 if not lo else 60); u=x0/w; ln=h*(.52+.40*np.sin(np.pi*np.clip(u*.85+.12,0,1)))*(.72+.36*rng.random()); lean=(u-.42)*h*.75+rng.normal()*7; it.append((np.array([(x0,h+2),(x0+lean*.3,h-ln*.55),(x0+lean,h-ln)]),5.5 if not lo else 4.2,1.6,.5+.4*rng.random()))
            A,sh,sd=strands(w,h,it); yy=np.arange(h)[:,None]; A=np.clip(np.maximum(ni.gaussian_filter(A,.6)*1.2,S(h-(9 if not lo else 3),h-(5 if not lo else 1),yy)*np.ones((1,w))*(1 if not lo else .4)),0,1); C.append((bx,A,np.float32(hair)*.55*np.maximum(sh,.4)[...,None],sd,.55,np.ones_like(A)))
        w,h=WET[2]-WET[0],WET[3]-WET[1]; C.append((WET,np.ones((h,w),np.float32),np.ones((h,w,1),np.float32)*np.float32([.22,.105,.082])*(1 if face!='buzz' else .6),np.zeros((h,w),np.float32),.24,np.ones((h,w),np.float32)))
        for bx,kind in [(t,1) for t in TUFT]+[(t,0) for t in SHORT]:
            w,h=bx[2]-bx[0],bx[3]-bx[1]; A,rgb,sd=tuft(rng,w,h,hair*1.15,kind); yy=np.arange(h)[:,None]/h; C.append((bx,A,rgb,sd,.50,np.clip(1-.65*S(.55,1,yy),0,1)*np.ones((1,w),np.float32)))
        B['_c']=C
    for q in B['_c']: put(q[0],q[1],q[2],q[3],c,n,o,al,q[4],q[5])
