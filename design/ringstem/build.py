"""Ringstem: drawn from circles, arcs and straight lines. No outlines come from any other font."""
import math, os
import numpy as np
import pathops
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))
W, H = 70, 35                       # stroke: 14% of the 500-unit bowl, as in the icon
X, ASC, DESC, CAP = 500, 750, -250, 700
R = 215                             # the one lowercase circle (centreline)
C = 315                             # the one capital circle
T = X - H                           # lowercase top centreline
U = CAP - H                         # capital top centreline

class G:
    def __init__(s): s.parts = []
    def _new(s):
        p = pathops.Path(); return p
    def _add(s, p, w=W, clip=None):
        p.stroke(w, pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 4); p.convertConicsToQuads()
        if clip: p = pathops.op(p, rect(-2000, clip[0], 3000, clip[1]), pathops.PathOp.INTERSECTION)
        s.parts.append(p)
    def line(s, *pts):
        p = s._new(); p.moveTo(*pts[0])
        for q in pts[1:]: p.lineTo(*q)
        s._add(p)
    def v(s, x, y0, y1): s.line((x, y0), (x, y1))
    def hz(s, y, x0, x1): s.line((x0, y), (x1, y))
    def d(s, a, b, lo=None, hi=None):
        """Diagonal with ends cut flat at lo and hi."""
        lo = min(a[1], b[1]) if lo is None else lo; hi = max(a[1], b[1]) if hi is None else hi
        dx, dy = b[0] - a[0], b[1] - a[1]; n = math.hypot(dx, dy); ex, ey = dx / n * 150, dy / n * 150
        p = s._new(); p.moveTo(a[0] - ex, a[1] - ey); p.lineTo(b[0] + ex, b[1] + ey); s._add(p, clip=(lo, hi))
    def path(s, *segs):
        """Joined run of ('A', cx, cy, rx, ry, a0, a1) arcs and (x, y) points."""
        p = s._new(); started = False
        for g in segs:
            if g[0] != "A":
                (p.lineTo if started else p.moveTo)(*g); started = True; continue
            _, cx, cy, rx, ry, a0, a1 = g
            n = max(1, math.ceil(abs(a1 - a0) / 90)); step = math.radians(a1 - a0) / n
            k = 4 / 3 * math.tan(step / 4); a = math.radians(a0)
            (p.lineTo if started else p.moveTo)(cx + rx * math.cos(a), cy + ry * math.sin(a)); started = True
            for _i in range(n):
                b = a + step
                p.cubicTo(cx + rx * (math.cos(a) - k * math.sin(a)), cy + ry * (math.sin(a) + k * math.cos(a)),
                          cx + rx * (math.cos(b) + k * math.sin(b)), cy + ry * (math.sin(b) - k * math.cos(b)),
                          cx + rx * math.cos(b), cy + ry * math.sin(b))
                a = b
        if segs[0][0] == "A" and len(segs) == 1 and abs(segs[0][6] - segs[0][5]) == 360: p.close()
        s._add(p)
    def arc(s, cx, cy, r, a0, a1, ry=None): s.path(("A", cx, cy, r, ry or r, a0, a1))
    def ring(s, cx, cy, r, ry=None): s.arc(cx, cy, r, 0, 360, ry)
    def dot(s, x, y, d=96): s.parts.append(rect(x - d / 2, y, x + d / 2, y + d))

def rect(x0, y0, x1, y1):
    p = pathops.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.close(); return p

# glyph table: char -> (left kind, right kind, drawing)
S_, O_, D_ = 80, 45, 30             # sidebearings: straight, round, open or diagonal
GL = {}
def glyph(ch, l, r):
    def wrap(f): GL[ch] = (l, r, f); return f
    return wrap
def add(ch, l, r, *calls):
    def f(g):
        for name, *args in calls: getattr(g, name)(*args)
    GL[ch] = (l, r, f)

def ess(g, h, rx):
    r = (h - W) / 4; cx = H + rx
    g.path(("A", cx, h - H - r, rx, r, 35, 270), ("A", cx, H + r, rx, r, 90, -145))

# ---- lowercase
bowl = ("ring", 250, 250, R)
add("a", O_, S_, bowl, ("v", 465, 0, X))
add("b", S_, O_, bowl, ("v", 35, 0, ASC))
add("c", O_, D_, ("arc", 250, 250, R, 45, 315))
add("d", O_, S_, bowl, ("v", 465, 0, ASC))
add("e", O_, D_, ("path", (35, 250), (465, 250), ("A", 250, 250, R, R, 0, 315)))
add("f", D_, D_, ("path", (135, 0), ("A", 275, ASC - H - 140, 140, 140, 180, 60)), ("hz", T, 30, 300))
add("g", O_, S_, bowl, ("path", (465, X), ("A", 250, 0, R, R, 0, -180)))
add("h", S_, S_, ("v", 35, 0, ASC), ("path", ("A", 250, 250, R, R, 180, 0), (465, 0)))
add("i", S_, S_, ("v", 35, 0, X), ("dot", 35, 600, 80))
add("j", D_, S_, ("path", (250, X), ("A", 110, -75, 140, 140, 0, -135)), ("dot", 250, 600, 80))
add("k", S_, D_, ("v", 35, 0, ASC), ("d", (50, 170), (375, 500), None, X), ("d", (180, 305), (415, 0), 0, 290))
add("l", S_, S_, ("v", 35, 0, ASC))
add("m", S_, S_, ("v", 35, 0, X), ("path", ("A", 200, 300, 165, 165, 180, 0), (365, 0)),
    ("path", ("A", 530, 300, 165, 165, 180, 0), (695, 0)))
add("n", S_, S_, ("v", 35, 0, X), ("path", ("A", 250, 250, R, R, 180, 0), (465, 0)))
add("o", O_, O_, bowl)
add("p", S_, O_, bowl, ("v", 35, DESC, X))
add("q", O_, S_, bowl, ("v", 465, DESC, X))
add("r", S_, D_, ("v", 35, 0, X), ("arc", 250, 250, R, 180, 45))
add("s", O_, O_)
GL["s"] = (O_, O_, lambda g: ess(g, X, 142))
add("t", D_, D_, ("path", (135, 650), ("A", 275, 175, 140, 140, 180, 300)), ("hz", T, 30, 300))
add("u", S_, S_, ("path", (35, X), ("A", 250, 250, R, R, 180, 360)), ("v", 465, 0, X))
add("v", D_, D_, ("d", (40, 500), (230, 0)), ("d", (230, 0), (420, 500)))
add("w", D_, D_, ("d", (40, 500), (185, 0)), ("d", (185, 0), (330, 500)), ("d", (330, 500), (475, 0)), ("d", (475, 0), (620, 500)))
add("x", D_, D_, ("d", (45, 0), (385, 500)), ("d", (45, 500), (385, 0)))
add("y", D_, D_, ("d", (40, 500), (240, 0), 0, 500), ("d", (140, DESC), (440, 500)))
add("z", D_, D_, ("hz", T, 9, 401), ("d", (50, 0), (360, 500), 0, 500), ("hz", H, 9, 401))

# ---- capitals
add("A", D_, D_, ("d", (40, 0), (310, 700)), ("d", (310, 700), (580, 0)), ("hz", 220, 125, 495))
add("B", S_, O_, ("v", 35, 0, CAP), ("path", (35, U), ("A", 250, 515, 150, 150, 90, -90), (35, 365)),
    ("path", (35, 365), ("A", 270, 200, 165, 165, 90, -90), (35, H)))
add("C", O_, D_, ("arc", 350, 350, C, 45, 315))
add("D", S_, O_, ("v", 35, 0, CAP), ("path", (35, U), ("A", 250, 350, C, C, 90, -90), (35, H)))
add("E", S_, D_, ("v", 35, 0, CAP), ("hz", U, 35, 400), ("hz", 365, 35, 360), ("hz", H, 35, 400))
add("F", S_, D_, ("v", 35, 0, CAP), ("hz", U, 35, 400), ("hz", 365, 35, 360))
add("G", O_, S_, ("path", ("A", 350, 350, C, C, 45, 360), (390, 350)))
add("H", S_, S_, ("v", 35, 0, CAP), ("v", 495, 0, CAP), ("hz", 365, 35, 495))
add("I", S_, S_, ("v", 35, 0, CAP))
add("J", D_, S_, ("path", (335, CAP), ("A", 185, 185, 150, 150, 0, -165)))
add("K", S_, D_, ("v", 35, 0, CAP), ("d", (50, 250), (480, 700)), ("d", (200, 410), (495, 0)))
add("L", S_, D_, ("v", 35, 0, CAP), ("hz", H, 35, 390))
add("M", S_, S_, ("v", 35, 0, CAP), ("v", 645, 0, CAP), ("d", (40, 700), (340, 200), 200, 700), ("d", (340, 200), (640, 700), 200, 700))
add("N", S_, S_, ("v", 35, 0, CAP), ("v", 515, 0, CAP), ("d", (45, 700), (505, 0)))
add("O", O_, O_, ("ring", 350, 350, C))
add("P", S_, O_, ("v", 35, 0, CAP), ("path", (35, U), ("A", 250, 500, 165, 165, 90, -90), (35, 335)))
add("Q", O_, O_, ("ring", 350, 350, C), ("d", (450, 250), (680, 0)))
add("R", S_, D_, ("v", 35, 0, CAP), ("path", (35, U), ("A", 250, 500, 165, 165, 90, -90), (35, 335)), ("d", (235, 345), (430, 0)))
GL["S"] = (O_, O_, lambda g: ess(g, CAP, 185))
add("T", D_, D_, ("hz", U, 0, 500), ("v", 250, 0, CAP))
add("U", S_, S_, ("path", (35, CAP), ("A", 275, 275, 240, 240, 180, 360), (515, CAP)))
add("V", D_, D_, ("d", (40, 700), (300, 0)), ("d", (300, 0), (560, 700)))
add("W", D_, D_, ("d", (40, 700), (235, 0)), ("d", (235, 0), (430, 700)), ("d", (430, 700), (625, 0)), ("d", (625, 0), (820, 700)))
add("X", D_, D_, ("d", (50, 0), (500, 700)), ("d", (50, 700), (500, 0)))
add("Y", D_, D_, ("d", (40, 700), (280, 330), 330, 700), ("d", (280, 330), (520, 700), 330, 700), ("v", 280, 0, 360))
add("Z", D_, D_, ("hz", U, 14, 506), ("d", (55, 0), (465, 700), 0, 700), ("hz", H, 14, 506))

# ---- figures (all one width)
add("0", O_, O_, ("ring", 230, 350, 195, C))
add("1", D_, D_, ("v", 260, 0, CAP), ("line", (100, 545), (270, 668)))
add("2", D_, D_, ("path", ("A", 230, 490, 175, 175, 165, -40), (60, H), (430, H)))
add("3", D_, O_, ("arc", 225, 515, 150, 150, -90), ("arc", 225, 200, 165, 90, -150))
add("4", D_, D_, ("d", (50, 200), (340, 700), 200, 700), ("hz", 200, 10, 450), ("v", 345, 0, CAP))
add("5", D_, O_, ("hz", U, 80, 390), ("path", (115, 700), ("A", 220, 235, 200, 200, 128, -145)))
add("6", O_, O_, ("ring", 230, 230, 195), ("path", ("A", 385, 230, 350, 435, 180, 100)))
add("7", D_, D_, ("hz", U, 20, 437), ("d", (400, 700), (150, 0), 0, 700))
add("8", O_, O_, ("ring", 230, 515, 150), ("ring", 230, 200, 165))
add("9", O_, O_, ("ring", 230, 470, 195), ("path", ("A", 75, 470, 350, 435, 0, -80)))

# ---- punctuation
add(".", S_, S_, ("dot", 48, 0))
comma = lambda x, y: [("dot", x, y), ("d", (x + 22, y + 40), (x - 30, y - 110), y - 110, y + 20)]
add(",", S_, S_, *comma(48, 0))
add(":", S_, S_, ("dot", 48, 0), ("dot", 48, 360))
add(";", S_, S_, *comma(48, 0), ("dot", 48, 360))
add("!", S_, S_, ("dot", 48, 0), ("v", 48, 190, CAP))
add("?", D_, D_, ("path", ("A", 200, 500, 165, 165, 165, -90), (200, 190)), ("dot", 200, 0))
add("'", S_, S_, ("v", 35, 500, CAP))
add('"', S_, S_, ("v", 35, 500, CAP), ("v", 175, 500, CAP))
add("`", S_, S_, ("d", (40, 720), (150, 590)))
add("-", S_, S_, ("hz", 260, 0, 260))
add("_", D_, D_, ("hz", -90, 0, 500))
add("+", S_, S_, ("hz", 300, 0, 400), ("v", 200, 100, 500))
add("=", S_, S_, ("hz", 390, 0, 400), ("hz", 210, 0, 400))
add("<", S_, S_, ("path", (370, 500), (45, 300), (370, 100)))
add(">", S_, S_, ("path", (30, 500), (355, 300), (30, 100)))
add("^", D_, D_, ("d", (40, 460), (190, 700)), ("d", (190, 700), (340, 460)))
add("~", S_, S_, ("path", ("A", 100, 270, 80, 80, 180, 45), ("A", 100 + 160 * .7071, 270 + 160 * .7071, 80, 80, 225, 315), ("A", 100 + 320 * .7071, 270, 80, 80, 135, 0)))
add("|", S_, S_, ("v", 35, DESC, ASC))
add("/", D_, D_, ("d", (40, -80), (330, 750)))
add("\\", D_, D_, ("d", (40, 750), (330, -80)))
add("(", S_, D_, ("arc", 515, 300, 480, 130, 230))
add(")", D_, S_, ("arc", -445, 300, 480, 50, -50))
add("[", S_, D_, ("path", (200, 700), (35, 700), (35, -100), (200, -100)))
add("]", D_, S_, ("path", (0, 700), (165, 700), (165, -100), (0, -100)))
add("{", S_, D_, ("path", ("A", 220, 610, 100, 100, 90, 180), ("A", 20, 400, 100, 100, 0, -90), ("A", 20, 200, 100, 100, 90, 0), ("A", 220, -10, 100, 100, 180, 270)))
add("}", D_, S_, ("path", ("A", 0, 610, 100, 100, 90, 0), ("A", 200, 400, 100, 100, 180, 270), ("A", 200, 200, 100, 100, 90, 180), ("A", 0, -10, 100, 100, 0, -90)))
add("*", D_, D_, ("v", 150, 440, 720), ("line", (29, 650), (271, 510)), ("line", (29, 510), (271, 650)))
add("#", D_, D_, ("d", (120, 0), (230, 700)), ("d", (310, 0), (420, 700)), ("hz", 470, 50, 500), ("hz", 230, 20, 470))
add("$", O_, O_)
GL["$"] = (O_, O_, lambda g: (ess(g, CAP, 175), g.v(210, -80, 40), g.v(210, 660, 780)))
add("%", D_, D_, ("ring", 140, 560, 105), ("ring", 500, 140, 105), ("d", (110, 0), (530, 700)))
add("&", O_, D_, ("path", (520, 0), (143, 439), ("A", 250, 530, 135, 135, 220, -50), ("A", 225, 210, 175, 175, 125, 340), (505, 330)))
add("@", O_, O_, ("ring", 380, 250, 145), ("path", (525, 395), (525, 215), ("A", 610, 215, 85, 85, 180, 360), ("A", 380, 250, 315, 350, 0, 310)))

def outline(f):
    g = G(); f(g)
    out = pathops.Path(); pathops.union(g.parts, out.getPen()); return out

def build():
    order, glyphs, metrics, cmap = [".notdef", "space"], {}, {}, {32: "space", 160: "space"}
    glyphs[".notdef"] = TTGlyphPen(None).glyph(); glyphs["space"] = TTGlyphPen(None).glyph()
    metrics[".notdef"] = (500, 0); metrics["space"] = (260, 0)
    for ch, (l, r, f) in GL.items():
        name = f"uni{ord(ch):04X}"
        path = outline(f); x0, _, x1, _ = path.bounds
        adv = round(x1 - x0 + l + r); shift = l - x0
        if ch.isdigit():                        # tabular figures
            adv = 560; shift = (adv - (x1 - x0)) / 2 - x0
        pen = TTGlyphPen(None)
        path.draw(TransformPen(Cu2QuPen(pen, 0.5, reverse_direction=True), (1, 0, 0, 1, shift, 0)))
        glyphs[name] = pen.glyph(); glyphs[name].recalcBounds(None)
        metrics[name] = (adv, glyphs[name].xMin); order.append(name); cmap[ord(ch)] = name
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=900, descent=-300)
    fb.setupNameTable({"familyName": "Ringstem", "styleName": "Regular", "fullName": "Ringstem Regular",
                       "psName": "Ringstem-Regular", "version": "Version 0.100", "uniqueFontIdentifier": "Ringstem-Regular-0.100"})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-300, sTypoLineGap=0, usWinAscent=900, usWinDescent=300,
                sxHeight=X, sCapHeight=CAP, fsSelection=0xC0, version=4)
    fb.setupPost()
    path = os.path.join(OUT, "Ringstem-Regular.ttf"); fb.save(path); return path

def kern(path):
    """Even out letter pairs: close up pairs whose white space is larger than between two n's."""
    font = TTFont(path); hmtx = font["hmtx"]; face = ImageFont.truetype(path, 1000)
    chars = [c for c in GL if c.isalpha() or c in ".,-:;'\""]
    prof = {}
    for c in chars:
        im = Image.new("L", (1600, 1400)); ImageDraw.Draw(im).text((300, 1000), c, font=face, fill=255, anchor="ls")
        a = np.array(im) > 127; adv = hmtx[f"uni{ord(c):04X}"][0]
        L = np.full(1400, np.inf); Rr = np.full(1400, np.inf)
        for y in range(1400):
            xs = np.flatnonzero(a[y])
            if len(xs): L[y] = xs[0] - 300; Rr[y] = adv - (xs[-1] + 1 - 300)
        prof[c] = (L, Rr)
    pairs = []
    for a in chars:
        for b in chars:
            top = CAP if (a.isupper() and b.isupper()) else X
            gap = prof[a][1] + prof[b][0]
            zone = np.minimum(gap[1000 - top:1000], 280)
            k = max(min((175 - zone.mean()) * 0.8, 0), -140)
            # never let ink come closer than 50 units, including neighbouring rows
            near = min(np.min(prof[a][1][y] + np.min(prof[b][0][max(y - 40, 0):y + 41])) for y in range(200, 1300))
            k = max(k, min(50 - near, 0)) if np.isfinite(near) else k
            if k <= -15: pairs.append(f"pos uni{ord(a):04X} uni{ord(b):04X} {round(k)};")
    addOpenTypeFeaturesFromString(font, "feature kern {\n" + "\n".join(pairs) + "\n} kern;")
    font.save(path)
    font.flavor = "woff2"; font.save(path.replace(".ttf", ".woff2"))
    return len(pairs)

def preview(path):
    f = lambda s: ImageFont.truetype(path, s, layout_engine=ImageFont.Layout.RAQM) if RAQM else ImageFont.truetype(path, s)
    im = Image.new("RGB", (2300, 2050), "white"); d = ImageDraw.Draw(im)
    s = 440 * X / 1000 / 214; base = 430
    for left in (0, 184):
        d.ellipse([90 + left * s, base - 214 * s, 90 + (left + 214) * s, base], outline="black", width=round(30 * s))
    d.rectangle([90 + 184 * s, base - 214 * s, 90 + 214 * s, base], fill="black")
    d.text((680, base), "graph", font=f(440), fill="black", anchor="ls")
    y = 780
    for text, size in [("abcdefghijklmnopqrstuvwxyz", 150), ("ABCDEFGHIJKLM", 150), ("NOPQRSTUVWXYZ", 150),
                       ("0123456789 .,:;!?'\"-_+=<>", 130), ("()[]{}/\\|@#$%&*^~`", 130),
                       ("Every branch of a graph tree, connected.", 100), ("AVATAR To Wave, Yearly: quick lazy fox jumps.", 80)]:
        d.text((90, y), text, font=f(size), fill="black", anchor="ls"); y += 200
    im.save(os.path.join(OUT, "preview.png"))

from PIL import features
RAQM = features.check("raqm")
p = build(); n = kern(p); preview(p)
print("characters", len(GL) + 1, "kern pairs", n, "raqm", RAQM)
