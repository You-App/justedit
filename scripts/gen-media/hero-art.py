# Hero art for the page heroes (scripts/build-pages.js HERO_ART): one transparent picture per page, composed from pictures
# the site already has (cut-outs, document samples, template previews, mesh gradients). Nothing is fetched or generated.
#   python scripts/gen-media/hero-art.py [slug ...]   -> assets/photos/pages/hero/<slug>-640.webp and <slug>-1040.webp
# Each picture: a soft mesh panel, two or three cards (the thing the page makes), and a large cut-out that breaks the panel's
# edge. The sources of every picture are listed in assets/photos/pages/hero/credits.json (written here).
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps

W, H = 1040, 940
OUT = 'assets/photos/pages/hero'
L = 'assets/photos/landing/'; P = 'assets/photos/pages/'; F = 'assets/photos/formats/'; G = 'assets/data/templates/gallery/previews/'
used = []

def load(p):
    used.append(p)
    return Image.open(p).convert('RGBA')

def fitw(im, w): return im.resize((round(w), round(im.height * w / im.width)), Image.LANCZOS)
def fith(im, h): return im.resize((round(im.width * h / im.height), round(h)), Image.LANCZOS)
def cover(im, w, h, ax=0.5, ay=0.5):
    s = max(w / im.width, h / im.height); im = im.resize((round(im.width * s) + 1, round(im.height * s) + 1), Image.LANCZOS)
    x = round((im.width - w) * ax); y = round((im.height - h) * ay); return im.crop((x, y, x + w, y + h))

def rounded(im, r):
    S = 3; m = Image.new('L', (im.width * S, im.height * S), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * S, fill=255)
    m = m.resize(im.size, Image.LANCZOS); out = im.copy()
    out.putalpha(Image.composite(out.getchannel('A'), Image.new('L', im.size, 0), m)); return out

def border(im, px=10, r=18, col=(255, 255, 255, 255)):
    b = Image.new('RGBA', (im.width + 2 * px, im.height + 2 * px), col); b.alpha_composite(rounded(im, max(2, r - px)), (px, px)); return rounded(b, r)

def rot(im, deg): return im.rotate(deg, Image.BICUBIC, expand=True) if deg else im

def shadow(im, blur=22, dy=18, alpha=0.3, col=(16, 22, 48)):
    pad = blur * 3; a = im.getchannel('A')
    sh = Image.new('L', (im.width + 2 * pad, im.height + 2 * pad), 0); sh.paste(a, (pad, pad + dy))
    sh = sh.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * alpha))
    out = Image.new('RGBA', sh.size, col + (0,)); out.putalpha(sh); out.alpha_composite(im, (pad, pad)); return out

def put(cv, im, cx, cy):
    cv.alpha_composite_safe(im, round(cx - im.width / 2), round(cy - im.height / 2))

OFF = 260   # room round the layout, so nothing is cut at an edge; fitted() trims it and scales the whole picture to W x H
class Canvas:
    def __init__(self): self.im = Image.new('RGBA', (W + 2 * OFF, H + 2 * OFF), (0, 0, 0, 0))
    def alpha_composite_safe(self, im, x, y):
        layer = Image.new('RGBA', self.im.size, (0, 0, 0, 0)); layer.paste(im, (x + OFF, y + OFF)); self.im = Image.alpha_composite(self.im, layer)
    def fitted(self):
        box = self.im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox(); im = self.im.crop(box)
        s = min((W - 16) / im.width, (H - 16) / im.height); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); out.alpha_composite(im, ((W - im.width) // 2, (H - im.height) // 2)); return out

def card(src, w, r=20, deg=0, sh=True, ratio=None, ax=0.5, ay=0.0, frame=0):
    im = src if isinstance(src, Image.Image) else load(src)
    im = cover(im, round(w), round(w * ratio), ax, ay) if ratio else fitw(im, w)
    im = border(im, frame, r) if frame else rounded(im, r)
    im = rot(im, deg)
    return shadow(im) if sh else im

def cut(src, h=None, w=None, deg=0, flip=False, sh=True):
    im = src if isinstance(src, Image.Image) else load(src)
    if flip: im = ImageOps.mirror(im)
    im = fith(im, h) if h else fitw(im, w)
    im = rot(im, deg)
    return shadow(im, 18, 20, 0.28) if sh else im

def panel(cv, mesh, box, shape='arch', lighten=0.0):
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0
    m = cover(load(mesh).convert('RGB'), w, h).convert('RGBA')
    if lighten: m = Image.blend(m, Image.new('RGBA', m.size, (255, 255, 255, 255)), lighten)
    S = 3; mk = Image.new('L', (w * S, h * S), 0); d = ImageDraw.Draw(mk)
    if shape == 'arch': d.rounded_rectangle((0, 0, w * S - 1, h * S + w * S), min(w, h * 2) * S // 2, fill=255); d.rectangle((0, h * S - 60 * S, w * S, h * S), fill=0); d.rounded_rectangle((0, h * S // 2, w * S - 1, h * S - 1), 56 * S, fill=255)
    elif shape == 'circle': d.ellipse((0, 0, w * S - 1, h * S - 1), fill=255)
    else: d.rounded_rectangle((0, 0, w * S - 1, h * S - 1), min(w, h) * S * 0.22, fill=255)
    m.putalpha(mk.resize((w, h), Image.LANCZOS)); cv.alpha_composite_safe(m, x0, y0)

def checker(w, h, cell=26):
    im = Image.new('RGBA', (w, h), (255, 255, 255, 255)); d = ImageDraw.Draw(im)
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            if (x // cell + y // cell) % 2: d.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(226, 230, 238, 255))
    return im

def pixelate(im, n): return im.resize((n, round(n * im.height / im.width)), Image.BILINEAR).resize(im.size, Image.NEAREST)

def split(a, b, w, h):
    """Left half of a, right half of b, a white line and a round handle between them."""
    a, b = cover(a, w, h), cover(b, w, h); out = a.copy(); out.paste(b.crop((w // 2, 0, w, h)), (w // 2, 0))
    d = ImageDraw.Draw(out); d.rectangle((w // 2 - 3, 0, w // 2 + 2, h), fill=(255, 255, 255, 255))
    r = 30; d.ellipse((w // 2 - r, h // 2 - r, w // 2 + r, h // 2 + r), fill=(255, 255, 255, 255))
    for s in (-1, 1): d.polygon([(w // 2 + s * 8, h // 2 - 9), (w // 2 + s * 8, h // 2 + 9), (w // 2 + s * 19, h // 2)], fill=(30, 36, 60, 255))
    return out

# ---------------------------------------------------------------------------------------------------------------------
def a_background_remover(cv):
    panel(cv, L + 'mesh-cutout.webp', (150, 150, 890, 900))
    ph = load('assets/img/home/people-08.webp'); ct = load('assets/img/home/people-08-cut.webp')
    put(cv, card(ph, 380, 22, -8, ratio=0.72, ax=0.45, frame=10), 250, 250)
    ck = checker(620, 600); c2 = fith(ct, 640); ck.alpha_composite(c2.crop((c2.width // 2 - 310, 40, c2.width // 2 + 310, 640)), (0, 0))
    put(cv, shadow(rot(border(ck, 12, 34), 3)), 580, 560)

def a_photo_editor(cv):
    panel(cv, L + 'mesh-studio.webp', (170, 170, 900, 900))
    put(cv, card(P + 'hub/hero/photo-look-warm.webp', 560, 24, -5, ratio=0.74, frame=10), 430, 470)
    put(cv, card(P + 'hub/hero/photo-look-mono.webp', 250, 18, 7, ratio=0.8, frame=8), 800, 250)
    put(cv, cut(L + 'skater.webp', h=560, flip=True), 760, 600)
    put(cv, cut(P + 'fam/peek-edit.webp', h=250, deg=-10), 190, 770)

def a_collage_maker(cv):
    panel(cv, L + 'mesh-studio.webp', (140, 190, 900, 900), 'squircle')
    g = Image.new('RGBA', (560, 640), (255, 255, 255, 255)); c = 10; cw = (560 - 3 * c) // 2
    for i, (n, hh) in enumerate([('card-family', 340), ('card-lake', 260), ('card-party', 260), ('card-wedding', 340)]):
        x = c + (i % 2) * (cw + c); y = c if i < 2 else (c * 2 + (340 if i == 2 else 260))
        g.alpha_composite(rounded(cover(load(P + 'hub/hero/' + n + '.webp'), cw, hh, 0.5, 0.3), 14), (x, y))
    put(cv, shadow(rot(rounded(g, 26), -4)), 470, 520)
    put(cv, cut(P + 'fam/peek-collage.webp', h=330, deg=8), 830, 250)
    put(cv, cut(L + 'butterfly.webp', w=250, deg=-14), 160, 220)

def a_upscale_image(cv):
    panel(cv, L + 'mesh-expert.webp', (170, 150, 900, 900), lighten=0.08)
    ph = load(P + 'hub/hero/card-lake.webp')
    put(cv, card(ph, 520, 26, 3, ratio=1.2, frame=12), 590, 500)
    sm = cover(ph, 220, 264); put(cv, card(pixelate(sm, 30), 220, 16, -8, frame=8), 220, 690)
    put(cv, cut(P + 'fam/peek-sizes.webp', h=210, deg=-6), 250, 300)

def a_photo_enhancer(cv):
    panel(cv, L + 'mesh-expert.webp', (150, 170, 900, 900), 'squircle', 0.05)
    b = load(P + 'hub/hero/photo-before.webp').convert('RGB'); b = ImageEnhance.Brightness(b).enhance(0.62); b = ImageEnhance.Color(b).enhance(0.6).filter(ImageFilter.GaussianBlur(1.6)).convert('RGBA')
    a = load(P + 'hub/hero/photo-look-warm.webp')
    put(cv, shadow(rot(border(split(b, a, 720, 520), 12, 30), -3)), 520, 500)
    put(cv, cut(P + 'fam/peek-edit.webp', h=300, deg=12), 850, 770)

def a_object_remover(cv):
    panel(cv, L + 'mesh-close.webp', (150, 170, 900, 900), lighten=0.1)
    st = load(P + 'still/object-remover.webp')
    put(cv, card(st.crop((36, 20, 836, 500)), 560, 22, -5, frame=10), 400, 380)
    put(cv, card(st.crop((372, 402, 1164, 880)), 600, 24, 3, frame=10), 600, 680)
    put(cv, cut(L + 'butterfly.webp', w=230, deg=18), 860, 240)

def docs(cv, names, mesh, box=(150, 160, 890, 900), shape='arch'):
    panel(cv, mesh, box, shape)
    for (n, w, x, y, deg) in names: put(cv, card(n, w, 14, deg, ratio=1.36), x, y)

def a_compress_pdf(cv):
    docs(cv, [(F + 'quotation.webp', 400, 330, 470, -9), (F + 'gst-invoice.webp', 430, 590, 520, 4)], L + 'mesh-pdf.webp')
    put(cv, card(F + 'gst-invoice.webp', 170, 8, -6, ratio=1.36), 250, 760)
    put(cv, cut(P + 'fam/peek-office.webp', h=330, deg=-8), 800, 260)

def a_compress_pdf_100(cv):
    docs(cv, [(F + 'rent-receipt.webp', 440, 520, 500, -4)], L + 'mesh-makers.webp', (160, 170, 880, 900), 'squircle')
    put(cv, card(F + 'rent-receipt.webp', 190, 8, 8, ratio=1.36), 820, 720)
    put(cv, cut(P + 'fam/peek-office.webp', h=300, deg=10, flip=True), 260, 300)
    put(cv, cut(P + 'fam/peek-privacy.webp', h=250, deg=-12), 230, 760)

def a_pdf_editor(cv):
    docs(cv, [(F + 'proforma-invoice.webp', 380, 330, 480, -8), (F + 'quotation.webp', 440, 590, 520, 3)], L + 'mesh-pdf.webp')
    put(cv, cut(P + 'fam/peek-doc.webp', h=520, deg=-6), 800, 620)
    put(cv, cut(P + 'fam/peek-brand.webp', h=230, deg=-10), 210, 770)

def a_edit_pdf_text(cv):
    docs(cv, [(F + 'delivery-challan.webp', 460, 540, 520, 3)], L + 'gg-text.webp', (160, 170, 890, 900), 'squircle')
    put(cv, cut(P + 'fam/peek-class.webp', h=520, deg=4), 250, 560)
    put(cv, cut(P + 'fam/peek-text.webp', w=380, deg=-6), 760, 790)

def a_pdf_to_word(cv):
    docs(cv, [(F + 'credit-note-format.webp', 380, 320, 500, -7), (F + 'resume-builder.webp', 420, 640, 540, 5)], L + 'gg-pdf.webp')
    put(cv, cut(P + 'fam/peek-convert.webp', w=440, deg=-8), 520, 230)

def a_word_to_pdf(cv):
    docs(cv, [(F + 'resume-builder.webp', 380, 340, 520, -6), (F + 'salary-slip-format.webp', 420, 650, 500, 6)], L + 'mesh-agents.webp', shape='squircle')
    put(cv, cut(P + 'fam/peek-convert.webp', w=420, deg=10, flip=True), 300, 240)
    put(cv, cut(P + 'fam/peek-invoice.webp', w=280, deg=-6), 810, 800)

def a_resume_maker(cv):
    panel(cv, L + 'mesh-hero.webp', (140, 150, 900, 900))
    R = P + 'resume/'
    put(cv, card(R + 'design-meridian-cv-720.webp', 330, 12, -10), 250, 520)
    put(cv, card(R + 'design-horizon-cv-720.webp', 360, 12, 6), 760, 470)
    put(cv, card(R + 'design-atelier-cv-720.webp', 400, 12, -1), 500, 520)
    put(cv, cut(P + 'fam/peek-doc.webp', h=380, deg=-14), 850, 760)

def a_invoice_maker(cv):
    docs(cv, [(F + 'proforma-invoice.webp', 370, 330, 450, -8), (F + 'gst-invoice.webp', 420, 590, 470, 4)], L + 'mesh-makers.webp')
    put(cv, cut(P + 'hub/hub-business.webp', w=430), 740, 760)

def a_qr_code_maker(cv):
    panel(cv, L + 'mesh-close.webp', (160, 160, 890, 900), lighten=0.06)
    M = 'assets/img/makers/'
    put(cv, card(M + 'wifisign.webp', 330, 14, -8), 300, 450)
    put(cv, card(M + 'qrinvite.webp', 360, 14, 5), 620, 420)
    put(cv, cut(P + 'hub/hub-social.webp', w=520), 700, 730)

def a_design_templates(cv):
    panel(cv, L + 'mesh-hero.webp', (130, 170, 910, 900), 'squircle')
    for (n, w, x, y, d) in [('ig-summer-sale', 300, 220, 430, -10), ('sig-velour-editorial', 290, 800, 420, 9), ('ig-pudgewell-snacks', 280, 260, 740, 6), ('ig-retro-diner', 400, 520, 480, -2)]:
        put(cv, card(G + n + '.webp', w, 18, d), x, y)
    put(cv, cut(L + 'jumper.webp', h=600), 790, 640)

def a_invitation_maker(cv):
    panel(cv, L + 'gg-image.webp', (150, 160, 890, 900))
    put(cv, card(G + 'inv-birthday.webp', 320, 14, -9), 280, 500)
    put(cv, card(G + 'inv-baby-shower.webp', 320, 14, 8), 770, 480)
    put(cv, card(G + 'inv-wedding-photo.webp', 380, 16, -1), 520, 500)
    put(cv, cut(L + 'roses.webp', h=380, deg=-8), 220, 760)
    put(cv, cut(L + 'blossom.webp', w=420, deg=14), 790, 190)

def a_gradient_maker(cv):
    tiles = [(L + 'mesh-makers.webp', 300, 250, 420, -10, 1.15), (L + 'mesh-studio.webp', 320, 800, 470, 8, 1.2), (L + 'gg-image.webp', 300, 300, 740, 5, 0.8), (L + 'mesh-close.webp', 440, 540, 500, -2, 1.1)]
    for (n, w, x, y, d, ra) in tiles: put(cv, card(n, w, 44, d, ratio=ra, frame=12), x, y)
    put(cv, cut(P + 'fam/peek-background.webp', h=470, deg=6), 810, 690)

ART = {
    'background-remover': a_background_remover, 'photo-editor': a_photo_editor, 'collage-maker': a_collage_maker, 'upscale-image': a_upscale_image,
    'photo-enhancer': a_photo_enhancer, 'object-remover': a_object_remover, 'compress-pdf': a_compress_pdf, 'compress-pdf-to-100kb': a_compress_pdf_100,
    'pdf-editor': a_pdf_editor, 'edit-pdf-text': a_edit_pdf_text, 'pdf-to-word': a_pdf_to_word, 'word-to-pdf': a_word_to_pdf, 'resume-maker': a_resume_maker,
    'invoice-maker': a_invoice_maker, 'qr-code-maker': a_qr_code_maker, 'design-templates': a_design_templates, 'invitation-maker': a_invitation_maker,
    'gradient-maker': a_gradient_maker,
}

def main():
    os.makedirs(OUT, exist_ok=True)
    cf = OUT + '/credits.json'
    cred = json.load(open(cf, encoding='utf-8')) if os.path.exists(cf) else {'note': 'Hero pictures for the page heroes, composed by scripts/gen-media/hero-art.py from pictures already in this repository (their own credits: assets/photos/landing/credits.json, assets/photos/pages/credits.json, assets/photos/jobs/credits.json). Nothing new was fetched or generated.', 'images': {}}
    for slug in (sys.argv[1:] or list(ART)):
        del used[:]; cv = Canvas(); ART[slug](cv); im = cv.fitted()
        for w in (1040, 640):
            o = im if w == W else im.resize((w, round(H * w / W)), Image.LANCZOS)
            f = '%s/%s-%d.webp' % (OUT, slug, w); o.save(f, 'WEBP', quality=74 if w == W else 80, method=6, alpha_quality=90)
            print(f, os.path.getsize(f) // 1024, 'KB')
        cred['images'][slug] = {'files': [slug + '-640.webp', slug + '-1040.webp'], 'made_from': sorted(set(used)), 'license': 'As the sources (see their credits files); composition is JustEdit\'s own'}
    json.dump(cred, open(cf, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

main()
