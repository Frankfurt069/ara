import bpy,sys,os
import numpy as np
H=os.path.dirname(os.path.abspath(sys.argv[0])); bpy.ops.wm.open_mainfile(filepath=H+'/body.blend')
C=lambda n:np.array([v.co for v in bpy.data.objects[n].data.vertices])
for n in ('shirt_torso','trousers_pads','trousers_plain'):
    X=C(n)
    for z in (1.56,1.50,1.45,1.40,1.30,1.20,1.15,1.10,1.05,1.0,.9,.8,.7,.55,.4,.25):
        s=X[(abs(X[:,2]-z)<.012)]
        if len(s)<8: continue
        if n!='shirt_torso' and z<.93: s=s[s[:,0]>0]
        print(n,z,'x %.3f..%.3f y %.3f..%.3f'%(s[:,0].min(),s[:,0].max(),s[:,1].min(),s[:,1].max()))
for n in ('head_buzz','head_beard','head_beard_slim','head_stubble','head_stubble_slim','head_goatee','head_balaclava'):
    X=C(n); print(n,'top %.3f'%X[:,2].max(),end=' ')
    for z in (1.80,1.77,1.74,1.70): s=X[abs(X[:,2]-z)<.008]; print('z%.2f x%.3f y %.3f..%.3f'%(z,abs(s[:,0]).max(),s[:,1].min(),s[:,1].max()),end=' | ')
    print()
for o in bpy.data.objects:
    if o.type=='MESH': print(o.name,[m.name for m in o.data.materials],[round(x,2) for x in np.r_[C(o.name).min(0),C(o.name).max(0)]],max(len(v.groups) for v in o.data.vertices),len(o.data.uv_layers))
