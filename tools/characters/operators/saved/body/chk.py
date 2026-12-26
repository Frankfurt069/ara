import bpy,sys,os
import numpy as np
H=os.path.dirname(os.path.abspath(sys.argv[0])); bpy.ops.wm.open_mainfile(filepath=H+'/body.blend')
G=[b.name for b in bpy.data.objects['rig'].data.bones]; print(len(G))
for o in bpy.data.objects:
    if o.type!='MESH': continue
    d=o.data; s=np.array([sum(g.weight for g in v.groups) for v in d.vertices]); n=np.array([len(v.groups) for v in d.vertices]); X=np.array([v.co for v in d.vertices]); d.calc_loop_triangles(); a=np.array([t.area for t in d.loop_triangles]); uv=np.zeros(len(d.loops)*2); d.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); T=np.array([t.loops for t in d.loop_triangles]); q=uv[T]; A=q[:,1]-q[:,0]; B=q[:,2]-q[:,0]; ua=abs(A[:,0]*B[:,1]-A[:,1]*B[:,0])/2
    print(o.name,'sum %.3f..%.3f'%(s.min(),s.max()),'max bones',n.max(),'zero tris',(a<1e-9).sum(),'zero uv',(ua<1e-10).sum(),'uv',uv.min().round(3),uv.max().round(3),'bad groups',[g.name for g in o.vertex_groups if g.name not in G],[m.type for m in o.modifiers])
o=bpy.data.objects['head_buzz']; d=o.data; uv=np.zeros(len(d.loops)*2); d.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); e=[l.vertex_index for l,u in zip(d.loops,uv) if .2<u[0]<.33 and u[1]<.14]; X=np.array([d.vertices[i].co for i in set(e)]); R=X[X[:,0]>0]; print('eye',R.mean(0),R.min(0),R.max(0))
X=np.array([v.co for v in d.vertices]); m=X[abs(X[:,0])<.006]; m=m[m[:,1]>.05]; m=m[np.argsort(m[:,2])]; print([tuple(np.round(x[1:],3)) for x in m if x[2]<1.73])
for n in ('trousers_pads','trousers_plain'): X=np.array([v.co for v in bpy.data.objects[n].data.vertices]); print(n,'crotch',X[abs(X[:,0])<.008][:,2].min())
