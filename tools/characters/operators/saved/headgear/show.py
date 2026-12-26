"""quick look: heavy.sh python -I show.py q=1 objs=helmet_cut,... head=head_goatee_slim out=x.png views=a,b clay=1 parts=..."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path[:0]=[HERE,HERE+'/../body']
import importlib; a=dict(x.split('=',1) for x in sys.argv[1:]); import bpy; from rb import studio,shot; import math,numpy as np; from mathutils import Vector
from bl import *
import parts,parts2
P=parts.PIECES; q=int(a.get('q',1)); objs=a.get('objs','').split(',')
bpy.ops.wm.read_factory_settings(use_empty=True); W,H=map(int,a.get('size','900x540').split('x')); studio((W,H)); s=bpy.context.scene; s.cycles.samples=int(a.get('samples',20)); s.cycles.use_denoising=False
names=[x for x in a.get('head','head_goatee_slim').split(',')+a.get('parts','shirt_torso').split(',') if x]
with bpy.data.libraries.load(HERE+'/../body/body.blend') as (x,b): b.objects=names
for o in b.objects: s.collection.objects.link(o); [o.modifiers.remove(m) for m in list(o.modifiers)]
if a.get('fin'):
    with bpy.data.libraries.load(HERE+'/headgear.blend') as (x,b): b.objects=[n for n in x.objects if n in objs]; b.materials=['hg_own','hg_enemy']
    k=bpy.data.materials['hg_'+a.get('pal','own')]; P=[]
    for o in b.objects: s.collection.objects.link(o); o.data.materials[0]=k; [o.modifiers.remove(m) for m in list(o.modifiers)]
mats=simplemats(a.get('pal','own')); tri=0
for p in P:
    if p['obj'] in objs or 'all' in objs:
        m=p['gen'](q); ms=[m]+[apply_copy(m,c) for c in p['copies']]; me=to_mesh(total(ms),p['name'],mats); t=sum(len(f)-2 for f in total(ms).F); tri+=t
        if a.get('v'): print(p['obj'],p['name'],t)
        o=bpy.data.objects.new(p['name'],me); s.collection.objects.link(o)
print('tris',tri)
if a.get('clay'): s.view_layers[0].material_override=flat('clay',(.45,.45,.45),.55)
V={'q':((-.55,1.05,.12),),'q2':((.55,1.05,.12),),'front':((0,1.2,.02),),'side':((1.2,.0,.02),),'left':((-1.2,.0,.02),),'back':((.5,-1.05,.2),),'top':((.3,.6,1.0),),'rail':((.95,.75,.25),),'hand':((1.0,.35,.62),),'hand2':((.35,1.05,.55),),'wl':((-1.0,-.15,.75),),'rad':((-.75,-1.05,.25),),'low':((-.5,.95,-.35),)}
C=Vector(tuple(map(float,a.get('at','0,.06,1.745').split(',')))); z=float(a.get('zoom',1)); out=a.get('out',HERE+'/shots/x.png'); vs=a.get('views','q,back').split(','); s.render.resolution_x=W//len(vs)
fs=[]
for i,v in enumerate(vs): shot(f'{out[:-4]}_{i}.png',C+Vector(V[v][0]),C,lens=62*z*(1 if H>=W//len(vs) else 1)); fs.append(f'{out[:-4]}_{i}.png')
from PIL import Image
im=[Image.open(f).convert('RGB') for f in fs]; r=Image.new('RGB',(sum(i.width for i in im),im[0].height)); x=0
for i in im: r.paste(i,(x,0)); x+=i.width
r.save(out); [os.remove(f) for f in fs]
