import sys,os,time; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE]
import parts2,parts; import numpy as np
from kit import *
T={}
for p in parts.PIECES:
    if len(sys.argv)>1 and p['obj'] not in sys.argv[1:]: continue
    r=[]
    for q in (0,1):
        t0=time.time(); m=p['gen'](q); assert np.isfinite(m.V).all(),p['name']; tri=[(f[0],f[i],f[i+1]) for f in m.F for i in range(1,len(f)-1)]; t=np.array(tri); a=m.V-m.V.mean(0); vol=(a[t[:,0]]*np.cross(a[t[:,1]],a[t[:,2]])).sum()/6; r.append((len(t),vol*1e6,time.time()-t0))
    k=1+len(p['copies']); T[p['obj']]=T.get(p['obj'],0)+r[0][0]*k
    print(f"{p['obj']:16}{p['name']:10} lo {r[0][0]:5}x{k} vol {r[0][1]:8.2f}  hi {r[1][0]:8} vol {r[1][1]:8.2f} {r[1][2]:.1f}s", m.V.min(0).round(3),m.V.max(0).round(3))
print(T,sum(T.values()))
