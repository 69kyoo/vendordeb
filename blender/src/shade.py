"""Bakes soft shade into the exported map: per vertex for walls and ornaments, as a picture for the ground. Runs after web.py, on its files:
blender -b --factory-startup -P blender/src/shade.py
Only the larger parts cast shade, joined into one plain mesh; with the whole scene and its materials the same bake takes over half an hour."""
import bpy, json, os, sys, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from web import NEAR
DIR = os.environ.get('SHADE_DIR') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web'); T0 = time.time()
def log(*a): print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)
def points(P, N):
    """Open sky and light round every point, 0 to 1: tiny triangles facing along the normals, baked in one go by Cycles."""
    k = len(P); a = np.where(np.abs(N[:, :1]) < .7, [[1., 0, 0]], [[0, 1., 0]]); u = np.cross(N, a); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); w = np.cross(N, u); c = P + N * .04; e = .002
    v = np.stack([c + u * e, c - u * e * .5 + w * e, c - u * e * .5 - w * e], 1).reshape(-1, 3).astype(np.float32); me = bpy.data.meshes.new('points'); me.vertices.add(3 * k); me.vertices.foreach_set('co', v.ravel()); me.loops.add(3 * k); me.loops.foreach_set('vertex_index', np.arange(3 * k, dtype=np.int32)); me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0, 3 * k, 3, dtype=np.int32)); me.update(calc_edges=True)
    at = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = at; me.materials.append(bpy.data.materials.new('points')); o = bpy.data.objects.new('points', me); bpy.context.scene.collection.objects.link(o)
    for q in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission'): setattr(o, q, False)
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); r = np.empty(12 * k, np.float32); me.color_attributes['ao'].data.foreach_get('color', r); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return r.reshape(k, 3, 4)[:, :, 0].mean(1)
zup = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA', 'NONE'):
    try: pr.compute_device_type = t
    except TypeError: continue
    pr.get_devices()
    if t == 'NONE' or any(d.type == t for d in pr.devices): break
for d in pr.devices: d.use = d.type == t
s.cycles.device = 'CPU' if t == 'NONE' else 'GPU'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = 7 # three corners per point: 72 rays
head = json.load(open(os.path.join(DIR, 'raw.json'), encoding='utf8')); raw = np.fromfile(os.path.join(DIR, 'raw.bin'), np.uint8); V, I, P, N, A = [], [], [], [], []; n = m = 0
for c in head['chunks']:
    k, a = c['nv'], c['at']; p = raw[a:a + 12 * k].view(np.float32).reshape(-1, 3); P.append(p); N.append(raw[a + 12 * k:a + 16 * k].view(np.int8).reshape(-1, 4)[:, :3] / 127.)
    b = a + (28 if c['uv'] else 20) * k; q = raw[b:b + 4 * c['ni']].view(np.uint32).astype(np.int32); A.append(q + m); m += k
    if c['cls'] < 2 and c['fam'] not in ('water', 'foam'): V.append(p); I.append(q + n); n += k
V = zup(np.concatenate(V)); I = np.concatenate(I); me = bpy.data.meshes.new('city'); me.vertices.add(n); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(I)); me.loops.foreach_set('vertex_index', I); me.polygons.add(len(I) // 3); me.polygons.foreach_set('loop_start', np.arange(0, len(I), 3, dtype=np.int32)); me.update(calc_edges=True)
s.collection.objects.link(bpy.data.objects.new('city', me)); log('triangles that shade', len(I) // 3, t)
P = np.concatenate(P).astype(float); N = np.concatenate(N); A = np.concatenate(A).reshape(-1, 3)
# corners often end inside the next wall, so every point is taken up to 20 cm further in on its face
mid = np.zeros_like(P); mid[A.ravel()] = np.repeat(P[A].mean(1), 3, 0); d = mid - P; l = np.linalg.norm(d, axis=1, keepdims=True); P += d * np.minimum(.6, .2 / np.maximum(l, 1e-6)); key = np.concatenate([np.round(P / .25).astype(np.int32), np.round(N * 2).astype(np.int32)], 1); _, first, inv = np.unique(np.ascontiguousarray(key).view('V24').ravel(), return_index=True, return_inverse=True); log('points', len(first)); STEP = 500000; r = []
for i in range(0, len(first), STEP): f = first[i:i + STEP]; r.append(points(zup(P[f]), zup(N[f]))); log('points done', i + len(f))
r = np.clip(np.concatenate(r)[inv.ravel()], 0, 1); bad = r < .03; log('buried', round(float(bad.mean()), 3))
for _ in range(4): # points that are buried all the same take over what the rest of their faces have
    w = ~bad; c, v = w[A].sum(1), (r * w)[A].sum(1); C = np.bincount(A.ravel(), np.repeat(c, 3), len(r)); Q = np.bincount(A.ravel(), np.repeat(v, 3), len(r)); f = bad & (C > 0); r[f] = Q[f] / C[f]; bad &= ~f
r = np.where(N[:, 1] < .7, r ** .7, r) # the ground takes half the view of a wall, but it is bright itself
r = np.round(r * 31).astype(np.uint8) * 4; i = 0; log('mean', round(float(r.mean()) / 124, 3))
for c in head['chunks']: k = c['nv']; a = c['at'] + 12 * k; raw[a + 3:a + 4 * k:4] = r[i:i + k]; i += k
raw.tofile(os.path.join(DIR, 'raw.bin'))
st = .5; nx, ny = int((NEAR[2] - NEAR[0]) / st), int((NEAR[3] - NEAR[1]) / st); X, Y = np.meshgrid(NEAR[0] + (np.arange(nx) + .5) * st, NEAR[3] - (np.arange(ny) + .5) * st); G = np.stack([X.ravel(), Y.ravel(), np.full(X.size, .03)], 1); up = np.zeros_like(G); up[:, 2] = 1
g = np.concatenate([points(G[i:i + STEP], up[i:i + STEP]) for i in range(0, len(G), STEP)]).reshape(ny, nx); bad = g < .04
for _ in range(6): # houses are black inside; let the open ground run in under them, so that no dark rim is filtered out
    w = ~bad; c = sum(np.roll(w, d, x).astype(float) for x in (0, 1) for d in (-1, 1)); m = sum(np.roll(g * w, d, x) for x in (0, 1) for d in (-1, 1)); f = bad & (c > 0); g[f] = m[f] / c[f]; bad = bad & ~f
import zlib, struct; b = np.round(np.clip(g, 0, 1) * 63).astype(np.uint8) * 4; b[bad] = 252; raw = np.concatenate([np.full((ny, 1), 1, np.uint8), np.diff(b, axis=1, prepend=np.zeros((ny, 1), np.uint8)).astype(np.uint8)], 1).tobytes(); ch = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
open(os.path.join(DIR, 'shade.png'), 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', nx, ny, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b'')); log('shade ground', nx, ny)
