"""Test pictures of the common body plus your own parts. Always through the queue:
  /home/user/ara/tools/test/heavy.sh <venv>/bin/python -I .../body/test.py out=<dir> [parts=set or names] [add=file.blend:object,object] [views=...] [poses=...] [size=960x540] [bones=1]
parts: set names (SETS below) or part names, comma separated, "-name" takes one away.   add: objects of other blend files; skinned ones need vertex groups named like the bones, an object without groups is hung on the bone in its property ["bone"] (default spine_03).
views: front,side,back,rifle,rifle_side,rifle_back,head,hands,sheet      default front,side,back,rifle in one picture (sheet.png)
poses: names from poses.json for one row of figures, e.g. stand@1,run@0.45,crouch@1,dead@2.2   -> poses.png. look=neutral (default: green shirt, sand trousers without camouflage, from tex/*_cavity.png), look=source the Rocketbox textures as they are. clay=1 grey material, sleeves/edges easier to judge."""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); sys.path.insert(0,HERE)
from rb import *
import json
from mathutils import Matrix
SETS={'long':'head_goatee,shirt_torso,sleeves_long,gloves_full,trousers_plain,boots_black','rolled':'head_beard,shirt_torso,sleeves_rolled,forearms_bare,gloves_full,trousers_pads,boots_tan','heavy':'head_balaclava,shirt_torso,sleeves_long,gloves_short,trousers_pads,boots_black','scout':'head_stubble,shirt_torso,sleeves_rolled,forearms_bare,gloves_full,trousers_plain,boots_tan'}
LOOK=next((x[5:] for x in sys.argv if x.startswith('look=')),'neutral')
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))                      # three.js (Y up, faces -Z) -> Blender (Z up, faces +Y)
def names(v): return [n for p in v.split(',') for n in SETS.get(p,p).split(',')]
def load_poses(): return json.load(open(HERE+'/poses.json'))
def m4(e): return C@Matrix([[e[r+4*c] for c in range(4)] for r in range(4)])
def set_pose(rig,pose):
    """pose = one entry of poses.json['poses']; None = rest"""
    for pb in rig.pose.bones:
        pb.rotation_mode='QUATERNION'
        if pose is None: pb.matrix_basis=Matrix(); continue
        b=pb.bone; p=b.parent; L=(m4(pose[p.name]).inverted() if p else Matrix())@m4(pose[b.name]); R=(p.matrix_local.inverted() if p else Matrix())@b.matrix_local; pb.matrix_basis=R.inverted()@L
def weapon(data,pose):
    w=data['weapon']; P=np.array(w['P']).reshape(-1,3); F=np.array(w['F']).reshape(-1,3); me=bpy.data.meshes.new('rifle'); me.from_pydata(P.tolist(),[],F.tolist()); m=mat_flat('rifle',(.03,.03,.032),.45); me.materials.append(m); o=bpy.data.objects.new('rifle',me); o.matrix_world=m4(pose['socket']); bpy.context.scene.collection.objects.link(o); return o
def mat_flat(n,c,r=.8): m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; return m
def figure(parts,add=(),at=(0,0,0),pose=None,data=None,tag=''):
    """loads rig and parts from body.blend, poses them and returns (rig, objects)"""
    with bpy.data.libraries.load(HERE+'/body.blend') as (a,b): miss=[p for p in parts if p not in a.objects]; assert not miss,(miss,a.objects); b.objects=['rig']+list(parts)
    rig=b.objects[0]; obs=list(b.objects[1:])
    for spec in add:
        f,ns=spec.split(':') if ':' in spec else (spec,'')
        with bpy.data.libraries.load(f) as (a,b): b.objects=[x for x in a.objects if (x in ns.split(',') if ns else not x.startswith('rig'))]
        obs+=[x for x in b.objects if x and x.type=='MESH']
    top=bpy.data.objects.new('top',None); bpy.context.scene.collection.objects.link(top); top.location=at; bpy.context.scene.collection.objects.link(rig); rig.parent=top; rig.location=(0,0,0); rig.hide_render=True
    for o in obs:
        if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    for o in obs:
        W=o.matrix_world.copy(); o.hide_render=False
        for m in [m for m in o.modifiers if m.type=='ARMATURE']: o.modifiers.remove(m)
        o.parent=rig; o.matrix_parent_inverse=Matrix()
        if any(g.name in rig.data.bones for g in o.vertex_groups): o.matrix_basis=W if o.name not in parts else Matrix(); m=o.modifiers.new('rig','ARMATURE'); m.object=rig
        else: bone=o.get('bone','spine_03'); o.parent_type='BONE'; o.parent_bone=bone; b=rig.data.bones[bone]; o.matrix_basis=(b.matrix_local@Matrix.Translation((0,b.length,0))).inverted()@W
    if LOOK!='source': neutral(obs)
    set_pose(rig,pose)
    if pose and data: w=weapon(data,pose); w.matrix_world=Matrix.Translation(at)@w.matrix_world
    return rig,obs
TINT={'shirt_torso':('a06',(.105,.115,.075)),'sleeves':('m0',(.20,.19,.125)),'trousers_pads':('m03',(.27,.225,.15)),'trousers_plain':('p02',(.105,.11,.08))}
def neutral(obs):
    """replaces camouflage, flags and black cloth by plain dyed cloth with the depth of the folds"""
    for o in obs:
        k=next((k for k in TINT if o.name.startswith(k)),None)
        if not k: continue
        tex,c=TINT[k]; tex={'sleeves_long':'m05','sleeves_rolled':'m03'}.get(o.name.split('.')[0],tex); m=o.data.materials[0].copy(); o.data.materials[0]=m; n=m.node_tree; b=n.nodes['Principled BSDF']; L=b.inputs['Base Color'].links
        for l in list(L): n.links.remove(l)
        i=n.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{HERE}/tex/{tex}_cavity.png',check_existing=True); i.image.colorspace_settings.name='Non-Color'; r=n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.05; r.color_ramp.elements[1].position=.95; r.color_ramp.elements[0].color=(*[x*.16 for x in c],1); r.color_ramp.elements[1].color=(*[min(1,x*1.9) for x in c],1); n.links.new(i.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.9
def main():
    a=dict(x.split('=',1) for x in sys.argv[1:]); out=a.get('out','.'); os.makedirs(out,exist_ok=True); data=load_poses(); P=data['poses']; ps=[]
    for n in names(a.get('parts','long')): ps.remove(n[1:]) if n[0]=='-' else ps.append(n)
    add=[x for x in a.get('add','').split(';') if x]; size=tuple(map(int,a.get('size','1280x540' if 'views' not in a else '960x540').split('x')))
    bpy.ops.wm.read_factory_settings(use_empty=True); studio(size); s=bpy.context.scene; s.cycles.samples=int(a.get('samples',16)); clay=None
    f=bpy.data.meshes.new('floor'); f.from_pydata([(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[],[(0,1,2,3)]); fo=bpy.data.objects.new('floor',f); f.materials.append(mat_flat('floor',(.32,.31,.29))); s.collection.objects.link(fo)
    if 'clay' in a: s.view_layers[0].material_override=mat_flat('clay',(.5,.5,.5),.7)
    rot=lambda rig,d: setattr(rig.parent,'rotation_euler',(0,0,math.radians(d)))
    if 'poses' in a:
        L=a['poses'].split(','); w=float(a.get('gap',1.25)); turn=float(a.get('turn',150))
        for i,n in enumerate(L): r,_=figure(ps,add,(0,0,0),P[n],data); r.parent.location=((i-(len(L)-1)/2)*w,0,0); rot(r,turn); [setattr(o,'parent',r.parent) or setattr(o,'matrix_basis',m4(P[n]['socket'])) for o in s.collection.objects if o.name.startswith('rifle') and o.parent is None]
        shot(out+'/'+a.get('name','poses')+'.png',(0,-9,1.35),(0,0,.92),w*len(L)+.1); return
    V=a.get('views','sheet').split(',')
    if 'sheet' in V:
        for i,(p,d) in enumerate((('rest',180),('rest',90),('rest',0),('fire@1',150))):
            r,_=figure(ps,add,(0,0,0),P.get(p),data); r.parent.location=((i-1.5)*1.15+(.1 if i==3 else 0),0,0); rot(r,d)
            if p!='rest': o=[o for o in s.collection.objects if o.name.startswith('rifle')][-1]; o.parent=r.parent; o.matrix_basis=m4(P[p]['socket'])
        shot(out+'/sheet.png',(0,-9,1.1),(0,0,.93),4.75); return
    pose=P[a.get('pose','fire@1')] if any(v.startswith('rifle') or v=='hands' for v in V) or 'pose' in a else None; rig,obs=figure(ps,add,(0,0,0),pose,data); bpy.context.view_layer.update(); j=lambda n:rig.matrix_world@rig.pose.bones[n].head
    for v in V:
        if v in('front','rifle'): shot(f'{out}/{v}.png',(0,7,1.0),(0,0,.95),2.0*size[0]/size[1])
        elif v.endswith('side'): shot(f'{out}/{v}.png',(7,.6,1.0),(0,0,.95),2.0*size[0]/size[1])
        elif v.endswith('back'): shot(f'{out}/{v}.png',(0,-7,1.0),(0,0,.95),2.0*size[0]/size[1])
        elif v=='head': h=j('head'); shot(f'{out}/{v}.png',h+Vector((.45,1.15,.08)),h+Vector((0,.05,.03)),lens=70)
        elif v=='hands': h=(j('hand_l')+j('hand_r'))/2; shot(f'{out}/{v}.png',h+Vector((-.9,.75,.35)),h,lens=55)
if __name__=='__main__': main()
