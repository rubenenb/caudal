# Caudal · notas para seguir trabajando

App HTML autocontenida (sin CDN) en español. Estilo de la casa: navy/ámbar, Oswald solo para cifras + IBM Plex Sans (embebidas en base64). Modo claro por defecto, oscuro opcional. No poner nombres de persona en el código, en la consola ni en lo que se genera. El repositorio es público: nada de datos personales ni lugares concretos en los datos de ejemplo.

## Estructura
- `src/*.js` + `src/styles.css`: el código, concatenado en este orden por `build.py`: core, calc, ui, pages1, pages2, forms, actions, importer, invest, reports, demo, sync, auto.
- `build.py` → `dist/Caudal Finanzas.html` (versión de archivo, funciona con doble clic, sin sincronización de service worker).
- `make_web.py` → versión instalable en la raíz: `index.html` (añade manifest y registro del service worker), `sw.js` (versión nueva en cada build: red primero 3 s, luego caché), `manifest.webmanifest`, `icons/` (necesita Playwright para dibujarlos).
- `tests/test_sync.py`: varios dispositivos contra un GitHub simulado + funcionamiento sin conexión. `tests/test_smoke.py`: todas las páginas con datos de ejemplo, sin errores de consola. `tests/test_auto.py`: fijos/cuotas automáticos, bandeja de Apple Pay y conciliación con el extracto.

## Compilar y publicar
```
python3 build.py && python3 make_web.py
python3 tests/test_smoke.py && python3 tests/test_sync.py && python3 tests/test_auto.py
git add -A && git commit -m "…" && git push
```
La app se actualiza sola al abrirla con conexión.

## Datos (no romper la compatibilidad)
- Estado en localStorage `caudal.v1` (`blank()`/`migrate()` en core.js). Campos nuevos: valor por defecto en `blank()` y relleno en `migrate()`.
- Sincronización (sync.js) con un repo privado, carpeta `caudal/`: `base.json.gz`, `inv.json.gz` y `mov-AAAA.json.gz` = gzip de `{v:1, app:'caudal', p:{ruta: valor}, mt:{ruta: ms}}`. Rutas: `set`, `meta`, `acc|cat|rec|debt|goal|rule|imp|settle/<id>`, `tx/<año>/<id>`, `inva|invo/<id>`, `invm`. Gana la marca de tiempo más reciente; los borrados viajan como `mt` sin valor. `set.theme`, `lastAcc`, `guide` y `lastBackup` son de cada dispositivo y no viajan.
- Movimientos automáticos (auto.js): fijos/cuotas/cargos de tarjeta al llegar su fecha (`src:'auto'`, `auto:` clave, `prov`, `nr`; borrar uno lo anota en `set.autoSkip`; empieza en `set.autoFrom`) y Apple Pay: una automatización del iPhone (una sola acción, POST) deja cada pago como comentario de un commit del repo de datos, texto «importe;comercio;tarjeta» (`/commits/<set.apSha>/comments`; basta el permiso Contents de la clave). La app los lee al sincronizar (`/comments`), los apunta (`src:'ap'`, id determinista `ap`+hash) y borra el comentario; lo ilegible queda avisado en `set.apBad`. Sigue leyendo también el formato antiguo, archivos `caudal/inbox/ap-AAAAMMDD-HHMMSS.txt` en base64. Al importar un extracto, los provisionales (`prov`) se juntan con el movimiento del banco en vez de duplicarse.
- Precios: CoinGecko (cripto, sin clave), Finnhub (acciones EE. UU., clave del usuario en Ajustes), Frankfurter (divisas).
