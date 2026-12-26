"""pre.py  small software renderer (numpy) for quick looks without a queue: orthographic, sun + sky + rim, occlusion from the depth picture, optional textures."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
def raster(P,T,S):
    """P (n,3): x right, y down in pixels, z depth (small = near); T triangles; S=(w,h) -> tri id (-1 none), barycentric b1,b2, depth"""
    w,h=S; p=P[T]; lo=np.floor(p[:,:,:2].min(1)).astype(int); hi=np.ceil(p[:,:,:2].max(1)).astype(int); ok=(hi[:,0]>=0)&(hi[:,1]>=0)&(lo[:,0]<w)&(lo[:,1]<h); d=p[:,1:,:2]-p[:,:1,:2]; det=d[:,0,0]*d[:,1,1]-d[:,0,1]*d[:,1,0]; ok&=np.abs(det)>1e-9; size=(hi-lo).max(1)+1; pix=[];dep=[];tid=[];B1=[];B2=[]; order=np.flatnonzero(ok); prev=0
    for k in (2,3,5,9,17,33,65,129,257,2100):
        I=order[(size[order]<=k)&(size[order]>prev)]; prev=k; ch=max(1,int(4e6//(k*k)))
        for c in range(0,len(I),ch):
            i=I[c:c+ch]; k2=int(size[i].max()); g=np.arange(k2); X=lo[i,0][:,None,None]+g[None,None]; Y=lo[i,1][:,None,None]+g[None,:,None]; x=X+.5-p[i,0,0][:,None,None]; y=Y+.5-p[i,0,1][:,None,None]; D=det[i][:,None,None]; a=(x*d[i,1,1][:,None,None]-y*d[i,1,0][:,None,None])/D; b=(y*d[i,0,0][:,None,None]-x*d[i,0,1][:,None,None])/D; m=(a>=-1e-4)&(b>=-1e-4)&(a+b<=1.0001)&(X>=0)&(X<w)&(Y>=0)&(Y<h); r,yy,xx=np.nonzero(m)
            if not len(r): continue
            a,b=a[m],b[m]; t=i[r]; z=p[t,0,2]+a*(p[t,1,2]-p[t,0,2])+b*(p[t,2,2]-p[t,0,2]); pix.append((lo[t,1]+yy)*w+lo[t,0]+xx); dep.append(z); tid.append(t); B1.append(a); B2.append(b)
    ID=np.full(w*h,-1); Z=np.full(w*h,1e9); b1=np.zeros(w*h); b2=np.zeros(w*h)
    if pix:
        pix,dep,tid,B1,B2=map(np.concatenate,(pix,dep,tid,B1,B2)); o=np.argsort(-dep,kind='stable'); q=pix[o]; ID[q]=tid[o]; Z[q]=dep[o]; b1[q]=B1[o]; b2[q]=B2[o]
    return ID.reshape(h,w),b1.reshape(h,w),b2.reshape(h,w),Z.reshape(h,w)
def view(yaw,pitch=0):
    """camera basis: yaw 0 looks at a man who faces +Y from the front"""
    a,b=np.radians(yaw),np.radians(pitch); f=-np.array([np.sin(a)*np.cos(b),np.cos(a)*np.cos(b),np.sin(b)]); r=unit(np.cross(f,[0,0,1])); u=np.cross(r,f); return r,u,f
unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def render(V,T,N,size,center,width,yaw=20,pitch=8,col=None,ss=1,bg=(.42,.45,.48),uv=None,tex=None,matid=None,vc=None,exposure=1.,cull=False):
    """N per corner (nt,3,3) or per vertex; col (3,) or per triangle (nt,3); uv per corner (nt,3,2); tex: list of dict(color,normal,orm float arrays) selected with matid (nt)"""
    w,h=size[0]*ss,size[1]*ss; r,u,f=view(yaw,pitch); k=w/width; Q=V-np.asarray(center,float); P=np.stack([Q@r*k+w/2,h/2-Q@u*k,Q@f],1)
    if cull:                                                          # like the game: faces that look away are not drawn
        k_=(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])@f)<0; T=T[k_]; N=N[k_] if N.ndim==3 else N; col=col[k_] if col is not None and np.ndim(col)==2 else col; uv=uv[k_] if uv is not None else None; matid=matid[k_] if matid is not None else None; vc=vc[k_] if vc is not None else None
    I,b1,b2,Z=raster(P,T,(w,h)); m=I>=0; t=I[m]; B=np.stack([1-b1[m]-b2[m],b1[m],b2[m]],1); n=(N[T] if N.ndim==2 else N)[t]; n=unit((n*B[:,:,None]).sum(1)); c=np.tile(np.array((.32,.32,.31) if col is None or np.ndim(col)==2 else col,float),(len(t),1)); c=np.asarray(col)[t] if col is not None and np.ndim(col)==2 else c; rough=np.full(len(t),.8); ao=np.ones(len(t)); metal=np.zeros(len(t))
    if uv is not None and tex:
        q=(uv[t]*B[:,:,None]).sum(1); pt=V[T[t]]; e1,e2=pt[:,1]-pt[:,0],pt[:,2]-pt[:,0]; d1,d2=uv[t][:,1]-uv[t][:,0],uv[t][:,2]-uv[t][:,0]; det=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; det=np.where(np.abs(det)<1e-14,1e-14,det); tt=(e1*d2[:,1:]-e2*d1[:,1:])/det[:,None]; bt=(e2*d1[:,:1]-e1*d2[:,:1])/det[:,None]
        for i,x in enumerate(tex):
            if x is None: continue
            s=(matid[t]==i); 
            if not s.any(): continue
            def look(a): H,W=a.shape[:2]; return np.stack([map_coordinates(a[...,j],[(1-q[s,1]%1)*H-.5,(q[s,0]%1)*W-.5],order=1,mode='nearest') for j in range(a.shape[2])],1)
            c[s]=look(x['color'])
            if 'orm' in x: o=look(x['orm']); ao[s],rough[s],metal[s]=o.T
            if 'normal' in x: nm=look(x['normal'])*2-1; T_=unit(tt[s]-n[s]*(tt[s]*n[s]).sum(1,keepdims=True)); B_=unit(np.cross(n[s],T_))*np.sign((np.cross(n[s],T_)*bt[s]).sum(1,keepdims=True)); n[s]=unit(T_*nm[:,:1]+B_*nm[:,1:2]+n[s]*nm[:,2:])
    if vc is not None: v_=(vc[t]*B).sum(1); c=c*v_[:,None]; ao=ao*(.4+.6*v_)
    # occlusion from depth
    z=np.where(m,Z,Z[m].max()+.3); oc=np.zeros_like(z)
    for sg,g in ((2,1.),(6,1.),(16,.8),(36,.6)): dz=(z-gaussian_filter(z,sg*w/900))*k*900/w; oc+=np.clip(dz/(sg*2.2),0,.6)*g
    oc=np.exp(-oc*.75)[m]*ao; vw=-f; L=unit(r*-.55+u*.62+vw*.62); R=unit(r*.8+u*.5-vw*.45); H=unit(L+vw); nl=np.clip(n@L,0,1); sky=.5+.5*n[:,2]; a=np.clip(rough,.08,1)**2; nh=np.clip(n@H,0,1); D=a*a/(np.pi*((nh**2)*(a*a-1)+1)**2); nv=np.clip(n@vw,.05,1); spec=D*(.04*(1-metal)+.6*metal)/(4*(.3+.7*nl)*(.3+.7*nv))*nl; fres=(.04+.5*(1-nv)**5*(1-rough*.7))
    kd=(1-metal*.75)[:,None]; lit=c*kd*((2.5*nl*(.35+.65*oc))[:,None]*[1,.95,.87]+((.42*sky+.16)*oc)[:,None]*[.80,.90,1.08]+(np.clip(n@R,0,1)*.9*oc)[:,None]*[.8,.9,1.05])+(2.2*np.minimum(spec,6)*oc)[:,None]*np.where(metal[:,None]>.5,c*1.6+.05,1)+(fres*sky*.35*oc)[:,None]
    im=np.ones((h,w,3))*np.array(bg)**2.2*np.linspace(1.1,.8,h)[:,None,None]; im[m]=lit*exposure; im=im/(1+im*.35); im=np.clip(im,0,1)**(1/2.2)
    if ss>1: im=im.reshape(size[1],ss,size[0],ss,3).mean((1,3))
    return (im*255+.5).astype('u1')
def tri(F):
    """fan triangles of polygons: (triangles, corner index triples, polygon number)"""
    T=[];C=[];G=[];o=0
    for i,q in enumerate(F):
        for j in range(1,len(q)-1): T.append((q[0],q[j],q[j+1])); C.append((o,o+j,o+j+1)); G.append(i)
        o+=len(q)
    return np.array(T),np.array(C),np.array(G)
def save(path,*rows):
    ims=[np.concatenate(r,1) if isinstance(r,(list,tuple)) else r for r in rows]; w=max(i.shape[1] for i in ims); ims=[np.pad(i,((0,0),(0,w-i.shape[1]),(0,0))) for i in ims]; Image.fromarray(np.concatenate(ims,0)).save(path)
