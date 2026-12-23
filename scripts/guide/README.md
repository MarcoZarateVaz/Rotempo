# Guía paso a paso: cómo se arma

La guía para principiantes vive en dos formas, generadas desde el mismo texto:

- `docs/GUIA.es.md`, `GUIA.en.md`, `GUIA.it.md`: para leer en GitHub.
- `public/guia/es.html`, `en.html`, `it.html` (+ `index.html`, que elige el idioma): se publican con la app en `https://marcozaratevaz.github.io/Rotempo/guia/`. El service worker no las guarda (solo en línea) y la app las abre desde **Ajustes > Guía paso a paso** y desde el tablero vacío.

Las animaciones (`public/guia/gifs/<idioma>/*.gif`) se graban de la app real con datos inventados (el líder importa los archivos de prueba de `tests/fixtures/envios/`): la cámara de prueba filma una pieza dibujada (`fakecam.py`), nunca fotos del taller.

## Cambiar el texto

Edita `content.py` y corre `python3 scripts/guide/build.py`.

## Volver a grabar los GIFs (cuando cambia la pantalla)

Necesita Node, Python 3 con Pillow, ffmpeg y pdftoppm (poppler).

```sh
npm run build && npx vite preview --port 4173 --strictPort &   # la app en http://localhost:4173/
python3 scripts/guide/fakecam.py                               # dibuja la pieza para la cámara de prueba
for l in es en it; do
  node scripts/guide/record-tech.mjs $l     # GIFs 01 a 11: teléfono de técnico (primer uso, trabajo, entrada/salida, control rápido, etapas, fotos, cómo llegaron, torque, olvidé marcar, pasar a un compañero, enviar al líder)
  node scripts/guide/record-lead.mjs $l     # GIFs 12 a 15: teléfono del líder (importar archivos, PDF, entregado a almacén, respaldo)
done
python3 scripts/guide/build.py
```

`PW_CHROMIUM_PATH` elige otro Chromium y `GUIDE_URL` otra dirección de la app. Los textos de la franja de abajo de cada GIF están en `caps.mjs`; los nombres de los botones se leen de `src/i18n/locales`, así que siguen a la app. Si un paso falla, queda una captura en `scripts/guide/.tmp/`. Para encontrar rápido qué cambió en la app, ensaya antes con `GUIDE_REHEARSE=1`: recorre todos los pasos sin grabar.
