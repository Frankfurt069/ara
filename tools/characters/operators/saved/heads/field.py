"""field.py -> tmp/field.npz: distance field of everything the cloth lies on (heads, with beard, shirt)"""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
import bpy,numpy as np; from mathutils.bvhtree import BVHTree; from scipy import ndimage as ni; import cloth; from geo import BODY
bpy.ops.wm.open_mainfile(filepath=BODY); bv={n:BVHTree.FromPolygons([v.co for v in bpy.data.objects[n].data.vertices],[tuple(p.vertices) for p in bpy.data.objects[n].data.polygons]) for n in ('head_goatee_slim','head_stubble_slim','head_buzz','head_beard_slim','shirt_torso')}
O0=np.array([-.21,-.19,1.46]); h=.0025; SH=(168,168,172); zs=O0[2]+h*np.arange(SH[2]); out={}
for k,ns in dict(slim=['head_goatee_slim','head_stubble_slim','head_buzz','shirt_torso'],beard=list(bv)).items():
    O,D,R=cloth.sock([bv[n] for n in ns],240,[(min(z,1.8595),0) for z in zs],.24); R[:,zs>1.8595]=0; R=np.where(R<=.0301,.0,R); R=ni.gaussian_filter(R,(1,.5),mode=('wrap','nearest')); out['R_'+k]=R
    X,Y=np.meshgrid(O0[0]+h*np.arange(SH[0]),O0[1]+h*np.arange(SH[1]),indexing='ij'); S_=np.zeros(SH,np.float32)
    for j in range(SH[2]): y=O[j][1]; r=np.hypot(X,Y-y); a=(np.arctan2(X,-(Y-y))/(2*np.pi)%1)*240; S_[:,:,j]=r-ni.map_coordinates(np.r_[R[:,j],R[:2,j]],[a],order=1)
    inn=S_<0; s=ni.distance_transform_edt(~inn)-ni.distance_transform_edt(inn); near=np.abs(S_)<.004; d=(s-np.sign(s)*.5)*h; out['sdf_'+k]=ni.gaussian_filter(d,.8).astype(np.float32)
np.savez(HERE+'/tmp/field.npz',o=O0,h=h,z=zs,y=np.array([o[1] for o in O]),**out); print('ok')
