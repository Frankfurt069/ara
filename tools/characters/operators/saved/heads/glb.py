"""glb.py out.glb object+object ... : test export (maps 1024, the medium level of the game)"""
import sys,os; HERE=os.path.dirname(os.path.abspath(sys.argv[0])); import bpy
bpy.ops.wm.open_mainfile(filepath=HERE+'/heads.blend'); size=int(next((a[5:] for a in sys.argv if a.startswith('size=')),1024))
for k,g in enumerate([a for a in sys.argv[2:] if '=' not in a]):
    for o in bpy.data.objects: o.select_set(False)
    for n in g.split('+'):
        o=bpy.data.objects[n].copy(); o.data=o.data.copy(); bpy.context.scene.collection.objects.link(o); [o.modifiers.remove(m) for m in list(o.modifiers)]; o.parent=None; o.location=(k*.32,0,0); o.select_set(True); bpy.context.view_layer.update()
    for i in {n.image for o in bpy.context.selected_objects for m in o.data.materials for n in m.node_tree.nodes if n.type=='TEX_IMAGE'}: i.scale(size,size) if i.size[0]>size else None
    bpy.ops.export_scene.gltf(filepath=sys.argv[1].replace('.glb',f'{k}.glb'),use_selection=True,export_format='GLB',export_yup=True,export_image_format='WEBP',export_image_quality=90,export_animations=False,export_skins=False)
