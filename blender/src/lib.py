"""Geometry kit. Everything is authored in a y-up frame (x right, y up, z towards the viewer) and converted
to Blender's z-up on export, so facade code reads like an elevation drawing. Units are metres."""
import bpy, math
from mathutils import Matrix, Vector
PI = math.pi
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
Ci = C.inverted()
I = Matrix.Identity(4)

def T(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    sc = s if hasattr(s, '__len__') else (s, s, s)
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((*sc, 1))

def frame(a, b, y=0):
    """Wall frame: origin at a, x runs a->b (left to right seen from outside), z points outwards."""
    dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); dx /= L; dy /= L
    return Matrix(((dx, 0, dy, a[0]), (0, 1, 0, y), (-dy, 0, dx, -a[1]), (0, 0, 0, 1)))

def area(p): return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2
def ccw(p):
    p = [tuple(q[:2]) for q in p]
    o = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > 1e-3]
    return o if area(o) > 0 else o[::-1]
def inside(x, y, poly):
    r = False; j = len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i][:2], poly[j][:2]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: r = not r
        j = i
    return r
def segdist(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy or 1e-9
    t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t

class Geo:
    def __init__(s): s.v = []; s.f = []; s.m = []; s.uv = {}; s.mats = {}
    def mat(s, k): return s.mats.setdefault(k, len(s.mats))
    def mesh(s, name, lib, angle=0.62):
        me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in s.v], [], s.f)
        for k in s.mats: me.materials.append(lib(k))
        me.polygons.foreach_set('material_index', s.m)
        if s.uv:
            l = me.uv_layers.new(name='UVMap').data
            for i, uv in s.uv.items():
                for li, c in zip(me.polygons[i].loop_indices, uv): l[li].uv = c
        me.shade_smooth(); me.set_sharp_from_angle(angle=angle); me.update(); return me

class P:
    """A pen: draws into a Geo through a transform."""
    def __init__(s, g=None, M=I): s.g = g or Geo(); s.M = M; s.flip = M.determinant() < 0
    def at(self, *a, **k): return P(self.g, self.M @ (a[0] if a and isinstance(a[0], Matrix) else T(*a, **k)))
    def add(s, k, vs, fs, uvs=None):
        g = s.g; b = len(g.v); M = s.M; m = g.mat(k)
        g.v.extend(tuple(M @ Vector(v)) for v in vs)
        for i, f in enumerate(fs):
            if uvs: g.uv[len(g.f)] = uvs[i][::-1] if s.flip else uvs[i]
            g.f.append(tuple(b + q for q in (f[::-1] if s.flip else f))); g.m.append(m)
    def box(s, k, x0, x1, y0, y1, z0, z1, back=True):
        if x1 < x0: x0, x1 = x1, x0
        if x1 - x0 < 1e-4 or y1 - y0 < 1e-4: return
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        f = [(4, 5, 6, 7), (1, 2, 6, 5), (0, 4, 7, 3), (3, 7, 6, 2), (0, 1, 5, 4)]
        if back: f.append((0, 3, 2, 1))
        s.add(k, v, f)
    def cham(s, k, x0, x1, y0, y1, z0, z1, c=.02):
        """Block standing out of a wall with chamfered front edges."""
        if x1 - x0 < 2.2 * c or y1 - y0 < 2.2 * c: return
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1 - c), (x1, y0, z1 - c), (x1, y1, z1 - c), (x0, y1, z1 - c), (x0 + c, y0 + c, z1), (x1 - c, y0 + c, z1), (x1 - c, y1 - c, z1), (x0 + c, y1 - c, z1)]
        f = [(8, 9, 10, 11)]
        for a in range(4): b = (a + 1) % 4; f += [(a, b, 4 + b, 4 + a), (4 + a, 4 + b, 8 + b, 8 + a)]
        s.add(k, v, f)
    def lathe(s, k, prof, seg=24, a0=0, a1=2 * PI):
        full = abs(a1 - a0 - 2 * PI) < 1e-6; n = seg if full else seg + 1; v = []
        for r, y in prof:
            for i in range(n): a = a0 + (a1 - a0) * i / seg; v.append((math.sin(a) * r, y, math.cos(a) * r))
        f = []
        for j in range(len(prof) - 1):
            for i in range(seg):
                a, b = j * n + i, j * n + (i + 1) % n; q = [a, b, b + n, a + n]
                if prof[j][0] < 1e-6: q = [a, b + n, a + n]
                elif prof[j + 1][0] < 1e-6: q = [a, b, a + n]
                f.append(tuple(q))
        s.add(k, v, f)
    def cyl(s, k, r0, r1, h, seg=12, y=0, cap=True):
        p = [(r0, y), (r1, y + h)]
        if cap: p = [(0, y)] + p + [(0, y + h)]
        s.lathe(k, p, seg)
    def ball(s, k, r=1, seg=12, rings=8):
        s.lathe(k, [(math.sin(PI * j / rings) * r if 0 < j < rings else 0, -math.cos(PI * j / rings) * r) for j in range(rings + 1)], seg)
    def torus(s, k, R, r, seg=24, sides=8, a0=0, a1=2 * PI):
        """Ring in the xy plane."""
        s.tube(k, [(math.cos(a0 + (a1 - a0) * i / seg) * R, math.sin(a0 + (a1 - a0) * i / seg) * R, 0) for i in range(seg + (0 if abs(a1 - a0 - 2 * PI) < 1e-6 else 1))], r, sides, closed=abs(a1 - a0 - 2 * PI) < 1e-6)
    def tube(s, k, pts, r, sides=6, closed=False, smooth=0):
        pts = [Vector(p) for p in pts]
        if smooth: pts = catmull(pts, smooth)
        n = len(pts); rr = r if callable(r) else (lambda t: r); v = []; f = []; up = None
        for i, p in enumerate(pts):
            d = (pts[(i + 1) % n] - pts[i - 1]) if closed or 0 < i < n - 1 else (pts[1] - pts[0] if i == 0 else pts[-1] - pts[-2])
            d.normalize()
            if up is None: up = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))
            a = d.cross(up).normalized(); up = a.cross(d).normalized(); R = rr(i / max(1, n - 1))
            for j in range(sides): t = 2 * PI * j / sides; v.append(p + a * math.cos(t) * R + up * math.sin(t) * R)
        for i in range(n if closed else n - 1):
            for j in range(sides): q = (i + 1) % n; f.append((i * sides + j, q * sides + j, q * sides + (j + 1) % sides, i * sides + (j + 1) % sides))
        if not closed: f += [tuple(range(sides))[::-1], tuple((n - 1) * sides + j for j in range(sides))]
        s.add(k, v, [q[::-1] for q in f])
    def poly(s, k, pts, z=0):
        s.add(k, [(x, y, z) for x, y in pts], [tuple(range(len(pts)))])
    def prism(s, k, pts, z0, z1, back=False):
        """Extruded outline (counter-clockwise seen from the front)."""
        n = len(pts); f = [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        if back: f.append(tuple(range(n))[::-1])
        s.add(k, [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts], f)
    def ring(s, k, outer, inner, z0, z1, closed=True, inside=True):
        """Flat frame between two outlines with equal point counts."""
        n = len(outer); v = [(x, y, z) for z, l in ((z1, outer), (z1, inner), (z0, outer), (z0, inner)) for x, y in l]; f = []
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; f += [(i, j, n + j, n + i), (2 * n + i, 2 * n + j, j, i)]
            if inside: f.append((n + i, n + j, 3 * n + j, 3 * n + i))
        s.add(k, v, f)
    def sweep(s, k, poly, prof, closed=True):
        """Runs a profile (outward offset, height) along a counter-clockwise plan [x, north] with mitred corners."""
        n = len(poly); mi = []
        for i in range(n):
            es = []
            for a, b in ((i - 1, i), (i, (i + 1) % n)):
                if not closed and (a < 0 or b < a and not closed or (i == n - 1 and a == i)): continue
                p, q = poly[a], poly[b]; L = math.dist(p, q) or 1; es.append(((q[1] - p[1]) / L, -(q[0] - p[0]) / L))
            if len(es) == 1: es *= 2
            d = 1 + es[0][0] * es[1][0] + es[0][1] * es[1][1]; d = max(d, .3); mi.append(((es[0][0] + es[1][0]) / d, (es[0][1] + es[1][1]) / d))
        m = len(prof); v = [(poly[i][0] + mi[i][0] * o, y, -(poly[i][1] + mi[i][1] * o)) for i in range(n) for o, y in prof]; f = []
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            for q in range(m - 1): f.append((i * m + q, j * m + q, j * m + q + 1, i * m + q + 1))
        s.add(k, v, f)
    def run(s, k, x0, x1, prof, ends=True):
        """Straight moulding on a wall: profile (projection, height), swept along x."""
        m = len(prof); v = [(x, y, z) for x in (x0, x1) for z, y in prof]; f = [(q, m + q, m + q + 1, q + 1) for q in range(m - 1)]
        if ends: f += [tuple(range(m))[::-1] if False else tuple(range(m)), tuple(range(m, 2 * m))[::-1]]
        s.add(k, v, f)
    def tris(s, k, pts, y=0):
        from mathutils.geometry import tessellate_polygon
        vs = [(x, y, -n) for r in pts for x, n in r]; t = tessellate_polygon([[Vector((x, n, 0)) for x, n in r] for r in pts]); f = []
        flat = [p for r in pts for p in r]
        for a, b, c in t:
            A = (flat[b][0] - flat[a][0]) * (flat[c][1] - flat[a][1]) - (flat[c][0] - flat[a][0]) * (flat[b][1] - flat[a][1])
            if abs(A) > 1e-7: f.append((a, b, c) if A > 0 else (a, c, b))
        s.add(k, vs, f)

def catmull(p, n):
    o = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        for j in range(n): t = j / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [p[-1]]

# ---------------------------------------------------------------- scene helpers
COLL = {}
def coll(name, parent=None):
    if name in COLL: return COLL[name]
    c = bpy.data.collections.new(name); (COLL[parent] if parent else bpy.context.scene.collection).children.link(c); COLL[name] = c; return c
def obj(name, data, M=I, c='Egyéb'):
    o = bpy.data.objects.new(name, data); o.matrix_world = C @ M @ Ci; coll(c).objects.link(o); return o

# ---------------------------------------------------------------- walls with openings
class O:
    """Opening: centre x, sill y0, crown y1, width w, arch = rise of the head (w/2 = round)."""
    def __init__(s, x, y0, y1, w, arch=0, kind='window', **k):
        s.x, s.y0, s.y1, s.w, s.arch, s.kind = x, y0, y1, w, (w / 2 if arch is True else arch), kind; s.k = k
    def get(s, k, d=None): return s.k.get(k, d)
    def path(s, g=0, gb=None, n=14):
        """Outline, counter-clockwise from bottom left, grown by g (gb at the bottom)."""
        gb = g if gb is None else gb; r = s.w / 2; x = s.x; b = s.y0 - gb
        if not s.arch: return [(x - r - g, b), (x + r + g, b), (x + r + g, s.y1 + g), (x - r - g, s.y1 + g)]
        R = (r * r + s.arch ** 2) / (2 * s.arch); cy = s.y1 - R; sp = s.y1 - s.arch; a = math.atan2(sp - cy, r); R += g
        rr = [(x + math.cos(a + (PI - 2 * a) * i / n) * R, cy + math.sin(a + (PI - 2 * a) * i / n) * R) for i in range(n + 1)]
        return [(x - r - g, b), (x + r + g, b)] + rr
def panel(p, k, x0, x1, y0, y1, ops, depth=.3, z=0, rk=None):
    """Wall face with real holes and reveals."""
    e = 1e-4; ops = [o for o in ops if o.x - o.w / 2 > x0 - e and o.x + o.w / 2 < x1 + e]
    ys = sorted({y0, y1, *(min(max(q, y0), y1) for o in ops for q in (o.y0, o.y1))})
    for a, b in zip(ys, ys[1:]):
        if b - a < e: continue
        cut = sorted((o.x - o.w / 2, o.x + o.w / 2) for o in ops if o.y0 < b - e and o.y1 > a + e); x = x0
        for l, r in cut + [(x1, x1)]:
            if l - x > e: p.add(k, [(x, a, z), (l, a, z), (l, b, z), (x, b, z)], [(0, 1, 2, 3)])
            x = max(x, r)
    for o in ops:
        q = o.path()
        if o.arch:
            arc = q[2:]; h = len(arc) // 2; r = o.w / 2; tr, tl, m = (o.x + r, o.y1), (o.x - r, o.y1), arc[h]
            for c, seq in ((tr, arc[:h + 1]), (tl, arc[h:])):
                p.add(k, [(*c, z)] + [(*t, z) for t in seq], [(0, i + 2, i + 1) for i in range(len(seq) - 1)])
        n = len(q); d = o.get('depth', depth); v = [(x, max(y, y0), z) for x, y in q] + [(x, max(y, y0), z - d) for x, y in q]
        p.add(rk or k, v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
