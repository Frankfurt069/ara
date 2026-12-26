import bpy,numpy as np
O='/tmp/claude-0/s/922367658858/scratchpad/work/operators/'; D={}
with bpy.data.libraries.load(O+'body/body.blend') as (a,b): b.objects=['gloves_full','forearms_bare','rig','head_goatee_slim','shirt_torso']
for o in b.objects:
    if o.type=='ARMATURE':
        for n in o.data.bones: D['b_'+n.name]=np.array(o.matrix_world@n.matrix_local); D['t_'+n.name]=np.array(n.tail_local)
        continue
    V=np.array([v.co[:] for v in o.data.vertices]); o.data.calc_loop_triangles(); T=np.array([t.vertices[:] for t in o.data.loop_triangles])
    if o.name.startswith(('glov','fore')): T=T[(V[T][:,:,0]>0).all(1)]
    D['V_'+o.name]=V; D['F_'+o.name]=T
np.savez(O+'headgear/body.npz',**D)
V=D['V_head_goatee_slim']; e=V[(V[:,0]>.083)]; print('ear',e.min(0),e.max(0),e.mean(0))
