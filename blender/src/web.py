"""Writes the built scene as raw buffers for tools/pack_map.mjs, which compresses them for the browser game.
Trees, hedges, beds and grass stay out: the game grows its own, with levels of detail."""
import bpy, json, os, numpy as np
from matlib import cache
from mats import lin
CELL = 48; NEAR = (-330, -400, 420, 470) # playable area, same as src/sim/bounds.ts
SKIP = {'Fák', 'Növényzet'}; SKIP_OBJ = ('Távoli talaj',)
TEX = {'walk', 'yard', 'foot', 'cycle', 'lane', 'road', 'soil', 'grass', 'roof0', 'roof1', 'roof2', 'roof3'}
OWN = {'glass', 'pglass', 'water', 'waterG', 'foam', 'dial', 'dialW', 'img:medallion.png'}
FLAT, PLASTER, MASONRY, PAVING, SEAM, MOSAIC, CRAZY, BRONZE, WOOD, SETT = range(10)
def F(c, rough=.5, metal=0, noise=.12): return [(c, rough), (c, metal), (c, FLAT), (noise, 0, 0, 0)]
def PL(c, dirt=.35, rough=.88, scale=2.6): return [(c, rough), (c, 0), (c, PLASTER), (dirt, scale, 0, 0)]
def MA(a, b, m, w, h, g): return [(a, .9), (b, 0), (m, MASONRY), (w, h, g, 0)]
def PV(l, g, stripe, slab=(.6, .3)): return [(l, .72), (g, 0), ('#5f594e', PAVING), (*stripe, *slab)]
def SE(x, y, a='#bdb7a8', b='#8e9aa3', c='#a4aa93'): return [(a, .75), (b, 0), (c, SETT), (.2, .19, x, -y)] # setts in rings round a centre, city metres
def MO(a, b): return [(a, .22), (b, 0), ('#8f9a98', MOSAIC), (1, 0, 0, 0)] # 1: middle tone mixed from the two colours
SPEC = {
 'stoneF': MA('#d8d1c1', '#cdc5b4', '#a39d8d', 1.3, .62, .007), 'stoneC': PL('#8a7a72', .5, .8, 1.4), 'glassB': F('#1c3242', .06, .35, .1), 'glassC': F('#35566c', .08, .3, .1), 'glassD': F('#18242c', .08, .2, .1), 'glassL': F('#7f9dae', .1, .25, .1),
 'tileW': MA('#e8e9e8', '#e0e2e2', '#aeb3b4', .95, .95, .014), 'brickG': MA('#b7b1ac', '#a8a29d', '#cbc6c0', .26, .075, .01), 'brickK': MA('#8a7c70', '#776a5f', '#a0968a', .26, .075, .008), 'panelO': MA('#c65a30', '#bb502a', '#7f3519', 1.5, .72, .012), 'panelR': MA('#672631', '#5b2029', '#3f151c', 1.6, .42, .012), 'panelY': MA('#d9b566', '#cfaa5a', '#8f7437', 1.5, .72, .012),
 'sheetG': MA('#8b8f91', '#84888a', '#66696b', .22, 6, .025), 'louvreG': MA('#6b7073', '#64696c', '#34383a', 6, .16, .05), 'settW': MA('#585b5c', '#4d5051', '#3a3b3a', .2, .2, .012), 'signW': F('#f3f1ea', .4), 'signY': F('#ecc531', .4),
 'settF': SE(-18.4, -63.5), 'settB': SE(-6.7, -90.4), 'settS': SE(39.34, -107.99), 'granite': PL('#c9c5ba', .3, .8, 1.2), 'brickW': MA('#b4552f', '#9c4526', '#b9aa95', .26, .075, .01), 'terraL': F('#c99a78', .8), 'blackS': F('#1b1c1f', .18),
 'mosaicG': MO('#15603f', '#2d55a5'), 'mosaicD': MO('#123f63', '#3d9aa0'), 'jointL': F('#9f9580', .95), 'mosaicT': MO('#1f8fb4', '#8fdbe6'), 'poolBlue': F('#2f6f9f', .3), 'poolT': F('#39bcd6', .3), 'poolD': F('#2c4a58', .5), 'hedgeL': F('#7f9f44', .8),
 'chWall': PL('#e9d083', .3), 'chTrim': PL('#edd890', .26), 'chWhite': PL('#e4e1d8', .42), 'chStone': PL('#a8a298', .6, .85, 1.8), 'chRoof': [('#474c53', .55), ('#33373c', .3), ('#474c53', SEAM), (.55, 0, 0, 0)], 'joint': F('#4d483f', .95),
 'pyrBlue': F('#6fa9cc', .08, 0, .15), 'pyrClear': F('#a9bfb0', .08, 0, .15), 'brickD': MA('#6f2d24', '#5e261f', '#54433c', .26, .075, .008),
 'copper': F('#221d1b', .38, .55, .5), 'verdigris': F('#6d8f6f', .55, .3, .4), 'gold': F('#d9a53a', .28, .95, .1), 'brass': F('#b18a45', .3, .9), 'iron': F('#1d1e1e', .45, .6, .2), 'zinc': F('#8d9294', .42, .75, .3), 'louvre': F('#6b3429', .6, 0, .3), 'door': F('#3b2318', .42, 0, .35), 'frame': F('#2b2f30', .5), 'terra': F('#a65a3a', .8),
 'roomLit': F('#2a251e', 1, 0, 0), 'curtain': F('#d9d5ca', 1, 0, 0), 'lamp': F('#efe9d6', .25), 'square': PV('#cbbc9b', '#a3a8a8', (4.8, 1.2)), 'tram': PV('#ccb484', '#bbab8b', (6, .35), (1.2, .6)), 'platform': PV('#cec5af', '#dad3c3', (3, .3), (.4, .2)),
 'ringPave': PV('#beb8a9', '#beb8a9', (4, .01), (.2, .2)), 'slate': F('#4b5058', .55, .1, .35), 'sheetL': F('#a59d8c', .6, .2, .4), 'tentW': F('#efece3', .9, 0, .12), 'shopRed': F('#b5302c', .45, 0, .15), 'ashlarL': MA('#cdc2ac', '#c3b7a0', '#a89d88', 1.2, .6, .006),
 'curb': PL('#a9a59b', .4, .85, 1.6), 'paint': F('#dedcd2', .7, 0, .5), 'paintY': F('#d9a92f', .7, 0, .5), 'tactile': F('#cdb35a', .8, 0, .4), 'rail': F('#8f8a84', .25, .95, .5), 'groove': F('#15130f', .9), 'castiron': F('#4a4643', .5, .7, .4), 'marble': PL('#d5cfc1', .4, .55, 2), 'whiteStone': PL('#dfdace', .35, .6, 2),
 'bronze': [('#2c241c', .42), ('#5d7a68', .65), ('#2c241c', BRONZE), (0, 0, 0, 0)], 'crazy': [('#c3c5b4', .35), ('#dedccb', 0), ('#98a093', CRAZY), (0, 0, 0, 0)], 'mosaic': [('#1f7f9c', .25), ('#bfe3df', 0), ('#c9cdc6', MOSAIC), (0, 0, 0, 0)],
 'lampiron': F('#56646b', .42, .35, .3), 'greenPaint': F('#1f3d2e', .38, .1, .2), 'wood': [('#6b4328', .55), ('#a06f42', 0), ('#6b4328', WOOD), (0, 0, 0, 0)], 'cloth': F('#cfc5b0', .95, 0, .2), 'clothG': F('#1e5b45', .9, 0, .25), 'black': F('#141414', .5),
 'chimney': MA('#9a5238', '#7e4430', '#a59a8a', .26, .075, .008), 'brickY': MA('#a68d5e', '#927a50', '#8a7c62', .25, .07, .007), 'brickO': MA('#dda872', '#d29c66', '#e2cba6', .28, .08, .007), 'ashlarG': MA('#a29b8e', '#8f887b', '#6d675c', 1.05, .42, .01), 'ashlarB': MA('#9d9386', '#857b6e', '#6b6358', .8, .38, .01), 'brickR': MA('#8d3f2c', '#7c3625', '#a39483', .26, .075, .008), 'brickP': MA('#7d6660', '#6f5a55', '#8d7f78', .25, .07, .006),
 'concrete': PL('#bdbab0', .5, .9, 2.4), 'timber': F('#4b2a22', .6, 0, .3), 'soffit': F('#7b6a58', .8), 'farglass': F('#20282c', .12, 0, .1),
 'tw': F('#eceeed', .18, 0, .1), 'tb': F('#0a5cc4', .18, 0, .1), 'ty': F('#f09000', .2, 0, .1), 'rubber': F('#101112', .75), 'seat': F('#254b7d', .7), 'led': F('#fff3cf', .1), 'amber': F('#ffb03a', .3), 'hedgeCore': F('#3a5820', 1), 'hedge': F('#587a31', .8), 'ivy': F('#4f7032', .8), 'fl0': F('#c93a48', .7), 'fl1': F('#f2efe9', .7), 'fl2': F('#e8b030', .7), 'bark': F('#5a4a3a', .95),
}
ROOM = ['#0b0a09', '#14120f', '#1d1a16', '#3a3126']; CURT = ['#cfcabd', '#e8e4da', '#dcd7cb', '#b9b3a4']
# What shines after dark, read by the game: floodlit church walls, lamp glass, church windows lit from inside
NIGHT = {'chWall': 1, 'chTrim': 1, 'chWhite': 1, 'chStone': 1, 'lamp': 2, 'roomLit': 3, 'signW': 3, 'signY': 3}
rows = []; index = {}; KEY = {}
def row(k, v=0):
    if (k, v) not in index:
        if k == 'room': s = F(ROOM[v], 1, 0, 0)
        elif k == 'curtain': s = F(CURT[v], 1, 0, 0)
        elif k in SPEC: s = SPEC[k]
        elif k.startswith('pl:'): s = PL(k[3:10], .4 if len(k) == 10 else float(k[11:]))
        elif k.startswith('c:'): s = F(k[2:9], .55)
        elif k.startswith('m:'): s = F(k[2:9], .4, .7)
        else: raise KeyError(k)
        if k in NIGHT: s = [*s[:3], (*s[3][:3], NIGHT[k])]
        index[k, v] = len(rows); rows.append([round(float(x), 5) for q in s[:3] for x in (*lin(q[0])[:3], q[1])] + [float(x) for x in s[3]])
    return index[k, v]
def islands(n, t):
    """Smallest vertex index of every connected piece."""
    l = np.arange(n); a = t.ravel(); 
    while True:
        m = np.repeat(l[t].min(1), 3); q = l.copy(); np.minimum.at(q, a, m); np.minimum.at(q, l[a], m); q = q[q]
        if np.array_equal(q, l): return l
        l = q
out = {}; protos = {}; hulls = []
def gather(o, dg):
    ev = o.evaluated_get(dg); me = ev.to_mesh() if o.type == 'FONT' else o.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
    if not nt: return
    f = lambda c, a, n, ty=np.float32: (lambda b: (c.foreach_get(a, b), b)[1])(np.empty(n, ty)); v = f(me.vertices, 'co', len(me.vertices) * 3).reshape(-1, 3); tv = f(me.loop_triangles, 'vertices', nt * 3, np.int32).reshape(-1, 3); tl = f(me.loop_triangles, 'loops', nt * 3, np.int32)
    mi = f(me.loop_triangles, 'material_index', nt, np.int32); no = f(me.corner_normals, 'vector', len(me.loops) * 3).reshape(-1, 3)[tl]; uv = f(me.uv_layers[0].data, 'uv', len(me.loops) * 2).reshape(-1, 2)[tl] if len(me.uv_layers) else None
    keys = [KEY[m.name] for m in me.materials] if len(me.materials) else ['black']; l = islands(len(v), tv); return v, tv, no, uv, mi, keys, l[tv[:, 0]], l
YUP = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
def split(name, d, M, proto, house=0):
    v, tv, no, uv, mi, keys, isl, lab = d; R = M[:3, :3]; w = v @ R.T + (0 if proto else M[:3, 3]); w = YUP(w); n = no if proto else no @ np.linalg.inv(R); n = YUP(n); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if not proto and np.linalg.det(R) < 0: tv = tv[:, ::-1]; n = n.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3); uv = uv.reshape(-1, 3, 2)[:, ::-1].reshape(-1, 2) if uv is not None else None
    # apparent size of every connected piece: geometric mean of its two largest extents
    u, inv = np.unique(lab, return_inverse=True); k = len(u); c = np.bincount(inv, minlength=k)[:, None]; mean = np.stack([np.bincount(inv, w[:, i], k) for i in range(3)], 1) / c; q = w - mean[inv]; cov = np.stack([np.bincount(inv, q[:, i] * q[:, j], k) for i in range(3) for j in range(3)], 1).reshape(-1, 3, 3) / c[:, :, None]; e = np.sqrt(np.maximum(np.linalg.eigvalsh(cov), 0)) * 2; size = np.sqrt(e[:, 2] * e[:, 1]); cls = np.where(size > 1.5, 0, np.where(size > .5, 1, np.where(size > .16, 2, 3)))
    ti = inv[tv[:, 0]]; cx = np.floor(mean[:, 0] / CELL).astype(int); cz = np.floor(mean[:, 2] / CELL).astype(int); far = (mean[:, 0] < NEAR[0]) | (mean[:, 0] > NEAR[2]) | (-mean[:, 2] < NEAR[1]) | (-mean[:, 2] > NEAR[3])
    P = w[tv]; tc = cls[ti].copy(); keep = ~(far[ti] & (tc > 1)) if not proto else np.ones(len(tv), bool)
    for m, key in enumerate(keys):
        s = (mi == m) & keep
        if not s.any(): continue
        fam = key if key in TEX or key in OWN else 'uber'; t = tc[s]; isx = ti[s]
        if key in ('room', 'roomLit', 'glass', 'curtain') or fam in TEX: t = np.minimum(t, 0 if key != 'curtain' else 1)
        if key in ('rail', 'groove', 'paint', 'paintY', 'tactile', 'farglass'): t = np.minimum(t, 1)
        pal = np.array([row(key, i) for i in range(4)], np.uint16)[(isx * 7919 + 13) % 4] if key in ('room', 'curtain') else np.full(len(t), row(key) if fam == 'uber' else 0, np.uint16)
        sel = np.repeat(s, 3); Ps, Ns = P[s], n[sel].reshape(-1, 3, 3); U = uv[sel].reshape(-1, 3, 2) if uv is not None and fam in ('dial', 'dialW', 'img:medallion.png') else None
        if proto: cell = np.zeros((len(t), 2), int)
        else: b = 4 if fam in TEX else 1; cell = np.stack([cx[isx] // b, cz[isx] // b], 1)
        code = (np.int64(house) << 44) + (t.astype(np.int64) << 40) + ((cell[:, 0] + 4096).astype(np.int64) << 20) + (cell[:, 1] + 4096)
        for z in np.unique(code):
            a = code == z; r = (Ps[a], Ns[a], pal[a], U[a] if U is not None else None); tgt = protos.setdefault(name, {'mats': [], 'parts': {}})['parts'] if proto else out; tgt.setdefault((fam, int(z >> 40) & 15, int(z & ((1 << 40) - 1)), house), []).append(r)
def hull(p):
    p = sorted(set(map(tuple, np.round(p, 2).tolist()))); h = []
    if len(p) < 3: return p
    for seq in (p, p[::-1]):
        s = []
        for q in seq:
            while len(s) > 1 and (s[-1][0] - s[-2][0]) * (q[1] - s[-2][1]) - (s[-1][1] - s[-2][1]) * (q[0] - s[-2][0]) <= 0: s.pop()
            s.append(q)
        h += s[:-1]
    return h
def solids(name, d, M, only=None):
    """Plan outline of everything a walker would bump into, from the geometry between shin and head height."""
    v, tv, no, uv, mi, keys, isl, lab = d; w = YUP(v @ M[:3, :3].T + M[:3, 3]); u, inv = np.unique(lab, return_inverse=True); k = len(u); lo = np.full((k, 3), 1e9); hi = -lo; np.minimum.at(lo, inv, w); np.maximum.at(hi, inv, w)
    fence = np.zeros(k, bool) # fences are barriers of their own in the game
    if name.startswith('Táblák') and 'iron' in keys: fence[inv[tv[mi == keys.index('iron')][:, 0]]] = True
    ok = np.flatnonzero((lo[:, 1] < 1.5) & (hi[:, 1] > .3) & ~fence)
    if only: ok = np.array([i for i in ok if hi[i, 1] > 1 and only((lo[i, 0] + hi[i, 0]) / 2, -(lo[i, 2] + hi[i, 2]) / 2)], int)
    g = list(range(len(ok))) # join pieces that touch in plan
    def root(i):
        while g[i] != i: g[i] = g[g[i]]; i = g[i]
        return i
    for i in range(len(ok)):
        a = ok[i]; near = np.flatnonzero((lo[ok, 0] < hi[a, 0] + .06) & (hi[ok, 0] > lo[a, 0] - .06) & (lo[ok, 2] < hi[a, 2] + .06) & (hi[ok, 2] > lo[a, 2] - .06))
        for j in near: g[root(int(j))] = root(i)
    gi = np.full(k, -1); gi[ok] = [root(i) for i in range(len(ok))]; vg = gi[inv]
    for r in set(gi[ok]):
        s = (vg == r) & (w[:, 1] < 1.9); p = w[s]
        if len(p) > 2: hulls.append({'n': name, 'top': round(float(w[vg == r][:, 1].max()), 2), 'p': [[x, round(-z, 2)] for x, z in hull(p[:, [0, 2]])]})
def porch(city):
    """True for points clearly outside every building outline, e.g. the columns of a portico."""
    from lib import inside, segdist
    near = [b.get('base') or b['p'] for b in city['buildings'] if min(np.hypot(x, y) for x, y in b['p']) < 460]
    def f(x, y): return not any(min(q[0] for q in p) - 1 < x < max(q[0] for q in p) + 1 and min(q[1] for q in p) - 1 < y < max(q[1] for q in p) + 1 and (inside(x, y, p) or min(segdist(x, y, a, b)[0] for a, b in zip(p, p[1:] + p[:1])) < .45) for p in near)
    return f
SOLID = {'Terasz', 'Utcabútorok', 'Villamos', 'Szobrok'}
def export(dirname, log, city):
    os.makedirs(dirname, exist_ok=True); dg = bpy.context.evaluated_depsgraph_get(); dg.update(); from collections import Counter
    KEY.update({m.name: k for k, m in cache.items()})
    use = Counter(o.data.name for o in bpy.data.objects if o.type == 'MESH'); done = {}; out_ = porch(city)
    for o in bpy.data.objects:
        c = o.users_collection[0].name
        if o.type not in ('MESH', 'FONT') or c in SKIP or o.name.startswith(SKIP_OBJ): continue
        M = np.array(o.matrix_world); inst = o.type == 'MESH' and use[o.data.name] >= 4; name = o.data.name
        if inst and name in done: d = done[name]
        else:
            d = gather(o, dg)
            if d is None: continue
            if inst: done[name] = d; split(name, d, np.eye(4), True)
            else: split(name, d, M, False, int(c.startswith('Házak')))
        if inst: C = np.array(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1.))); protos[name]['mats'].append(np.round((C @ M @ np.linalg.inv(C)).T.ravel(), 5).tolist())
        if c in SOLID and not o.name.startswith(('Felsővezeték', 'Faveremrács', 'Áramszedő')): solids(name, d, M)
        if o.name.startswith('Kistemplom'): solids(name, d, M)
        elif c == 'Házak – tér' and 'tető' not in o.name: solids(name, d, M, out_)
    log('gathered', len(out), 'chunks', len(protos), 'instanced parts'); f = open(os.path.join(dirname, 'raw.bin'), 'wb'); head = {'palette': rows, 'chunks': [], 'protos': [], 'solids': hulls}; tris = 0
    def write(key, l):
        nonlocal tris
        P = np.concatenate([a[0] for a in l]).reshape(-1, 3).astype(np.float32); Q = np.concatenate([a[1] for a in l]).reshape(-1, 3); p = np.repeat(np.concatenate([a[2] for a in l]), 3); U = np.concatenate([a[3] for a in l]).reshape(-1, 2).astype(np.float32) if l[0][3] is not None else None; tris += len(P) // 3
        n8 = np.round(Q * 127).astype(np.int8); key3 = np.round(P * 2000).astype(np.int32); rec = np.zeros(len(P), [('p', np.int32, 3), ('n', np.int8, 4), ('m', np.uint32), ('u', np.float32, 2)]); rec['p'] = key3; rec['n'][:, :3] = n8; rec['n'][:, 3] = 124; rec['m'] = p # 124: open sky, until shade.py has run
        if U is not None: rec['u'] = U
        _, first, inv = np.unique(rec.view(f'V{rec.itemsize}').ravel(), return_index=True, return_inverse=True); h = dict(fam=key[0], cls=key[1], house=key[3], nv=len(first), ni=len(inv), uv=U is not None, at=f.tell()); f.write(P[first].tobytes()); f.write(rec['n'][first].tobytes()); f.write(p[first].astype(np.uint32).tobytes())
        if U is not None: f.write(U[first].tobytes())
        f.write(inv.astype(np.uint32).tobytes()); return h
    for k, l in out.items(): head['chunks'].append(write(k, l))
    for n, q in protos.items(): head['protos'].append({'name': n, 'mats': q['mats'], 'parts': [write(k, l) for k, l in q['parts'].items()]})
    f.close(); json.dump(head, open(os.path.join(dirname, 'raw.json'), 'w', encoding='utf8'), ensure_ascii=False); log('raw export', tris, 'triangles', len(rows), 'palette rows', len(hulls), 'solids')
