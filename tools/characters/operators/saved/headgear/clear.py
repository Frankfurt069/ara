import sys,os; sys.path[:0]=[os.path.dirname(os.path.abspath(sys.argv[0]))]
from parts2 import *
for n,D in (('cut',HCUT),('cap',CAP),('full',HF)):
    az=np.arange(0,360,15.); 
    for dz in (.004,.02,.045,.08):
        d=D.dir(az,D.rimel(az,dz)); p=D.pt(d); r=np.linalg.norm(p-HC,axis=1); c=(r-headr(nz(p-HC)))*1000; print(n,dz,c.round(0).astype(int)[:13])
