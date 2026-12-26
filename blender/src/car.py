"""The drivable car: own design, no brand.  blender -b --factory-startup -P blender/src/car.py [-- shot=out.png]
Writes public/models/car.glb. x forward, y left, z up in metres; the origin is on the ground between the axles.
The body is one smooth surface S(s, v): s runs from the tail (0..1) along the sides (1..2) to the nose (2..3), v from the sill (0) up and
over to the middle of the roof (10). Windows, lights and joints are drawn on it in side, front or top view and follow its curves."""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Vector, geometry
from mathutils.bvhtree import BVHTree
args = dict(a.split('=', 1) for a in sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else {}
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
AX, RX, R, TRACK = 1.34, -1.30, 0.345, 0.80  # axles, wheel radius, half track
XR, XF = -1.72, 1.76

def curve(pts):
    """Monotone cubic through (x, y) points: no overshoot, so no bumps in the sheet metal."""
    x = np.array([p[0] for p in pts], float); y = np.array([p[1] for p in pts], float); h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    def f(q):
        q = np.clip(np.asarray(q, float), x[0], x[-1]); i = np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1); t = (q - x[i]) / h[i]
        return y[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h[i] * t * (1 - t) ** 2 + y[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h[i] * t * t * (t - 1)
    return f
top = curve([(-1.72, .985), (-1.45, 1.04), (-1.05, 1.18), (-.62, 1.305), (-.2, 1.352), (.1, 1.335), (.38, 1.24), (.72, 1.075), (.98, .955), (1.2, .905), (1.5, .862), (1.76, .805)])
belt = curve([(-1.72, .915), (-1.3, .925), (-.7, .90), (0, .88), (.6, .865), (1.1, .85), (1.45, .82), (1.76, .765)])
half = curve([(-1.72, .925), (-1.3, .955), (-.8, .925), (0, .905), (.7, .915), (1.3, .94), (1.76, .905)])
sill = curve([(-1.72, .23), (-1.3, .2), (0, .185), (1.3, .19), (1.76, .2)])
crown = curve([(-1.72, .74), (-1.3, .64), (-.6, .56), (0, .555), (.45, .585), (1, .68), (1.76, .70)])
KN = np.arange(11)
def section(x):
    """Control points (y, z) of the cross-section at x."""
    x = np.asarray(x, float); w, b, t, s, r = half(x), belt(x), top(x), sill(x), crown(x); c = np.maximum(t - b, .02); g = np.clip((c - .12) / .25, 0, 1)
    Y = [w * .90, w * .965, w * .985, w * .962, w * 1.012, w * .99, w * .885, w * .875 + (r - w * .875) * .5 + .018 * g, r, r * .56, 0 * w]
    Z = [s, s + .055, .37 + 0 * x, .56 + 0 * x, b - .105, b - .03, b + .008, b + .012 + (c * .88 - .012) * .5, b + c * (.80 + .08 * g), b + c * (.965 + .012 * g), t]
    return np.stack(Y, -1), np.stack(Z, -1)
def bspline(P, v):
    """Cubic B-spline over control points along the last axis, ends clamped by mirroring."""
    n = P.shape[-1]; v = np.clip(v, 0, n - 1 - 1e-9); i = np.floor(v).astype(int); t = v - i
    def at(k):
        k0 = np.clip(k, 0, n - 1); q = np.take_along_axis(P, k0[..., None], -1)[..., 0]
        lo = 2 * P[..., 0] - np.take_along_axis(P, np.clip(-k, 0, n - 1)[..., None], -1)[..., 0]; hi = 2 * P[..., -1] - np.take_along_axis(P, np.clip(2 * (n - 1) - k, 0, n - 1)[..., None], -1)[..., 0]
        return np.where(k < 0, lo, np.where(k > n - 1, hi, q))
    a = 1 - t; return (a ** 3 * at(i - 1) + (3 * t ** 3 - 6 * t * t + 4) * at(i) + (-3 * t ** 3 + 3 * t * t + 3 * t + 1) * at(i + 1) + t ** 3 * at(i + 2)) / 6
# the middle line of nose and tail, for v = 0..10
NOSE = np.array([(2.13, .175), (2.20, .225), (2.235, .31), (2.245, .40), (2.24, .485), (2.225, .565), (2.185, .635), (2.11, .69), (2.0, .738), (1.88, .777), (1.76, .805)])
TAIL = np.array([(-2.10, .25), (-2.17, .315), (-2.21, .40), (-2.215, .53), (-2.195, .66), (-2.195, .775), (-2.215, .875), (-2.232, .938), (-2.10, .948), (-1.93, .965), (-1.72, .985)])
def S(s, v):
    s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float)); x = XR + (XF - XR) * np.clip(s - 1, 0, 1); Y, Z = section(x); y, z = bspline(Y, v), bspline(Z, v)
    t = np.where(s > 2, s - 2, np.where(s < 1, 1 - s, 0.0)); A = np.where((s > 2)[..., None, None], NOSE, TAIL); ax, az = bspline(A[..., 0], v), bspline(A[..., 1], v); a = t * math.pi / 2
    p = np.where(s > 2, .74, .52); cy, sx = np.cos(a) ** p, np.sin(a) ** 1.0; k = 1 - (1 - np.clip(t * 1.0, 0, 1)) ** 2 * (1 + 2 * np.clip(t, 0, 1) * 0); k = np.clip(k, 0, 1)
    X = np.where(t > 0, x + (ax - x) * np.where(s > 2, sx ** 1.0, sx ** .85), x); return np.stack([X, y * np.where(t > 0, cy, 1), np.where(t > 0, z + (az - z) * k, z)], -1)
def N(s, v, e=2e-3):
    s = np.asarray(s, float); v = np.asarray(v, float); a = S(np.minimum(s + e, 2.9995), v) - S(np.maximum(s - e, .0005), v); b = S(s, np.minimum(v + .02, 9.999)) - S(s, np.maximum(v - .02, 0)); n = np.cross(b, a); l = np.linalg.norm(n, axis=-1, keepdims=True); n = n / np.maximum(l, 1e-12); return n
# ------------------------------------------------------------------ materials and mesh helpers
MATS = {}
def mat(n):
    if n not in MATS:
        m = MATS[n] = bpy.data.materials.new(n); c, r, me = LOOK[n]; m.use_nodes = True; b = next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
        if n == 'paint': b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .03
        if n == 'glass': b.inputs['Alpha'].default_value = .55
    return MATS[n]
LOOK = {'paint': ((.36, .012, .01), .42, .35), 'glass': ((.012, .016, .018), .03, 0), 'black': ((.008, .008, .009), .35, 0), 'trim': ((.02, .02, .022), .6, 0), 'gap': ((.002, .002, .002), .9, 0), 'rubber': ((.012, .012, .013), .85, 0), 'rim': ((.33, .34, .36), .28, 1), 'steel': ((.5, .5, .52), .3, 1), 'disc': ((.32, .32, .33), .38, 1),
        'lens': ((.75, .78, .8), .04, 0), 'chrome': ((.8, .8, .82), .08, 1), 'head': ((1, 1, 1), .3, 0), 'tail': ((.5, .004, .004), .25, 0), 'amber': ((.7, .2, .01), .3, 0), 'plate': ((.78, .78, .76), .5, 0), 'seat': ((.02, .02, .022), .8, 0), 'caliper': ((.5, .3, .02), .4, .2)}
class Geo:
    def __init__(self): self.v, self.f, self.m, self.names = [], [], [], []
    def add(self, V, F, name, mirror=True):
        if name not in self.names: self.names.append(name)
        k = self.names.index(name)
        for sgn in ((1, -1) if mirror else (1,)):
            o = len(self.v); self.v += [(p[0], p[1] * sgn, p[2]) for p in V]; self.f += [tuple(o + i for i in (f if sgn > 0 else f[::-1])) for f in F]; self.m += [k] * len(F)
    def object(self, name, angle=35):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); [me.materials.append(mat(n)) for n in self.names]; me.polygons.foreach_set('material_index', self.m); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-4); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-5); [setattr(f, 'smooth', True) for f in b.faces]; [setattr(e, 'smooth', len(e.link_faces) != 2 or e.calc_face_angle(0) < math.radians(angle)) for e in b.edges]; b.to_mesh(me); b.free(); return o
def grid(P, close=False):
    n, m = P.shape[:2]; F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m if close else m - 1)]; return [tuple(p) for p in P.reshape(-1, 3)], F
def lathe(prof, n=64, axis='y'):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); p = np.array(prof, float); V = np.stack([p[:, None, 0] * np.cos(a), np.broadcast_to(p[:, None, 1], (len(p), n)), p[:, None, 0] * np.sin(a)], -1); return grid(V, True)
def box(c, d, rot=0):
    x, y, z = [q / 2 for q in d]; co, si = math.cos(rot), math.sin(rot); V = [(c[0] + (i * x * co + k * z * si), c[1] + j * y, c[2] + (-i * x * si + k * z * co)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; return V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def tube(P, r, n=10):
    P = [Vector(p) for p in P]; V, F = [], []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))).normalized(); w = t.cross(u); q = r[i] if hasattr(r, '__len__') else r; V += [tuple(p + (u * math.cos(k * 2 * math.pi / n) + w * math.sin(k * 2 * math.pi / n)) * q) for k in range(n)]
    for i in range(len(P) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    return V, F + [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]
# ------------------------------------------------------------------ finding places on the surface
gs = np.concatenate([np.linspace(.0, 1, 61)[:-1], np.linspace(1, 2, 141)[:-1], np.linspace(2, 3, 61)]); gv = np.linspace(0, 10, 121); GS, GV = np.meshgrid(gs, gv, indexing='ij'); GP = S(GS, GV)
VIEWS = {'side': ((0, 2), lambda s, v: (s > .55) & (s < 2.6) & (v < 9)), 'front': ((1, 2), lambda s, v: s > 2.02), 'rear': ((1, 2), lambda s, v: s < .98), 'top': ((0, 1), lambda s, v: v > 5.2)}
def find(view, pts):
    """(s, v) of points given in side (x, z), front or rear (y, z) or top (x, y) view: nearest grid point, then Newton."""
    ax, ok = VIEWS[view]; M = ok(GS, GV); g = GP[M][:, ax]; s0, v0 = GS[M], GV[M]; pts = np.atleast_2d(np.asarray(pts, float)); i = np.array([np.argmin(((g - p) ** 2).sum(1)) for p in pts]); s, v = s0[i].copy(), v0[i].copy()
    for _ in range(8):
        p = S(s, v)[:, ax]; ds, dv = 1e-3, 1e-2; a = (S(np.clip(s + ds, 0, 3), v)[:, ax] - p) / ds; b = (S(s, np.clip(v + dv, 0, 10))[:, ax] - p) / dv; r = pts - p; det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; det = np.where(abs(det) < 1e-6, 1e-6, det)
        s = np.clip(s + np.clip((r[:, 0] * b[:, 1] - r[:, 1] * b[:, 0]) / det, -.05, .05), 0.0, 3.0); v = np.clip(v + np.clip((a[:, 0] * r[:, 1] - a[:, 1] * r[:, 0]) / det, -.3, .3), 0, 10)
    return s, v
def on(view, pts, lift=0.): s, v = find(view, pts); return S(s, v) + N(s, v) * lift
def rounded(pts, r, n=7):
    """Polygon with rounded corners; r is one radius or one per corner."""
    o = []; k = len(pts)
    for i, p in enumerate(pts):
        p = np.array(p, float); a, b = np.array(pts[i - 1], float) - p, np.array(pts[(i + 1) % k], float) - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); q = min(r[i] if hasattr(r, '__len__') else r, la * .45, lb * .45)
        A, B = p + a / la * q, p + b / lb * q; o += [(1 - t) ** 2 * A + 2 * t * (1 - t) * p + t * t * B for t in np.linspace(0, 1, n)]
    return dense(np.array(o))
def dense(P, d=.022, close=True):
    o = []; n = len(P)
    for i in range(n if close else n - 1):
        a, b = P[i], P[(i + 1) % n]; k = max(1, int(np.linalg.norm(b - a) / d)); o += [a + (b - a) * j / k for j in range(k)]
    return np.array(o if close else o + [P[-1]])
def inside(P, poly):
    x, y = P[..., 0], P[..., 1]; c = np.zeros(x.shape, bool); q = np.roll(poly, 1, 0)
    for (x0, y0), (x1, y1) in zip(poly, q): c ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / ((y1 - y0) if y1 != y0 else 1e-12) + x0)
    return c
def inset(poly, d):
    a, b = np.roll(poly, 1, 0), np.roll(poly, -1, 0); t = b - a; t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); n = np.stack([-t[:, 1], t[:, 0]], 1); area = np.sum(poly[:, 0] * np.roll(poly[:, 1], -1) - np.roll(poly[:, 0], -1) * poly[:, 1]); return poly + n * d * (1 if area > 0 else -1)
def patch(G, view, poly, name, lift, step=.035, sym=False):
    """A panel that lies on the body. `sym`: the outline reaches the middle line and is closed by the mirrored half."""
    lo, hi = poly.min(0), poly.max(0); g = np.stack(np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step), indexing='ij'), -1).reshape(-1, 2); small = inset(poly, step * .45); g = g[inside(g, small)]; P = np.concatenate([poly, g]); n = len(poly)
    vs, _, fs, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in P], [], [list(range(n))], 1, 1e-6); V = on(view, np.array([(v.x, v.y) for v in vs]), lift); nn = np.cross(V[[f[1] for f in fs]] - V[[f[0] for f in fs]], V[[f[2] for f in fs]] - V[[f[0] for f in fs]]).sum(0); out = N(*find(view, [poly.mean(0)]))[0]
    G.add([tuple(p) for p in V], [tuple(f) if np.dot(nn, out) > 0 else tuple(f)[::-1] for f in fs], name)
def band(G, view, line, w0, w1, name, lift, close=True, edge=.004):
    """A strip along a line on the body, from w0 inside to w1 outside, with bevelled edges."""
    ws = [(w0, -.004), (w0 + edge, lift), (w1 - edge, lift), (w1, -.004)] if lift > .002 else [(w0, lift), (w1, lift)]; area = np.sum(line[:, 0] * np.roll(line[:, 1], -1) - np.roll(line[:, 0], -1) * line[:, 1]) if close else 1
    if close: L = [on(view, inset(line, -w), h) for w, h in ws]
    else:
        t = np.gradient(line, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([t[:, 1], -t[:, 0]], 1); L = [on(view, line + n * w, h) for w, h in ws]
    P = np.stack(L, 0); V, F = grid(P, close); a, b, c = (np.array(V[F[0][k]]) for k in range(3)); out = N(*find(view, [line[0]]))[0]; G.add(V, F if np.dot(np.cross(b - a, c - a), out) > 0 else [f[::-1] for f in F], name)
# ------------------------------------------------------------------ outlines, drawn in flat views
def arch(x, r, z=R, n=60): a = np.linspace(-.42, math.pi + .42, n); return np.stack([x + r * np.cos(a), z + .012 + r * np.sin(a)], 1)
side_glass = rounded([(.70, .925), (.33, 1.165), (-.02, 1.268), (-.42, 1.262), (-.88, 1.135), (-1.13, 1.0), (-1.02, .945)], [.02, .3, .3, .3, .2, .05, .05])
wind = lambda: np.array([(x, y) for x, y in np.concatenate([np.stack([np.linspace(.965, .80, 14), np.linspace(0, .62, 14)], 1), np.stack([np.linspace(.76, .20, 24), np.linspace(.625, .50, 24)], 1), np.stack([np.linspace(.17, .20, 12), np.linspace(.47, 0, 12)], 1)])])
back = lambda: np.concatenate([np.stack([np.linspace(-.72, -.76, 12), np.linspace(0, .46, 12)], 1), np.stack([np.linspace(-.80, -1.42, 24), np.linspace(.485, .56, 24)], 1), np.stack([np.linspace(-1.47, -1.50, 12), np.linspace(.53, 0, 12)], 1)])
head = rounded([(.42, .612), (.80, .665), (.865, .70), (.845, .615), (.66, .565), (.44, .56)], .022)
taill = rounded([(0, .855), (.80, .852), (.875, .825), (.86, .78), (.70, .792), (0, .798)], [0, .02, .02, .02, .02, 0])
grille = rounded([(0, .425), (.52, .425), (.60, .36), (.50, .25), (0, .245)], [0, .03, .03, .04, 0]); intake = rounded([(.66, .44), (.80, .47), (.84, .36), (.80, .27), (.69, .28)], .025)
diff = rounded([(0, .42), (.50, .42), (.66, .36), (.70, .265), (0, .262)], [0, .05, .04, .02, 0])
holes = [('side', side_glass, .008), ('top', wind(), .008), ('top', back(), .008), ('front', head, .006), ('rear', taill, .004), ('front', grille, .006), ('front', intake, .006), ('rear', diff, .006)]
B = Geo()
# ------------------------------------------------------------------ the shell
us = np.concatenate([np.linspace(0, 1, 61)[:-1], np.linspace(1, 2, 211)[:-1], np.linspace(2, 3, 61)]); us = np.clip(us, .0, 3); vs = np.concatenate([np.linspace(0, 6, 57)[:-1], np.linspace(6, 10, 41)]); U, W = np.meshgrid(us, vs, indexing='ij'); P = S(U, W); C = (P[:-1, :-1] + P[1:, :-1] + P[:-1, 1:] + P[1:, 1:]) / 4; CU, CW = (U[:-1, :-1] + U[1:, 1:]) / 2, (W[:-1, :-1] + W[1:, 1:]) / 2; cut = np.zeros(C.shape[:2], bool)
for view, poly, d in holes: ax, ok = VIEWS[view]; cut |= inside(C[..., ax], inset(poly, d) if view not in ('top',) and poly[:, 0].min() > .01 or view == 'side' else poly * np.array([1, .985] if view == 'top' else [.985, 1])) & ok(CU, CW)
for x in (AX, RX): cut |= (np.hypot(C[..., 0] - x, C[..., 2] - R - .012) < .398) & (CW < 5.4)
keep = ~cut; m = len(vs); V = [tuple(p) for p in P.reshape(-1, 3)]; F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i, j in zip(*np.nonzero(keep))]; q = F[len(F) // 2]; c = np.array([V[k] for k in q]); F = F if np.dot(np.cross(c[1] - c[0], c[2] - c[0]), c.mean(0) - np.array([c.mean(0)[0], 0, .6])) > 0 else [f[::-1] for f in F]
used = sorted({k for f in F for k in f}); ix = {k: i for i, k in enumerate(used)}; B.add([V[k] for k in used], [tuple(ix[k] for k in f) for f in F], 'paint')
# windows, seals and lights
patch(B, 'side', side_glass, 'glass', .0005); band(B, 'side', side_glass, -.022, .007, 'black', .0035)
for f in (wind, back): L = f(); patch(B, 'top', L, 'glass', .0005); band(B, 'top', L[1:-1], -.012, .03, 'black', .003, close=False)
for x0, x1 in ((-.33, -.375),): L = dense(np.array([(x0, .915), (x1, 1.262)]), .02, False); band(B, 'side', L, -.022, .022, 'black', .0045, close=False)
for view, p, n in (('front', head, 'lens'), ('rear', taill, 'tail'), ('front', grille, 'gap'), ('front', intake, 'gap'), ('rear', diff, 'gap')): patch(B, view, p, n, .001 if n in ('lens', 'tail') else -.045)
band(B, 'front', head, -.008, .008, 'black', .0025); band(B, 'front', intake, -.012, .008, 'black', .004)
def open_line(p): k = [i for i in range(len(p)) if p[i, 0] > 1e-3]; i0 = next(i for i in range(len(p)) if p[i, 0] <= 1e-3 and p[(i + 1) % len(p), 0] > 1e-3); q = np.roll(p, -i0, 0); e = max(i for i in range(len(q)) if q[i, 0] > 1e-3); return q[:min(e + 2, len(q))] if q[min(e + 1, len(q) - 1), 0] <= 1e-3 else np.concatenate([q[:e + 1], [[0, q[e, 1]]]])
for view, p, w, n in (('front', grille, .02, 'black'), ('rear', diff, .016, 'black'), ('rear', taill, .009, 'black')): band(B, view, open_line(p), -.006, w, n, .004, close=False) if True else None
# running lights: a thin bright line along the lower edge of the headlight, and round projectors behind the lens
L = dense(np.array([(.46, .572), (.66, .578), (.835, .628), (.85, .668)]), .012, False); band(B, 'front', L, -.006, .006, 'head', .0035, close=False, edge=.002)
for y, z, r in ((.575, .602, .02), (.66, .614, .02), (.745, .636, .02)):
    p = on('front', [(y, z)], .001)[0]; V, F = lathe([(.0005, .0), (r * .55, .0), (r * .8, .0012), (r, .0018), (r * 1.12, .0004)], 24); V = [(p[0] + b * .9 + .0035, p[1] + a, p[2] + c) for a, b, c in V]; B.add(V, F, 'chrome'); B.add([(p[0] + .006, p[1] + r * .62 * math.cos(t), p[2] + r * .62 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)], [tuple(range(20))], 'head')
L = dense(np.array([(0.0, .827), (.70, .823), (.85, .81)]), .02, False); band(B, 'rear', L, -.006, .006, 'head_r' if False else 'tail', .004, close=False, edge=.002)
L = dense(np.array([(.70, .50), (.82, .505)]), .012, False); band(B, 'rear', L, -.012, .012, 'amber', .003, close=False, edge=.002)
# joints between the panels
J = [('side', [(.80, .27), (.835, .55), (.79, .80), (.72, .905)]), ('side', [(-.40, .905), (-.47, .72), (-.52, .50), (-.60, .31), (-.62, .27)]), ('side', [(.80, .27), (.3, .262), (-.3, .262), (-.62, .27)]), ('top', [(1.02, .0), (.985, .30), (.92, .60), (.95, .72), (1.2, .73), (1.5, .72), (1.74, .665)]), ('top', [(-1.53, .0), (-1.54, .40), (-1.56, .60), (-1.62, .70), (-1.75, .72)]), ('front', [(0, .728), (.35, .724), (.60, .712)]), ('side', [(-1.45, .80), (-1.35, .80), (-1.33, .87), (-1.43, .87)])]
for view, p in J:
    p = np.array(p, float); t = np.linspace(0, len(p) - 1, 200); q = np.stack([bspline(p[:, k][None].repeat(200, 0), t) for k in (0, 1)], 1)
    try: band(B, view, q[::3], -.0022, .0022, 'gap', .0008, close=False)
    except Exception as e: print('joint', view, e)
# wheel arches: lip, then the dark well
for x in (AX, RX):
    a = arch(x, .398); q = a[(a[:, 1] > .205)]; inner = on('side', q, 0); d = q - np.array([x, R + .012]); d /= np.linalg.norm(d, axis=1, keepdims=True); rows = [inner - np.array([0, .07, 0]), inner - np.array([0, .004, 0]) - np.stack([d[:, 0] * .006, 0 * d[:, 0], d[:, 1] * .006], 1), on('side', q + d * .004, .010), on('side', q + d * .022, .0125), on('side', q + d * .040, .006), on('side', q + d * .050, -.003)]; V, F = grid(np.stack(rows)); B.add(V, [f[::-1] for f in F], 'paint')
    p = np.stack([np.stack([x + r * np.cos(np.linspace(-.35, math.pi + .35, 40)), np.full(40, y), R + .012 + r * np.sin(np.linspace(-.35, math.pi + .35, 40))], 1) for r, y in ((.405, .9), (.405, .52), (.02, .52))]); V, F = grid(p); B.add(V, F, 'trim')
# floor, sills, splitter, diffuser
xs = np.linspace(-2.08, 2.12, 40); floor = np.stack([np.stack([np.full(2, x), np.array([0, .72 if abs(x - AX) > .42 and abs(x - RX) > .42 else .50]), np.full(2, .19 if x > -1.7 else .19 + (-1.7 - x) * .16)], 1) for x in xs]); V, F = grid(floor); B.add(V, F, 'trim')
p = np.stack([S(np.linspace(2.0, 3, 40), np.full(40, 0.0)) + np.array(o) * np.array([1, 0, 1]) + (N(np.linspace(2.0, 2.99, 40), np.full(40, 1.5)) * np.array([1, 1, 0])) * k for o, k in (((0, 0, .012), -.03), ((0, 0, .004), .028), ((0, 0, -.01), .03), ((0, 0, -.012), -.06))]); V, F = grid(p); B.add(V, F, 'black')
sx = np.linspace(-.86, .90, 40); p = np.stack([np.stack([sx, half(sx) * k + o, sill(sx) + z], 1) for k, o, z in ((.955, 0, .06), (.955, .03, .022), (.955, .032, .004), (.90, 0, -.006))]); V, F = grid(p); B.add(V, F, 'black')
for y in (.12, .27, .42): V, F = box((-2.10, y, .29), (.24, .012, .11), .1); B.add(V, F, 'black')
for k in range(5): z = .265 + k * .035; ys = np.linspace(0, .56 - abs(k - 3) * .02, 20); p = np.stack([np.stack([S(np.array([2.95]), np.array([2.0]))[0, 0] - .035 - ys ** 2 * .24 + dx, ys, np.full(20, z + dz)], 1) for dx, dz in ((0, .004), (.012, 0), (0, -.004))]); V, F = grid(p); B.add(V, F, 'black')
# exhausts: a polished ring with a dark throat; the game puts the flame here
for y in (.56,): V, F = lathe([(.030, .02), (.034, -.012), (.041, -.012), (.043, .0), (.043, .10)], 28); V = [(-2.20 + b, y + a, .325 + c) for a, b, c in V]; B.add(V, F, 'chrome'); B.add([(-2.185, y + .031 * math.cos(t), .325 + .031 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)], [tuple(range(24))], 'gap')
# mirrors, handles, wipers, aerial, number plates
n1, n2 = 14, 20; a, b = np.meshgrid(np.linspace(0, math.pi, n1), np.linspace(0, 2 * math.pi, n2), indexing='ij'); sp = lambda q, e: np.sign(q) * abs(q) ** e; e = .75
m = np.stack([.60 + .075 * sp(np.cos(a), .9) * np.where(np.cos(a) > 0, 1.15, .55), 1.0 + .115 * sp(np.sin(a), e) * sp(np.cos(b), e), .985 + .07 * sp(np.sin(a), e) * sp(np.sin(b), e)], -1); V, F = grid(m); B.add(V, F, 'paint'); g = m[-3:, :, :] - np.array([.004, 0, 0]); V, F = grid(g); B.add(V, F, 'chrome'); V, F = tube([(.60, .80, .905), (.605, .86, .925), (.605, .93, .945)], [.028, .02, .018]); B.add(V, F, 'black')
h = on('side', dense(np.array([(-.40, .775), (-.22, .78)]), .02, False), .006); V, F = tube([tuple(p) for p in h], [.004] + [.0105] * (len(h) - 2) + [.004]); B.add(V, F, 'paint')
for y0, y1 in ((.02, .52), (-.50, .02)):
    p = on('top', [(.955 - abs(t) ** 2 * .3, abs(t)) for t in np.linspace(y0, y1, 12)], .012); p[:, 1] = np.linspace(y0, y1, 12); V, F = tube([tuple(q) for q in p], .006, 6); B.add(V, F, 'black', False)
for x, z, sgn, r in ((2.262, .475, 1, 0), (-2.222, .60, -1, 0)): V, F = box((x, 0, z), (.008, .52, .112)); B.add(V, F, 'plate', False); V, F = box((x - .002 * sgn, 0, z), (.008, .536, .128)); B.add(V, F, 'black', False)
for x, z, sgn in ((2.267, .475, 1), (-2.227, .60, -1)):
    c = bpy.data.curves.new('t', 'FONT'); c.body = 'VDB-001'; c.size = .108; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 3; t = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update(); me = t.to_mesh(); B.add([(x, v.co.x * sgn * 1.02, z + v.co.y) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], 'gap', False); t.to_mesh_clear(); bpy.data.objects.remove(t)
# cabin: seats, dashboard, wheel, all in dark cloth behind tinted glass
for y in (.37, -.37):
    for c, d, r in (((-.12, y, .47), (.52, .48, .16), .12), ((-.42, y, .78), (.16, .46, .62), -.32), ((-.545, y, 1.12), (.09, .24, .16), -.25)): V, F = box(c, d, r); B.add(V, F, 'seat', False)
V, F = box((.58, 0, .80), (.40, 1.42, .16), -.1); B.add(V, F, 'seat', False); V, F = box((-1.0, 0, .70), (.7, 1.3, .3), -.2); B.add(V, F, 'seat', False); V, F = box((.0, 0, .30), (1.9, 1.5, .1)); B.add(V, F, 'seat', False)
t = np.linspace(0, 2 * math.pi, 25); V, F = tube([(.29 - .06 * math.sin(k), .37 + .175 * math.cos(k), .90 + .165 * math.sin(k)) for k in t], .014, 8); B.add(V, F, 'black', False)
body = B.object('body')
# ------------------------------------------------------------------ one wheel, used four times; its outer face looks to +y
T = Geo(); w = .125; prof = [(.232, -w + .012), (.262, -w - .002), (.305, -w - .004), (.333, -w + .012), (.3445, -w + .034)]
for g in (-.062, -.02, .02, .062): prof += [(.345, g - .0075), (.338, g - .005), (.338, g + .005), (.345, g + .0075)]
prof += [(.3445, w - .034), (.333, w - .012), (.305, w + .004), (.262, w + .002), (.232, w - .012)]; V, F = lathe(prof, 96); T.add(V, [f[::-1] for f in F], 'rubber', False)
V, F = lathe([(.232, w - .012), (.238, w + .002), (.232, w + .006), (.224, w - .002), (.214, w - .03), (.206, -.04), (.216, -w + .02), (.232, -w + .012)], 96); T.add(V, F, 'rim', False)
V, F = lathe([(.0005, .098), (.03, .098), (.034, .092), (.062, .080), (.066, .055), (.066, .02), (.0005, .02)], 40); T.add(V, F, 'rim', False)
for k in range(5):
    for off in (-.17, .17):
        a0 = k * 2 * math.pi / 5; r = np.linspace(.045, .226, 14); q = (r - .045) / .181; an = a0 + off * (.35 + .95 * q); hw = .0165 - .0055 * q; yy = .078 + .034 * q ** 1.4; dirs = np.stack([np.cos(an), np.sin(an)], 1); per = np.stack([-dirs[:, 1], dirs[:, 0]], 1); prof2 = [(-1.15, -.034), (-1, -.004), (-.62, 0), (.62, 0), (1, -.004), (1.15, -.034)]
        P2 = np.stack([np.stack([r * dirs[:, 0] + per[:, 0] * hw * s, yy + d, r * dirs[:, 1] + per[:, 1] * hw * s], 1) for s, d in prof2]); V, F = grid(P2); T.add(V, F, 'rim', False)
    a = k * 2 * math.pi / 5 + math.pi / 5; V, F = lathe([(.0005, .092), (.0075, .092), (.008, .078)], 6); T.add([(x + .047 * math.cos(a), y, z + .047 * math.sin(a)) for x, y, z in V], F, 'steel', False)
V, F = lathe([(.07, .036), (.172, .036), (.174, .032), (.174, .012), (.172, .008), (.07, .008)], 72); T.add(V, F, 'disc', False)
wheel = T.object('wheel', 40)
K = Geo(); an = np.linspace(-.42, .42, 12); P3 = np.stack([np.stack([-r * np.cos(an), np.full(12, y), r * np.sin(an)], 1) for r, y in ((.118, .058), (.184, .058), (.190, .050), (.190, -.008), (.118, -.008), (.112, .0), (.112, .050), (.118, .058))]); V, F = grid(P3); K.add(V, F, 'caliper', False); caliper = K.object('caliper')
for o in (body, wheel, caliper): print(o.name, 'faces', sum(len(p.vertices) - 2 for p in o.data.polygons), 'size', [round(q, 3) for q in o.dimensions])
far = body.copy(); far.data = body.data.copy(); far.name = 'body_far'; bpy.context.scene.collection.objects.link(far); d = far.modifiers.new('d', 'DECIMATE'); d.ratio = .12
os.makedirs(os.path.join(ROOT, 'public/models'), exist_ok=True)
if args.get('save', '1') == '1': bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'public/models/car.glb'), export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False, export_animations=False, export_materials='EXPORT', export_tangents=False)
if 'shot' in args:
    bpy.data.objects.remove(far)
    for i, (x, s) in enumerate(((AX, 1), (AX, -1), (RX, 1), (RX, -1))):
        for src in (wheel, caliper): o = src.copy(); bpy.context.scene.collection.objects.link(o); o.location = (x, s * TRACK, R); o.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
    for o in (wheel, caliper): o.hide_render = True
    me = bpy.data.meshes.new('g'); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', me); bpy.context.scene.collection.objects.link(g); sc = bpy.context.scene; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.55, .65, .8, 1); bg.inputs[1].default_value = .7
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.5; l.angle = .05; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .2, .7); sc.collection.objects.link(lo); a = bpy.data.lights.new('a', 'AREA'); a.energy = 500; a.size = 5; ao = bpy.data.objects.new('a', a); ao.location = (0, 0, 5); sc.collection.objects.link(ao)
    c = bpy.data.cameras.new('c'); c.lens = 50; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 820, 462
    for i, (p, t) in enumerate((((5.6, 4.6, 1.7), (0, 0, .55)), ((-5.6, 4.4, 1.9), (0, 0, .6)), ((0, 8.4, .9), (0, 0, .62)), ((7.4, 0, 1.0), (0, 0, .6)))): co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = args['shot'].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
