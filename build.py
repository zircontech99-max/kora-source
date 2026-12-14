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
print('built', len(files), 'scripts')
