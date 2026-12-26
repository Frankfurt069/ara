import bpy,numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
O='/tmp/claude-0/s/922367658858/scratchpad/work/operators/'
N=['head_goatee_slim','head_buzz','head_beard_slim','head_balaclava','head_stubble_slim']
with bpy.data.libraries.load(O+'body/body.blend') as (a,b): b.objects=N+['gloves_full','forearms_bare']
C=np.array([0,.055,1.73]); R=np.zeros((240,121))
for ob in b.objects[:5]:
    bm=__import__('bmesh').new(); bm.from_mesh(ob.data); t=BVHTree.FromBMesh(bm)
    for i in range(240):
        for k in range(121):
            a=np.radians(i*1.5); e=np.radians(k*1.5-90); d=Vector((np.sin(a)*np.cos(e),np.cos(a)*np.cos(e),np.sin(e))); h=t.ray_cast(Vector(C)+d*.4,-d); 
            if h[0] is not None: R[i,k]=max(R[i,k],.4-h[3])
R[R<.02]=.09
np.savez(O+'headgear/heads.npz',R=R,C=C)
