# Renders one "Things at home" guide as a sheet of still pictures (5 across, 4 down, 640x480 each) that the page plays like a flick book.
# The steps in public/flows/things-at-home.js say which pictures belong to which step.
# Run: blender --background --factory-startup --python art/athome.py -- public/athome alarm      (or radiator, switch, stoptap)
# "door" is one still for the sign-in page (styles.css, wide screens only).
# Add picture numbers to try just those, saved as loose PNG files: ... -- somewhere alarm 0 8 14
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
ARGS = sys.argv[sys.argv.index("--") + 1:]; NAME = ARGS[1]; TRY = [int(a) for a in ARGS[2:]]
COLS, ROWS, FW, FH = (1, 1, 660, 860) if NAME == "door" else (5, 4, 640, 480); N = COLS * ROWS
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

def ring(at, r, m, w=.035):  # a ring round the thing to look at, facing the front
    o = tube("mark", [Vector(at) + Vector((math.cos(a * math.tau / 60), 0, math.sin(a * math.tau / 60))) * r for a in range(61)], [w] * 61, m, 14, 0); o.visible_shadow = False; return o
def show(g, on):
    for o in [g, *g.children]: o.hide_render = not on
def room(floor=True):
    box("wall", (-2.05, .3, 0), (2.05, .46, 3.02), WALL, .06)
    if floor: box("floor", (-2.05, -1.0, -.14), (2.05, .46, .02), mat("floor", "#a77c55", "#c0946a", 3, .1, .6, stretch=(.6, 6, 1)), .04); box("skirting", (-2.0, .2, 0), (2.0, .32, .3), TRIM, .04)

def radiator():
    lights(.72); room(); D = Vector((-1.25, -.28, 0)); BLUE = shiny(mat("blue", "#2f7fb8", rough=.5), glow=.3)
    panel = shiny(mat("panel", "#f3f1ec", rough=.35), coat=.25); bsdf = panel.node_tree.nodes["Principled BSDF"]; bsdf.inputs["Emission Color"].default_value = (*lin("#ff8a3c"), 1)
    for i in range(15): box("rib", (-.42 + i * .155, -.12, .62), (-.42 + i * .155 + .165, .08, 1.98), panel, .05)
    box("top", (-.44, -.10, 1.92), (1.93, .12, 2.04), panel, .04); box("low", (-.44, -.10, .56), (1.93, .10, .68), panel, .04)
    for i in range(22): box("slot", (-.33 + i * .1, -.05, 2.03), (-.33 + i * .1 + .05, .07, 2.05), GREY, .01)
    for x in (.0, 1.5): box("foot", (x, .05, .8), (x + .12, .32, 1.0), GREY, .02)
    CHROME = shiny(mat("chrome", "#d5d8da", rough=.18), metal=1)
    tube("pipe", [D + Vector((0, 0, z * .1)) for z in range(0, 8)], [.075] * 8, CHROME, 24, 0); lathe("collar", [(1e-4, .02), (.17, .02), (.17, .06), (.08, .10)], CHROME).location = D
    body = lathe("valve", [(.09, .56), (.15, .58), (.15, .70), (.19, .72), (.19, .84), (.23, .86), (.23, .92), (1e-4, .92)], CHROME); body.location = D
    tube("union", [D + Vector((x * .1, x * .022, .76)) for x in range(0, 10)], [.10] * 10, CHROME, 24, 0)
    seat = lathe("seat", [(1e-4, .90), (.36, .90), (.40, .93), (.40, 1.03), (1e-4, 1.03)], TRIM); seat.location = D
    mark = box("mark", (-.022, -.02, -.055), (.022, .02, .055), ORANGE, .01); mark.location = D + Vector((0, -.405, .975))
    head = [lathe("head", [(1e-4, 1.04), (.415, 1.04), (.425, 1.06), (.425, 1.40), (.40, 1.43), (.385, 1.46), (.37, 1.86), (.33, 1.94), (.22, 1.98), (1e-4, 1.985)], WHITE, 96)]
    for i in range(26): a = i * math.tau / 26; b = box("grip", (-.024, -.02, -.17), (.024, .02, .17), WHITE, .018); b.location = (math.cos(a) * .385, math.sin(a) * .385, 1.67); b.rotation_euler = (0, 0, a + math.pi / 2); head.append(b)
    for n in range(6):
        a = math.radians(-40 * n); head.append(words("012345"[n] if n else "0", .25, INK, (.424 * math.sin(a), -.424 * math.cos(a), 1.225), (math.radians(90), 0, a)))
    dial = group("dial", *head); dial.location = D
    look = ring(D + Vector((0, -.62, 1.4)), .74, ORANGE); flat = (Vector((1, 0, 0)), Vector((0, -1, 0)))
    more = arrow("more", D + Vector((0, 0, 2.2)), .50, 185, 62, ORANGE, .055, flat); less = arrow("less", D + Vector((0, 0, 2.2)), .50, -5, 118, BLUE, .055, flat)
    heat = []
    for i in range(4):
        x = -.05 + i * .53; o = tube("heat", [Vector((x + .07 * math.sin(k / 24 * math.tau * 1.1), -.02, k / 24 * .62)) for k in range(25)], [.040 * math.sin(math.pi * (k + 1) / 27) ** .5 for k in range(25)], ORANGE, 14, 0); o.visible_shadow = False; heat.append(o)
    def pose(f):
        v = 2 + span(f, 4, 9) - span(f, 15, 19); dial.rotation_euler.z = math.radians(40 * v)
        show(look, f < 4); show(more, 4 <= f < 10); show(less, f >= 15); warm = span(f, 9, 14) - span(f, 15, 19); bsdf.inputs["Emission Strength"].default_value = .28 * warm
        for i, o in enumerate(heat): up = min(1, max(0, warm * 1.5 - i % 2 * .3)); o.hide_render = up < .05; o.scale.z = max(.01, up); o.location.z = 2.14 + .05 * math.sin(f * 1.3 + i)
    return pose, (0, -.2, 1.42), 4.3, 14

def switch():
    lights(.72); box("wall", (-2.05, .3, 0), (2.05, .46, 3.02), WALL, .06); case = shiny(mat("case", "#eceeec", rough=.4), coat=.15); black = mat("lever", "#2f3437", rough=.4); glow = shiny(mat("bulb", "#fff0c4", rough=.3), glow=1); glow_s = glow.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    box("case", (-1.92, -.12, .62), (.88, .34, 2.3), case, .09); box("deep", (-1.72, -.14, .98), (.68, -.10, 1.82), mat("deep", "#aeb6b4", rough=.7), .02)
    flap = box("flap", (-1.2, -.02, 0), (1.2, .02, .52), mat("flap", "#7d8f93", rough=.25), .02); flap.location = (-.52, -.20, 2.10); flap.rotation_euler.x = math.radians(24)
    levers = []
    for i in range(6):
        x = -1.62 + i * .385 + (.06 if i else 0); wd = .37 if i == 0 else .35; box("unit", (x, -.24, 1.03), (x + wd, -.10, 1.77), WHITE, .025); box("gap", (x + wd / 2 - .085, -.255, 1.21), (x + wd / 2 + .085, -.235, 1.59), GREY, .015)
        l = box("lever", (-.065 if i else -.08, -.27, -.05), (.065 if i else .08, .03, .05), RED if i == 0 else black, .025); piv = group("piv", l); l.location = (0, -.12, 0); piv.location = (x + wd / 2, -.225, 1.40); piv.rotation_euler.x = math.radians(-38); levers.append(piv)
    trip = levers[4]; T = trip.location.copy()
    box("plate", (1.28, .22, 2.32), (1.62, .32, 2.66), TRIM, .04); tube("arm", [Vector((1.45, .2 - .4 * math.sin(k / 12 * 1.57), 2.49 + .0 * k)) for k in range(13)], [.03] * 13, GREY, 14, 0)
    shade = lathe("shade", [(.12, .20), (.16, .20), (.42, -.28), (.40, -.28), (.14, .18)], mat("shade", "#c8a15a", rough=.6)); shade.location = (1.45, -.2, 2.38); bulb = ball("bulb", .15, glow, (1.45, -.2, 2.08))
    pool = bpy.data.lights.new("pool", "POINT"); pool.color = (1, .82, .5); pool.shadow_soft_size = .2; po = link(bpy.data.objects.new("pool", pool)); po.location = (1.45, -.45, 2.0)
    look = ring(T + Vector((0, -.45, -.02)), .32, ORANGE); stop = ring(T + Vector((0, -.45, -.02)), .32, RED, .05)
    H = hand(); way = Vector((-.34, .42, .84)).normalized(); H.rotation_mode = "QUATERNION"; H.rotation_quaternion = way.to_track_quat("Z", "Y") @ Matrix.Rotation(math.pi, 4, "Z").to_quaternion(); H.scale = (.86,) * 3
    def pose(f):
        up = span(f, 7, 10) - span(f, 15, 16.5); a = math.radians(38 - 76 * up); trip.rotation_euler.x = a
        near = span(f, 3, 7) - span(f, 10, 14); tip = T + Vector((0, -.33 * math.cos(a), -.33 * math.sin(a) - .075)); H.location = tip - way * (1 - near) * 3.6
        for o in H.children: o.hide_render = near < .02
        lit = 1 if 10 <= f < 16 else 0; glow_s.default_value = 5 * lit; pool.energy = 26 * lit; show(look, f < 4); show(stop, f >= 17)
    return pose, (0, 0, 1.51), 4.3, 5

def stoptap():
    lights(.80); tiles = mat("tile", "#dfe7e2", "#e8eee9", 3, 0, .3); back = mat("back", "#e3d6bf", "#eadfcb", 3, .03, .8); wood = mat("wood", "#b98d61", "#cfa67a", 3, .1, .5, stretch=(.6, 6, 6)); CHROME = shiny(mat("chrome", "#d5d8da", rough=.15), metal=1)
    COPPER = shiny(mat("copper", "#c9764a", rough=.28), metal=1); BRASS = shiny(mat("brass", "#d3a64a", rough=.25), metal=1); PLASTIC = mat("waste", "#f1f1ee", rough=.45); water = shiny(mat("water", "#8fd0ee", rough=.08), coat=.5, glow=.25)
    box("tiles", (-2.05, .5, 2.0), (2.05, .64, 3.02), tiles, .05); box("backp", (-2.05, .5, 0), (2.05, .64, 2.05), back, .04); box("base", (-2.05, -.75, -.1), (2.05, .64, .06), back, .04)
    for x in (-2.05, 1.93): box("side", (x, -.75, 0), (x + .12, .6, 1.98), TRIM, .03)
    for a, b in ((-2.1, .02), (1.62, 2.1)): box("top", (a, -.85, 1.95), (b, .6, 2.1), wood, .04)
    box("topb", (-.1, .28, 1.95), (1.7, .6, 2.1), wood, .02); box("sink", (.0, -.88, 1.42), (1.64, .3, 2.12), WHITE, .09); box("bowl", (.13, -.70, 2.10), (1.51, .18, 2.13), mat("bowl", "#c9d0cf", rough=.4), .02)
    P = Vector((-1.02, .22, 0)); Q = lambda *p: [Vector(q) for q in p]
    def pipe(name, pts, r, m, bend=.14):  # a pipe through these corners, bent gently at each one
        out = [pts[0]]
        for a, b, c in zip(pts, pts[1:], pts[2:]): u, w2 = b + (a - b).normalized() * bend, b + (c - b).normalized() * bend; out += [(1 - t) ** 2 * u + 2 * t * (1 - t) * b + t * t * w2 for t in (i / 8 for i in range(9))]
        out.append(pts[-1]); fine = [a.lerp(b, k / 4) for a, b in zip(out, out[1:]) for k in range(4)] + [out[-1]]; return curve(name, fine, r, m)
    def curve(name, pts, r, m):
        c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; sp = c.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for a, b in zip(sp.points, pts): a.co = (*b, 1)
        sp.use_smooth = True; c.materials.append(m); return link(bpy.data.objects.new(name, c))
    pipe("feed", Q((P.x, P.y, .05), (P.x, P.y, 1.62), (-.18, P.y + .1, 1.62), (-.18, P.y + .1, 1.95)), .075, COPPER); pipe("waste", Q((.82, -.1, 1.45), (.82, -.1, .72), (1.28, -.1, .72), (1.28, -.1, 1.02), (1.28, .5, 1.02)), .115, PLASTIC, .16)
    for z in (1.36, .98): nut = lathe("nut", [(1e-4, z), (.155, z), (.165, z + .02), (.165, z + .11), (.155, z + .13), (1e-4, z + .13)], PLASTIC, 40); nut.location = (.82, -.1, 0)
    tapb = lathe("foot", [(1e-4, 2.09), (.17, 2.09), (.17, 2.13), (.10, 2.17), (.075, 2.30), (.05, 2.32)], CHROME); tapb.location = (.82, .42, 0)
    curve("spout", [Vector((.82, .42 - .36 * (1 - math.cos(t)), 2.62 + .20 * math.sin(t))) if t else Vector((.82, .42, 2.25)) for t in [0] + [i / 16 * math.pi for i in range(1, 17)]] + [Vector((.82, -.30, 2.52))], .055, CHROME); knob = ball("knob", .09, CHROME, (1.02, .42, 2.24)); pipe("lever", Q((.86, .42, 2.24), (1.22, .40, 2.27)), .028, CHROME)
    S = P + Vector((0, 0, .86)); barrel = lathe("barrel", [(1e-4, -.30), (.13, -.30), (.14, -.28), (.14, -.19), (.11, -.17), (.15, -.10), (.165, 0), (.15, .10), (.11, .17), (.14, .19), (.14, .28), (.13, .30), (1e-4, .30)], BRASS); barrel.location = S
    stem = lathe("stem", [(.12, 0), (.12, .22), (.15, .23), (.15, .33), (.09, .35), (.055, .37), (.055, .60), (1e-4, .60)], BRASS, 40); stem.location = S; stem.rotation_euler.x = math.radians(90)
    bar = lathe("bar", [(1e-4, -.40), (.05, -.395), (.085, -.36), (.092, -.31), (.066, -.24), (.055, -.12), (.075, 0), (.055, .12), (.066, .24), (.092, .31), (.085, .36), (.05, .395), (1e-4, .40)], BRASS, 40); bar.rotation_euler.y = math.radians(90)
    hub = lathe("hub", [(1e-4, -.09), (.10, -.09), (.115, -.07), (.115, .07), (.10, .09), (1e-4, .09)], BRASS, 40); hub.rotation_euler.x = math.radians(90); handle = group("handle", bar, hub); handle.location = S + Vector((0, -.62, 0))
    bottle = lathe("bottle", [(1e-4, 0), (.15, 0), (.17, .03), (.17, .42), (.15, .50), (.06, .56), (.06, .66), (.075, .66), (.075, .75), (1e-4, .75)], mat("bottle", "#5f9f8c", rough=.35)); bottle.location = (-1.72, -.1, .06)
    look = ring(S + Vector((0, -.8, 0)), .58, ORANGE, .04); turn = arrow("turn", S + Vector((0, -.85, 0)), .60, 160, -70, ORANGE, .06); tick = pipe("tick", Q((S.x + .50, -.9, S.z + .52), (S.x + .62, -.9, S.z + .38), (S.x + .92, -.9, S.z + .78)), .055, GREEN, .02)
    flow = tube("flow", [Vector((0, 0, -k / 20)) for k in range(21)], [.085 + .008 * math.sin(k * .9) for k in range(21)], water, 20, .05); flow.location = (.82, -.30, 2.52); drops = [ball("drop", .04, water, (.82, -.30, z), (1, 1, 1.35)) for z in (2.42, 2.25)]
    def pose(f):
        on = 1 - .82 * span(f, 5, 11) - .18 * span(f, 14, 15.5); handle.rotation_euler.y = math.radians(25 + 335 * span(f, 4, 11))  # clockwise as you face it
        show(look, f < 4); show(turn, 4 <= f < 12); show(tick, f >= 16); flow.hide_render = on < .02; flow.scale = (max(.01, on), max(.01, on), .41)
        for i, d in enumerate(drops): d.hide_render = f not in ((15, 17), (16, 18))[i]
    return pose, (0, -.1, 1.50), 4.3, 9

def door():  # one still for the sign-in page: an ordinary terraced front door
    lights(.80); rnd = random.Random(4); BRASS = shiny(mat("brass", "#d3a64a", rough=.25), metal=1); STONE = mat("stone", "#cfc6b4", "#dcd4c4", 5, .05, .85); PAINT = shiny(mat("paint", "#1f6b55", rough=.35), coat=.4)
    box("mortar", (-1.55, .32, 0), (1.55, .5, 4.0), mat("mortar", "#cdbfa9", rough=.95), .03); L, H = .43, .145
    bricks = [mat(f"b{i}", a, b, 9, .12, .9) for i, (a, b) in enumerate((("#a9583f", "#b9664a"), ("#9a4d38", "#ad5b42"), ("#b56a4e", "#c0785a")))]
    for z in range(27):
        x = -1.55 - (L / 2 if z % 2 else 0)
        while x < 1.55:
            a, b = max(x, -1.55), min(x + L, 1.55); x += L
            for c, d in ((a, min(b, -.80)), (max(a, .80), b)) if z * H < 3.42 else ((a, b),):
                if d - c > .05: box("brick", (c + .008, .27, z * H + .05), (d - .008, .36, z * H + H + .034), rnd.choice(bricks), .012)
    box("lintel", (-.98, .20, 3.36), (.98, .40, 3.62), STONE, .03); box("step", (-1.0, -.42, 0), (1.0, .4, .2), STONE, .04); box("path", (-1.55, -.75, -.1), (1.55, .5, .03), mat("path", "#a9a498", "#b8b3a6", 6, .06, .9), .03)
    for x in (-.80, .69): box("jamb", (x, .16, .2), (x + .11, .4, 3.37), TRIM, .02)
    box("head", (-.80, .16, 3.26), (.80, .4, 3.37), TRIM, .02); box("bar", (-.72, .18, 2.68), (.72, .4, 2.78), TRIM, .02)
    glass = shiny(mat("glass", "#ffd98a", rough=.25), coat=.6, glow=.6); box("fan", (-.70, .28, 2.77), (.70, .32, 3.27), glass, .005)
    for x in (-.24, .24): box("fanbar", (x - .018, .24, 2.77), (x + .018, .3, 3.27), TRIM, .008)
    box("door", (-.69, .26, .22), (.69, .36, 2.69), PAINT, .015); box("sill", (-.72, .12, .2), (.72, .34, .25), BRASS, .01)
    for lo, hi in (((-.52, .42), (-.07, 1.10)), ((.07, .42), (.52, 1.10)), ((-.52, 1.42), (-.07, 2.48)), ((.07, 1.42), (.52, 2.48))):
        box("mould", (lo[0], .235, lo[1]), (hi[0], .3, hi[1]), PAINT, .03); box("panel", (lo[0] + .07, .215, lo[1] + .07), (hi[0] - .07, .3, hi[1] - .07), PAINT, .05)
    box("post", (-.23, .225, 1.20), (.23, .28, 1.32), BRASS, .02); box("flap", (-.17, .21, 1.235), (.17, .24, 1.285), BRASS, .01)
    ball("knob", .062, BRASS, (.585, .17, 1.26)); words("8", .30, BRASS, (0, .20, 2.02))
    box("mat", (-.5, -.36, .2), (.5, .1, .235), mat("mat", "#8a6a44", "#7a5b39", 30, .4, .95), .01)
    pot = lathe("pot", [(1e-4, 0), (.17, 0), (.23, .34), (.26, .35), (.26, .42), (.21, .42), (.20, .37), (1e-4, .37)], mat("pot", "#c0744f", "#cc8460", 5, .05, .85)); pot.location = (1.22, -.28, .03)
    leaf = [mat(f"leaf{i}", c, None, 9, 0, .6) for i, c in enumerate(("#3f7d4c", "#568f54", "#2f6a45"))]; bloom = mat("bloom", "#f3efe2", rough=.6)
    for i in range(170):
        a, u = rnd.random() * math.tau, rnd.random(); r = .30 * math.sqrt(1 - (2 * u - 1) ** 2); at = Vector((1.22 + r * math.cos(a), -.28 + r * math.sin(a), .70 + .27 * (2 * u - 1)))
        o = ball("leaf", .07, leaf[i % 3], at, (1, .25, .55)); o.rotation_euler = (rnd.random() * 6, rnd.random() * 6, rnd.random() * 6)
        if i % 9 == 0: ball("bloom", .035, bloom, at + (at - Vector((1.22, -.28, .7))) * .18)
    return (lambda f: None), (0, 0, 1.93), 4.25, 6

pose, centre, width, tilt = {"alarm": alarm, "radiator": radiator, "switch": switch, "stoptap": stoptap, "door": door}[NAME]()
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
