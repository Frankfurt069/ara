import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def corner_normals(V,F,sharp):
    """area weighted normals of a triangle mesh, split at sharp edges (set of sorted pairs) -> (3*len(F),3)"""
    n=len(F); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); E={}; a=[];b=[]
    for i,f in enumerate(F.tolist()):
        for k in range(3): E.setdefault((min(f[k],f[(k+1)%3]),max(f[k],f[(k+1)%3])),[]).append((i,k))
    for (u,v),L in E.items():
        if len(L)!=2 or (u,v) in sharp: continue
        (i,k),(j,m)=L
        for w in (u,v): a.append(3*i+F[i].tolist().index(w)); b.append(3*j+F[j].tolist().index(w))
    c=connected_components(coo_matrix((np.ones(len(a)),(a,b)),(3*n,3*n)),False)[1]; S=np.zeros((c.max()+1,3)); np.add.at(S,c,np.repeat(fn,3,0)); S/=np.maximum(np.linalg.norm(S,axis=1,keepdims=True),1e-20); return S[c]
def meshdata(me):
    V=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',V); F=np.array([p.vertices[:] for p in me.polygons]); s=np.zeros(len(me.edges),bool); me.edges.foreach_get('use_edge_sharp',s); e=np.zeros(len(me.edges)*2,int); me.edges.foreach_get('vertices',e); V=V.reshape(-1,3); return V,F,{tuple(sorted(x)) for x in e.reshape(-1,2)[s].tolist()}
