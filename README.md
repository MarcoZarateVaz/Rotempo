# Rotempo

Tiempos y seguimiento de reconstrucción de cabezales, spindles y chucks.
PWA instalable (Windows, Android, iOS) que funciona **100 % sin internet**: todos los datos se guardan solo en el dispositivo.

La versión actual y sus cambios están en [CHANGELOG.md](CHANGELOG.md).

## Qué hace
- **Un teléfono por persona.** Cada técnico marca entrada y salida por etapa en su teléfono. Solo cuenta el horario laboral (con festivos); el tiempo extra se agrega aparte.
- **Envío al líder por archivo** (`.rtjob`), sin servidor. El teléfono del líder junta en un solo trabajo lo que mandan varios técnicos.
- **Reporte PDF** por trabajo o por orden, en español, inglés o italiano, con las horas de cada persona. Exportación a Excel.
- Fotos con marcas, cotas y recorte; medidas; torque de spindles y cabezales; cómo llegaron las piezas; grasa.
- Promedios por pieza, estimados y salud del taller.
- PIN con bloqueo, papelera y respaldo cifrado (AES-GCM).
- Español, inglés e italiano (se elige en Ajustes); tema claro y oscuro; botones grandes para el taller.

## Documentación
| Documento | Para qué |
|---|---|
| [docs/INSTALL.md](docs/INSTALL.md) | Guía paso a paso: requisitos, uso en la PC, publicación, instalación en Windows/Android/iPhone, PIN, actualizar, respaldos, cambio de dispositivo y problemas comunes. Compara opciones de hosting |
| [docs/GUIA.es.md](docs/GUIA.es.md) · [en](docs/GUIA.en.md) · [it](docs/GUIA.it.md) | **Guía paso a paso para quien empieza**, con un GIF de cada paso. También publicada en [/guia/](https://marcozaratevaz.github.io/Rotempo/guia/) y enlazada desde la app (Ajustes). Cómo se regenera: [scripts/guide/README.md](scripts/guide/README.md) |
| [docs/MANUAL.es.md](docs/MANUAL.es.md) · [en](docs/MANUAL.en.md) · [it](docs/MANUAL.it.md) | Manual de usuario breve |
| [docs/SERVIDOR.md](docs/SERVIDOR.md) | Para sistemas: Rotempo en el servidor de la empresa, con sincronización automática entre técnicos y líder |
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
- Los únicos caminos para que los datos salgan del dispositivo los inicias tú: el respaldo cifrado (`.rtbk`), los trabajos que envías al líder, los archivos que exportas (Excel, PDF) y, solo si la enciendes, la **sincronización automática**: desde ahí los trabajos salen solos, con cada cambio, hacia el servidor de tu empresa ([docs/SERVIDOR.md](docs/SERVIDOR.md)).
- El PIN se guarda como hash PBKDF2 y nunca va en los respaldos.
- La app no inventa especificaciones, tolerancias ni torques: todo lo captura el usuario. Los datos de prueba son ficticios.

## Calidad
- Pruebas de lógica (`npm test`): tiempos, promedios, envío y unión de trabajos, respaldo, PIN y migraciones de la base de datos. Se corren solas antes de publicar.
- Pruebas de navegador (`npm run test:e2e`) en tres tamaños de pantalla.
- Lighthouse 13 (8 de diciembre de 2026, compilación de producción):
  - Rendimiento 100, Accesibilidad 100, Buenas prácticas 100.
  - SEO bajo **a propósito**: `noindex` impide que la app aparezca en buscadores.
  - Lighthouse 13 ya no tiene la categoría "PWA". Su contenido se cubre aparte: manifest completo, service worker con caché total, se puede instalar y funciona sin conexión (probado en e2e).

## Nota sobre SheetJS (Excel)
Excel se lee (mediciones de spindles) y se escribe con SheetJS (`xlsx`) 0.20.3. La versión de npm (0.18.5) tiene avisos de seguridad y ya no se actualiza, así que el paquete de la página del autor va guardado en `vendor/`.

## Estructura
```
src/app        shell, rutas, barra superior
src/views      vista Trabajo y vista Administrativa
src/features   pantallas por función (control, jobs, punch, photos, torque, reports, backup...)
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
