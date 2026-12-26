import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,.185,1.36)); o=bpy.context.object; o.name='probe_plate'; o.scale=(.26,.03,.30); o['bone']='spine_03'
bpy.ops.mesh.primitive_cube_add(size=1,location=(.25,.02,.80)); o=bpy.context.object; o.name='probe_holster'; o.scale=(.04,.1,.22); o['bone']='thigh_r'
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1])
