# Shared by the Blender scripts in this folder: the render set-up, the daylight, the camera, materials and simple shapes. Not run on its own.
import bpy, math, random, json, sys, os
import numpy as np
from mathutils import Vector, Matrix, Euler
OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1]); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "OPTIX"
bpy.context.preferences.addons["cycles"].preferences.get_devices()
for d in bpy.context.preferences.addons["cycles"].preferences.devices: d.use = d.type == "OPTIX"
sc.render.engine = "CYCLES"; sc.cycles.device = "GPU"; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.use_persistent_data = True
sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.88, 1.0, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
def sun(rot, power, col, ang):
    l = bpy.data.lights.new("s", "SUN"); l.energy = power; l.color = col; l.angle = ang
    o = bpy.data.objects.new("s", l); o.rotation_euler = rot; sc.collection.objects.link(o)
sun((math.radians(48), 0, math.radians(-38)), 3.4, (1, .93, .82), .25)   # warm light from the upper left, like a window
sun((math.radians(70), 0, math.radians(60)), .7, (.75, .86, 1), .6)

cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = "ORTHO"
def aim(centre, width, tilt=9):
    r = Euler((math.radians(90 - tilt), 0, 0)); cam.rotation_euler = r
    cam.location = Vector(centre) + r.to_matrix() @ Vector((0, 0, 12)); cam.data.ortho_scale = width

def lin(h): return tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i+2], 16) / 255 for i in (1, 3, 5)))
def mat(name, a, b=None, scale=9, bump=0, rough=.7, sss=0, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, L = m.node_tree.nodes, m.node_tree.links; p = n["Principled BSDF"]
    p.inputs["Roughness"].default_value = rough; p.inputs["Base Color"].default_value = (*lin(a), 1)
    if sss: p.inputs["Subsurface Weight"].default_value = sss; p.inputs["Subsurface Radius"].default_value = (.03, .06, .02)
    if b:
        tc, mp, nz, mx = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeValToRGB")
        mp.inputs["Scale"].default_value = stretch; nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 6
        mx.color_ramp.elements[0].position, mx.color_ramp.elements[1].position = .35, .68
        mx.color_ramp.elements[0].color, mx.color_ramp.elements[1].color = (*lin(a), 1), (*lin(b), 1)
        L.new(tc.outputs["Object"], mp.inputs[0]); L.new(mp.outputs[0], nz.inputs["Vector"]); L.new(nz.outputs[0], mx.inputs[0]); L.new(mx.outputs[0], p.inputs["Base Color"])
        if bump:
            bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .02
            L.new(nz.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], p.inputs["Normal"])
    return m
def obj(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o
def tube(name, pts, radii, m, seg=14, rough=.12, seed=0):
    rnd = random.Random(seed); V, F = [], []; ph = [rnd.random() * 6.28 for _ in range(4)]
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(Vector((0, 1, 0))).normalized(); b = t.cross(a)
        for s in range(seg):
            th = 2 * math.pi * s / seg; r = radii[i] * (1 + rough * math.sin(3 * th + ph[0] + i * .22) + rough * .6 * math.sin(5 * th + ph[1] - i * .35))
            V.append(p + a * math.cos(th) * r + b * math.sin(th) * r)
    for i in range(len(pts) - 1):
        for s in range(seg): n = (s + 1) % seg; F.append((i * seg + s, i * seg + n, (i + 1) * seg + n, (i + 1) * seg + s))
    F.append(tuple(range((len(pts) - 1) * seg, len(pts) * seg)))
    return obj(name, V, F, m)
def lathe(name, prof, m, seg=72):
    V = [(r * math.cos(2 * math.pi * s / seg), r * math.sin(2 * math.pi * s / seg), z) for r, z in prof for s in range(seg)]
    F = [(i * seg + s, i * seg + (s + 1) % seg, (i + 1) * seg + (s + 1) % seg, (i + 1) * seg + s) for i in range(len(prof) - 1) for s in range(seg)]
    return obj(name, V, F, m)
