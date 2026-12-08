# Mejoras sugeridas para el futuro

Ideas que no estaban en el alcance o que quedaron como siguiente paso. Ninguna requiere internet, salvo donde se indica.

## Uso diario
- **Plantillas de trabajo:** crear un trabajo con tipo, modelo, cantidad y etapas ya elegidos en un toque.
- **Escaneo de QR desde la app:** abrir la ficha de una pieza con la cámara dentro de Rotempo (hoy se usa la cámara del teléfono).
- **Notificaciones locales** de fin de jornada y de fechas compromiso, con la app cerrada (depende del soporte de cada sistema).
- **Varias piezas en paralelo:** permitir dos cronómetros (por ejemplo, una pieza en prueba larga mientras se arma otra). Hoy es uno a la vez, a propósito.
- **Firma del técnico** además de la del aprobador.

## Reportes y análisis
- Exportar la hoja de horas semanal directo a PDF para nómina.
- Comparar el tiempo real contra el estimado por trabajo y mostrar la desviación.
- Tablero por cliente: tiempos, retrabajos y fallas por cliente (modo Empresa).
- Filtros de periodo en las tendencias del tablero (hoy: últimas 8 semanas y 90 días).
- Elegir columnas al exportar a Excel.

## Datos y seguridad
- **Cifrado local con el PIN** (descartado al inicio por decisión del usuario): cifrar la base del navegador con una clave derivada del PIN.
- Respaldo automático a una carpeta elegida (File System Access API, solo en Chrome/Edge de escritorio).
- Archivar trabajos viejos en un respaldo y quitarlos del dispositivo para liberar espacio.
- Actualizar SheetJS a la versión 0.20.x desde su CDN oficial (ver README).

## Técnica
- Dividir el código por pantallas (carga diferida) para que la primera carga sea más ligera. Hoy pesa unos 230 KB comprimidos más los módulos de PDF y Excel, que ya se cargan solo al usarse.
- Pruebas de accesibilidad automáticas (axe) en la suite de Playwright.
- Pruebas visuales de los PDF generados.
- Más idiomas (la estructura i18n ya lo permite).

## Compartir (requiere aprobación de la empresa)
- Ver [FUTURE.md](FUTURE.md): sincronización, cuentas y roles.
