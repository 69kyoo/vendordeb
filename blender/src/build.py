"""Builds blender/kossuth_ter.blend.  blender -b --factory-startup -P blender/src/build.py -- [only=church,square,...]"""
import sys, os, json, array, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *
import lib, mats as MT
ROOT = MT.ROOT; OUT = os.path.join(ROOT, 'blender'); args = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else {}
only = args.get('only', '').split(',') if args.get('only') else None; t0 = time.time()
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
city = json.load(open(os.path.join(ROOT, 'public/data/city.json'), encoding='utf8')); roofs = array.array('f'); roofs.frombytes(open(os.path.join(ROOT, 'blender/assets/roofs.bin'), 'rb').read())
from matlib import material
def mk_inst(protos, items, root, c, names=None):
    me = {k: g.mesh(k, material) for k, g in protos.items()}
    for i, (k, M) in enumerate(items): obj((names or {}).get(k, k), me[k], root @ M, c)
def log(*a): print(f'[{time.time() - t0:6.1f}s]', *a, flush=True)
if not only or 'church' in only: import church; church.build(city, roofs, material, mk_inst); log('church')
for name in ('ground', 'houses', 'monuments', 'places', 'malls', 'furniture', 'tram', 'plants'):
    if not only or name in only: importlib.import_module(name).build(city, roofs, material, mk_inst); log(name)
import houses; houses.flush(material)
import scene; scene.setup(args); scene.view()
tri = {}; tot = 0
for o in bpy.data.objects:
    if o.type == 'MESH': n = tri.setdefault(o.data.name, len(o.data.polygons)); tot += n
log('objects', len(bpy.data.objects), 'unique faces', sum(tri.values()), 'instanced faces', tot, 'materials', len(bpy.data.materials))
if args.get('save', '1') == '1': bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, args.get('out', 'kossuth_ter') + '.blend'), compress=True); log('saved')
if args.get('web'): import web; web.export(os.path.join(OUT, 'web'), log, city)
if args.get('shots'): scene.shots(args['shots'].split(','), args, log)
if 'texts' in args:
    for o in bpy.data.objects:
        if o.type == 'FONT' and o.name.startswith(('Felirat Á', 'Felirat G', 'Felirat É', 'Felirat V', 'Felirat 5', 'Felirat 1', 'Felirat K')): print(o.name, [round(v, 2) for v in o.matrix_world.translation], [round(v, 2) for v in o.matrix_world.to_3x3() @ __import__('mathutils').Vector((0, 0, 1))], flush=True)
