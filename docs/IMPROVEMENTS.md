# Mejoras sugeridas para el futuro

Ideas que no estaban en el alcance o que quedaron como siguiente paso. Ninguna requiere internet, salvo donde se indica.

## Uso diario
- **Plantillas de trabajo:** guardar combinaciones frecuentes (hoy ya se puede **Duplicar** un trabajo).
- **Notificaciones locales** de fin de jornada y de fechas compromiso, con la app cerrada (depende del soporte de cada sistema).
- **Firma del técnico** además de la del aprobador.

## Reportes y análisis
- Exportar la hoja de horas semanal directo a PDF para nómina.
- Tablero por cliente: tiempos, retrabajos y fallas por cliente (modo Empresa).
- Filtros de periodo en las tendencias del tablero (hoy: últimas 8 semanas y 90 días).
- Elegir columnas al exportar a Excel.

## Datos y seguridad
- **Cifrado local con el PIN** (descartado al inicio por decisión del usuario): cifrar la base del navegador con una clave derivada del PIN.
- Respaldo automático a una carpeta elegida (File System Access API, solo en Chrome/Edge de escritorio). Requiere guardar la contraseña del respaldo en el dispositivo o pedirla cada vez.
- Archivar trabajos viejos en un respaldo y quitarlos del dispositivo para liberar espacio.
- Actualizar SheetJS a la versión 0.20.x desde su CDN oficial (ver README).

## Técnica
- Cargar solo el idioma activo (hoy van los tres en el archivo principal). Las pantallas de Administración ya se cargan al abrirlas (1.12.0).
- Pruebas de accesibilidad automáticas (axe) en la suite de Playwright.
- Pruebas visuales de los PDF generados.
- Más idiomas (la estructura i18n ya lo permite).

## Compartir (requiere aprobación de la empresa)
- Ver [FUTURE.md](FUTURE.md): sincronización, cuentas y roles.
