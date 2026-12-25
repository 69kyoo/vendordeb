import bpy, math, os
from mathutils import Vector
CAMS = { # name: (eye x, y, z), (target), lens
 'forum_del': ((290, 48, 1.8), (345, 112, 13), 22), 'forum_kelet': ((428, 134, 1.8), (375, 150, 12), 20), 'forum_eszak': ((300, 326, 1.8), (290, 280, 11), 20), 'plaza': ((112, 342, 1.8), (84, 385, 8), 22), 'nagypiac': ((186, 150, 1.8), (215, 148, 9), 20), 'nagypiac_nyugat': ((190, 92, 1.8), (207, 108, 7), 22), 'kalvin_udvar': ((172, 92, 1.8), (150, 110, 6), 24), 'kalvin_eszak': ((90, 190, 1.8), (120, 158, 5), 26), 'varoshaza': ((100, 190, 1.8), (128, 192, 7), 24), 'var_utca': ((200, 78, 1.8), (222, 40, 7), 24),
 'halkoz': ((-92, -228, 1.8), (-110, -246, 2.5), 24), 'halkoz_haz': ((-108, -252, 1.8), (-96, -285, 7), 22), 'simonffy': ((38, -200, 1.8), (4, -218, 9), 24), 'simonffy_utca': ((-60, -246, 1.8), (0, -222, 5), 26), 'csapo': ((128, -50, 1.8), (170, -28, 3), 26), 'kigyo': ((58, -272, 1.8), (36, -279, 6), 26),
 'ter': ((-2, -48, 1.7), (-6, 57, 15), 26), 'templom': ((3, 5, 1.7), (-7, 57, 21), 26), 'homlokzat': ((-14, 36, 2.2), (-4, 58, 14), 30), 'torony': ((22, 14, 33), (12.5, 64, 41), 70), 'oszlopfo': ((2, 40, 13), (4, 57, 17), 60),
 'madartavlat': ((55, -150, 75), (-5, 5, 5), 30), 'toronybol': ((-2, 52, 40), (20, -60, 0), 24), 'villamos_eleje': ((12.5, -41, 1.7), (16.4, -31, 1.8), 34), 'arkadsor': ((22, 48, 1.7), (52, 52, 6), 24), 'templom_oldal': ((22, 44, 1.7), (9, 80, 14), 22), 'bejarat': ((-14, -100, 1.8), (-27, -104, 5), 30), 'fonix': ((-13.2, -70.5, 2.6), (-18.3, -63.4, 4.3), 45), 'csoport': ((-23, -5.5, 1.9), (-27, 3.6, 3.4), 45), 'cegtabla': ((20, 22, 2.2), (30.5, 25.5, 4.6), 40), 'arkad': ((4, 8, 1.8), (42, 12, 7), 24), 'szobor': ((-20, -14, 1.7), (-28.5, 4, 4.5), 38), 'kut': ((-28.5, -73.5, 2.0), (-18.6, -62.6, 2.0), 30), 'villamos': ((8, -40, 1.6), (17, -14, 2.2), 32), 'bika': ((20, -95, 1.8), (-35, -92, 9), 24), 'kelet': ((-14, -30, 1.8), (50, -28, 8), 24), 'reszlet': ((22, 10, 1.7), (33, 20, 5), 26)}
def setup(args):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.unit_settings.system = 'METRIC'
    w = bpy.data.worlds.new('Délutáni ég'); s.world = w; w.use_nodes = True; t = w.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); sky = t.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_elevation = math.radians(38); sky.sun_rotation = math.radians(218); sky.sun_size = math.radians(.6); sky.sun_intensity = .55; sky.air_density = 1; sky.aerosol_density = 1.3; sky.ozone_density = 1.4; t.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .13
    v = s.view_settings
    for a, b in (('view_transform', 'AgX'), ('look', 'AgX - Medium High Contrast')):
        try: setattr(v, a, b)
        except TypeError as e: print(e)
    cams = bpy.data.collections.new('Kamerák'); s.collection.children.link(cams)
    for n, (e, q, f) in CAMS.items():
        c = bpy.data.cameras.new(n); c.lens = f; c.clip_end = 5000; o = bpy.data.objects.new('Kamera ' + n, c); o.location = e; o.rotation_euler = (Vector(q) - Vector(e)).to_track_quat('-Z', 'Y').to_euler(); cams.objects.link(o)
    s.camera = bpy.data.objects['Kamera ter']; s.render.resolution_x, s.render.resolution_y = 1920, 1080; s.cycles.samples = 128; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02; s.cycles.use_denoising = True; s.cycles.max_bounces = 8; s.cycles.transparent_max_bounces = 24; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.cycles.use_auto_tile = True; s.cycles.tile_size = 1024; s.render.use_persistent_data = True; gpu(s)
def view():
    """What the file shows when it is opened: camera view, solid shading with material colours."""
    for w in bpy.data.screens:
        for a in w.areas:
            if a.type == 'VIEW_3D':
                sp = a.spaces[0]; sp.shading.type = 'SOLID'; sp.shading.color_type = 'MATERIAL'; sp.shading.show_cavity = True; sp.clip_start = .1; sp.clip_end = 5000; sp.overlay.show_floor = False; sp.region_3d.view_perspective = 'CAMERA'
def gpu(s):
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'CUDA'; p.get_devices()
        for d in p.devices: d.use = d.type == 'CUDA'
        s.cycles.device = 'GPU'
    except Exception as e: print('CPU render:', e)
def shots(names, args, log):
    s = bpy.context.scene; s.render.resolution_x = int(args.get('w', 1280)); s.render.resolution_y = int(args.get('h', 720)); s.cycles.samples = int(args.get('spp', 40)); s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 90; d = args.get('dir', '.')
    for n in names: s.camera = bpy.data.objects['Kamera ' + n]; s.render.filepath = os.path.join(d, n + '.jpg'); bpy.ops.render.render(write_still=True); log('shot', n)
