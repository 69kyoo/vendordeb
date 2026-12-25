"""Renders cameras from the saved scene.  blender -b kossuth_ter.blend -P blender/src/shots.py -- shots=ter,kut dir=... w=.. h=.. spp=.."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, scene
a = dict(x.split('=') for x in sys.argv[sys.argv.index('--') + 1:]); t0 = time.time(); scene.gpu(bpy.context.scene)
scene.shots(a['shots'].split(','), a, lambda *q: print(f'[{time.time() - t0:6.1f}s]', *q, flush=True))
