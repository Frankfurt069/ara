"""geo.py: numpy tables of the heads -> tmp/<face>.npz (position, normal, AO per texel of the head map; eye fit; lid contour)."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,numpy as np,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy import ndimage as ni
BODY=HERE+'/../body/body.blend'; N=1024
FACES=dict(beard='head_beard',goatee='head_goatee',stubble='head_stubble',buzz='head_buzz')
def tri(o):
    d=o.data; d.calc_loop_triangles(); T=np.array([t.vertices for t in d.loop_triangles]); L=np.array([t.loops for t in d.loop_triangles]); uv=np.array([l.uv for l in d.uv_layers[0].data]); V=np.array([v.co for v in d.vertices]); nn=np.array([v.normal for v in d.vertices]); return V,nn,T,L,uv
def raster(T,L,uv,vals,N):
    """vals (nverts,k) -> image (N,N,k), row 0 = top; holes filled from the nearest texel"""
    k=vals.shape[1]; out=np.zeros((N,N,k),np.float32); hit=np.zeros((N,N),bool)
    for t,l in zip(T,L):
        p=uv[l]*[N,-N]+[0,N]-.5; lo=np.maximum(np.floor(p.min(0)).astype(int),0); hi=np.minimum(np.ceil(p.max(0)).astype(int)+1,N); 
        if (hi<=lo).any(): continue
        x,y=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); a,b,c=p; D=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(D)<1e-9: continue
        w0=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/D; w1=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/D; w2=1-w0-w1; m=(w0>=-.02)&(w1>=-.02)&(w2>=-.02); W=np.stack([w0[m],w1[m],w2[m]],1).astype(np.float32); out[y[m],x[m]]=W@vals[t]; hit[y[m],x[m]]=True
    i=ni.distance_transform_edt(~hit,return_distances=False,return_indices=True); return out[i[0],i[1]],hit
def main():
    bpy.ops.wm.open_mainfile(filepath=BODY); rng=np.random.default_rng(1)
    d=rng.normal(size=(96,3)); d/=np.linalg.norm(d,axis=1)[:,None]
    for f,n in FACES.items():
        o=bpy.data.objects[n]; V,nn,T,L,uv=tri(o); par=np.arange(len(V))
        import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc
        e=np.concatenate([T[:,:2],T[:,1:]]); _,c=cc(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(V),)*2),False); big=np.bincount(c).argmax(); eye=c!=big; E=V[eye]; 
        res={}
        for s,sg in (('r',1),('l',-1)):
            q=E[E[:,0]*sg>0]; A=np.c_[2*q,np.ones(len(q))]; x=np.linalg.lstsq(A,(q**2).sum(1),rcond=None)[0]; r=math.sqrt(x[3]+(x[:3]**2).sum()); err=np.abs(np.linalg.norm(q-x[:3],axis=1)-r).max(); print(f,s,'eye',x[:3].round(4),'r',round(r,4),'err',round(err,5)); res['eye_'+s]=np.r_[x[:3],r]
        K=~eye[T[:,0]]; T,L=T[K],L[K]; bvh=BVHTree.FromPolygons([Vector(v) for v in V],[tuple(map(int,t)) for t in T])
        ao=np.ones(len(V)); near=np.ones(len(V))
        for i in np.unique(T):
            p=Vector(V[i]+nn[i]*.0006); k=d[(d@nn[i])>0]; w=k@nn[i]; h=[bvh.ray_cast(p,Vector(x),.06)[3] for x in k]; ao[i]=1-sum(wi*(1-min(1,hh/.06)) for wi,hh in zip(w,h) if hh is not None)/w.sum()
        for s,sg in (('r',1),('l',-1)):
            x0,y0,z0,r=res['eye_'+s]; C=[]; gx=.0323*sg; gz=1.7432
            for a in np.linspace(0,2*np.pi,72,endpoint=False):
                last=None
                for t in np.linspace(.001,.026,126):
                    x,z=gx+math.cos(a)*t*sg,gz+math.sin(a)*t; h=bvh.ray_cast(Vector((x,.25,z)),Vector((0,-1,0))); q=r*r-(x-x0)**2-(z-z0)**2; ye=y0+math.sqrt(q) if q>0 else -1
                    if h[0] is not None and h[0].y>ye: last=(x,h[0].y,z,ye); break
                C.append(last or (np.nan,)*4)
            res['lid_'+s]=np.array(C); print('  lid',s,np.nanmin(C,0).round(4),np.nanmax(C,0).round(4),np.isnan(C).sum()//4)
        img,hit=raster(T,L,uv,np.c_[V,nn,ao],N); np.savez(f'{HERE}/tmp/{f}.npz',pos=img[...,:3],nor=img[...,3:6],ao=img[...,6],hit=hit,**res)
if __name__=='__main__': main()
