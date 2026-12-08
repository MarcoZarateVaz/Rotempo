# Rotempo

Tiempos y seguimiento de reconstrucción de cabezales, spindles y chucks.
PWA instalable (Windows, Android, iOS) que funciona **100 % sin internet**: todos los datos se guardan solo en el dispositivo.

> Estado: Fase 0 (base). Ver [docs/PLAN.md](docs/PLAN.md) y [CHANGELOG.md](CHANGELOG.md).

## Requisitos

- [Node.js](https://nodejs.org/) 22 o superior (incluye npm)
- [Git](https://git-scm.com/)

## Uso en tu PC

```bash
npm install        # una sola vez
npm run dev        # modo desarrollo: http://localhost:5173
```

Versión final, igual a la que se publica (incluye el modo sin internet):

```bash
npm run build
npx vite preview   # http://localhost:4173
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila a `dist/` |
| `npm test` | Pruebas de lógica (Vitest) |
| `npm run test:e2e` | Pruebas de flujos en navegador (Playwright) |
| `npm run icons` | Regenera todos los íconos desde `assets/brand/*.svg` |

## Privacidad

- Sin nube, cuentas, analíticas ni rastreo. La CSP bloquea cualquier conexión externa.
- Para pasar datos entre dispositivos solo existe el respaldo cifrado (a partir de la Fase 1a).
- Publicar la app solo sube el código y los íconos, nunca datos.

## Estructura

```
src/app        shell, rutas, barra superior
src/views      vista Trabajo y vista Administrativa
src/domain     tipos y lógica pura
src/data       base de datos (Dexie), migraciones, repositorios, datos iniciales
src/i18n       traducciones es/en/it
src/pwa        service worker, actualización, instalación
assets/brand   logo fuente (SVG)
scripts        generación de íconos
tests          unit (Vitest) y e2e (Playwright)
```
