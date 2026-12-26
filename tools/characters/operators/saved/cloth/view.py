"""Pictures of the finished clothing in the game's poses (through heavy.sh): view.py out=<dir> [shots=team_f,team_a,leader_f,...] 
team_<t>: all four in one row; <operator>_<t>: front, back, rifle pose; <operator>_<t>_<up|legs|arm|boot|back>: close"""
import sys; A=dict(x.split('=',1) for x in sys.argv[1:]); CL='/tmp/claude-0/s/922367658858/scratchpad/work/operators/cloth/'; sys.argv=['/tmp/claude-0/s/922367658858/scratchpad/work/operators/body/test.py','look=source']; sys.path.insert(0,'/tmp/claude-0/s/922367658858/scratchpad/work/operators/body/'); import test as T; from test import *
out=A.get('out',CL+'shots'); os.makedirs(out,exist_ok=True); data=load_poses(); P=data['poses']; HEAD=dict(leader='head_beard',assault='head_goatee',heavy='head_balaclava',scout='head_stubble'); size=tuple(map(int,A.get('size','960x540').split('x')))
CLOSE=dict(up=((.35,2.6,1.45),(0,.05,1.36),60),legs=((.5,2.6,.75),(0,.03,.62),52),arm=((1.55,1.35,1.55),(.34,.06,1.36),70),boot=((.75,1.25,.42),(.18,.05,.20),50),back=((-.5,-2.8,1.35),(0,0,1.15),50),hand=((1.1,1.2,1.35),(.52,.2,1.16),70))
for s_ in A.get('shots','team_f').split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True); studio(size); s=bpy.context.scene; s.cycles.samples=int(A.get('samples',24)); f=bpy.data.meshes.new('floor'); f.from_pydata([(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[],[(0,1,2,3)]); fo=bpy.data.objects.new('floor',f); f.materials.append(mat_flat('floor',(.32,.31,.29))); s.collection.objects.link(fo)
    def man(op,t,x,deg,pose=None):
        r,_=figure([HEAD[op]],[CL+f'cloth.blend:cloth_{op}_{t}'],(0,0,0),P.get(pose) if pose else None,data); r.parent.location=(x,0,0); r.parent.rotation_euler=(0,0,math.radians(deg))
        if pose:
            for o in list(s.collection.objects):
                if o.name.startswith('rifle') and o.parent is None: o.parent=r.parent; o.matrix_basis=m4(P[pose]['socket'])
    k=s_.split('_')
    if k[0]=='team':
        for i,op in enumerate(HEAD): man(op,k[1],(i-1.5)*1.12,[165,195,165,200][i],None if len(k)>2 else ['stand@1','fire@1','walk@0.7','crouch@1'][i])
        shot(f'{out}/{s_}.png',(0,-9,1.15),(0,0,.93),max(4.5,2.0*size[0]/size[1]))
    elif len(k)==2: [man(k[0],k[1],x,d,p) for x,d,p in ((-1.15,180,None),(0,0,None),(1.15,150,'fire@1'))]; shot(f'{out}/{s_}.png',(0,-9,1.1),(0,0,.93),max(3.45,1.95*size[0]/size[1]))
    else: man(k[0],k[1],0,0,A.get('pose')); a,b,l=CLOSE[k[2]]; shot(f'{out}/{s_}.png',a,b,lens=l)
