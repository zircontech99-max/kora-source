#!/usr/bin/env python3
"""يولّد أيقونات التطبيق من assets/icon-original.png (يحتاج Pillow)."""
import pathlib
from PIL import Image, ImageDraw, ImageFilter
root = pathlib.Path(__file__).parent
src = Image.open(root / 'assets/icon-original.png').convert('RGB').crop((109, 97, 1146, 1142)).resize((1040, 1040), Image.LANCZOS)
mask = Image.new('L', (4160, 4160), 0)
ImageDraw.Draw(mask).rounded_rectangle((8, 8, 4151, 4151), radius=880, fill=255)
mask = mask.resize((1040, 1040), Image.LANCZOS)

# الأيقونة المستديرة بزوايا شفافة
rounded = src.convert('RGBA')
rounded.putalpha(mask)

# خلفية تملأ المربع كاملًا (لأندرويد وآيفون اللذين يقصّان الزوايا بأنفسهما)
# تُملأ الزوايا بمدّ ألوان أقرب بكسل داخل الحافة المستديرة
def extend_corners(img, r=232):
    out, a, b = img.copy(), img.load(), None
    b = out.load()
    for cx, cy, xs, ys in ((r, r, range(r), range(r)), (1039 - r, r, range(1040 - r, 1040), range(r)),
                           (r, 1039 - r, range(r), range(1040 - r, 1040)), (1039 - r, 1039 - r, range(1040 - r, 1040), range(1040 - r, 1040))):
        for x in xs:
            for y in ys:
                d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
                if d > r - 18:
                    k = (r - 18) / d
                    b[x, y] = a[round(cx + (x - cx) * k), round(cy + (y - cy) * k)]
    return out

bg = extend_corners(src).convert('RGBA')

def full(scale):
    if scale == 1:
        return bg.convert('RGB')
    out = bg.copy()
    n = round(1040 * scale)
    soft = rounded.resize((n, n), Image.LANCZOS)
    a = soft.getchannel('A').filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(14))
    soft.putalpha(a)
    out.alpha_composite(soft, ((1040 - n) // 2, (1040 - n) // 2))
    return out.convert('RGB')

out = root / 'icons'
out.mkdir(exist_ok=True)
for size in (192, 512):
    rounded.resize((size, size), Image.LANCZOS).save(out / f'icon-{size}.png', optimize=True)
    full(0.9).resize((size, size), Image.LANCZOS).save(out / f'maskable-{size}.png', optimize=True)
full(1.0).resize((180, 180), Image.LANCZOS).save(out / 'apple-touch-icon.png', optimize=True)
rounded.resize((96, 96), Image.LANCZOS).save(out / 'logo-96.png', optimize=True)
