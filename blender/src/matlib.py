"""Named materials, created on first use."""
from mats import *
import mats as M, os
GEN = os.path.join(ROOT, 'blender', 'assets'); cache = {}; AX = -1.43
def dial(dark):
    """Clock faces drawn as a small image; hands are geometry."""
    import bpy, numpy as np
    return M.picture('Óralap ' + ('torony' if dark else 'oromzat'), os.path.join(GEN, 'dial_dark.png' if dark else 'dial_light.png'), .4)
def bronze():
    n = N('Bronz'); f = n.noise(3, 6); g = n.sep(n.new('NewGeometry').outputs['Normal']); up = n.math('MULTIPLY', n.math('MULTIPLY_ADD', g[2], .5, .5), f); a = n.mix(n.ramp(up, (.25, 0.0), (.6, .8)), lin('#2c241c'), lin('#5d7a68')); n.p(color=a, rough=n.math('MULTIPLY_ADD', f, .3, .3), metal=.65, normal=n.bump(n.noise(22, 5), .35, .01)); return n.m
def mosaic(name='Kék mozaik', c0='#1f7f9c', c1='#47b1bd', c2='#bfe3df'):
    n = N(name); v = n.new('TexVoronoi'); v.inputs['Scale'].default_value = 28; n.link(n.co(), v.inputs[0]); e = n.new('TexVoronoi', feature='DISTANCE_TO_EDGE'); e.inputs['Scale'].default_value = 28; n.link(n.co(), e.inputs[0]); s = n.sep(v.outputs['Color']); a = n.ramp(s[0], (0, lin(c0)), (.5, lin(c1)), (1, lin(c2))); j = n.math('LESS_THAN', e.outputs[0], .06); n.p(color=n.mix(j, a, lin('#c9cdc6')), rough=.25); return n.m
def land():
    """Distant ground: only a colour field, there is no survey data for it."""
    n = N('Távoli talaj'); a = n.ramp(n.noise(.012, 6), (.4, lin('#6f7a4c')), (.62, lin('#9a9482'))); n.p(color=n.mix(n.ramp(n.noise(.08, 5), (.4, 0.0), (.7, .5)), a, lin('#4f6136')), rough=.95); return n.m
def crazy():
    """Irregular marble slabs under the shallow pool."""
    n = N('Tört márvány'); w = n.noise(1.5, 3); v = n.new('TexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 1.4; n.link(n.co(), v.inputs[0]); j = n.math('LESS_THAN', v.outputs[0], .018); a = n.ramp(n.noise(2.2, 8), (.3, lin('#c3c5b4')), (.7, lin('#dedccb'))); n.p(color=n.mix(j, a, lin('#6f7a77')), rough=.3); return n.m
def wood():
    n = N('Fa ülődeszka'); f = n.noise(4, 6, n.map(scale=(1, 14, 14))); n.p(color=n.ramp(f, (.3, lin('#6b4328')), (.7, lin('#a06f42'))), rough=.55, normal=n.bump(f, .3, .003)); return n.m
def glass2():
    n = N('Üvegpiramis'); n.p(color=lin('#bfd9da'), rough=.02, trans=.92); n.b.inputs['IOR'].default_value = 1.1; return n.m
DEF = {
 # malls.py: Fórum, Plaza, Nagypiac, Kálvin tér, Hal köz
 'stoneF': lambda: masonry('Fórum mészkőlap', '#d8d1c1', '#cdc5b4', '#a39d8d', 1.3, .62, .007), 'stoneC': lambda: plaster('Párnakő', '#8a7a72', .5, .02, 'grey_plaster_03', 1.4, .8, .5), 'glassB': lambda: flat('Kék üvegfal', '#1c3242', .06, .35, .1), 'glassC': lambda: flat('Világosabb üvegtábla', '#35566c', .08, .3, .1), 'glassD': lambda: flat('Sötét üveg', '#18242c', .08, .2, .1), 'glassL': lambda: flat('Szürkéskék üveg', '#7f9dae', .1, .25, .1),
 'tileW': lambda: masonry('Fehér burkolólap', '#e8e9e8', '#e0e2e2', '#aeb3b4', .95, .95, .014), 'brickG': lambda: masonry('Világosszürke klinker', '#b7b1ac', '#a8a29d', '#cbc6c0', .26, .075, .01), 'brickK': lambda: masonry('Szürkésbarna klinker', '#8a7c70', '#776a5f', '#a0968a', .26, .075, .008), 'panelO': lambda: masonry('Terrakotta homlokzatlap', '#c65a30', '#bb502a', '#7f3519', 1.5, .72, .012), 'panelR': lambda: masonry('Sötétvörös lemez', '#672631', '#5b2029', '#3f151c', 1.6, .42, .012), 'panelY': lambda: masonry('Sárga homlokzatlap', '#d9b566', '#cfaa5a', '#8f7437', 1.5, .72, .012),
 'sheetG': lambda: masonry('Szürke bordás lemez', '#8b8f91', '#84888a', '#66696b', .22, 6, .025), 'louvreG': lambda: masonry('Szürke zsalu', '#6b7073', '#64696c', '#34383a', 6, .16, .05), 'settW': lambda: masonry('Sötét kiskő', '#585b5c', '#4d5051', '#3a3b3a', .2, .2, .012), 'signW': lambda: flat('Fehér felirat', '#f3f1ea', .4), 'signY': lambda: flat('Sárga felirat', '#ecc531', .4),
 **{k: (lambda n=n: paving(n, AX, ('#b9b4a8', '#a9a498'), ('#8f9aa0', '#a3a894'), (.6, .2), (.2, .18))) for k, n in (('settF', 'Kiskockakő a Főnix-kútnál'), ('settB', 'Kiskockakő a bokroknál'), ('settS', 'Kiskockakő a délkeleti medencénél'))},
 'jointL': lambda: flat('Világos fuga', '#9f9580', .95), 'waterG': lambda: water('Sekély víz', '#a9bba4'), 'mosaicD': lambda: mosaic('Mélykék mozaik', '#123f63', '#1f6d86', '#3d9aa0'),
 'granite': lambda: plaster('Világos gránit', '#c9c5ba', .3, .01, 'grey_plaster_03', 1.2, .8, .4), 'brickW': lambda: masonry('Narancsvörös tégla', '#b4552f', '#9c4526', '#b9aa95', .26, .075, .01), 'terraL': lambda: flat('Világos terrakotta', '#c99a78', .8, bump=.2), 'blackS': lambda: flat('Fekete mázas kerámia', '#1b1c1f', .18),
 'mosaicG': lambda: mosaic('Zöldeskék mozaik', '#15603f', '#1f6f6a', '#2d55a5'), 'mosaicT': lambda: mosaic('Türkiz mozaik', '#1f8fb4', '#3fb3cf', '#8fdbe6'), 'poolBlue': lambda: flat('Medence kék csempe', '#2f6f9f', .3), 'poolT': lambda: flat('Medence türkiz', '#39bcd6', .3), 'poolD': lambda: flat('Medence sötét kő', '#2c4a58', .5),
 'chWall': lambda: plaster('Templom vakolat', '#e9d083', .3), 'chTrim': lambda: plaster('Templom tagozat', '#edd890', .26), 'chWhite': lambda: plaster('Templom fehér dísz', '#e4e1d8', .42, tex='grey_plaster_03'),
 'chStone': lambda: plaster('Templom lábazati kő', '#a8a298', .6, .015, 'grey_plaster_03', 1.8, .85, .6), 'chRoof': lambda: seam('Templom lemezfedés', '#474c53'), 'joint': lambda: flat('Fuga', '#4d483f', .95),
 'pyrBlue': lambda: flat('Piramis kék üveg', '#6fa9cc', .08, 0, .15), 'pyrClear': lambda: flat('Piramis világos üveg', '#a9bfb0', .08, 0, .15), 'brickD': lambda: masonry('Sötétvörös tégla', '#6f2d24', '#5e261f', '#54433c', .26, .075, .008),
 'copper': lambda: flat('Barna rézlemez', '#221d1b', .38, .55, .5), 'verdigris': lambda: flat('Patinás réz', '#6d8f6f', .55, .3, .4), 'gold': lambda: flat('Aranyozás', '#d9a53a', .28, .95, .1), 'brass': lambda: flat('Sárgaréz', '#b18a45', .3, .9),
 'iron': lambda: flat('Fekete vas', '#1d1e1e', .45, .6, .2), 'zinc': lambda: flat('Horganylemez', '#8d9294', .42, .75, .3), 'louvre': lambda: flat('Zsalu', '#6b3429', .6, 0, .3), 'door': lambda: flat('Tölgy kapu', '#3b2318', .42, 0, .35, coat=.25), 'frame': lambda: flat('Sötét ablakkeret', '#2b2f30', .5), 'terra': lambda: flat('Terrakotta', '#a65a3a', .8, bump=.2), 'bark': lambda: flat('Törzs', '#5a4a3a', .95, bump=1),
 'glass': lambda: M.glass('Ablaküveg'), 'room': M.room, 'roomLit': lambda: flat('Kivilágított belső tér', '#2a251e', 1), 'curtain': M.curtain, 'lamp': lambda: flat('Lámpaüveg', '#efe9d6', .25), 'dial': lambda: dial(True), 'dialW': lambda: dial(False),
 'ringPave': lambda: paving('Szökőkút körüli burkolat', AX, ('#c3bdae', '#b8b2a3'), ('#c3bdae', '#b8b2a3'), (4, .01), (.2, .2)), 'slate': lambda: flat('Pala tetőfedés', '#4b5058', .55, .1, .35), 'sheetL': lambda: flat('Világos tetőlemez', '#a59d8c', .6, .2, .4), 'tentW': lambda: flat('Fehér sátorponyva', '#efece3', .9, 0, .12, .3), 'shopRed': lambda: flat('Piros cégtábla', '#b5302c', .45, 0, .15), 'ashlarL': lambda: masonry('Világos kőburkolat', '#cdc2ac', '#c3b7a0', '#a89d88', 1.2, .6, .006),
 'square': lambda: paving('Térkő', AX, ('#cfbf9c', '#c2b18e'), ('#a9acaa', '#9da2a2'), (4.8, 1.2)), 'tram': lambda: paving('Villamospálya burkolat', AX, ('#d2ba8a', '#c6ad7d'), ('#c0b08f', '#b6a686'), (6, .35), (1.2, .6), 0), 'platform': lambda: paving('Peron', AX, ('#d3cab4', '#c8bfa9'), ('#ded8c8', '#d5cebd'), (3, .3), (.4, .2)),
 'land': lambda: land(), 'walk': lambda: pbr('Járda', 'concrete_pavement_02', 2.4, '#d6c298', .7), 'yard': lambda: pbr('Udvar', 'concrete_pavement_02', 3, '#a9a294', .6), 'foot': lambda: pbr('Sétány', 'concrete_pavement_02', 2, '#cdbd9a', .7), 'cycle': lambda: pbr('Kerékpárút', 'worn_asphalt', 3, '#a8685a', .6), 'lane': lambda: pbr('Szervizút', 'asphalt_02', 3.4, '#b5b1a8', .8), 'road': lambda: pbr('Aszfalt', 'asphalt_02', 3.4, None, .9), 'soil': lambda: pbr('Föld', 'brown_mud_leaves_01', 1.8, '#a89a86', 1), 'grass': lambda: pbr('Gyep alap', 'leafy_grass', 2, '#93a862', 1),
 'curb': lambda: plaster('Szegélykő', '#a9a59b', .4, .015, 'grey_plaster_03', 1.6, .85, .5), 'paint': lambda: flat('Útburkolati jel', '#dedcd2', .7, 0, .5), 'rail': lambda: flat('Sín', '#8f8a84', .25, .95, .5), 'groove': lambda: flat('Sínhorony', '#15130f', .9), 'castiron': lambda: flat('Öntöttvas fedlap', '#4a4643', .5, .7, .4, 1),
 'marble': lambda: plaster('Mészkő', '#d5cfc1', .4, .02, 'white_plaster_02', 2, .55, .3), 'whiteStone': lambda: plaster('Fehér kő', '#dfdace', .35, .02, 'white_plaster_02', 2, .6, .3), 'bronze': lambda: bronze(), 'crazy': lambda: crazy(), 'mosaic': lambda: mosaic(), 'water': lambda: water('Víz', '#8fc7cf'), 'foam': lambda: flat('Vízsugár', '#eef6f8', .15, 0, 0), 'pglass': lambda: glass2(),
 'lampiron': lambda: flat('Kékesszürke öntöttvas', '#56646b', .42, .35, .3, bev=.004), 'greenPaint': lambda: flat('Sötétzöld festék', '#1f3d2e', .38, .1, .2), 'wood': lambda: wood(), 'cloth': lambda: flat('Ponyva', '#cfc5b0', .95, 0, .2, .3), 'clothG': lambda: flat('Zöld ponyva', '#1e5b45', .9, 0, .25, .3), 'black': lambda: flat('Fekete', '#141414', .5),
 'roof0': lambda: rooftile('Cserép vörös', 'clay_roof_tiles_02', '#e2b7a4'), 'roof1': lambda: rooftile('Cserép szürke', 'grey_roof_tiles_02', '#c2bcb6'), 'roof2': lambda: pbr('Lapostető', 'asphalt_02', 5, '#b2aea6', .5), 'roof3': lambda: rooftile('Cserép barnásvörös', 'clay_roof_tiles_02', '#a77468'), 'chimney': lambda: masonry('Kéménytégla', '#9a5238', '#7e4430', '#a59a8a', .26, .075, .008),
 'brickY': lambda: masonry('Klinker barnássárga', '#a68d5e', '#927a50', '#8a7c62', .25, .07, .007), 'brickO': lambda: masonry('Klinker sárgarózsaszín', '#dda872', '#d29c66', '#e2cba6', .28, .08, .007), 'ashlarG': lambda: masonry('Szürke kváder', '#a29b8e', '#8f887b', '#6d675c', 1.05, .42, .01), 'ashlarB': lambda: masonry('Barnásszürke kváder', '#9d9386', '#857b6e', '#6b6358', .8, .38, .01), 'brickR': lambda: masonry('Vörös tégla', '#8d3f2c', '#7c3625', '#a39483', .26, .075, .008), 'brickP': lambda: masonry('Barnáslila klinker', '#7d6660', '#6f5a55', '#8d7f78', .25, .07, .006), 'concrete': lambda: plaster('Mosott beton', '#bdbab0', .5, .01, 'grey_plaster_03', 2.4, .9, .5), 'timber': lambda: flat('Barnavörös faburkolat', '#4b2a22', .6, 0, .3), 'soffit': lambda: flat('Eresz', '#7b6a58', .8),
 **{f'leaf{i}': (lambda f=f, t=t: M.leaf('Lomb ' + str(t), os.path.join(GEN, f), t)) for i, (f, t) in enumerate((('leaf_ash.png', '#7f9160'), ('leaf_oak.png', '#84955f'), ('leaf_oak.png', '#a9b684')))},
 **{f'bark{i}': (lambda f=f: M.picture('Kéreg ' + f, os.path.join(GEN, 'bark_' + f + '.png'), .95)) for i, f in enumerate(('ash', 'aspen', 'oak'))},
 'blade': lambda: foliage('Fűszál', '#4d6b22', '#8fa648'), 'ivy': lambda: foliage('Talajtakaró', '#38571f', '#6d8f3a'), 'fl0': lambda: foliage('Virág piros', '#b32634', '#e04a5c'), 'fl1': lambda: foliage('Virág fehér', '#e9e4dd', '#ffffff'), 'fl2': lambda: foliage('Virág sárga', '#dd9f22', '#f2c23a'),
 'tw': lambda: flat('Villamos fehér', '#eceeed', .18, 0, .1, coat=.7), 'tb': lambda: flat('Villamos kék', '#0a5cc4', .18, 0, .1, coat=.7), 'ty': lambda: flat('Villamos sárga', '#f09000', .2, 0, .1, coat=.6), 'rubber': lambda: flat('Gumi', '#101112', .75), 'seat': lambda: flat('Ülés', '#254b7d', .7), 'led': lambda: flat('Lámpa', '#fff3cf', .1), 'amber': lambda: flat('Kijelző', '#ffb03a', .3),
 'hedgeL': lambda: foliage('Sövénylevél világos', '#5d8030', '#8fb04a'), 'hedge': lambda: foliage('Sövénylevél', '#3a5a20', '#6c9036'), 'hedgeCore': lambda: flat('Sövény belső', '#1c2a10', 1),
}
def material(k):
    if k not in cache:
        if k in DEF: cache[k] = DEF[k]()
        elif k.startswith('pl:'): cache[k] = plaster('Vakolat ' + k[3:], k[3:10], .4 if len(k) == 10 else float(k[11:]))
        elif k.startswith('c:'): cache[k] = flat('Festék ' + k[2:], k[2:9], .55)
        elif k.startswith('m:'): cache[k] = flat('Fém ' + k[2:], k[2:9], .4, .7)
        elif k.startswith('img:'): cache[k] = picture(k[4:], os.path.join(GEN, k[4:]), .5, alpha=k.endswith('_a.png'))
        else: raise KeyError(k)
    return cache[k]
