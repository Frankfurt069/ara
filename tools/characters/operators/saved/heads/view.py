"""Portraits with the light of the game (late sun of Salzwerk, its sky, AgX).  Always through heavy.sh:
 python -I view.py out=x.png shots="obj+obj@yaw[:at][:dist][:z];..." file=heads.blend [size=960x540] [samples=40] [lens=85] [clay=1] [sun=1] [var=dirt|sweat|clean]
One picture, the figures of `shots` side by side. yaw 0 = face to the camera, positive = turns to his left. z = height the camera looks at (1.71), dist = width in m that one figure gets (.36)."""
import bpy,sys,os,math
from mathutils import Vector,Matrix
HERE=os.path.dirname(os.path.abspath(sys.argv[0])); a=dict(x.split('=',1) for x in sys.argv[1:])
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
W,H=map(int,a.get('size','960x540').split('x')); r=s.render; r.engine='CYCLES'; r.resolution_x,r.resolution_y=W,H; s.cycles.samples=int(a.get('samples',40)); s.cycles.use_denoising=False; s.cycles.max_bounces=4; s.cycles.sample_clamp_indirect=3; s.cycles.transparent_max_bounces=24; r.threads_mode='FIXED'; r.threads=4; s.view_settings.view_transform='AgX'; s.view_settings.exposure=float(a.get('exposure',.35))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree; e=n.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load('/home/user/ara/public/hdri/kloppenheim_06_puresky_2k.hdr'); n.links.new(e.outputs[0],n.nodes['Background'].inputs[0]); n.nodes['Background'].inputs[1].default_value=.55
if a.get('sun','1')=='1':
    l=bpy.data.lights.new('sun','SUN'); l.energy=4.6; l.color=(1,.651,.352); l.angle=.01; o=bpy.data.objects.new('sun',l); o.rotation_euler=Vector((.62,-.42,.52)).to_track_quat('Z','Y').to_euler(); s.collection.objects.link(o)
def flat(n,c,rough=.8): m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; return m
f=bpy.data.meshes.new('floor'); f.from_pydata([(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[],[(0,1,2,3)]); f.materials.append(flat('floor',(.2,.18,.15))); s.collection.objects.link(bpy.data.objects.new('floor',f))
if 'clay' in a: s.view_layers[0].material_override=flat('clay',(.5,.5,.5),.55)
# camera looks along the direction (-.62+..): he stands with the sun 50 degrees from the front unless `cam` says otherwise
cam=math.radians(float(a.get('cam',-95))); D=Vector((math.cos(cam),math.sin(cam),0)); R=Vector((-D.y,D.x,0))      # D: from the figure to the camera, R: picture right
L=[x for x in a['shots'].split(';') if x]; x=0; pos=[]; cells=[]
for q in L:
    p=q.split(':'); ob,yaw=p[0].split('@'); cells.append((ob.split('+'),float(yaw),float(p[1]) if len(p)>1 and p[1] else .36,float(p[2]) if len(p)>2 and p[2] else 1.71,float(p[3]) if len(p)>3 else 0))
tot=sum(c[2] for c in cells); x=-tot/2; z0=cells[0][3]; lib={}
for f in a.get('file',HERE+'/heads.blend').split(','):
    with bpy.data.libraries.load(f) as (A,B): B.objects=[o for o in A.objects]
    for o in B.objects:
        if o and o.type=='MESH': lib.setdefault(o.name.split('.')[0] if o.name[-4:-3]=='.' else o.name,o)
if 'var' in a:      # the same heads with the maps of another state
    for i in bpy.data.images:
        if '_weathered_' in i.filepath: i.filepath=i.filepath.replace('_weathered_','_'+a['var']+'_')
for ob,yaw,wd,z,dy in cells:
    e=bpy.data.objects.new('e',None); s.collection.objects.link(e); e.location=R*(x+wd/2)+Vector((0,0,z0-z)); face=math.atan2(D.y,D.x)-math.pi/2; e.rotation_euler=(0,0,face+math.radians(yaw)); x+=wd
    for nme in ob:
        c=lib[nme].copy(); [c.modifiers.remove(m) for m in list(c.modifiers) if m.type=='ARMATURE']; c.parent=None; s.collection.objects.link(c); c.parent=e; c.matrix_parent_inverse=Matrix(); c.location=(0,-.06,0); c.hide_render=False
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; c.lens=float(a.get('lens',85)); d=tot*c.lens/36*(1 if W/H*1 >= 1 else W/H); o.location=D*d+Vector((0,0,z0+float(a.get('up',.0)))); o.rotation_euler=(Vector((0,0,z0))-o.location).to_track_quat('-Z','Y').to_euler(); c.clip_start=.02
r.filepath=os.path.abspath(a['out']); bpy.ops.render.render(write_still=True)
