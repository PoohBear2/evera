"""Renders the 3D artwork for the website: the hero, the numerals, the little objects and the cloudscape.

Needs Blender's Python package (pip install bpy==5.3.1 pillow, Python 3.13), then, from the project folder:
  python store/make_art.py OUT_FOLDER [scene ...] [--draft]
The large pictures land in OUT_FOLDER; without --draft, web-sized copies also go to site/img.
Scenes: hero n4 n6 n21 mic moon heart journal frame lock clouds
"""
import math
import pathlib
import random
import sys
import time
import warnings

warnings.filterwarnings('ignore', category=DeprecationWarning)
import bpy
import bmesh  # only exists once bpy is loaded
from mathutils import Vector

ROOT = pathlib.Path(__file__).resolve().parent.parent
BOLD = ROOT / 'node_modules/@expo-google-fonts/figtree/800ExtraBold/Figtree_800ExtraBold.ttf'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT, WANT, DRAFT = pathlib.Path(args[0]).resolve(), args[1:], '--draft' in sys.argv


def rgb(h, a=1.0):
    """Hex to the linear light Blender works in."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], a)


CREAM, ROSE, BLUSH, PLUM, NIGHT = '#FFF6EC', '#E9A9BC', '#F7D3D2', '#6B3A63', '#24102B'
PEACH, LILAC, SKY, GOLD = '#F6BE9B', '#C9B4EE', '#A9DCEB', '#F3C98B'


# ---------- scene ----------
def fresh(w, h, samples, world='#FFE9E4', strength=0.55, clear=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'
    s.cycles.samples = 24 if DRAFT else samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 8
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 34 if DRAFT else 100
    s.render.film_transparent = clear
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = rgb(world), strength
    return s


def camera(at, look, lens=70, fstop=None):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.collection.objects.link(cam)
    cam.location = at
    cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    if fstop:
        cam.data.dof.use_dof, cam.data.dof.aperture_fstop = True, fstop
        cam.data.dof.focus_distance = (Vector(look) - Vector(at)).length
    bpy.context.scene.camera = cam


def light(at, look, size, power, color='#FFFFFF', shape='DISK', size_y=None):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.color, l.size, l.shape = power, rgb(color)[:3], size, shape
    if size_y:
        l.shape, l.size_y = 'RECTANGLE', size_y
    o = bpy.data.objects.new('l', l)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    if at[1] > 3:
        o.visible_glossy = False  # lights from behind should warm the edges, not mirror as hard white crescents
    return o


def render(name):
    s, began = bpy.context.scene, time.time()
    s.render.filepath = str(OUT / f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name, round(time.time() - began), 's', flush=True)


# ---------- materials ----------
def mat(color, rough=0.5, metal=0.0, coat=0.0, sheen=0.0, sss=0.0, trans=0.0, glow=0.0, ior=1.45):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    i = b.inputs
    i['Base Color'].default_value = rgb(color)
    i['Roughness'].default_value, i['Metallic'].default_value, i['IOR'].default_value = rough, metal, ior
    i['Coat Weight'].default_value, i['Coat Roughness'].default_value = coat, 0.08
    i['Sheen Weight'].default_value, i['Sheen Roughness'].default_value = sheen, 0.45
    i['Subsurface Weight'].default_value = sss
    i['Subsurface Radius'].default_value, i['Subsurface Scale'].default_value = (1.0, 0.55, 0.5), 0.25
    i['Transmission Weight'].default_value = trans
    if glow:
        i['Emission Color'].default_value, i['Emission Strength'].default_value = rgb(color), glow
    return m


def tint(m, stops, axis='Z', facing=False):
    """Runs a gradient through a material: along the object, or by how much each point turns away (mother of pearl)."""
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    ramp = t.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'EASE'
    e = ramp.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for el, (pos, col) in zip(e, stops):
        el.position, el.color = pos, rgb(col)
    if facing:
        g = t.nodes.new('ShaderNodeTexCoord')
        n = t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 0.62, 0.0, 0.35
        t.links.new(g.outputs['Normal'], n.inputs['Vector'])
        stretch = t.nodes.new('ShaderNodeMapRange')
        stretch.inputs['From Min'].default_value, stretch.inputs['From Max'].default_value = 0.3, 0.7
        t.links.new(n.outputs[0], stretch.inputs['Value'])
        t.links.new(stretch.outputs[0], ramp.inputs[0])
    else:
        g = t.nodes.new('ShaderNodeTexCoord')
        sep = t.nodes.new('ShaderNodeSeparateXYZ')
        t.links.new(g.outputs['Generated'], sep.inputs[0])
        t.links.new(sep.outputs[axis], ramp.inputs[0])
    t.links.new(ramp.outputs[0], b.inputs['Base Color'])
    return m


def pearl(glow=0.0):
    m = mat(CREAM, rough=0.16, coat=1.0, sss=0.25)
    tint(m, [(0.0, '#BFE6EF'), (0.3, '#EDE2FB'), (0.52, CREAM), (0.76, '#FBCFDF'), (1.0, '#D6C4F2')], facing=True)
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Thin Film Thickness'].default_value = 330
    b.inputs['Thin Film IOR'].default_value = 1.38
    if glow:
        src = b.inputs['Base Color'].links[0].from_socket
        t.links.new(src, b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = glow
    return m


def cloud_mat(a='#FFFFFF', b='#FBE3E0'):
    return tint(mat(a, rough=0.85, sheen=0.6, sss=0.35), [(0.0, b), (0.65, a)])


# ---------- shapes ----------
def add(mesh, material, at=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    o = bpy.data.objects.new('o', mesh)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = at, [math.radians(r) for r in rot]
    if material:
        o.data.materials.append(material)
    if smooth and hasattr(o.data, 'polygons'):
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def ball(r, at, material, squash=(1, 1, 1)):
    me = bpy.data.meshes.new('ball')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=r)
    bm.to_mesh(me)
    bm.free()
    o = add(me, material, at)
    o.scale = squash
    return o


def tube(r1, r2, h, at, material, rot=(0, 0, 0), bevel=0.0):
    me = bpy.data.meshes.new('tube')
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=r1, radius2=r2, depth=h)
    bm.to_mesh(me)
    bm.free()
    o = add(me, material, at, rot)
    if bevel:
        soften(o, bevel)
    return o


def ring(major, minor, at, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=128, minor_segments=32, location=at, rotation=[math.radians(r) for r in rot])
    o = bpy.context.object
    o.data.materials.append(material)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def soften(o, width, segments=6):
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = width, segments, 'ANGLE', math.radians(40)
    b.harden_normals = False
    return o


def outline(w, h, r, n=14):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(pts, depth, material, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, uv=None):
    """An outline in x and z, given thickness towards the back (y)."""
    me = bpy.data.meshes.new('slab')
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in pts])
    if uv:
        lay = bm.loops.layers.uv.new('uv')
        for loop in face.loops:
            loop[lay].uv = (loop.vert.co.x / uv[0] + 0.5, loop.vert.co.z / uv[1] + 0.5)
    if depth:
        out = bmesh.ops.extrude_face_region(bm, geom=[face])
        bmesh.ops.translate(bm, verts=[v for v in out['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = add(me, material, at, rot, smooth=bool(bevel))
    if bevel:
        soften(o, bevel)
    return o


def puffy(pts, thick, material, at=(0, 0, 0), rot=(0, 0, 0), voxel=0.03, rounds=30):
    """An outline blown up like a cushion."""
    o = slab(pts, thick, material, at, rot)
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', voxel, True
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = 0.5, rounds
    return o


def cloud(at, size, seed, material, flat=0.62, n=9):
    """Puffs melted together, wider than tall."""
    rnd = random.Random(seed)
    me = bpy.data.meshes.new('cloud')
    bm = bmesh.new()
    for i in range(n):
        u = (i / (n - 1) - 0.5) * 2
        r = (1 - 0.55 * abs(u)) * rnd.uniform(0.44, 0.66)
        c = Vector((u * 1.35 + rnd.uniform(-.1, .1), rnd.uniform(-.3, .3), r * 0.42 + rnd.uniform(0, .18) * (1 - abs(u))))
        g = bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
        bmesh.ops.translate(bm, verts=g['verts'], vec=c)
    bm.to_mesh(me)
    bm.free()
    o = add(me, material, at)
    o.scale = (size, size, size * flat / 0.62)
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', 0.045, True
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = 0.5, 7
    return o


def cypress(at, h, material):
    me = bpy.data.meshes.new('c')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=48, radius=1)
    for v in bm.verts:
        t = (v.co.z + 1) / 2
        k = (math.sin(math.pi * t ** 0.62)) ** 0.8 if 0 < t < 1 else 0
        a = math.atan2(v.co.y, v.co.x)
        v.co.x, v.co.y, v.co.z = math.cos(a) * k * 0.15 * h, math.sin(a) * k * 0.15 * h, t * h
    bm.to_mesh(me)
    bm.free()
    return add(me, material, at)


def arch(at, w, h, material, thick=0.16, deep=0.4, rot=(0, 0, 0)):
    """A doorway with a round top, open in the middle."""
    def path(w, h):
        r = w / 2
        return [(-r, 0)] + [(-r * math.cos(math.radians(a)), h - r + r * math.sin(math.radians(a))) for a in range(0, 181, 4)] + [(r, 0)]
    outer, inner = path(w, h), path(w - 2 * thick, h - thick)
    pts = outer + inner[::-1]
    return slab(pts, deep, material, at, rot, bevel=0.035)


def phone(screen, at, rot, h=2.6):
    """The phone, with a real screen of the app on it."""
    w = h * 0.475
    r = w * 0.165
    hub = bpy.data.objects.new('phone', None)
    bpy.context.collection.objects.link(hub)
    frame = tint(mat('#8E5F86', rough=0.22, metal=1.0), [(0, '#7A4A72'), (0.5, '#D9A9BE'), (1, '#8E5F86')])
    body = slab(outline(w, h, r), w * 0.115, frame, bevel=w * 0.022)
    glass = slab(outline(w * 0.985, h - w * 0.015, r * 0.96), 0, mat('#0B050D', rough=0.08, coat=1.0), at=(0, -0.0015, 0))
    sw, sh = w * 0.93, (h - w * 0.07)
    m = bpy.data.materials.new('screen')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    img = t.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(str(screen))
    em, gl, mix, out = (t.nodes.new(f'ShaderNode{k}') for k in ('Emission', 'BsdfGlossy', 'MixShader', 'OutputMaterial'))
    gl.inputs['Roughness'].default_value = 0.12
    mix.inputs[0].default_value = 0.035
    t.links.new(img.outputs[0], em.inputs[0])
    t.links.new(em.outputs[0], mix.inputs[1])
    t.links.new(gl.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])
    lit = slab(outline(sw, sh, r * 0.84), 0, m, at=(0, -0.003, 0), uv=(sw, sh))
    keys = [slab(outline(w * 0.03, h * k, w * 0.012), w * 0.045, frame, at=(x, w * 0.035, z), bevel=0.004)
            for x, z, k in ((w * 0.505, h * 0.16, 0.12), (-w * 0.505, h * 0.2, 0.07), (-w * 0.505, h * 0.1, 0.07), (-w * 0.505, h * 0.29, 0.035))]
    for o in (body, glass, lit, *keys):
        o.parent = hub
    hub.location, hub.rotation_euler = at, [math.radians(a) for a in rot]
    return hub


def number(text, material, size=2.2, deep=0.3, at=(0, 0, 0), rot=(0, 0, 0)):
    """Figures blown up like foil balloons."""
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.font = text, bpy.data.fonts.load(str(BOLD))
    c.size, c.extrude, c.resolution_u, c.align_x, c.space_character = size, deep, 24, 'CENTER', 1.02
    o = bpy.data.objects.new('t', c)
    bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.materials.clear()
    n = add(me, material, at, (90 + rot[0], rot[1], rot[2]))
    r = n.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', 0.022, True
    m = n.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.5, 60
    return n


# ---------- pictures ----------
def hero():
    fresh(2400, 1500, 200, world='#FFE8E4', strength=0.62)
    white, pink = cloud_mat(), cloud_mat('#FFEFEC', '#F3BCC8')
    phone(OUT / 'screen.png', (0, -0.62, 1.5), (4, 0, -8), h=3.05)
    ball(0.95, (1.72, 1.5, 2.5), pearl(0.14))
    stone = tint(mat(CREAM, rough=0.6, sss=0.15), [(0, '#F2C2BE'), (0.8, CREAM)])
    arch((-1.75, 0.75, 0.42), 1.15, 2.0, stone, thick=0.17, deep=0.42, rot=(0, 0, 14))
    for i in range(3):
        slab(outline(1.42 + i * 0.22, 0.13, 0.05), 0.6 + i * 0.2, stone, at=(-1.72, 0.55 - i * 0.16, 0.38 - i * 0.12), rot=(0, 0, 14), bevel=0.025)
    leaf = tint(mat(PLUM, rough=0.7, sheen=0.5), [(0, '#4A2447'), (1, '#9A5E86')])
    for x, y, h in ((-2.72, 1.05, 1.55), (-2.42, 1.35, 1.2), (2.55, 1.0, 1.25), (2.8, 1.35, 0.95)):
        cypress((x, y, 0.2), h, leaf)
    for x, y, z, k, seed, m in (
        (0, 0.35, -0.12, 0.98, 3, white), (-1.35, -0.75, -0.2, 0.72, 5, white), (1.4, -0.65, -0.2, 0.8, 8, white),
        (-2.6, 0.35, -0.16, 0.86, 13, pink), (2.6, 0.45, -0.16, 0.9, 21, pink), (0.12, -1.35, -0.3, 0.66, 34, white), (-0.95, -1.6, -0.46, 0.42, 41, pink), (1.2, -1.6, -0.46, 0.42, 17, pink),
        (2.65, 1.3, 2.05, 0.34, 4, white), (-2.75, 1.2, 2.75, 0.3, 9, white)):
        cloud((x, y, z), k, seed, m)
    for x, y, z, r in ((-1.02, 0.2, 2.95, 0.085), (0.98, -0.5, 0.95, 0.1), (-2.95, 0, 1.75, 0.06), (2.62, -0.1, 1.35, 0.07), (0.72, 1.0, 3.42, 0.06)):
        ball(r, (x, y, z), pearl(0.15))
    light((-3.5, -5, 6), (0, 0, 1.2), 3, 330, '#FFF1E2')
    light((5, -2.5, 3.5), (0, 0, 1.4), 3, 110, '#FFB4C6')
    light((0.5, 5, 4.5), (0, 0, 1.6), 4, 230, '#DCC6FF')
    camera((0, -11.2, 2.35), (0, 0, 1.52), 66)
    render('hero')


def numeral(text, name, hue, moon, size=3.7, lean=-10):
    fresh(1200, 1200, 220, world='#3A1740', strength=0.55, clear=False)
    slab([(-14, -14), (14, -14), (14, 14), (-14, 14)], 0, mat('#1A0A20', rough=0.1, coat=1.0), rot=(-90, 0, 0))
    wall = tint(mat(NIGHT, rough=1.0, glow=0.0), [(0, '#A24E7C'), (0.16, '#6A2F62'), (0.5, NIGHT)])
    slab([(-14, 0), (14, 0), (14, 12), (-14, 12)], 0, wall, at=(0, 6, 0))
    ball(moon[2], (moon[0], 2.4, moon[1]), pearl(0.42))
    m = tint(mat(CREAM, rough=0.12, metal=0.12, coat=1.0, sss=0.15), hue, axis='Y')
    number(text, m, size=size, at=(0, 0.1, 0.06), rot=(0, 0, lean))
    for x, y, r in ((-1.75, -0.6, 0.15), (1.85, -0.75, 0.1), (-1.3, -1.2, 0.07)):
        ball(r, (x, y, r), pearl(0.2))
    light((-3.5, -3.5, 4.5), (0, 0, 1.2), 1.2, 230, '#FFEBD8', size_y=3.5)
    light((3.8, -2.2, 2.4), (0, 0, 1.2), 0.8, 150, '#FF8FB4', size_y=4)
    light((-1.5, 2.9, 4.2), (0, 0, 1.2), 3, 200, '#BFA3FF')
    light((0, -5, 0.6), (0, 0, 1.0), 5, 40, '#FFD2DA', size_y=0.7)
    light((-1, -7, 5), (0, 0, 1.6), 3, 170, '#FFEFE6')
    camera((0, -9.4, 1.9), (0, 0, 0.98), 72)
    render(name)


def studio():
    fresh(720, 720, 160, world='#FFE8E6', strength=0.62)
    light((-3, -4, 5), (0, 0, 0), 2.5, 170, '#FFF3E6')
    light((4, -1.5, 2), (0, 0, 0), 2.5, 60, '#FFB4C6')
    light((0, 4, 3.5), (0, 0, 0), 3, 130, '#DCC6FF')
    camera((0, -7.4, 1.5), (0, 0, 0), 85)


def turn(objs, rot):
    hub = bpy.data.objects.new('hub', None)
    bpy.context.collection.objects.link(hub)
    for o in objs:
        o.parent = hub
    hub.rotation_euler = [math.radians(a) for a in rot]


def rosy():
    return tint(mat(ROSE, rough=0.25, coat=1.0, sss=0.2), [(0, '#C7587F'), (0.55, '#EE9DB5'), (1, '#FAD0D2')])


def mic():
    studio()
    grille = tint(mat(CREAM, rough=0.3, coat=0.7), [(0, '#EBA6BB'), (1, CREAM)])
    dark = mat('#6B3A63', rough=0.28, coat=1.0)
    gold = mat(GOLD, rough=0.2, metal=1.0)
    parts = [ball(0.52, (0, 0, 0.72), grille, (1, 1, 1)), tube(0.52, 0.52, 0.5, (0, 0, 0.47), grille), ball(0.52, (0, 0, 0.22), dark)]
    parts += [ring(0.525, 0.035, (0, 0, z), gold) for z in (0.22,)]
    me = bpy.data.meshes.new('net')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=26, v_segments=16, radius=0.525)
    for v in bm.verts:
        v.co.z = v.co.z + 0.72 if v.co.z > -0.01 else 0.72 + v.co.z / 0.525 * 0.5
        if v.co.z < 0.71:
            k = 0.525 / max(1e-6, math.hypot(v.co.x, v.co.y))
            v.co.x, v.co.y = v.co.x * k, v.co.y * k
    bm.to_mesh(me)
    bm.free()
    net = add(me, mat('#E493AC', rough=0.3, coat=0.6))
    w = net.modifiers.new('w', 'WIREFRAME')
    w.thickness, w.use_even_offset = 0.028, False
    parts.append(net)
    c = bpy.data.curves.new('u', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', 0.055, 8
    s = c.splines.new('POLY')
    pts = [(-0.74, 0.5)] + [(-0.74 * math.cos(math.radians(a)), 0.2 - 0.74 * math.sin(math.radians(a))) for a in range(0, 181, 5)] + [(0.74, 0.5)]
    s.points.add(len(pts) - 1)
    for p, (x, z) in zip(s.points, pts):
        p.co = (x, 0, z, 1)
    u = bpy.data.objects.new('u', c)
    bpy.context.collection.objects.link(u)
    c.materials.append(gold)
    parts += [u, ball(0.055, (-0.74, 0, 0.5), gold), ball(0.055, (0.74, 0, 0.5), gold), tube(0.055, 0.055, 0.42, (0, 0, -0.74), gold), tube(0.42, 0.36, 0.13, (0, 0, -0.98), dark, bevel=0.045)]
    turn(parts, (0, 14, 0))
    render('mic')


def moon():
    studio()
    gold = tint(mat(GOLD, rough=0.22, coat=1.0, sss=0.2), [(0, '#EE9F7C'), (0.6, '#F8CF94'), (1, '#FFF0CF')])
    tip, cx = math.radians(42), 0.42
    tx, tz = 0.98 * math.cos(tip), 0.98 * math.sin(tip)
    ri, ta = math.hypot(tx - cx, tz), math.atan2(tz, tx - cx)
    out = [(0.98 * math.cos(tip + (2 * math.pi - 2 * tip) * k / 70), 0.98 * math.sin(tip + (2 * math.pi - 2 * tip) * k / 70)) for k in range(71)]
    inn = [(cx + ri * math.cos(-ta - (2 * math.pi - 2 * ta) * k / 60), ri * math.sin(-ta - (2 * math.pi - 2 * ta) * k / 60)) for k in range(1, 60)]
    m = puffy(out + inn, 0.5, gold, at=(0.02, -0.25, 0.22), rot=(0, -20, 0), voxel=0.028, rounds=26)
    c = cloud((0.28, -0.55, -0.92), 0.66, 8, cloud_mat())
    b = cloud((-0.72, 0.3, -0.78), 0.4, 5, cloud_mat('#FFF1EE', '#F3BCC8'))
    turn([m, c, b, ball(0.1, (0.72, -0.2, 0.72), pearl(0.1)), ball(0.06, (0.42, -0.2, 1.02), pearl(0.1))], (0, 0, 0))
    render('moon')


def plump_heart(k, material, at=(0, 0, 0), rot=(0, 0, 0)):
    """The classic heart-shaped surface, found by walking out from the middle in every direction."""
    me = bpy.data.meshes.new('h')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=120, radius=1)
    for v in bm.verts:
        d = v.co.normalized()
        lo, hi = 0.2, 1.8
        for _ in range(30):
            r = (lo + hi) / 2
            x, y, z = d.x * r, d.y * r, d.z * r
            lo, hi = (r, hi) if (x * x + 2.25 * y * y + z * z - 1) ** 3 - x * x * z ** 3 - 0.1125 * y * y * z ** 3 < 0 else (lo, r)
        v.co = d * lo * k
    bm.to_mesh(me)
    bm.free()
    o = add(me, material, at, rot)
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.5, 6
    return o


def heart():
    studio()
    a = plump_heart(0.92, rosy(), at=(-0.12, 0, -0.12), rot=(0, -10, 0))
    b = plump_heart(0.36, tint(mat(CREAM, rough=0.2, coat=1), [(0, '#F6C6C4'), (1, CREAM)]), at=(0.86, -0.5, 0.78), rot=(0, 16, 0))
    turn([a, b, ball(0.09, (-0.98, -0.3, -0.72), pearl(0.1))], (0, 0, -14))
    render('heart')


def journal():
    studio()
    cover = tint(mat(PLUM, rough=0.32, coat=0.8), [(0, '#55294F'), (1, '#8F527F')])
    w, h = 1.36, 1.84
    parts = [slab(outline(w, h, 0.11), 0.08, cover, at=(0, -0.2, 0), bevel=0.03), slab(outline(w, h, 0.11), 0.08, cover, at=(0, 0.16, 0), bevel=0.03),
             slab(outline(0.12, h, 0.05), 0.42, cover, at=(-w / 2 + 0.05, -0.19, 0), bevel=0.04),
             slab(outline(w - 0.12, h - 0.12, 0.06), 0.3, mat('#FFF8EE', rough=0.8), at=(0.02, -0.13, 0)),
             plump_heart(0.3, rosy(), at=(0.05, -0.2, 0.1)),
             slab([(-0.055, 0), (0.055, 0), (0.055, -0.5), (0, -0.43), (-0.055, -0.5)], 0.02, mat('#E58FA9', rough=0.5), at=(0.4, 0.0, -0.8))]
    parts += [slab(outline(w - 0.115, 0.008, 0.003), 0.302, mat('#E9D3CB', rough=0.9), at=(0.024, -0.131, -h / 2 + 0.06 + 0.0 + k * 0.0)) for k in range(1)]
    turn(parts, (6, -10, 26))
    render('journal')


def frame():
    studio()
    wood = tint(mat(CREAM, rough=0.4, coat=0.5), [(0, '#F1B9B9'), (1, CREAM)])
    w, h, t = 1.95, 1.62, 0.17
    o, i = outline(w, h, 0.16), outline(w - 2 * t, h - 2 * t, 0.07)
    ringed = bpy.data.meshes.new('f')
    bm = bmesh.new()
    a, b = [bm.verts.new((x, 0, z)) for x, z in o], [bm.verts.new((x, 0, z)) for x, z in i]
    n = len(a)
    faces = [bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])) for k in range(n)]
    e = bmesh.ops.extrude_face_region(bm, geom=faces)
    bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0.3, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ringed)
    bm.free()
    f = soften(add(ringed, wood, (0, -0.2, 0)), 0.03, 4)
    sky = slab(outline(w - 0.2, h - 0.2, 0.05), 0.04, tint(mat(PEACH, rough=0.9), [(0.1, '#FFE9D2'), (0.6, '#FBC0C0'), (1, '#D79BC0')]), at=(0, 0.06, 0))
    def hill(z0, amp, ph, color, y):
        pts = [(-0.83 + k * 0.0415, z0 + amp * math.sin(ph + k * 0.13)) for k in range(41)]
        return slab([(-0.83, -0.68)] + pts + [(0.83, -0.68)], 0.07, mat(color, rough=0.7), at=(0, y, 0), bevel=0.015)
    parts = [f, sky, ball(0.27, (0.22, -0.02, 0.18), pearl(0.15)), hill(-0.17, 0.13, 0.2, '#C97A98', -0.03), hill(-0.3, 0.12, 2.6, '#8D4F7E', -0.1), hill(-0.48, 0.07, 4.4, '#552A52', -0.16)]
    parts += [cypress((x, -0.12, z), k, mat('#3C1C3B', rough=0.7)) for x, z, k in ((-0.42, -0.34, 0.55), (-0.27, -0.36, 0.42))]
    turn(parts, (4, 0, -20))
    render('frame')


def lock():
    studio()
    gold = mat(GOLD, rough=0.18, metal=1.0)
    c = bpy.data.curves.new('s', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', 0.115, 10
    s = c.splines.new('POLY')
    pts = [(-0.46, -0.1)] + [(-0.46 * math.cos(math.radians(a)), 0.5 + 0.46 * math.sin(math.radians(a))) for a in range(0, 181, 5)] + [(0.46, -0.1)]
    s.points.add(len(pts) - 1)
    for p, (x, z) in zip(s.points, pts):
        p.co = (x, 0, z, 1)
    u = bpy.data.objects.new('s', c)
    bpy.context.collection.objects.link(u)
    c.materials.append(gold)
    body = slab(outline(1.62, 1.3, 0.34), 0.62, rosy(), at=(0, -0.31, -0.42), bevel=0.13)
    hole = [tube(0.15, 0.15, 0.05, (0, -0.32, -0.33), mat('#55294F', rough=0.3, coat=1), rot=(90, 0, 0), bevel=0.012),
            slab([(-0.055, 0), (0.055, 0), (0.09, -0.32), (-0.09, -0.32)], 0.05, mat('#55294F', rough=0.3, coat=1), at=(0, -0.345, -0.36), bevel=0.012)]
    turn([u, body, *hole], (4, 0, 24))
    render('lock')


def clouds():
    fresh(2400, 1100, 160, world='#FFE9E6', strength=0.6)
    rnd = random.Random(7)
    near, mid, far = cloud_mat('#FFFFFF', '#FFE9E6'), cloud_mat('#FFF6F3', '#F9D3D6'), cloud_mat('#FBE3EA', '#E9BFD6')
    ball(1.35, (3.0, 9, 3.45), pearl(0.12))
    for y, z, k, m in ((9.5, 0.5, 1.9, far), (7.2, 0.25, 1.75, far), (5.0, 0.0, 1.6, mid), (3.0, -0.2, 1.45, mid), (1.2, -0.42, 1.3, near), (-0.6, -0.62, 1.2, near), (-2.4, -0.85, 1.1, near), (-4.0, -1.1, 1.0, near)):
        span = 6.4 + (y + 4) * 0.5
        for i in range(8):
            x = -span + 2 * span * (i + rnd.uniform(-.2, .2)) / 7
            cloud((x, y + rnd.uniform(-.4, .4), z + rnd.uniform(-.1, .22)), k * rnd.uniform(0.85, 1.2), rnd.random(), m)
    light((-7, -6, 9), (0, 2, 0), 7, 780, '#FFF1E4')
    light((8, 10, 6), (0, 2, 0.5), 6, 620, '#FFB0C6')
    light((0, -9, 3), (0, 0, 0), 6, 70, '#EFE0FF')
    camera((0, -13, 2.1), (0, 2, 1.45), 48)
    render('clouds')


WEB = {'hero': (2200, 86), 'clouds': (2200, 82), 'n4': (900, 84), 'n6': (900, 84), 'n21': (900, 84)}


def publish(name):
    from PIL import Image
    width, quality = WEB.get(name, (480, 88))
    i = Image.open(OUT / f'{name}.png')
    i = i.resize((width, round(i.height * width / i.width)), Image.LANCZOS)
    (ROOT / 'site/img').mkdir(parents=True, exist_ok=True)
    i.save(ROOT / 'site/img' / f'{name}.webp', quality=quality, method=6)


def share():
    """The picture a message or post shows when someone sends the link."""
    from PIL import Image, ImageChops, ImageDraw, ImageFont
    fonts = ROOT / 'node_modules/@expo-google-fonts'
    w, h = 1200, 630
    i = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(i)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip((255, 252, 249), (250, 214, 219))))
    art = Image.open(OUT / 'hero.png').convert('RGBA')
    art = art.resize((1120, 700), Image.LANCZOS)
    fade = Image.new('L', art.size, 255)
    for x in range(150):
        fade.paste(round(255 * x / 150), (x, 0, x + 1, art.height))
    i.paste(art, (330, 20), ImageChops.multiply(art.getchannel('A'), fade))
    serif = str(fonts / 'newsreader/500Medium/Newsreader_500Medium.ttf')
    d.text((64, 60), 'Evera', font=ImageFont.truetype(serif, 96), fill=(42, 24, 41))
    d.text((70, 186), 'Remember\nyour future.', font=ImageFont.truetype(serif, 46), fill=(150, 74, 112), spacing=6)
    i.save(ROOT / 'site/img/share.jpg', quality=88, optimize=True)


def screen():
    """The Home screen from the App Store captures, with its status bar."""
    from PIL import Image
    sys.path.insert(0, str(ROOT / 'store'))
    sys.dont_write_bytecode = True
    import make_screenshots
    i = Image.open(ROOT / 'store/raw/iphone-home.png').convert('RGB')
    make_screenshots.cutout(i)
    i.save(OUT / 'screen.png')


WARM = [(0.0, '#C2618A'), (0.5, '#F4B7B8'), (1.0, '#FFF3E0')]
SCENES = {
    'hero': lambda: (screen(), hero()),
    'n4': lambda: numeral('4', 'n4', WARM, (1.15, 2.75, 0.85)),
    'n6': lambda: numeral('6', 'n6', [(0.0, '#8E6BC9'), (0.5, '#E3B7E6'), (1.0, '#FFF3E8')], (-1.2, 2.7, 0.85), lean=10),
    'n21': lambda: numeral('21', 'n21', [(0.0, '#D9785F'), (0.5, '#F7C59A'), (1.0, '#FFF6DF')], (0.35, 2.62, 0.95), size=3.2),
    'mic': mic, 'moon': moon, 'heart': heart, 'journal': journal, 'frame': frame, 'lock': lock, 'clouds': clouds,
}
OUT.mkdir(parents=True, exist_ok=True)
for key in WANT or SCENES:
    SCENES[key]()
    if not DRAFT:
        publish(key)
        if key == 'hero':
            share()
