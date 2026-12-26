# Renders the growth tree's parts from 3D models into one picture (atlas) plus a list of where each part sits.
# Units: 100 px of the tree's 400x360 drawing = 1 Blender unit. Run: blender --background --factory-startup --python art/tree.py -- public
import bpy, math, random, json, sys, os
import numpy as np
from mathutils import Vector, Matrix, Euler
OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1]); os.makedirs(OUT, exist_ok=True)
K = 2.5  # picture pixels per drawing pixel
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
BARK = mat("bark", "#5a4534", "#92765a", 7, .9, .85, stretch=(3, 3, .7))
POT = mat("pot", "#b5623f", "#cc7d55", 4, .25, .75)
SOIL = mat("soil", "#33251c", "#5a4433", 22, 1, 1)
LEAVES = [mat(f"leaf{i}", c, d, 14, .15, .5, .25) for i, (c, d) in enumerate([("#4d8a55", "#6aa565"), ("#5f9b5c", "#83b86e"), ("#3f7850", "#5b9862"), ("#74a95f", "#9ac878")])]
BUD = mat("bud", "#7fb35c", "#b4d982", 12, .1, .5, .3)
VEIN = mat("vein", "#a9cf8c", rough=.6)
PETAL = mat("petal", "#e58f62", "#f3b487", 6, .1, .55, .3); PALE = mat("pale", "#f2c4cd", "#fdeef0", 6, .1, .55, .3)
YOLK = mat("yolk", "#e7b03a", "#f6d56a", 30, .5, .7); STONE = mat("stone", "#cfc6b2", "#ece5d6", 6, .5, .9)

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
X, Z = lambda px: (px - 200) / 100, lambda py: (346 - py) / 100

# the trunk: where its middle is and how thick it is at t (0 at the soil, 1 at the top)
def trunk(t): return Vector((.05 * math.sin(t * 5.2) * (1 - t * .4), .02 * math.sin(t * 4), .50 + t * 1.92)), .095 * (1 - t) ** .8 + .016 + .09 * math.exp(-t * 24)
# ---- parts ----
def base():
    o = [lathe("pot", [(0, 0), (.36, 0), (.38, .02), (.47, .40), (.475, .41), (.54, .41), (.55, .425), (.555, .55), (.545, .565), (.50, .565), (.49, .55), (.485, .48)], POT)]
    rnd = random.Random(4); n = 26; V, F = [(0, 0, .56)], []
    for r in range(1, 9):
        for s in range(n): a = 2 * math.pi * s / n; q = .492 * r / 8; V.append((q * math.cos(a), q * math.sin(a), .56 - .05 * (r / 8) ** 2 + rnd.uniform(-.008, .012)))
    F += [(0, 1 + s, 1 + (s + 1) % n) for s in range(n)]
    F += [(1 + (r - 1) * n + s, 1 + r * n + s, 1 + r * n + (s + 1) % n, 1 + (r - 1) * n + (s + 1) % n) for r in range(1, 8) for s in range(n)]
    o.append(obj("soil", V, F, SOIL))
    pts, rad = [], []
    for i in range(46):
        p, q = trunk(i / 45); pts.append(p); rad.append(q)
    o.append(tube("trunk", pts, rad, BARK, 22, .09, 2))
    for k in range(5):  # roots showing at the soil
        a = k * 1.26 + .5; o.append(tube(f"root{k}", [Vector((.05 * math.sin(.1) + math.cos(a) * q * .3, math.sin(a) * q * .3, .60 - q * .075)) for q in [i / 9 for i in range(10)]], [.045 * (1 - i / 9) + .005 for i in range(10)], BARK, 10, .1, k))
    return o
def branch_at(k):  # the same places as branchAt() in growth.js
    f = (k * .618034 + .31) % 1; ang = (f - .5) * 150; wide = abs(ang) / 75; y0 = 150 + wide * 100 + ((k * 37) % 11) - 5; ln = (52 + wide * 66) * .86 ** (k // 10); s, c = math.sin(math.radians(ang)), math.cos(math.radians(ang))
    return (200, y0), (200 + s * ln * .5, y0 - ln * (.3 + .25 * c)), (200 + s * ln, y0 - c * ln)
def shoots(at, d, size, seed):  # fresh green buds at a tip: they come with the branch, they are not counted as leaves
    rnd = random.Random(seed); out = []
    for i in range(5):
        a = (i - 2) * .52 + rnd.uniform(-.12, .12); q = Vector((d.x * math.cos(a) - d.z * math.sin(a), rnd.uniform(-.35, .1), d.x * math.sin(a) + d.z * math.cos(a))).normalized(); L = size * (1 - abs(i - 2) * .13) * rnd.uniform(.85, 1.1)
        out.append(tube(f"bud{i}", [at + q * L * t / 9 + Vector((0, 0, .12 * L * (t / 9) ** 2)) for t in range(10)], [L * .19 * math.sin(math.pi * min(1, (t / 9) ** .8 * .96 + .04)) + .001 for t in range(10)], BUD, 10, 0, i))
    return out
def limb(k):
    a, b, c = branch_at(k); rnd = random.Random(k + 9); dy = rnd.uniform(-.14, .14); pts, rad = [], []; tp, tr = trunk((Z(a[1]) - .5) / 1.92); r0 = min(max(.022, .052 - k * .002), tr * .8)
    for i in range(26):
        t = i / 25; q = lambda n: (1 - t) ** 2 * a[n] + 2 * t * (1 - t) * b[n] + t * t * c[n]
        pts.append(Vector((X(q(0)) + tp.x * (1 - t) ** 2 + .012 * math.sin(t * 9 + k), dy * t, Z(q(1)) + .010 * math.sin(t * 7 + k * 2)))); rad.append(r0 * (1 - t) ** .8 + .008)
    o = [tube(f"limb{k}", pts, rad, BARK, 14, .1, k)]
    for j, at in enumerate((11, 17, 21)):
        d = (pts[at + 1] - pts[at]).normalized(); side = Vector((-d.z, 0, d.x)) * (1 if (j + k) % 2 else -1); tip = pts[at] + (d * .8 + side * .75) * (.20 - .04 * j)
        o.append(tube(f"tw{k}{j}", [pts[at].lerp(tip, t / 7) + Vector((0, 0, .02 * math.sin(t / 7 * 3.1))) for t in range(8)], [.013 * (1 - t / 7) + .004 for t in range(8)], BARK, 8, .05, j)); o += shoots(tip, (tip - pts[at]).normalized(), .085, k * 5 + j)
    o += shoots(pts[-1], (pts[-1] - pts[-3]).normalized(), .10, k * 5 + 4)
    return o
def leaf(v, u):  # v: which way it points and its green. u: 0 folded bud, 1 open
    n, m = 18, 8; V, F = [], []; fold = math.radians(82 * (1 - u) + 16); curl = 1.9 * (1 - u) + .55; L = .34 * (.22 + .78 * u); W = .115 * (.35 + .65 * u)
    for i in range(n + 1):
        t = i / n; wd = W * math.sin(math.pi * min(1, t ** .72)) ** .85 * (1 if t < 1 else 0); a = curl * t * t * .5
        for j in range(-m, m + 1):
            q = j / m; x = t * L * (1 - .12 * a); y = q * wd * math.cos(fold); z = abs(q) * wd * math.sin(fold) - L * a * t * .38 + .006 * math.sin(t * 26) * abs(q) * u
            V.append((x, y, z))
    c = 2 * m + 1; F = [(i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j) for i in range(n) for j in range(2 * m)]
    o = obj("leaf", V, F, LEAVES[v % 4]); mid = [Vector(V[i * c + m]) + Vector((0, 0, .004)) for i in range(n)]
    vein = tube("vein", [Vector((-.03, 0, .01))] + mid, [.007] + [.0065 * (1 - i / n) + .0015 for i in range(n)], VEIN, 6, 0)
    rnd = random.Random(v * 7 + 1); turn = 2 * math.pi * v / 8 + rnd.uniform(-.12, .12)  # on screen: anticlockwise from pointing right
    M = Matrix.Rotation(-turn, 4, "Y") @ Matrix.Rotation(math.radians(90 - 28 + rnd.uniform(-14, 14)), 4, "X") @ Matrix.Rotation(math.radians(rnd.uniform(-12, 12)), 4, "Y")
    o.matrix_world = M; vein.matrix_world = M; return [o, vein]
def flower(m, u, size):
    out, n, k = [], 12, 6; tilt = Matrix.Rotation(math.radians(66), 4, "X") @ Matrix.Rotation(math.radians(8), 4, "Y")
    for p in range(5):
        op = math.radians(84 - 66 * u + (p % 2) * 5); V = []; L = size * (.42 + .58 * u)
        for i in range(n + 1):
            t = i / n; wd = L * .50 * math.sin(math.pi * min(1, t ** 1.25 * .93 + .035)) ** .7
            for j in range(-k, k + 1):
                q = j / k; r = .10 * size + t * L * math.cos(op) + L * .10 * math.sin(t * 3) ; h = t * L * math.sin(op) - L * .16 * u * t * t + abs(q) ** 2 * wd * (.55 - .3 * u) - (.03 * L * (1 - abs(q)) if t > .92 else 0)
                V.append((r, q * wd, h))
        c = 2 * k + 1; o = obj("petal", V, [(i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j) for i in range(n) for j in range(2 * k)], m)
        o.matrix_world = tilt @ Matrix.Rotation(2 * math.pi * p / 5 + (1 - u) * .7, 4, "Z"); out.append(o)
    for i in range(22):
        a, r = i * 2.4, size * .035 * math.sqrt(i); bpy.ops.mesh.primitive_uv_sphere_add(radius=size * .055, segments=12, ring_count=8)
        o = bpy.context.object; o.data.materials.append(YOLK); o.matrix_world = tilt @ Matrix.Translation((r * math.cos(a), r * math.sin(a), size * (.10 + .10 * u - .02 * math.sqrt(i) * .5))); out.append(o)
    return out
def stone():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=.12); o = bpy.context.object; o.data.materials.append(STONE); o.scale = (1.05, .8, .62)
    for v in o.data.vertices: v.co *= 1 + .05 * math.sin(v.co.x * 31 + 1) * math.cos(v.co.y * 27) + .03 * math.sin(v.co.z * 40)
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); return [o]

def shot(objs, centre, wpx, hpx, tilt=9):
    aim(centre, max(wpx, hpx) / 100, tilt); sc.render.resolution_x, sc.render.resolution_y = round(wpx * K), round(hpx * K); sc.render.resolution_percentage = 100
    f = os.path.join(OUT, "_part.png"); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f, check_existing=False); W, H = im.size; a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)
    return a.reshape(H, W, 4)[::-1]
def crop(a, x0, y0):  # to what is drawn, with its place in the drawing
    ys, xs = np.where(a[..., 3] > .012); t, b, l, r = max(ys.min() - 1, 0), ys.max() + 2, max(xs.min() - 1, 0), xs.max() + 2
    c = a[t:b, l:r]; return c, [round(x0 + l / K, 2), round(y0 + t / K, 2), round(c.shape[1] / K, 2), round(c.shape[0] / K, 2)]
parts = {}
FULL = (0, 0, 1.66)
parts["base"] = [crop(shot(base(), FULL, 400, 360), 0, 0)]
parts["limb"] = [crop(shot(limb(k), FULL, 400, 360), 0, 0) for k in range(16)]
N = 12; U = [(i / (N - 1)) ** 1.15 for i in range(N)]
parts["leaf"] = [(shot(leaf(v, u), (0, 0, 0), 76, 76, 0), [-38, -38, 76, 76]) for v in range(8) for u in U]
parts["flower"] = [(shot(flower(PETAL, u, .17), (0, 0, 0), 44, 44, 0), [-22, -22, 44, 44]) for u in U]
parts["blossom"] = [(shot(flower(PALE, u, .095), (0, 0, 0), 26, 26, 0), [-13, -13, 26, 26]) for u in U]
parts["stone"] = [crop(shot(stone(), (0, 0, 0), 32, 24), -16, -12)]

# leaves: trim all the frames of one leaf to the same box, so opening never jumps
trimmed = []
for v in range(8):
    fr = [parts["leaf"][v * N + i][0] for i in range(N)]; al = np.max([f[..., 3] for f in fr], 0); ys, xs = np.where(al > .012); t, b, l, r = max(ys.min() - 1, 0), ys.max() + 2, max(xs.min() - 1, 0), xs.max() + 2
    trimmed += [(f[t:b, l:r], [round(-38 + l / K, 2), round(-38 + t / K, 2), round((r - l) / K, 2), round((b - t) / K, 2)]) for f in fr]
parts["leaf"] = trimmed
# pack: simple rows, tallest first; frames of one part side by side
W = 1400; strips = []
for k, v in parts.items():
    n = N if k in ("leaf", "flower", "blossom") else 1
    for i in range(0, len(v), n): strips.append((k, i // n, np.concatenate([c for c, _ in v[i:i + n]], 1), v[i][1], n))
strips.sort(key=lambda s: -s[2].shape[0]); x = y = rowh = 0; spots = []
for s in strips:
    h, w2 = s[2].shape[:2]
    if x + w2 > W: x, y, rowh = 0, y + rowh + 2, 0
    spots.append((x, y)); x += w2 + 2; rowh = max(rowh, h)
H = y + rowh; at = np.zeros((H, W, 4), np.float32); data = {}
for (k, i, im, box, n), (px, py) in zip(strips, spots):
    at[py:py + im.shape[0], px:px + im.shape[1]] = im; data.setdefault(k, {})[i] = [*box, px, py]
im = bpy.data.images.new("atlas", W, H, alpha=True); im.pixels.foreach_set(at[::-1].ravel()); im.update()
sc.render.image_settings.file_format = "WEBP"; sc.render.image_settings.quality = 82; im.save_render(os.path.join(OUT, "tree.webp"), scene=sc)
art = {"size": [W, H], "k": K, "frames": N, **{k: [v[i] for i in sorted(v)] for k, v in data.items()}}
open(os.path.join(OUT, "treeart.js"), "w", newline="\n").write("// Made by art/tree.py (Blender). Where each part of tree.webp is: [x, y, width, height] in the drawing, then its place in the picture.\nexport const ART = " + json.dumps(art, separators=(",", ":")) + ";\n")
os.remove(os.path.join(OUT, "_part.png"))
print("DONE", W, H, os.path.getsize(os.path.join(OUT, "tree.webp")))
