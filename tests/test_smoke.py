import sys, json
from playwright.sync_api import sync_playwright
from pathlib import Path
URL = (Path(__file__).resolve().parent.parent / 'dist' / 'Caudal Finanzas.html').as_uri()
PAGES = ['inicio','movimientos','presupuesto','fijos','tarjetas','deudas','ahorro','inversiones','cuentas','informes','ajustes']
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp, mobile in [('d', {'width':1366,'height':900}, False), ('m', {'width':390,'height':844}, True)]:
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append(f'{name} console {m.type}: {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append(f'{name} pageerror: {e}'))
        pg.goto(URL); pg.wait_for_timeout(400)
        
        pg.click('.sh-f >> text=Ver con datos de ejemplo'); pg.wait_for_timeout(500)
        for pname in PAGES:
            pg.evaluate(f"location.hash='{pname}'"); pg.wait_for_timeout(350)
            txt = pg.inner_text('#page')
            if 'NaN' in txt or 'undefined' in txt or 'Algo ha fallado' in txt: errs.append(f'{name} {pname}: texto sospechoso: ' + [l for l in txt.split('\n') if 'NaN' in l or 'undefined' in l or 'fallado' in l][0][:200])
        ctx.close()
    b.close()
print('\n'.join(errs) if errs else 'Sin errores')
