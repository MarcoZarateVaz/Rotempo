# Rotempo

Tiempos y seguimiento de reconstrucción de cabezales, spindles y chucks.
PWA instalable (Windows, Android, iOS) que funciona **100 % sin internet**: todos los datos se guardan solo en el dispositivo.

Versión 1.26.0 (Fases 0 a 3 completas; Fase 4 documentada; rediseño visual; registro de tiempos por persona; salud del taller; punch por etapa; saltar y borrar etapas; tiempo extra manual; corregir y borrar tiempos desde el tablero; tablero compacto; festivos, QR desde la app y estimado en el tablero; papelera de trabajos con PIN, comentarios en fotos confirmar la foto al tomarla y mediciones de torque de spindles; secciones plegables en el trabajo; animaciones al cambiar de página; límites de la máquina y check verde de correcto en las mediciones de torque; editor para marcar y escribir en las fotos; cámara dentro de la app y mover marcas; guía paso a paso con animaciones; check verde curvo en el PDF; día de la semana en todos los campos de fecha y hora; arreglos de la revisión automática). Ver [CHANGELOG.md](CHANGELOG.md).

## Qué hace
- Tablero de punch del jefe de área: entrada y salida de cada persona por etapa, trabajos de días o semanas, espera con motivo, captura manual, corregir o borrar tiempos y deshacer. Solo cuenta el horario laboral (con festivos); el tiempo extra se agrega a mano.
- Hoja de horas por día y persona, promedios por pieza, estimados contra el tiempo real y salud del taller.
- PIN con bloqueo, respaldo cifrado (AES-GCM) para guardar o pasar datos a otro dispositivo, modo presentación de solo lectura.
- Modo Empresa:
  - fichas técnicas llegada/salida con comparación, marcado láser y fotos con anotaciones;
  - checklists, refacciones y firma de aprobación;
  - reporte PDF por orden en es/en/it, etiquetas QR (se pueden leer desde la app) y exportación a Excel.
- Tablero con alertas de fecha compromiso y tendencias.
- Español, inglés e italiano (se elige en Ajustes); tema claro y oscuro; botones grandes para el taller.

## Documentación
| Documento | Para qué |
|---|---|
| [docs/INSTALL.md](docs/INSTALL.md) | Guía paso a paso: requisitos, uso en la PC, publicación, instalación en Windows/Android/iPhone, PIN, actualizar, respaldos, cambio de dispositivo y problemas comunes. Compara opciones de hosting |
| [docs/GUIA.es.md](docs/GUIA.es.md) · [en](docs/GUIA.en.md) · [it](docs/GUIA.it.md) | **Guía paso a paso para quien empieza**, con un GIF de cada paso. También publicada en [/guia/](https://marcozaratevaz.github.io/Rotempo/guia/) y enlazada desde la app (Ajustes). Cómo se regenera: [scripts/guide/README.md](scripts/guide/README.md) |
| [docs/MANUAL.es.md](docs/MANUAL.es.md) · [en](docs/MANUAL.en.md) · [it](docs/MANUAL.it.md) | Manual de usuario breve |
| [docs/FUTURE.md](docs/FUTURE.md) | Fase 4: sincronización, cuentas y roles si la empresa lo aprueba (solo documentación) |
| [docs/IMPROVEMENTS.md](docs/IMPROVEMENTS.md) | Mejoras sugeridas |
| [docs/PLAN.md](docs/PLAN.md) | Plan y decisiones del proyecto |

## Requisitos
- [Node.js](https://nodejs.org/) 22 o superior (incluye npm)
- [Git](https://git-scm.com/)

## Uso rápido en tu PC
```bash
npm install          # una sola vez
npm run build
npx vite preview     # http://localhost:4173
```
Para publicar en HTTPS e instalar en el celular, sigue [docs/INSTALL.md](docs/INSTALL.md). Recomendado: Cloudflare Pages con repositorio privado y Cloudflare Access.

## Comandos
| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (http://localhost:5173) |
| `npm run build` | Compila a `dist/` (lo único que se publica) |
| `npm test` | Pruebas de lógica (Vitest) |
| `npm run test:e2e` | Pruebas de flujos en navegador (Playwright: PC, tablet y celular) |
| `npm run icons` | Regenera todos los íconos desde `assets/brand/*.svg` |

## Privacidad
- Sin nube, cuentas, analíticas ni rastreo. La CSP (`connect-src 'self'`) bloquea cualquier conexión externa. Una prueba automática verifica que la app no haga peticiones de red.
- Publicar la app solo sube código e íconos, nunca datos. `noindex` y `robots.txt` evitan que aparezca en buscadores.
- Los únicos caminos para que los datos salgan del dispositivo los inicias tú: el respaldo cifrado (`.rtbk`) y los archivos que exportas (Excel, PDF).
- El PIN se guarda como hash PBKDF2 y nunca va en los respaldos.
- La app no inventa especificaciones, tolerancias ni torques: todo lo captura el usuario. Los datos de prueba son ficticios.

## Calidad
- Unas 58 pruebas de lógica, entre ellas:
  - cronómetro con cierre y bloqueo, pausas, promedios, exclusión de retrabajos y retroactivos;
  - PIN, migraciones de base de datos, respaldo y restauración;
  - Excel, tendencias y un caso de 3 000 trabajos.
- Unas 39 pruebas de navegador en tres tamaños de pantalla.
- Lighthouse 13 (8 de diciembre de 2026, compilación de producción):
  - Rendimiento 100, Accesibilidad 100, Buenas prácticas 100.
  - SEO bajo **a propósito**: `noindex` impide que la app aparezca en buscadores.
  - Lighthouse 13 ya no tiene la categoría "PWA". Su contenido se cubre aparte: manifest completo, service worker con caché total, se puede instalar y funciona sin conexión (probado en e2e).

## Nota sobre SheetJS (Excel)
Excel se genera con SheetJS (`xlsx`). La versión de npm (0.18.5) tiene un aviso de seguridad que afecta a **leer** archivos Excel; Rotempo solo los **escribe**, así que no aplica. Si quieres la versión más nueva, en tu PC ejecuta:
```bash
npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
```
(Ese paquete se descarga una vez al compilar; la app sigue sin conectarse a internet.)

## Estructura
```
src/app        shell, rutas, barra superior
src/views      vista Trabajo y vista Administrativa
src/features   pantallas por función (timer, jobs, sheets, photos, reports, checklists, parts, approval...)
src/domain     tipos y lógica pura (tiempos, promedios, fichas, tendencias)
src/data       base de datos (Dexie), migraciones, repositorios, respaldo, datos de prueba
src/security   PIN, cifrado y huella (WebAuthn)
src/i18n       traducciones es/en/it
src/ui         componentes comunes
assets/brand   logo fuente (SVG)
scripts        generación de íconos
tests          unit (Vitest) y e2e (Playwright)
docs           instalación, manuales, futuro y mejoras
```
