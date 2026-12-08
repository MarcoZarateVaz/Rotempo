# Plan inicial: app de tiempos y seguimiento de reconstrucción

Estado: **aprobado el 2026-12-08** (nombre Rotempo, plan y recomendaciones). Agregado: registro de horas para trabajos de varios días (sección 3.1).

---

## 1. Resumen

PWA instalable (Windows, Android, iOS) que funciona 100 % sin internet. Todos los datos viven en IndexedDB del dispositivo. La única forma de mover datos es un archivo de respaldo cifrado. No hay cuentas, nube, analíticas ni peticiones externas, y una CSP estricta (`connect-src 'self'`, sin dominios externos) lo hace cumplir.

## 2. Plan por fases

Cada fase termina con: pruebas automáticas en verde, demo (capturas o la app corriendo), mini guía de uso, entrada en CHANGELOG y tu aprobación.

| Fase | Contenido | Entregable para revisar |
|---|---|---|
| **0. Base** | Proyecto Vite + React + TS estricto, Tailwind con variables de tema, i18n (es/en/it), Dexie con migraciones, CSP, PWA (manifest + SW), fuentes locales, logo aprobado y todos los íconos, pruebas configuradas | App vacía instalable que abre sin internet, con selector de idioma y tema |
| **1a. Seguridad y datos** | Asistente inicial, PIN (PBKDF2), bloqueo por inactividad, espera progresiva, biometría opcional, "Olvidé mi PIN", respaldo cifrado exportar/importar (reemplazar o combinar), almacenamiento persistente y medidor de espacio, datos de prueba, borrar todo | Flujo completo PIN + respaldo/restauración probado |
| **1b. Tiempos (núcleo)** | Trabajos, tipos, modelos, estados, modo Personal/Empresa, cronómetro por etapas o total, pausas con motivo, un solo cronómetro activo, deshacer, retroactivos, correcciones con historial, promedios/mediana/min/max, exclusión de retrabajos, estimador, Vista Trabajo y Vista Administrativa, Wake Lock | Medición real en el banco |
| **2. Fichas y evidencias** | Catálogo de modelos con adjuntos, ficha llegada/salida, comparación con tolerancias, marcado láser, fotos con etiquetas, anotaciones y compresión, historial por serie | Ficha completa de una pieza demo |
| **3. Gestión y reportes** | Checklists, refacciones, fecha compromiso, búsqueda, tablero, Excel, PDF por orden, QR, firma, historial de cambios, dictado, modo presentación | Reporte PDF/Excel de una orden demo |
| **4. Futuro** | Solo documento: sincronización, cuentas y roles, costos | `docs/FUTURE.md` |
| **Cierre** | README, manual es/en/it, guía de instalación paso a paso, comparativa de hosting, Lighthouse, pruebas de rendimiento | Entrega final |

Propongo dividir tu Fase 1 en 1a y 1b porque es muy grande; así revisas la seguridad antes de que haya datos reales.

## 3. Arquitectura

```
UI (React, rutas, vistas Trabajo/Admin)
   │  solo habla con ↓
Stores (Zustand): sesión/bloqueo, cronómetro activo, preferencias
   │
Servicios de dominio (lógica pura, probada con Vitest)
   timer · stats/estimator · backup · crypto · pin · migrations
   │
Repositorios (interfaces: JobRepo, StageRepo, PhotoRepo…)
   │  implementación actual ↓   (mañana podría haber otra con sync)
Dexie / IndexedDB  (+ Blobs para fotos y adjuntos)
```

Decisiones clave:

- **El cronómetro no cuenta en memoria.** Guarda eventos con marca de tiempo (`start`, `pause`, `resume`, `stop`). El tiempo mostrado = suma de intervalos calculada desde esos eventos y `Date.now()`. Así es correcto aunque se cierre la app, se bloquee el teléfono o se reinicie la PC. El tick visual (cada segundo) solo redibuja.
- **Un solo intervalo abierto a la vez** se garantiza en una transacción de Dexie: iniciar uno cierra/pausa el otro.
- **Deshacer**: cada acción del cronómetro se guarda como evento; deshacer revierte el último evento (con límite de tiempo y registro en historial).
- **Correcciones**: toda edición guarda `updatedAt` y una entrada en `auditLog` (antes/después).
- **Lógica pura separada de la UI**: promedios, estimador, cifrado y migraciones se prueban sin navegador.
- **IDs UUID v4** (`crypto.randomUUID()`), `createdAt`/`updatedAt`/`deletedAt` (borrado suave) en todas las tablas: deja el camino listo para sincronizar en el futuro sin reescribir.
- **Modo Personal**: los campos sensibles no se muestran ni se guardan. Si cambias de Empresa a Personal, los datos de empresa ya capturados se ocultan, no se borran (te lo preguntaría, ver dudas).
- **Sin red**: CSP en `index.html` y en cabeceras del hosting, prueba de Playwright que falla si sale cualquier petición fuera del origen.

### 3.1 Trabajos de varios días: registro de horas tipo reloj checador

Un trabajo puede durar días o semanas, así que el tiempo se guarda como **sesiones** (entrada/salida), igual que una hoja de horas para nómina:

- **Botones Iniciar / Terminar** (entrada y salida) en la Vista Trabajo. Cada par crea una sesión con fecha y hora de inicio y fin. Un trabajo acumula todas las sesiones que hagan falta, en días distintos.
- **Captura manual**: fecha y hora de inicio + fecha y hora de fin, para registrar o corregir una sesión (por ejemplo, si olvidaste checar).
- En modo por etapas, la sesión pertenece a la etapa activa; una etapa también puede repartirse en varios días.
- **Jornada laboral configurable** (por defecto lun–vie 8:00–17:00, editable). Sirve para:
  - avisar si un cronómetro sigue encendido después del fin de jornada ("¿olvidaste terminar?") y ofrecer cortarlo a la hora de salida;
  - calcular **días laborales** transcurridos.
- Cada trabajo muestra: fecha de inicio (primera sesión), fecha de fin, **horas trabajadas** (suma de sesiones), horas de espera, días calendario y días laborales.
- **Hoja de horas** por día y por semana: horas por trabajo, total del día y de la semana. Se agrega a la Fase 1b; la exportación a Excel queda en la Fase 3.
- Los promedios y el estimador usan **horas trabajadas**, nunca el tiempo de calendario.

Librerías (todas empaquetadas localmente): React 18/19, React Router, Zustand, Dexie, i18next + react-i18next, Tailwind, vite-plugin-pwa (Workbox), SheetJS (desde su tarball oficial, la versión de npm está desactualizada), pdf-lib o jsPDF, `qrcode` (generar), `@fontsource/inter`, Vitest, Playwright. Biometría con WebAuthn (sin servidor, ver 7.4).

## 4. Estructura de carpetas

```
rotempo/
├─ public/
│  ├─ icons/            favicon, 192, 512, maskable, apple-touch, splash iOS, Windows
│  ├─ robots.txt        Disallow: /
│  └─ fonts/            (si no se usa @fontsource)
├─ src/
│  ├─ app/              App.tsx, router, layout, providers
│  ├─ views/
│  │  ├─ work/          Vista Trabajo (banco)
│  │  └─ admin/         Tablero, historial, catálogos, reportes, ajustes
│  ├─ features/         jobs, timer, stages, pauses, stats, estimator, setup-wizard,
│  │                    lock, backup, settings, (fase 2) sheets, laser, photos,
│  │                    (fase 3) parts, checklists, reports, qr, signature
│  ├─ domain/           tipos y lógica pura: timer.ts, stats.ts, estimator.ts…
│  ├─ data/
│  │  ├─ db.ts          esquema Dexie + versiones/migraciones
│  │  ├─ repositories/  interfaces + implementación Dexie
│  │  └─ seed/          datos de prueba ficticios (Cliente A, Modelo Demo 1, DEMO-001)
│  ├─ security/         pin.ts (PBKDF2), crypto.ts (AES-GCM), lock store, webauthn.ts
│  ├─ stores/           Zustand
│  ├─ i18n/             es.json, en.json, it.json, config
│  ├─ ui/               componentes base (BigButton, Gauge, StatusBadge…)
│  ├─ theme/            tokens.css (paletas claro/oscuro, vistas)
│  └─ pwa/              registro SW, aviso de actualización, botón instalar
├─ tests/
│  ├─ unit/             Vitest
│  └─ e2e/              Playwright (incluye prueba "cero peticiones de red")
├─ docs/                PLAN.md, INSTALL.md, HOSTING.md, FUTURE.md, manual es/en/it
├─ scripts/             generate-icons.ts (desde el SVG)
├─ README.md · CHANGELOG.md · IMPROVEMENTS.md
└─ vite.config.ts · tailwind.config.ts · tsconfig.json (strict)
```

## 5. Modelo de datos (IndexedDB / Dexie)

Todas las tablas incluyen: `id` (UUID), `createdAt`, `updatedAt`, `deletedAt?`.

### Fase 1

| Tabla | Campos principales |
|---|---|
| `settings` | (registro único) `language`, `theme`, `dataMode: 'personal'\|'company'`, `lockTimeoutMin: 0\|1\|5\|15\|30`, `adminRequiresPin`, `longTimerWarnMin`, `backupReminderDays`, `lastBackupAt`, `wakeLock`, `encryptionEnabled` |
| `security` | `pinHash`, `pinSalt`, `pinIterations`, `failedAttempts`, `lockedUntil`, `webauthnCredentialId?` |
| `jobTypes` | `name`, `code` (código propio), `active`, `order` — semilla: cabezal, spindle, chuck |
| `models` | `jobTypeId`, `name`, `code`, `active` |
| `stageTemplates` | `name`, `defaultOrder` — semilla: desarmado, limpieza, inspección, verificación de partes de almacén, armado, calibración, marcado láser, prueba final |
| `stageConfigs` | `jobTypeId`, `modelId?`, `stageTemplateId`, `order`, `active` (la del modelo sobreescribe la del tipo) |
| `pauseReasons` | `name`, `isWaiting` (cuenta como espera o no), `active` — semilla: falta de partes, parte equivocada, comida, urgencia, otro |
| `jobs` | `jobTypeId`, `modelId`, `quantity`, `notes`, `status` (received, in_progress, waiting_parts, testing, done, shipped), `timingMode: 'stages'\|'total'`, `isRework`, `excludeFromStats`, `isRetroactive`, `receivedAt`, `closedAt?` · **solo Empresa:** `customerId?`, `orderNumber?` |
| `jobItems` | (solo Empresa) `jobId`, `serialNumber?`, `position?` |
| `customers` | (solo Empresa) `name`, `code` |
| `jobStages` | `jobId`, `stageTemplateId`, `order`, `status`, `excludeFromStats` |
| `workSchedule` | días laborales, hora de entrada y salida, comida (en `settings`) |
| `timeEntries` (sesiones) | `jobId`, `jobStageId?` (null = tiempo total), `kind: 'work'\|'pause'`, `pauseReasonId?`, `startAt`, `endAt?` (null = abierto), `source: 'live'\|'manual'`, `note?` |
| `timerEvents` | `jobId`, `type`, `at`, `payload` — para deshacer |
| `auditLog` | `entity`, `entityId`, `action`, `before`, `after`, `at` |

Promedios: se calculan a partir de `timeEntries` con `kind='work'`, divididos entre `quantity` para el "por pieza". Un trabajo con `timingMode='total'` solo alimenta promedios totales, nunca por etapa. Los marcados como retrabajo/especial se excluyen si así lo eliges en el filtro.

### Fase 2 y 3 (resumen)

`modelAttachments` (Blob, tipo, nombre), `referenceSpecs` (modelo, cliente?, campo, valor, unidad, tolerancia), `sheetFieldDefs` (campos editables por tipo/modelo), `itemSheets` (`jobItemId`, `phase: 'arrival'\|'departure'`, valores, lecturas de torque[], unidad, motivos de diferencia), `laserMarks` (texto, ubicación, parámetros, verificado, remarcados[]), `photos` (Blob comprimido, Blob original?, etiquetas, anotaciones vectoriales, enlace a pieza/trabajo/etapa/modelo), `checklists`/`checklistResults`, `partsUsed`, `approvals` (nombre, fecha, firma PNG).

Las migraciones son versiones de Dexie con funciones `upgrade` que solo agregan o transforman, nunca borran. Hay una prueba por migración con datos de la versión anterior.

## 6. Nombres propuestos

Revisé que suenen bien en los tres idiomas. **No hice búsqueda de marcas registradas**: antes de proponerla a la empresa conviene revisar en el IMPI / EUIPO.

1. **Rotempo** (recomendado) — *rotación + tempo*. Se lee igual en español, inglés e italiano y evoca piezas que giran (spindle, chuck) y tiempo.
2. **Fasecron** — *fase + crono*. "Fase" es igual en español e italiano y se entiende en inglés (*phase*). Describe justo lo que hace: medir por etapas.
3. **Cronora** — *crono + hora/ora*. Suave y fácil de pronunciar en los tres idiomas.

## 7. Logo (borrador)

Engrane de 8 dientes en acero/grafito con carátula de cronómetro y aguja en amarillo de seguridad. Archivos en `plan/logo/`: `logo-light.svg`, `logo-dark.svg`, `icon.svg`, `icon-dark.svg`, `icon-mono.svg` y `preview.png`.

- A 16 px las marcas de la carátula se pierden; para el favicon haría una versión simplificada (engrane + aguja, sin marcas).
- La tipografía del logo será Inter Bold convertida a trazos en la versión final, para que no dependa de fuentes instaladas.
- Los íconos finales (favicon, PNG, maskable, apple-touch, splash, Windows) se generan solo después de que apruebes el logo.

Paleta propuesta (variables CSS):

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--steel` | #3A424C | #9AA6B2 | estructura, bordes |
| `--graphite` | #1E2329 | #F4F6F8 | texto |
| `--surface` | #F4F6F8 | #1E2329 | fondo |
| `--safety-yellow` | #E8A800 | #FFC21A | acento, aguja, avisos |
| `--ok-green` | #1F8A4C | #3CCB7F | en tiempo / correcto |
| `--alert-red` | #C62828 | #FF6B6B | atraso / fuera de especificación |

Siempre acompañados de ícono + texto (nunca solo color).

## 8. PIN, cifrado y lo que protege

### 8.1 Cómo se guarda el PIN
Solo como hash PBKDF2-SHA256 con salt aleatorio de 16 bytes y muchas iteraciones (≈600 000, ajustable según la velocidad del celular). Nunca en texto.

### 8.2 Qué protege el PIN (sin cifrado local)
- **Sí protege:** que alguien que toma tu teléfono o PC desbloqueado abra la app y vea o cambie tus datos desde la interfaz.
- **No protege:** a alguien con conocimientos técnicos que abra las herramientas de desarrollador del navegador o copie la carpeta del perfil. Los datos de IndexedDB están en el disco **sin cifrar** por la app (sí quedan protegidos por el cifrado del propio dispositivo: BitLocker en Windows, cifrado de Android/iOS si tienes bloqueo de pantalla).
- **No protege** contra borrar los datos del navegador o desinstalar la app: eso borra todo. Por eso existe el respaldo.
- Con un PIN de 4–8 dígitos hay como máximo 100 millones de combinaciones: la espera progresiva frena a una persona, pero no a alguien que copie el hash y lo ataque fuera de la app.

### 8.3 Opción: cifrar los datos locales con una clave derivada del PIN
Cómo funcionaría: al desbloquear, el PIN genera (PBKDF2) una clave que descifra una "clave maestra"; con ella se cifran con AES-GCM los campos sensibles y las fotos antes de guardarlos. La clave solo existe en memoria mientras la app está desbloqueada.

- **Ventaja:** aunque alguien copie la base de datos del dispositivo o use las herramientas del navegador, ve solo datos cifrados.
- **Riesgos y costos:**
  - **Olvidar el PIN = perder todo lo que no esté respaldado.** No hay forma de recuperarlo, ni yo ni nadie.
  - Un PIN numérico corto es débil como clave: alguien con la copia y tiempo podría probar todas las combinaciones. Protege bien contra curiosos, no contra un ataque decidido.
  - **El cronómetro "sigue contando bloqueado"** sigue funcionando (las marcas de tiempo del intervalo activo se guardarían sin cifrar, que no son sensibles), pero búsquedas, filtros y promedios requieren descifrar, lo que hace la app algo más lenta con muchos datos.
  - Más complejidad: cambiar el PIN obliga a recifrar la clave maestra; la biometría no puede abrir los datos por sí sola (seguiría pidiendo PIN al abrir la app).

**Mi recomendación:** empezar **sin cifrado local** (modo Personal no guarda datos sensibles), con respaldos cifrados siempre, y dejar la arquitectura preparada para activarlo después. Si vas a usar el modo Empresa con datos de clientes en el celular, entonces sí lo activaría. **La decisión es tuya.**

### 8.4 Huella / Face ID
Con WebAuthn (llaves de acceso del propio dispositivo, sin servidor). Funciona como atajo para desbloquear, el PIN siempre queda como respaldo. Sin servidor, la verificación es local y menos estricta que en un sitio con backend: es comodidad, no seguridad extra. En iPhone requiere iOS 16+ instalada desde Safari.

### 8.5 Respaldo cifrado
Archivo `.rtbk` (ZIP interno con JSON + fotos), cifrado con AES-GCM 256 y clave derivada de una **contraseña de respaldo** (distinta del PIN, recomendada larga) con PBKDF2 y salt propio. Al importar: reemplazar todo o combinar por UUID y `updatedAt` (gana el más reciente, sin duplicados).

## 9. Límites de almacenamiento

| Plataforma | Límite aproximado | Riesgo de borrado |
|---|---|---|
| **Windows** (Edge/Chrome) | Hasta ~60 % del disco por sitio | Bajo si la app está instalada y se concede almacenamiento persistente; se borra si limpias datos del navegador o desinstalas |
| **Android** (Chrome) | Hasta ~60 % del almacenamiento libre/total por sitio | Igual que Windows; con poco espacio el sistema puede limpiar sitios no persistentes |
| **iPhone** (Safari, iOS 17+) | Hasta ~60 % del disco para la app instalada en inicio | Safari borra datos de sitios **no visitados en 7 días**, pero esa regla **no aplica** a la app añadida a la pantalla de inicio. Los datos de la app instalada son **distintos** de los de Safari: lo capturado en Safari no aparece en la app instalada |

La app pedirá `navigator.storage.persist()`, mostrará uso/disponible con `navigator.storage.estimate()` y avisará al pasar el 80 %. Con fotos, el espacio se va rápido: por eso la compresión configurable en Fase 2.

Fuentes: [WebKit – Updates to Storage Policy](https://webkit.org/?p=14403), [MDN – Storage quotas and eviction criteria](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [web.dev – Persistent storage](https://web.dev/i18n/es/persistent-storage/).

## 10. Decisiones tomadas (2026-12-08)

Nombre Rotempo; logo aprobado; sin cifrado local al inicio; repositorio privado en GitHub + copia en la PC; Fase 1 dividida en 1a/1b; en las demás dudas se aplican los valores recomendados (cantidad cronometrada en conjunto, tres categorías de pausa, ocultar datos al pasar a Personal, aviso a las 4 h y al fin de jornada, deshacer la última acción del cronómetro).

## 10.1 Dudas originales

1. **Nombre:** ¿Rotempo, Fasecron, Cronora u otro?
2. **Logo:** ¿te gusta el engrane con carátula y aguja amarilla, o ajusto algo (dientes, colores, aguja)?
3. **Cifrado local con el PIN:** ¿sin cifrado (recomendado para empezar) o con cifrado?
4. **Repositorio:** ¿dónde quieres el código? Opciones: (a) un repositorio privado nuevo en tu GitHub que creo yo, y además copia en `C:\Users\marco_s47g\Desktop\Proyectos\TIMES`; (b) solo la carpeta de tu PC. Recomiendo (a) porque Cloudflare Pages/Netlify publican desde GitHub.
5. **Fase 1 dividida** en 1a (seguridad y datos) y 1b (tiempos): ¿de acuerdo?
6. **Cantidad > 1:** cuando un trabajo tiene, por ejemplo, 4 cabezales iguales, ¿se cronometran juntos (un tiempo ÷ 4 = por pieza) o a veces cada pieza por separado? Propongo juntos por defecto, con opción por pieza en modo Empresa.
7. **Pausas de "espera" vs. trabajo:** ¿"comida" cuenta como espera, o como tiempo que no cuenta para nada? Propongo tres categorías: trabajo, espera (partes, urgencia) y no laborable (comida).
8. **Cambio de Empresa a Personal:** ¿ocultar los datos de empresa ya capturados (recomendado) o borrarlos?
9. **Aviso de cronómetro largo:** ¿cuánto es "demasiado"? Propongo 4 horas por defecto, configurable.
10. **Deshacer:** ¿basta con deshacer la última acción del cronómetro durante 10 minutos, o lo quieres para cualquier edición?
11. **Dispositivos:** ¿qué celular usas (Android o iPhone) para priorizar pruebas en ese tamaño?
