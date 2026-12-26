import bpy,numpy as np
from kit import *
def flat(n,c,r=.6,m=0.,extra=None):
    x=bpy.data.materials.new(n); x.use_nodes=True; b=x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; return x
PAL={'own':dict(shell=(.17,.15,.10),polymer=(.035,.035,.036),metal=(.06,.06,.062),rubber=(.02,.02,.02),cloth=(.10,.105,.065),webbing=(.13,.12,.08),loop=(.085,.085,.055),foam=(.03,.03,.03),glass=(.02,.03,.04),cord=(.05,.05,.045),accent=(.03,.10,.28),steel=(.35,.35,.36),liner=(.02,.02,.02),lens=(.5,.5,.45),glove=(.12,.11,.08),leather=(.025,.024,.023)),
 'enemy':dict(shell=(.045,.046,.048),polymer=(.025,.025,.026),metal=(.05,.05,.052),rubber=(.018,.018,.018),cloth=(.04,.04,.042),webbing=(.05,.05,.05),loop=(.03,.03,.031),foam=(.02,.02,.02),glass=(.05,.03,.01),cord=(.02,.02,.02),accent=(.36,.17,.02),steel=(.3,.3,.3),liner=(.015,.015,.015),lens=(.4,.35,.3),glove=(.035,.035,.036),leather=(.02,.02,.02))}
def simplemats(p): R=dict(shell=.62,polymer=.45,metal=.4,rubber=.7,glass=.08,steel=.3,lens=.15,leather=.42); return [flat('m_'+n,PAL[p][n],R.get(n,.9),{'steel':.9,'metal':.3}.get(n,0)) for n in MATS]
def apply_copy(m,c): return m.scale(-1,1,1) if c=='mx' else m.move(*c)
def to_mesh(m,name,mats=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(m.V.tolist(),[],m.F)
    for x in mats or []: me.materials.append(x)
    if mats: me.polygons.foreach_set('material_index',m.M)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); 
    me.update(); return me
