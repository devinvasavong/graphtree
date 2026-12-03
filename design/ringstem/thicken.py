"""Ringstem Text: Questrial (SIL OFL 1.1) with thickened strokes. Usage: thicken.py Questrial-Regular.ttf OFL.txt"""
import os, shutil, sys
import pathops
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "text")
SRC, LICENCE = sys.argv[1], sys.argv[2]
# style: (extra stem width, extra horizontal-stroke width, weight class)
STYLES = {"Regular": (1, 7, 400), "SemiBold": (15, 20, 600), "Bold": (35, 42, 700)}

def remap(y, dy, anchors):
    """Keep baseline, x-height, cap height, ascender and descender where Questrial has them."""
    src = [a + (dy / 2 if top else -dy / 2) for a, top in anchors]; dst = [a for a, _ in anchors]
    if y <= src[0]: return y - src[0] + dst[0]
    for i in range(len(src) - 1):
        if y <= src[i + 1]: return dst[i] + (y - src[i]) * (dst[i + 1] - dst[i]) / (src[i + 1] - src[i])
    return y - src[-1] + dst[-1]

def build(style, dx, dy, weight):
    font = TTFont(SRC); gs = font.getGlyphSet(); glyf = font["glyf"]; hmtx = font["hmtx"]
    anchors = [(-200, False), (0, False), (500, True), (662, True), (700, True)]
    new = {}
    for name in font.getGlyphOrder():
        k = dx / dy
        base = pathops.Path(); gs[name].draw(TransformPen(base.getPen(glyphSet=gs), (1, 0, 0, k, 0, 0)))
        adv = hmtx[name][0]
        pen = TTGlyphPen(None)
        if list(base.segments):
            base.simplify()
            edge = pathops.Path(base); edge.stroke(dx, pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 3)
            edge.convertConicsToQuads()
            fat = pathops.op(base, edge, pathops.PathOp.UNION)
            rec = RecordingPen()
            fat.draw(TransformPen(rec, (1, 0, 0, 1 / k, dx / 2 if adv else 0, 0)))
            out = ReverseContourPen(pen)
            for op, pts in rec.value:
                getattr(out, op)(*[(round(x), round(remap(y, dy, anchors))) for x, y in pts])
        new[name] = (pen.glyph(), round(adv + dx) if adv else 0)
    for name, (g, adv) in new.items():
        glyf[name] = g; g.recalcBounds(glyf); hmtx[name] = (adv, getattr(g, "xMin", 0))
    for tag in ("fpgm", "prep", "cvt ", "hdmx", "LTSH", "VDMX", "DSIG"):
        if tag in font: del font[tag]
    names = font["name"]
    copyright_ = names.getDebugName(0)
    names.names = [n for n in names.names if n.nameID not in (1, 2, 3, 4, 5, 6, 7, 16, 17)]
    linked = style in ("Regular", "Bold")      # other weights need their own legacy family name
    if not linked:
        names.setName("Ringstem Text", 16, 3, 1, 0x409); names.setName(style, 17, 3, 1, 0x409)
    for i, s in {0: copyright_ + ". Modified: thickened strokes.",
                 1: "Ringstem Text" if linked else f"Ringstem Text {style}", 2: style if linked else "Regular",
                 3: f"RingstemText-{style}-0.100", 4: f"Ringstem Text {style}", 5: "Version 0.100",
                 6: f"RingstemText-{style}"}.items():
        names.setName(s, i, 3, 1, 0x409)
    os2 = font["OS/2"]; os2.usWeightClass = weight
    os2.fsSelection = (os2.fsSelection & ~0x61) | (0x20 if style == "Bold" else 0x40)
    font["head"].macStyle = 1 if style == "Bold" else 0
    path = os.path.join(OUT, f"RingstemText-{style}.ttf"); font.save(path)
    font = TTFont(path); font.flavor = "woff2"; font.save(path.replace(".ttf", ".woff2"))
    return path

os.makedirs(OUT, exist_ok=True)
paths = {s: build(s, *v) for s, v in STYLES.items()}
shutil.copyfile(LICENCE, os.path.join(OUT, "OFL.txt"))

im = Image.new("RGB", (2000, 1500), "white"); d = ImageDraw.Draw(im)
label = ImageFont.truetype(SRC, 36)
for i, (title, p) in enumerate([("Questrial, unchanged", SRC), ("Ringstem Text Regular: matched to icon", paths["Regular"]),
                                ("Ringstem Text Bold: thicker", paths["Bold"])]):
    base = 360 + i * 470; F = ImageFont.truetype(p, 360)
    s = 360 * .516 / 214                       # icon ring = height of the lowercase o
    top = base - 214 * s + 3
    for left in (0, 184):
        d.ellipse([80 + left * s, top, 80 + (left + 214) * s, top + 214 * s], outline="black", width=round(30 * s))
    d.rectangle([80 + 184 * s, top, 80 + 214 * s, top + 214 * s], fill="black")
    d.text((80, base - 290), title, font=label, fill="#666", anchor="ls")
    d.text((900, base), "graph", font=F, fill="black", anchor="ls")
im.save(os.path.join(OUT, "compare.png"))
