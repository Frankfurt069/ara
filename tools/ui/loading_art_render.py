"""Renders the scene of loading_art.py in horizontal strips and stops when the time is up; call it again to continue.

python -I tools/ui/loading_art_render.py <scene.blend> <outDir> [--size 3840x1648] [--spp 16] [--bands 18] [--seconds 60] [--overlap 24] [--window x0,y0,x1,y1]
--window renders that part again as patch_x0_y0.exr, for a change in a finished picture. Strips overlap, so each can be denoised on its own without a seam. A line "ALL" says that the picture is complete.
"""
import bpy, sys, os, time
t0 = time.time(); a = sys.argv[1:]; blend, out = a[:2]; opt = {a[i][2:]: a[i + 1] for i in range(2, len(a), 2)}
W, H = map(int, opt.get('size', '3840x1648').split('x')); n, spp, limit, lap = int(opt.get('bands', 18)), int(opt.get('spp', 16)), float(opt.get('seconds', 60)), int(opt.get('overlap', 24))
os.makedirs(out, exist_ok=True); win = tuple(map(int, opt['window'].split(','))) if 'window' in opt else None; todo = [i for i in range(n) if win or not os.path.exists(f'{out}/{i:02d}.exr')][:1 if win else None]
if todo:
    bpy.ops.wm.open_mainfile(filepath=blend); scene = bpy.context.scene; r = scene.render; r.engine = 'CYCLES'; c = scene.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03; c.adaptive_min_samples = min(8, spp); c.use_denoising = False
    c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 4; c.transmission_bounces = 2; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.threads_mode = 'FIXED'; r.threads = 4; vl = scene.view_layers[0]; vl.use_pass_z = True; vl.cycles.denoising_store_passes = True; r.use_persistent_data = True
    r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'
    for i in todo:
        if time.time() - t0 > limit: break
        x0, x1, name = 0, W, f'{i:02d}'; top, bottom = max(0, H * i // n - lap), min(H, H * (i + 1) // n + lap)
        if win: x0, top, x1, bottom = win; name = f'patch_{x0}_{top}'
        r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / W, x1 / W, 1 - bottom / H, 1 - top / H
        r.filepath = f'{out}/part.exr'; bpy.ops.render.render(write_still=True); os.replace(f'{out}/part.exr', f'{out}/{name}.exr'); print('BAND', i, round(time.time() - t0))
left = sum(not os.path.exists(f'{out}/{i:02d}.exr') for i in range(n)); print('ALL' if not left else f'LEFT {left}')
