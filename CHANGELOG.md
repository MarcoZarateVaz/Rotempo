# Changelog

## [0.1.0] - 2026-12-08 · Fase 0: base

- Proyecto React + TypeScript (estricto) + Vite.
- Tema con variables CSS (claro/oscuro), paleta acero/grafito con acentos de seguridad, fuente Inter incluida localmente.
- Idiomas: español, inglés e italiano, con selector de un toque en todas las pantallas.
- Base de datos local (IndexedDB con Dexie), esquema v1 con las tablas de la Fase 1, catálogos iniciales y reglas de migración.
- Capa de repositorios separada de la interfaz; IDs UUID en todos los registros.
- PWA: manifest completo con accesos directos, service worker que guarda todo en caché, aviso de actualización, botón "Instalar app" y guía para iPhone.
- Seguridad de red: CSP sin conexiones externas, `noindex` y `robots.txt`.
- Logo Rotempo e íconos: favicon (.ico y .svg), 192/512, maskable, apple-touch, pantallas de arranque iOS, mosaicos de Windows e íconos de accesos directos.
- Ajustes: aviso de datos solo locales, medidor de almacenamiento y solicitud de almacenamiento persistente.
- Pruebas: Vitest (base de datos, migraciones, traducciones, almacenamiento) y Playwright en celular, tablet y PC (cero peticiones externas, idioma, tema, CSP, funcionamiento sin internet).
