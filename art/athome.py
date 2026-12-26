# Renders one "Things at home" guide as a sheet of still pictures (5 across, 4 down, 640x480 each) that the page plays like a flick book.
# The steps in public/flows/things-at-home.js say which pictures belong to which step.
# Run: blender --background --factory-startup --python art/athome.py -- public/athome alarm      (or radiator, switch, stoptap)
# Add picture numbers to try just those, saved as loose PNG files: ... -- somewhere alarm 0 8 14
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
ARGS = sys.argv[sys.argv.index("--") + 1:]; NAME = ARGS[1]; TRY = [int(a) for a in ARGS[2:]]
COLS, ROWS, FW, FH = 5, 4, 640, 480; N = COLS * ROWS
sc.cycles.samples = 64

def ease(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def span(f, a, b): return ease((f - a) / (b - a))  # 0 before picture a, 1 from picture b on
def link(o): sc.collection.objects.link(o); return o
def group(name, *objs):
    g = link(bpy.data.objects.new(name, None))
    for o in objs: o.parent = g
    return g
def shiny(m, metal=0, coat=0, glow=0):
    p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    if glow: p.inputs["Emission Color"].default_value = p.inputs["Base Color"].default_value; p.inputs["Emission Strength"].default_value = glow
    return m
def box(name, lo, hi, m, r=.04):  # a box with soft edges, from one corner to the other
    c, s = [(a + b) / 2 for a, b in zip(lo, hi)], [(b - a) / 2 for a, b in zip(lo, hi)]
    V = [(x * s[0], y * s[1], z * s[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    o = obj(name, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False); o.location = c
    b = o.modifiers.new("soft", "BEVEL"); b.width = min(r, *(q * .95 for q in s)); b.segments = 5; b.harden_normals = True
    o.data.polygons.foreach_set("use_smooth", [True] * 6); return o
def words(text, size, m, at, turn=(math.radians(90), 0, 0)):
    c = bpy.data.curves.new("t", "FONT"); c.body = text; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = .004; c.offset = size * .018
    o = link(bpy.data.objects.new("t", c)); c.materials.append(m); o.location = at; o.rotation_euler = turn; return o
def ball(name, r, m, at, scale=(1, 1, 1)):
    n = 24; o = lathe(name, [(max(1e-4, r * math.sin(math.pi * i / n)), -r * math.cos(math.pi * i / n)) for i in range(n + 1)], m, 32); o.location = at; o.scale = scale; return o
def arrow(name, at, r, a0, a1, m, w=.055, plane=None):  # a thick bent arrow round a middle point, from angle a0 to a1 (degrees, on screen, 0 to the right)
    P = plane or (Vector((1, 0, 0)), Vector((0, 0, 1))); d = 1 if a1 > a0 else -1; at = Vector(at); q = lambda a, rr=r: at + P[0] * math.cos(math.radians(a)) * rr + P[1] * math.sin(math.radians(a)) * rr
    body = tube(name, [q(a0 + (a1 - a0) * i / 40) for i in range(41)], [w] * 41, m, 20, 0); end = q(a1); way = (P[1] * math.cos(math.radians(a1)) - P[0] * math.sin(math.radians(a1))) * d
    head = lathe(name + "h", [(1e-4, 0), (w * 2.5, 0), (w * 2.7, w * .25), (w * .3, w * 5), (1e-4, w * 5.15)], m, 32); head.rotation_mode = "QUATERNION"; head.rotation_quaternion = way.to_track_quat("Z", "Y"); head.location = end - way * .02
    return group(name + "g", body, head, ball(name + "e", w, m, q(a0)))

WALL = mat("wall", "#e9dfcd", "#efe7d8", 3, .04, .9); CEIL = mat("ceil", "#cfd8d4", "#d9e0db", 3, .03, .9); WHITE = shiny(mat("white", "#f6f4ef", rough=.32), coat=.25)
TRIM = shiny(mat("trim", "#fbf9f4", rough=.4), coat=.1); DARK = mat("dark", "#3a3d40", rough=.6); GREY = mat("grey", "#c9ccca", rough=.4); INK = mat("ink", "#33413d", rough=.6)
GREEN = shiny(mat("green", "#1f7a5c", rough=.45), coat=.2); ORANGE = shiny(mat("orange", "#e2711d", rough=.5), glow=.35); RED = shiny(mat("red", "#d23b2b", rough=.35), glow=.2)

def hand():  # a right hand seen from the back, one finger out. The fingertip is at (0, 0, 0) and it points up (+z)
    skin = mat("skin", "#9c6a4a", "#a87654", 4, .03, .55, .12); nail = shiny(mat("nail", "#d3a48c", rough=.3), coat=.3); knit = mat("knit", "#2f6f7a", "#3a7f8a", 18, .35, .9)
    V, F = [], []
    def blob(p, r):
        n, k = 10, 12; b = len(V)
        for i in range(n + 1):
            for s in range(k): V.append((p[0] + r * math.sin(math.pi * i / n) * math.cos(6.2832 * s / k), p[1] + r * math.sin(math.pi * i / n) * math.sin(6.2832 * s / k), p[2] + r * math.cos(math.pi * i / n)))
        F.extend((b + i * k + s, b + (i + 1) * k + s, b + (i + 1) * k + (s + 1) % k, b + i * k + (s + 1) % k) for i in range(n) for s in range(k))
    def bone(*j):  # joints: (x, y, z, thickness)
        for a, b in zip(j, j[1:]):
            for i in range(13): t = i / 12; q = [a[c] + (b[c] - a[c]) * t for c in range(4)]; blob(q[:3], q[3])
    bone((0, .01, -.10, .088), (0, -.015, -.40, .104), (.01, 0, -.88, .125))
    for x, z in ((.235, -.86), (.45, -.90), (.645, -1.0)): bone((x, .02, z, .125), (x, .30, z + .06, .112), (x, .40, z - .16, .105), (x, .24, z - .27, .095))
    for x, z in ((.01, -.88), (.235, -.86), (.45, -.90), (.645, -1.0)): bone((x, .03, z, .13), (.30 + (x - .3) * .55, .06, -1.72, .16))
    bone((.05, .12, -1.52, .17), (-.17, .24, -1.22, .135), (-.02, .40, -.98, .115), (.16, .46, -.92, .10))
    bone((.31, .06, -1.6, .24), (.31, .06, -2.3, .23))
    o = obj("hand", V, F, skin); m = o.modifiers.new("one", "REMESH"); m.mode = "VOXEL"; m.voxel_size = .022; m.use_smooth_shade = True
    m = o.modifiers.new("smooth", "SMOOTH"); m.factor = .5; m.iterations = 14
    n = ball("nail", 1, nail, (0, -.076, -.115), (.058, .022, .082))
    rib = [(.40 + .012 * math.cos(i * 1.6), -2.02 - i * .014) for i in range(26)] + [(.42, -2.42), (.50, -5.2)]
    sleeve = lathe("cuff", [(.30, -2.03), (.37, -2.0)] + rib, knit); sleeve.location = (.31, .06, 0); sleeve.scale = (1, .82, 1)
    return group("handg", o, n, sleeve)

def lights(power, tip=0):  # how bright next to the tree, and how many degrees the light is tipped by, so that a ceiling is lit from the room below
    for o in sc.collection.objects:
        if o.type == "LIGHT": o.data.energy *= power; o.rotation_euler.x += math.radians(tip)

# ---- the guides: each builds its things once and gives back what to move for picture f, then where to look ----
def alarm():
    lights(.62, 72); C = Vector((0, -.1, 0))
    box("ceiling", (-2.05, -1.45, 0), (2.05, 1.62, .16), CEIL, .07); box("wall", (-2.05, 1.5, -1.5), (2.05, 1.66, .1), WALL, .05)
    box("coving", (-2.0, 1.38, -.13), (2.0, 1.55, .02), TRIM, .06)
    paint = mat("door", "#6f9a94", rough=.6)  # the top of a door, so it is plain which way is up
    box("frame", (-1.78, 1.42, -1.56), (-.52, 1.52, -.44), TRIM, .03); box("door", (-1.63, 1.38, -1.57), (-.67, 1.47, -.59), paint, .015)
    for x in (-1.5, -1.09): box("panel", (x, 1.35, -1.58), (x + .29, 1.40, -.76), paint, .03)
    body = lathe("alarm", [(1e-4, -.40), (.55, -.40), (.70, -.375), (.80, -.32), (.86, -.24), (.88, -.15), (.88, -.10), (.94, -.085), (.95, -.02), (.95, 0)], WHITE, 96); body.location = C
    for i in range(30):  # the slots that let smoke in
        a = i * math.tau / 30; s = box("slot", (-.05, -.022, -.05), (.05, .022, .05), DARK, .012); s.location = C + Vector((math.cos(a) * .853, math.sin(a) * .853, -.205)); s.rotation_euler = (0, math.radians(18), a)
    ring = lathe("ring", [(.36, -.38), (.36, -.413), (.335, -.413), (.33, -.38)], GREY); ring.location = C
    button = lathe("button", [(1e-4, -.465), (.27, -.465), (.305, -.45), (.315, -.42), (.315, -.36)], GREEN); word = words("TEST", .155, WHITE, (0, .02, -.468), (math.pi, 0, 0)); word.rotation_euler = (math.pi, 0, 0)
    press = group("press", button, word)
    lamp = ball("lamp", .045, RED, C + Vector((-.52, -.12, -.40)))
    off = mat("off", "#7b3a33", rough=.4)
    up = Vector((0, -math.sin(math.radians(38)), math.cos(math.radians(38)))); mid = C + Vector((0, 0, -.25)); waves = []
    for k in range(3):
        g = []
        for side in (0, 180):
            r = 1.12 + k * .27; o = tube("wave", [mid + Vector((1, 0, 0)) * r * math.cos(math.radians(side + a)) + up * r * .9 * math.sin(math.radians(side + a)) + Vector((0, -.35, -.3)) for a in [-30 + 60 * i / 24 for i in range(25)]], [.044 * math.sin(math.pi * (i + 1.2) / 26.4) ** .4 for i in range(25)], ORANGE, 14, 0); o.visible_shadow = False; g.append(o)
        waves.append(g)
    H = hand(); way = Vector((-.20, .30, .93)).normalized(); H.rotation_mode = "QUATERNION"; H.rotation_quaternion = way.to_track_quat("Z", "Y") @ Matrix.Rotation(math.pi, 4, "Z").to_quaternion()
    def pose(f):
        near = span(f, 0, 5) - span(f, 15, 19); down = span(f, 5, 8) - span(f, 14, 16); on = 7.5 < f < 15.5
        press.location = C + Vector((0, 0, .05 * down)); H.location = C + Vector((.03, -.02, -.47 + .05 * down)) - way * (1 - near) * 4.2 - way * .16 * (near - down if near > down else 0)
        lamp.data.materials[0] = RED if on else off
        for k, g in enumerate(waves):
            for o in g: o.hide_render = not (on and (f - 8) % 4 >= k)
    return pose, (0, .22, -.62), 4.3, -38

pose, centre, width, tilt = {"alarm": alarm}[NAME]()
aim(centre, width, tilt); sc.render.resolution_x, sc.render.resolution_y = FW, FH
sheet = np.zeros((FH * ROWS, FW * COLS, 4), np.float32); part = os.path.join(OUT, f"_{NAME}.png")
for f in TRY or range(N):
    pose(f); sc.render.filepath = os.path.join(OUT, f"{NAME}-{f:02d}.png") if TRY else part; bpy.ops.render.render(write_still=True)
    if TRY: continue
    im = bpy.data.images.load(part, check_existing=False); a = np.empty(FW * FH * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    a = a.reshape(FH, FW, 4)[::-1].copy(); a[:4] = a[-4:] = 0  # a clear edge, so a neighbour never shows when the page shrinks the sheet
    y, x = f // COLS * FH, f % COLS * FW; sheet[y:y + FH, x:x + FW] = a
if not TRY:
    os.remove(part); im = bpy.data.images.new("sheet", FW * COLS, FH * ROWS, alpha=True); im.pixels.foreach_set(sheet[::-1].ravel()); im.update()
    sc.render.image_settings.file_format = "WEBP"; sc.render.image_settings.quality = 72; out = os.path.join(OUT, f"{NAME}.webp"); im.save_render(out, scene=sc); print("DONE", out, os.path.getsize(out))
