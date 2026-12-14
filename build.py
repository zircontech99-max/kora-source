#!/usr/bin/env python3
"""يبني: dist/kora.html (ملف واحد يعمل دون إنترنت) و dist/page.html (نسخة النشر)."""
import pathlib, re
root = pathlib.Path(__file__).parent
src = (root / 'index.html').read_text(encoding='utf-8')

def between(a, b):
    return src.split(a)[1].split(b)[0]

css = (root / 'css/styles.css').read_text(encoding='utf-8')
files = re.findall(r'src="(js/[^"]+)"', src)
js = '\n'.join((root / f).read_text(encoding='utf-8') for f in files)
assert '</script' not in js

head = between('<!--head-->', '<!--/head-->').replace('<link rel="stylesheet" href="css/styles.css">\n', '')
style = '<style>\n' + css + '</style>\n'
body = between('<!--body-->', '<!--scripts-->')
script = '<script>\n' + js + '</script>\n'

import base64
logo = 'data:image/png;base64,' + base64.b64encode((root / 'icons/logo-96.png').read_bytes()).decode()
head = head.replace('icons/logo-96.png', logo)
body = body.replace('icons/logo-96.png', logo)

dist = root / 'dist'
dist.mkdir(exist_ok=True)
(dist / 'kora.html').write_text(
    '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
    + head + style + '</head>\n<body>' + body + script + '</body>\n</html>\n', encoding='utf-8')
meta = ('<meta name="claude:viewport-fit-sides" content="cover">\n'
        '<meta name="claude:search" content="تطبيق عربي لإدارة مباريات كرة القدم الأسبوعية: لوحة نتيجة، مؤقت مباراة وحساب الوقت المهدر وبدل الضائع، '
        'عدادات وتنبيهات، قرعة، ضربات جزاء وسجل جلسات. Weekly football match timer and scoreboard.">\n')
(dist / 'page.html').write_text(meta + head.lstrip() + style + body + script, encoding='utf-8')
# نسخة التثبيت (PWA): تُرفع كما هي على أي استضافة https
import hashlib, json, shutil
web = dist / 'web'
web.mkdir(exist_ok=True)
pwa_head = ('<link rel="manifest" href="manifest.webmanifest">\n'
            '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
                        '<meta name="theme-color" content="#0b120f">\n'
            '<meta name="apple-mobile-web-app-capable" content="yes">\n'
            '<meta name="apple-mobile-web-app-title" content="إدارة المباريات">\n')
index = (dist / 'kora.html').read_text(encoding='utf-8').replace('</head>', pwa_head + '</head>', 1)
(web / 'index.html').write_text(index, encoding='utf-8')
(web / 'manifest.webmanifest').write_text(json.dumps({
    'name': 'إدارة المباريات', 'short_name': 'المباريات', 'lang': 'ar', 'dir': 'rtl',
    'id': './', 'start_url': './', 'scope': './', 'display': 'standalone',
    'background_color': '#0b120f', 'theme_color': '#0b120f',
    'icons': [{'src': f'{name}-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': purpose}
              for n in (192, 512) for name, purpose in (('icon', 'any'), ('maskable', 'maskable'))],
}, ensure_ascii=False, indent=2), encoding='utf-8')
digest = hashlib.sha1(index.encode())
for icon in sorted((root / 'icons').glob('*.png')):
    if icon.name != 'logo-96.png':
        shutil.copy(icon, web / icon.name)
        digest.update(icon.read_bytes())
version = digest.hexdigest()[:10]
(web / 'sw.js').write_text((root / 'sw.js').read_text(encoding='utf-8').replace('__VERSION__', version), encoding='utf-8')
print('built', len(files), 'scripts')
