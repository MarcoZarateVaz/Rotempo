# Manual de usuario breve: Rotempo

Rotempo registra el tiempo y el seguimiento de la reconstrucción de cabezales, spindles y chucks. Funciona sin internet y guarda todo **solo en tu dispositivo**.

## 1. Primer uso
1. Elige el idioma (español, English, italiano). Puedes cambiarlo arriba a la derecha en cualquier momento.
2. Crea un PIN de 4 a 8 dígitos.
3. Lee el aviso: si borras los datos del navegador se pierde la información. **Haz respaldos.**
4. Para explorar, ve a **Ajustes > Cargar datos de prueba**. Los datos son ficticios: Cliente A, Modelo Demo 1, Serie DEMO-001.
5. Para probar **Descargar PDF** y **Compartir** sin tocar tus datos: **Ajustes > PDF de ejemplo > Ver 5 ejemplos**. Son cinco trabajos ficticios guardados aparte.

## 2. Dos vistas
- **Trabajo:** el **tablero de punch** del jefe de área, con botones grandes para usar en el taller (con guantes). Varios trabajos pueden estar abiertos a la vez.
- **Administración:**
  - **Tablero:** trabajos abiertos, horas de la semana, atrasos y tendencias.
  - **Trabajos**, **Hoja de horas**, **Promedios**, **Salud del taller**, **Personal**, **Catálogos**, **Reportes** y **Ajustes**.

## 3. Registrar un trabajo
1. **Nuevo trabajo:** tipo, modelo, cantidad, orden de trabajo, cliente, fecha de llegada y fecha compromiso (opcional).
   - En modo Empresa también capturas números de serie o posiciones.
2. Elige cómo medir: **por etapas** (desarmado, limpieza, inspección…) o **solo tiempo total**.
3. Da de alta a tu gente en **Administración > Personal** (técnicos, jefes de área, managers). Por defecto solo los técnicos cuentan para los promedios.
4. En **Trabajo**, cada trabajo abierto muestra solo **las etapas en curso**: la actual, la siguiente, las que tienen gente y las que quedaron en pausa. **Ver las N etapas** muestra todas, también las terminadas. El tiempo se marca **por etapa**:
   - **Entrada** en una etapa: eliges a las personas y la hora (viene la actual; se puede mover atrás si se olvidó marcar). Si alguien ya estaba en otra etapa o trabajo, ese registro se cierra solo.
   - **Salida** de una etapa: así se **pausa**. Se puede entrar y salir de la misma etapa las veces que haga falta; todos los tiempos se suman. Una etapa ya trabajada sin nadie marcado aparece **En pausa**.
   - **Tiempos de una etapa**: toca la línea "N tiempos · horas" debajo de la etapa (o **⋯ > Ver y corregir tiempos**). Ahí ves cada tiempo con quién y a qué hora, y puedes marcar **Salida** a la hora en que la persona se fue, **Editar** el inicio y el fin, **Borrar** un tiempo iniciado por error (pide confirmación) o **Agregar tiempo**. Todo queda en el historial de cambios del trabajo.
   - **Terminar etapa** es aparte: saca a quien siga en ella y ofrece marcarlos en la siguiente etapa. Una etapa terminada se reabre si alguien marca entrada en ella.
   - El botón **⋯** de cada etapa permite **Saltar etapa** (queda como terminada sin trabajarla y no cuenta en los promedios), **Cancelar terminado / Cancelar salto** (reabre una etapa terminada o saltada por error, con sus tiempos) y **Borrar etapa** (por si se agregó por error; sus tiempos se quedan en el trabajo sin etapa). Todo se puede deshacer durante 10 minutos.
   - Puede haber personas en distintas etapas del mismo trabajo al mismo tiempo.
   - **Foto** en cada etapa y foto general del trabajo.
5. Otros botones:
   - Arriba, el menú **Persona** muestra dónde está cada quien, con **Entrada**, **Cambiar** y **Salida**.
   - **En espera** (con su motivo: partes, visto bueno del cliente, paro): el tiempo de espera se guarda aparte. **Quitar espera** lo regresa.
   - **Terminar trabajo**.
   - **Deshacer:** corrige la última acción, hasta 10 minutos después.
   - **Captura manual:** tiempo de días pasados, con inicio y fin o solo la duración.
6. El tiempo se calcula con las horas guardadas: aunque cierres la app, sigue contando. Solo cuenta lo que cae dentro del horario laboral (**Ajustes**, sin la comida), aunque alguien se quede marcado varios días: por ejemplo, de lunes 14:00 a miércoles 9:00 son 12 horas. La app mide cuánto tarda cada trabajo, no es para nómina, así que no avisa si alguien no ha marcado salida. El **tiempo extra** se agrega a mano en cada etapa (botón **⋯ > Agregar tiempo extra**): quién, qué día y cuántas horas. En el detalle del trabajo (Administración) tienes los mismos botones de punch que en el tablero: Entrada, Salida, Terminar y ⋯ por etapa, En espera, Terminar trabajo y Deshacer; ahí también puedes agregar o corregir sesiones.
7. Si borras un trabajo, sus tiempos también salen de la hoja de horas, los promedios y los reportes.

## 4. Hoja de horas y promedios
- **Hoja de horas:** horas por día, persona y trabajo, con horas extra y espera, como un reloj checador. Se puede filtrar por persona y exportar.
- **Salud del taller:** cada trabajo es un punto según cuánto se desvió del promedio de su modelo, con lista de trabajos para vigilar (atrasados, en espera o muy arriba del promedio).
- **Promedios:**
  - tiempo por pieza por tipo, modelo y etapa (media, mediana, mínimo y máximo);
  - estimado para un trabajo nuevo.
- Los retrabajos y los casos especiales se excluyen si los marcas.

## 5. Fichas técnicas y evidencias (modo Empresa)
- Cada pieza tiene una ficha con columnas **Al llegar** y **Al salir**. Tú capturas todos los valores; la app no inventa especificaciones ni torques.
- Usa **Copiar ajustes de llegada**. El torque medido nunca se copia, porque se mide de nuevo.
- Si un valor cambia entre llegada y salida, se resalta y la app pide el motivo.
- Otras funciones de la ficha:
  - registro del marcado láser;
  - fotos con flechas, círculos y texto;
  - historial por número de serie.

## 6. Gestión y reportes
- **Checklists:** se definen en **Catálogos > Checklists** por tipo, modelo y etapa. Se marcan en la vista Trabajo y en el detalle del trabajo.
- **Refacciones:** número de parte, cantidad, si almacén la entregó correcta, qué falló y cuánto esperaste.
- **Aprobación final:** nombre, fecha y firma con el dedo en la pantalla.
- **Reporte PDF por trabajo**, en cualquier etapa, en inglés por defecto (español o italiano desde la página del reporte), con tu logo (**Reportes > Encabezado de reportes**). Incluye tiempos por etapa y por persona, fichas, fotos por etapa y firma. **Descargar PDF** o **Compartir** (en el celular abre el menú para enviarlo por WhatsApp, correo…) desde el tablero o el detalle del trabajo.
- **Etiquetas QR** imprimibles: al escanearlas abren la ficha de la pieza.
- **Excel:** **Reportes > Exportar a Excel** genera trabajos, etapas, sesiones, refacciones, fichas y promedios.
- **Historial global de cambios** en Reportes.

## 7. Seguridad y respaldo
- El PIN se pide al abrir la app y tras inactividad. Lo cambias en **Ajustes > PIN y bloqueo**.
- **Respaldo:** **Ajustes > Respaldo > Crear respaldo**. Es un archivo cifrado con contraseña; guárdalo fuera del dispositivo. Para pasar tus datos a otro equipo, impórtalo allá.
- **Modo presentación:** solo lectura, para mostrar la app sin riesgo de cambiar nada. Para salir pide el PIN.
- **Modo Personal / Empresa:** el modo Personal oculta los datos de empresa (clientes, órdenes, fichas).

Guía de instalación y solución de problemas: [INSTALL.md](INSTALL.md).
