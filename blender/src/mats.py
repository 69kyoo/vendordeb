"""Materials. Image textures are the CC0 Poly Haven sets already shipped with the project, projected in object space, so no UVs are needed."""
import bpy, os, math
from colorsys import rgb_to_hsv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); TEX = os.path.join(ROOT, 'public', 'textures')
def pic(name): # what the game does not need lives next to the Blender scripts
    p = os.path.join(ROOT, 'blender', 'assets', 'textures', name); return p if os.path.exists(p) else os.path.join(TEX, name)
CUR = [None]
def lin(h, a=1):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; r = (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], a)
    if CUR[0]: CUR[0].diffuse_color = r; CUR[0] = None # first colour doubles as the viewport colour
    return r
class N:
    """Tiny node-graph helper."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; CUR[0] = s.m; s.t = s.m.node_tree
        s.b = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED'); s.out = next(n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL'); s.x = -300; s._co = None
    def new(s, t, **k):
        n = s.t.nodes.new('ShaderNode' + t); s.x -= 40; n.location = (s.x, 300 + (s.x % 7) * -90)
        for a, b in k.items(): setattr(n, a, b)
        return n
    def link(s, a, b): s.t.links.new(a, b); return b
    def set(s, sock, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, sock)
        else: sock.default_value = v
    def co(s):
        if not s._co: s._co = s.new('TexCoord').outputs['Object']
        return s._co
    def math(s, op, a, b=0, c=None, clamp=False):
        n = s.new('Math', operation=op, use_clamp=clamp); s.set(n.inputs[0], a); s.set(n.inputs[1], b)
        if c is not None: s.set(n.inputs[2], c)
        return n.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        n = s.new('Mix', data_type='RGBA', blend_type=mode); s.set(n.inputs[0], f); s.set(n.inputs[6], a); s.set(n.inputs[7], b); return n.outputs[2]
    def map(s, v=None, scale=(1, 1, 1), rot=(0, 0, 0), loc=(0, 0, 0)):
        n = s.new('Mapping'); s.link(v or s.co(), n.inputs[0]); n.inputs['Scale'].default_value = scale; n.inputs['Rotation'].default_value = rot; n.inputs['Location'].default_value = loc; return n.outputs[0]
    def noise(s, scale, detail=4, v=None, rough=.55):
        n = s.new('TexNoise'); s.link(v or s.co(), n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs[0]
    def ramp(s, v, *stops):
        n = s.new('ValToRGB'); s.link(v, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = c if hasattr(c, '__len__') else (c, c, c, 1)
        return n.outputs[0]
    def img(s, path, scale=1, v=None, data=False, box=True):
        i = bpy.data.images.load(path, check_existing=True)
        if data: i.colorspace_settings.name = 'Non-Color'
        n = s.new('TexImage'); n.image = i
        if box: n.projection = 'BOX'; n.projection_blend = .15
        s.link(s.map(v, (1 / scale,) * 3) if scale != 1 or v is None else v, n.inputs[0]); return n
    def bump(s, h, strength=.5, dist=.01, normal=None):
        n = s.new('Bump'); s.set(n.inputs['Strength'], strength); n.inputs['Distance'].default_value = dist; s.link(h, n.inputs['Height'])
        if normal: s.link(normal, n.inputs['Normal'])
        return n.outputs[0]
    def bevel(s, r): n = s.new('Bevel', samples=4); n.inputs[0].default_value = r; return n.outputs[0]
    def p(s, **k):
        for a, v in k.items(): s.set(s.b.inputs[{'color': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'normal': 'Normal', 'spec': 'Specular IOR Level', 'trans': 'Transmission Weight', 'alpha': 'Alpha', 'emit': 'Emission Strength', 'ecol': 'Emission Color', 'coat': 'Coat Weight', 'sheen': 'Sheen Weight', 'sss': 'Subsurface Weight'}[a]], v)
        return s
    def sep(s, v=None): n = s.new('SeparateXYZ'); s.link(v or s.co(), n.inputs[0]); return n.outputs
    def swiz(s, v=None):
        """Wall coordinates (along, up) for the flat procedural patterns."""
        a = s.sep(v); c = s.new('CombineXYZ'); n = s.sep(s.new('TexCoord').outputs['Normal']); f = s.math('GREATER_THAN', s.math('ABSOLUTE', n[0]), .7)
        s.link(s.math('ADD', s.math('MULTIPLY', a[0], s.math('SUBTRACT', 1, f)), s.math('MULTIPLY', a[1], f)), c.inputs[0]); s.link(a[2], c.inputs[1]); s.link(a[1], c.inputs[2]); return c.outputs[0]
    def brick(s, v, c1, c2, mortar, w, h, gap=.01, smooth=.1, off=.5):
        n = s.new('TexBrick', offset=off); s.link(v, n.inputs['Vector'])
        for k, q in (('Color1', c1), ('Color2', c2), ('Mortar', mortar)): s.set(n.inputs[k], q)
        n.inputs['Scale'].default_value = 1; n.inputs['Mortar Size'].default_value = gap; n.inputs['Mortar Smooth'].default_value = smooth; n.inputs['Bias'].default_value = 0; n.inputs['Brick Width'].default_value = w; n.inputs['Row Height'].default_value = h; return n.outputs

def plaster(name, col, dirt=.35, bev=.012, tex='painted_plaster_wall', scale=2.6, rough=.88, grain=.25):
    n = N(name); c = lin(col); d = n.img(pic(f'{tex}_diff.jpg'), scale).outputs[0]; bw = n.new('RGBToBW'); n.link(d, bw.inputs[0])
    v = n.math('MULTIPLY_ADD', bw.outputs[0], .5, .72); a = n.mix(1, c, n.ramp(v, (0, 0.0), (1, 1.0)), 'MULTIPLY')
    big = n.noise(.35, 5); streak = n.noise(1, 5, n.map(scale=(3.2, 3.2, .22)))
    a = n.mix(n.math('MULTIPLY', n.ramp(big, (.35, 0.0), (.75, 1.0)), dirt * .5), a, n.mix(.55, c, lin('#8a8172')))
    a = n.mix(n.math('MULTIPLY', n.ramp(streak, (.52, 0.0), (.78, 1.0)), dirt), a, n.mix(.6, c, lin('#6e675b')))
    ao = n.new('AmbientOcclusion', samples=4); ao.inputs['Distance'].default_value = .35
    a = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, ao.outputs['AO']), .38 + dirt * .3), a, lin('#5a5042'))
    n.p(color=a, rough=rough, spec=.25, normal=n.bump(bw.outputs[0], grain, .012, n.bevel(bev) if bev else None)); return n.m
def flat(name, col, rough=.5, metal=0, noise=.12, bump=0, coat=0, bev=0):
    n = N(name); c = lin(col); f = n.noise(6, 5); k = dict(color=n.mix(n.ramp(f, (.4, 0.0), (.8, noise)), c, lin('#3b372f')), rough=n.math('MULTIPLY_ADD', f, .25, max(0, rough - .12)), metal=metal, coat=coat)
    if bump: k['normal'] = n.bump(n.noise(40, 3), bump, .004)
    elif bev: k['normal'] = n.bevel(bev)
    n.p(**k); return n.m
def pbr(name, tex, scale, tint=None, bump=1, rough=None, ground=False, var=.25):
    n = N(name); d = n.img(pic(f'{tex}_diff.jpg'), scale).outputs[0]; a = n.mix(1, d, lin(tint), 'MULTIPLY') if tint else d
    a = n.mix(n.ramp(n.noise(.18, 5), (.35, 0.0), (.75, var)), a, lin('#2f2a22'))
    r = n.new('SeparateColor'); n.link(n.img(pic(f'{tex}_arm.jpg'), scale, data=True).outputs[0], r.inputs[0])
    bw = n.new('RGBToBW'); n.link(d, bw.inputs[0]); n.p(color=a, rough=r.outputs[1] if rough is None else rough, normal=n.bump(bw.outputs[0], bump, .015)); return n.m

def masonry(name, c1, c2, mortar, w, h, gap=.008, bump=.8, rough=.9, dirt=.4):
    n = N(name); v = n.swiz(); b = n.brick(v, lin(c1), lin(c2), lin(mortar), w, h, gap); f = n.noise(9, 6); g = n.noise(.4, 5)
    a = n.mix(n.ramp(f, (.3, 0.0), (.8, .35)), b[0], lin(mortar)); a = n.mix(n.math('MULTIPLY', n.ramp(g, (.4, 0.0), (.8, 1.0)), dirt), a, lin('#4c463c'))
    h_ = n.math('SUBTRACT', n.math('MULTIPLY', f, .3), b[1]); n.p(color=a, rough=rough, spec=.25, normal=n.bump(h_, bump, .012)); return n.m
def paving(name, axis, light, grey, stripe=(3.6, .9), slab=(.6, .3), bond=.5, tint=1):
    """Stone slabs with real joints; darker bands cross the square at a fixed rhythm."""
    n = N(name); v = n.map(rot=(0, 0, -axis)); s = n.sep(v); f = n.math('FRACT', n.math('DIVIDE', s[0], stripe[0])); band = n.math('LESS_THAN', f, stripe[1] / stripe[0])
    A = n.brick(v, lin(light[0]), lin(light[1]), lin('#5f594e'), slab[0], slab[1], .006, .15, bond); B = n.brick(v, lin(grey[0]), lin(grey[1]), lin('#4c4a46'), slab[0], slab[1], .006, .15, bond)
    a = n.mix(band, A[0], B[0]); vor = n.new('TexVoronoi'); n.link(n.map(v, (1 / slab[0], 1 / slab[1], 1)), vor.inputs['Vector']); a = n.mix(.16, a, vor.outputs['Color'], 'SOFT_LIGHT')
    fine = n.noise(60, 4); big = n.noise(.12, 7); a = n.mix(n.ramp(fine, (.3, 0.0), (.8, .3)), a, lin('#6d665a')); a = n.mix(n.ramp(big, (.45, 0.0), (.72, .38)), a, lin('#5b5347')); spot = n.noise(1.7, 6); a = n.mix(n.ramp(spot, (.62, 0.0), (.72, .28)), a, lin('#3f3a33'))
    h = n.math('SUBTRACT', n.math('MULTIPLY', fine, .22), A[1]); n.p(color=a, rough=n.ramp(n.noise(.6, 6), (.3, .55), (.7, .85)), spec=.35, normal=n.bump(h, .7, .01)); return n.m
def glass(name, tint='#0e1518'):
    n = N(name); t = n.new('BsdfTransparent'); t.inputs[0].default_value = lin('#9fb0ae'); g = n.new('BsdfGlossy' if hasattr(bpy.types, 'ShaderNodeBsdfGlossy') else 'BsdfAnisotropic'); g.inputs['Roughness'].default_value = .015; g.inputs['Color'].default_value = (.95, .98, 1, 1)
    f = n.new('Fresnel'); f.inputs[0].default_value = 1.75; w = n.noise(.9, 2); b = n.bump(w, .12, .02); n.link(b, f.inputs['Normal']); n.link(b, g.inputs['Normal'])
    m = n.new('MixShader'); n.link(n.math('ADD', f.outputs[0], .05, clamp=True), m.inputs[0]); n.link(t.outputs[0], m.inputs[1]); n.link(g.outputs[0], m.inputs[2]); n.link(m.outputs[0], n.out.inputs[0]); return n.m
def room():
    """What is seen through a window: dim interior that differs from window to window."""
    n = N('Szobabelső'); r = n.new('NewGeometry').outputs['Random Per Island']; n.p(color=n.ramp(r, (0, lin('#0b0a09')), (.6, lin('#1d1a16')), (.85, lin('#3a3126')), (1, lin('#57493a'))), rough=1, spec=0); return n.m
def curtain():
    n = N('Függöny'); r = n.new('NewGeometry').outputs['Random Per Island']; w = n.new('TexWave'); n.link(n.map(scale=(5, 5, .001)), w.inputs[0]); n.p(color=n.mix(.25, n.ramp(r, (0, lin('#cfcabd')), (.5, lin('#e8e4da')), (1, lin('#b9b3a4'))), w.outputs[0], 'MULTIPLY'), rough=1, spec=0); return n.m
def rooftile(name, tex, tint=None, scale=1.6):
    n = N(name); uv = n.new('TexCoord').outputs['UV']; m = n.map(uv, (1 / scale,) * 3); i = n.new('TexImage'); i.image = bpy.data.images.load(pic(f'{tex}_diff.jpg'), check_existing=True); n.link(m, i.inputs[0])
    q = n.new('TexImage'); q.image = bpy.data.images.load(pic(f'{tex}_nor.jpg'), check_existing=True); q.image.colorspace_settings.name = 'Non-Color'; n.link(m, q.inputs[0]); nm = n.new('NormalMap'); nm.inputs[0].default_value = 1.6; n.link(q.outputs[0], nm.inputs[1])
    a = n.mix(1, i.outputs[0], lin(tint), 'MULTIPLY') if tint else i.outputs[0]; a = n.mix(n.ramp(n.noise(.4, 6), (.4, 0.0), (.75, .45)), a, lin('#3c342c')); n.p(color=a, rough=.85, normal=nm.outputs[0]); return n.m
def seam(name, col, rough=.55, metal=.3, pitch=.55):
    n = N(name); uv = n.new('TexCoord').outputs['UV']; s = n.sep(uv); f = n.math('FRACT', n.math('DIVIDE', s[0], pitch)); h = n.math('LESS_THAN', f, .07); c = lin(col); g = n.noise(.7, 6)
    n.p(color=n.mix(n.ramp(g, (.35, 0.0), (.75, .5)), c, n.mix(.5, c, lin('#3a4038'))), rough=rough, metal=metal, normal=n.bump(h, 1, .03)); return n.m
def leaf(name, img, tint):
    n = N(name); i = n.new('TexImage'); i.image = bpy.data.images.load(img, check_existing=True); i.interpolation = 'Linear'; r = n.new('ObjectInfo').outputs['Random']
    a = n.mix(1, i.outputs[0], n.ramp(r, (0, lin(tint)), (1, lin('#d9dca0'))), 'MULTIPLY'); d = n.b; n.p(color=a, rough=.55, spec=.3)
    t = n.new('BsdfTranslucent'); n.link(n.mix(1, a, lin('#e6f08c'), 'MULTIPLY'), t.inputs[0]); m = n.new('MixShader'); m.inputs[0].default_value = .35; n.link(d.outputs[0], m.inputs[1]); n.link(t.outputs[0], m.inputs[2])
    tr = n.new('BsdfTransparent'); q = n.new('MixShader'); n.link(n.math('GREATER_THAN', i.outputs[1], .4), q.inputs[0]); n.link(tr.outputs[0], q.inputs[1]); n.link(m.outputs[0], q.inputs[2]); n.link(q.outputs[0], n.out.inputs[0]); return n.m
def foliage(name, c1, c2):
    n = N(name); r = n.new('NewGeometry').outputs['Random Per Island']; a = n.ramp(r, (0, lin(c1)), (1, lin(c2))); n.p(color=a, rough=.6, spec=.3); t = n.new('BsdfTranslucent'); n.link(a, t.inputs[0]); m = n.new('MixShader'); m.inputs[0].default_value = .3; n.link(n.b.outputs[0], m.inputs[1]); n.link(t.outputs[0], m.inputs[2]); n.link(m.outputs[0], n.out.inputs[0]); return n.m
def water(name, col, scale=5):
    n = N(name); n.p(color=lin(col), rough=.03, trans=.85, normal=n.bump(n.noise(scale, 4), .35, .05)); n.b.inputs['IOR'].default_value = 1.33; return n.m
def picture(name, path, rough=.5, alpha=False, emit=0):
    n = N(name); i = n.new('TexImage'); i.image = bpy.data.images.load(path, check_existing=True); n.p(color=i.outputs[0], rough=rough)
    if alpha: n.p(alpha=i.outputs[1])
    if emit: n.p(ecol=i.outputs[0], emit=emit)
    return n.m
