"""bake.py  high to low in Cycles: normal, occlusion, and the numbers the painter needs (material, seam distance, thread coordinates) -> tmp/bake.npz. Through heavy.sh."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from hard import *; import pickle,time
def sharpen(o,isl,ang=38):
    """hard edge where two UV islands meet at an angle; same rule in assemble.py"""
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); bm.edges.ensure_lookup_table(); bm.faces.ensure_lookup_table(); s=np.array([len(e.link_faces)!=2 or (isl[e.link_faces[0].index]!=isl[e.link_faces[1].index] and e.calc_face_angle(0)>math.radians(ang)) for e in bm.edges]); bm.free()
    at=me.attributes.get('sharp_edge') or me.attributes.new('sharp_edge','BOOLEAN','EDGE'); at.data.foreach_set('value',s); me.update()
def main():
    S=2048; t=time.time(); D=pickle.load(open(TMP+'/parts.pkl','rb')); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=4; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.05
    mt=bpy.data.materials.new('lo'); mt.use_nodes=True; node=mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active=node; hm=bpy.data.materials.new('hi'); hm.use_nodes=True; n=hm.node_tree; at=n.nodes.new('ShaderNodeAttribute'); em=n.nodes.new('ShaderNodeEmission'); out=n.nodes['Material Output']; bs=n.nodes['Principled BSDF']; n.links.new(at.outputs['Vector'],em.inputs['Color'])
    im={k:bpy.data.images.new(k,S if k!='AO' else S//2,S if k!='AO' else S//2,float_buffer=True,is_data=True) for k in ('NORMAL','AO','A','B','C')}; im['NORMAL'].generated_color=(.5,.5,1,1); im['AO'].generated_color=(1,1,1,1); groups={}
    for i,(k,d) in enumerate(D.items()):
        lo=d['lo'].copy(); lo.uv=d['atlas']; off=(i%7*1.,0,i//7*1.); h=d['hi'].obj(k+'_hi',attrs=True); l=lo.obj(k); sharpen(l,lo.isl); at3=h.data.attributes.new('C','FLOAT_VECTOR','POINT'); at3.data.foreach_set('vector',(d['hi'].V+[.5,.5,.5]).ravel()); h.location=l.location=off; h.data.materials.append(hm); l.data.materials.append(mt); groups.setdefault(d['ext'],[]).append((l,h))
    b=sc.render.bake; b.use_selected_to_active=True; b.use_clear=False; b.margin=0
    for ext,L in groups.items():
        jo=[]
        for j in (0,1):
            bpy.ops.object.select_all(action='DESELECT'); [x[j].select_set(True) for x in L]; bpy.context.view_layer.objects.active=L[0][j]; len(L)>1 and bpy.ops.object.join(); jo.append(bpy.context.view_layer.objects.active)
        l,h=jo; b.cage_extrusion=ext; b.max_ray_distance=ext*2.4
        for k in ('NORMAL','AO','A','B','C'):
            node.image=im[k]; sc.cycles.samples=24 if k=='AO' else 1 if k!='NORMAL' else 4
            if k in 'ABC': at.attribute_name=k; n.links.new(em.outputs[0],out.inputs[0])
            else: n.links.new(bs.outputs[0],out.inputs[0])
            bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active=l; bpy.ops.object.bake(type=k if k in('NORMAL','AO') else 'EMIT'); print('baked',ext,k,round(time.time()-t),flush=True)
        h.hide_render=l.hide_render=True
    def px(i): n=i.size[0]; a=np.empty(n*n*4,'f4'); i.pixels.foreach_get(a); return a.reshape(n,n,4)[::-1]
    np.savez(TMP+'/bake.npz',normal=px(im['NORMAL'])[...,:3].astype('f4'),ao=px(im['AO'])[...,0].astype('f2'),A=px(im['A'])[...,:3],B=px(im['B'])[...,:3],C=px(im['C']),names=list(D))
if __name__=='__main__': main()
