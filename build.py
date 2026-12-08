#!/usr/bin/env python3
"""Compila Caudal en un único HTML autocontenido (sin CDN)."""
import base64, re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / 'src'
FONTS = SRC / 'fonts'
ORDER = ['core.js', 'calc.js', 'ui.js', 'pages1.js', 'pages2.js', 'forms.js', 'actions.js', 'importer.js', 'invest.js', 'reports.js', 'demo.js', 'sync.js', 'auto.js']

def font(family, path, weight):
    b64 = base64.b64encode((FONTS / path).read_bytes()).decode()
    return f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{b64}) format('woff2')}}"

faces = [
    font('Oswald', 'oswald-latin-500-normal.woff2', 500),
    font('IBM Plex Sans', 'ibm-plex-sans-latin-400-normal.woff2', 400),
    font('IBM Plex Sans', 'ibm-plex-sans-latin-500-normal.woff2', 500),
    font('IBM Plex Sans', 'ibm-plex-sans-latin-600-normal.woff2', 600),
]
css = (SRC / 'styles.css').read_text()
js = '\n'.join((SRC / f).read_text() for f in ORDER)
icon = "data:image/svg+xml," + re.sub(r'\s+', ' ', """<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230a1322'/><path d='M6 21c3.3-6.6 5.7-6.6 10 0s6.7 6.6 10 0' fill='none' stroke='%23f2a93b' stroke-width='2.6' stroke-linecap='round'/><path d='M6 13c3.3-6.6 5.7-6.6 10 0s6.7 6.6 10 0' fill='none' stroke='%23f2a93b' stroke-opacity='.45' stroke-width='2.6' stroke-linecap='round'/></svg>""")
html = f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f5f7fb">
<script>try{{document.documentElement.dataset.theme=localStorage.getItem("caudal.v1.theme")||"light"}}catch(e){{document.documentElement.dataset.theme="light"}}</script>
<title>Caudal · Finanzas personales</title>
<link rel="icon" href="{icon}">
<style>
{''.join(faces)}
{css}
</style>
</head>
<body>
<noscript>Caudal necesita JavaScript activado.</noscript>
<script>
{js}
</script>
</body>
</html>
"""
out = ROOT / 'dist' / 'Caudal Finanzas.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, f"{out.stat().st_size/1024:.0f} KB")
