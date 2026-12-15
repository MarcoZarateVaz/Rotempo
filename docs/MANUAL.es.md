# Manual de usuario breve: Rotempo

Rotempo registra el tiempo y el seguimiento de la reconstrucción de cabezales, spindles y chucks. Funciona sin internet y guarda todo **solo en tu dispositivo**.

> **¿Primera vez?** Empieza por la [guía paso a paso con animaciones](GUIA.es.md) ([página web](https://marcozaratevaz.github.io/Rotempo/guia/es.html)). En la app está en **Ajustes > Guía paso a paso** y en el tablero mientras no hay personal. Este manual describe todas las funciones de forma breve.

## 1. Primer uso
1. Elige el idioma (español, English, italiano). Después lo cambias en **Ajustes > Idioma** o en la pantalla del PIN.
2. Crea un PIN de 4 a 8 dígitos.
3. Lee el aviso: si borras los datos del navegador se pierde la información. **Haz respaldos.** Al tocar **Empezar**, la app pide al navegador que no borre sus datos aunque le falte espacio.
4. Para explorar, ve a **Ajustes > Cargar datos de prueba**. Los datos son ficticios: Cliente A, Modelo Demo 1, Serie DEMO-001.
5. Para probar **Descargar PDF** y **Compartir** sin tocar tus datos: **Ajustes > PDF de ejemplo > Ver 5 ejemplos**. Son cinco trabajos ficticios guardados aparte.

## 2. Dos vistas
- **Trabajo:** el **tablero de punch** del jefe de área, con botones grandes para usar en el taller (con guantes). Varios trabajos pueden estar abiertos a la vez.
- **Administración:**
  - **Tablero:** trabajos abiertos, horas de la semana, atrasos y tendencias.
  - **Trabajos**, **Hoja de horas**, **Promedios**, **Salud del taller**, **Personal**, **Catálogos**, **Reportes** y **Ajustes**.
- Al cambiar de pantalla, la nueva entra con una animación corta: desde la derecha al avanzar (abrir un trabajo o una sección más abajo), desde la izquierda al regresar, y con un acercamiento suave al pasar entre Trabajo y Administración. Si el teléfono o la computadora tienen activado **Reducir movimiento**, la app no anima.

## 3. Registrar un trabajo
1. **Nuevo trabajo** (desde el tablero o desde Administración): tipo, modelo, cantidad, orden de trabajo, cliente, fecha de llegada y fecha compromiso (opcional). **Duplicar**, en el detalle de un trabajo, empieza uno nuevo con el mismo tipo, modelo, cantidad, cliente y notas. En el detalle de un trabajo, **Guardar y volver a trabajos** (arriba, junto a Entrada, y al final de la página) guarda lo que estabas escribiendo y te regresa a la lista de **Trabajos**. Todo lo demás de esa página ya se guarda solo al cambiarlo. **Piezas de distintos modelos en la misma orden** (por ejemplo 13 spindles y 13 cabezales): crea **un trabajo por modelo** con el **mismo número de orden**, así cada uno cuenta en el promedio de su tipo y modelo. En el detalle de cualquiera de ellos sale **PDF de toda la orden (N trabajos)**: un solo PDF con una portada que lista los trabajos de la orden (tipo, modelo, cantidad, estado y horas-hombre, con el total de piezas) y después el reporte completo de cada trabajo.
   - En modo Empresa también capturas números de serie o posiciones.
   - En la lista de **Trabajos**, cada tarjeta muestra primero el **cliente** y el **número de orden** (completos, sin cortarse), luego tipo y modelo, la fecha de llegada, las horas y el estado. Si falta alguno dice **Sin cliente** o **Sin número de orden**. La fecha de llegada es obligatoria.
2. Elige cómo medir: **por etapas** (desarmado, limpieza, inspección…) o **solo tiempo total**.
3. Da de alta a tu gente en **Administración > Personal** (técnicos, jefes de área, managers). Por defecto solo los técnicos cuentan para los promedios.
4. En **Trabajo**, cada trabajo abierto muestra solo **las etapas en curso**: la actual, la siguiente, las que tienen gente y las que quedaron en pausa. **Ver las N etapas** muestra todas, también las terminadas. El tiempo se marca **por etapa**:
   - **Entrada** en una etapa: eliges a las personas y la hora (viene la actual; se puede mover atrás si se olvidó marcar). Debajo de cada fecha y hora se ve el día de la semana, por ejemplo **Viernes · 11 dic 2026 · 2:00 p.m.**, porque el selector del teléfono no lo muestra. Si alguien ya estaba en otra etapa o trabajo, ese registro se cierra solo.
   - **Salida** de una etapa: así se **pausa**. Se puede entrar y salir de la misma etapa las veces que haga falta; todos los tiempos se suman. Una etapa ya trabajada sin nadie marcado aparece **En pausa**.
   - **Tiempos de una etapa**: toca la línea "N tiempos · horas" debajo de la etapa (o **⋯ > Ver y corregir tiempos**). Ahí ves cada tiempo con quién y a qué hora, y puedes marcar **Salida** a la hora en que la persona se fue, **Editar** el inicio y el fin, **Borrar** un tiempo iniciado por error (pide confirmación) o **Agregar tiempo**. Todo queda en el historial de cambios del trabajo.
   - **Terminar etapa** es aparte: saca a quien siga en ella y ofrece marcarlos en la siguiente etapa. Una etapa terminada se reabre si alguien marca entrada en ella.
   - El botón **⋯** de cada etapa permite **Saltar etapa** (queda como terminada sin trabajarla y no cuenta en los promedios), **Cancelar terminado / Cancelar salto** (reabre una etapa terminada o saltada por error, con sus tiempos) y **Borrar etapa** (por si se agregó por error; sus tiempos se quedan en el trabajo sin etapa). Todo se puede deshacer durante 10 minutos.
   - Puede haber personas en distintas etapas del mismo trabajo al mismo tiempo.
   - **Foto** en cada etapa y foto general del trabajo.
   - Cada tarjeta muestra las horas-hombre que lleva contra el **estimado** del historial de su modelo: verde dentro de lo usual, ámbar arriba del estimado y rojo arriba de lo usual.
   - Si alguien sigue marcado desde un día anterior, su nombre aparece en ámbar con **marcado hace N días**, para que no infle las horas sin que nadie lo note.
5. Otros botones:
   - Arriba, el menú **Persona** muestra dónde está cada quien, con **Entrada**, **Cambiar** y **Salida**.
   - **En espera** (con su motivo: partes, visto bueno del cliente, paro): el tiempo de espera se guarda aparte. **Quitar espera** lo regresa.
   - **Terminar trabajo**.
   - **Deshacer:** corrige la última acción, hasta 10 minutos después.
   - **Captura manual:** tiempo de días pasados, con inicio y fin o solo la duración.
   - **Escanear QR** (modo Empresa): lee con la cámara la etiqueta QR de una pieza y te lleva a la tarjeta de su trabajo en el tablero.
   - Si toca hacer respaldo, o si el navegador podría borrar los datos, el tablero lo avisa arriba con un botón para resolverlo.
6. El tiempo se calcula con las horas guardadas: aunque cierres la app, sigue contando. Solo cuenta lo que cae dentro del horario laboral (**Ajustes**, sin la comida), aunque alguien se quede marcado varios días: por ejemplo, de lunes 14:00 a miércoles 9:00 son 12 horas. Los **días festivos y cierres** (**Ajustes > Horario laboral**) no cuentan como días laborales. La app mide cuánto tarda cada trabajo, no es para nómina, así que no avisa si alguien no ha marcado salida. El **tiempo extra** se agrega a mano en cada etapa (botón **⋯ > Agregar tiempo extra**): quién, qué día y cuántas horas. En el detalle del trabajo (Administración) tienes los mismos botones de punch que en el tablero: Entrada, Salida, Terminar y ⋯ por etapa, En espera, Terminar trabajo y Deshacer; ahí también puedes agregar o corregir sesiones. El estado del trabajo sigue a esos botones; a mano solo se marca **Enviado** o se usa **Reabrir trabajo**.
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
  - fotos con marcas y un **comentario** opcional en cada foto. **Marcar o escribir en la foto** (antes de confirmarla, o después con **Marcar en la foto** al abrirla) abre un editor pequeño: **Lápiz** (trazo libre), **Flecha**, **Círculo**, **Cuadro** y **Texto** (toca la foto donde va y escríbelo), en seis colores y tres grosores, con deshacer, rehacer y borrar todo. Con **Mover** tocas una marca para elegirla y la arrastras; elegida, se le cambia el color o el grosor, se borra con el botón rojo de la esquina o, si es texto, se edita. Una marca no se puede sacar de la foto: al arrastrarla se detiene en la orilla. Mientras editas un texto, la foto queda quieta hasta que lo guardes o lo canceles. **Cámara** abre la cámara dentro de la app (así Android no cierra la app mientras tomas la foto); si no puede, ofrece **Usar la cámara del teléfono**. Si una foto no se pudo tomar, la cámara sigue abierta con **Intentar de nuevo**; si cancelas mientras se toma, no se guarda nada. La foto original no se toca: las marcas se guardan encima y salen dibujadas en el PDF. Al tomar una foto, o al elegir una o varias de la galería, la app las muestra primero: **Confirmar**, **Volver a tomar** (o **Elegir otras**) o **Cancelar**, con un comentario por foto ahí mismo; de una selección de la galería se puede quitar una foto antes de guardar. Después se puede agregar, editar o borrar abriendo la foto, que sale debajo de la foto en el PDF;
  - historial por número de serie.

## 6. Gestión y reportes
- **Checklists:** se definen en **Catálogos > Checklists** por tipo, modelo y etapa. Se marcan en el detalle del trabajo.
- **Mediciones de torque:** en el detalle del trabajo hay dos botones: **Medir spindles** (máquina de prueba) y **Medir cabezales** (llave de torque). Cada uno abre su formulario con los pasos escritos arriba; **Listo** lo cierra. Los spindles llevan una fila por spindle: su **SN** (el que sea, no tiene que ser consecutivo), **Min, Mean, Max, Oscil y Dev** en N·m, como los muestra la máquina de prueba, y una nota. Debajo de las tablas van las **condiciones de la prueba** (opcional) (programa, velocidad, carga…). Al agregar una fila, la app sugiere el SN siguiente (2706 → 2707); si el próximo spindle no es consecutivo, escribe el suyo. Las filas guardadas antes de la versión 1.27 con un SN aparte lo conservan y lo muestran como **SN del controlador**. Se acepta punto o coma decimal. Si Min queda arriba de Mean o Mean arriba de Max, la app avisa (no lo impide). Cada fila se puede **Editar** o **Borrar** y queda en el historial de cambios. La tabla sale en el PDF del trabajo y en una hoja del Excel. **Importar desde Excel:** con el formulario de **Medir spindles** abierto, **Importar desde Excel** lee un .xlsx o .csv con una fila por spindle (SN, Min, Mean, Max, Oscil, Dev y, opcional, OK y Nota) y muestra una vista previa antes de agregar. **Plantilla de Excel** descarga el archivo con las columnas listas. Los títulos pueden estar en cualquier orden y en español, inglés o italiano; las filas sin valores se saltan y los SN que ya están en la tabla no se agregan otra vez (salvo que lo desmarques). Escribe **NO** en la columna OK para que la fila salga con X roja. Con **Medir cabezales** va una fila por cabezal o pieza con su valor en **lb·ft**, y su **torque de prueba**: botones **10, 16 y 25 lb·ft** (se cambian en **Ajustes > Torques rápidos de cabezales**) o cualquier otro valor escrito a mano. Un mismo cabezal puede llevar varias filas, una por torque. El torque elegido se queda para la siguiente fila. Un trabajo puede **mezclar** cabezales, spindles y chucks: cada botón agrega filas a su propia tabla, en la app y en el PDF. Arriba de la tabla de spindles y en el PDF salen, como referencia, los **límites de la máquina de prueba** (pantalla Heads parameters): **Torque limit 0.550 N·m** y **Torque dev limit 0.070 N·m**. Cada fila (spindle o cabezal) trae **Correcto** marcado y en el PDF sale con un **check verde** en la columna OK; si una lectura no está bien, desmárcalo y saldrá una **X roja**. Los límites no marcan ninguna fila. Se cambian en **Ajustes > Límites de la máquina de prueba (spindles)**; dejar un campo vacío lo oculta. Cada fila guarda los límites con los que se midió, y también salen en el Excel. Si los límites cambiaron entre una fila y otra, la tabla y el PDF muestran los de cada fila en dos columnas, en lugar de una línea arriba.
- **Compartir un trabajo:** en el detalle del trabajo, **Compartir trabajo** prepara un archivo **.rtjob** solo con ese trabajo (etapas, sesiones, esperas, fotos, fichas, refacciones, checklists, firma y mediciones) y abre el menú para mandarlo por WhatsApp o correo; donde no se puede compartir, se descarga. En el otro dispositivo, **Trabajos > Importar trabajo** muestra qué trae y **Agregar trabajo** lo agrega como un trabajo nuevo, sin tocar los demás. Tipos, modelos, cliente, etapas y personal se buscan por nombre y solo se crean si faltan; las personas nuevas quedan **inactivas** (fuera del tablero). Una sesión que seguía abierta queda cerrada a la hora del archivo. El archivo no lleva contraseña: compártelo solo con quien debe verlo. Para pasar **todo** a otro dispositivo sigue usando el **respaldo**.
- **Refacciones:** número de parte, cantidad, si almacén la entregó correcta, qué falló y cuánto esperaste.
- **Aprobación final:** nombre, fecha y firma con el dedo en la pantalla.
- **Reporte PDF por trabajo**, en cualquier etapa, en inglés por defecto (español o italiano desde la página del reporte), con tu logo (**Reportes > Encabezado de reportes**). Incluye tiempos por etapa y por persona, fichas, fotos por etapa con su comentario y firma. En el **Registro de tiempos** cada persona tiene **su propia tabla** con su total, y **una fila por día**: si alguien entró el lunes a las 8:00 y salió el miércoles a las 11:00 con una sola entrada y una sola salida, salen tres filas (lunes 8:00 a fin del turno, martes turno completo, miércoles inicio del turno a 11:00). Los días no laborales y feriados no salen, y una sesión con tiempo extra se corta a medianoche. Las sesiones guardadas no cambian. Las etapas saltadas no aparecen, y las fotos y comentarios se acomodan solos sin salirse de la hoja, sin importar cuántas sean. **Descargar PDF** o **Compartir** (en el celular abre el menú para enviarlo por WhatsApp, correo…) desde el tablero o el detalle del trabajo. **Más opciones del PDF**, en el detalle, permite otro idioma, quitar las fotos e imprimir las etiquetas QR.
- **Etiquetas QR** imprimibles: al escanearlas con el teléfono abren la ficha de la pieza; con **Escanear QR** en el tablero te llevan a su trabajo.
- **Fechas:** en la app, el PDF y el Excel las fechas llevan el día de la semana.
- **Excel:** **Reportes > Exportar a Excel** genera trabajos, etapas, sesiones, refacciones, fichas, mediciones de torque y promedios.
- **Borrar un trabajo y papelera:** **Borrar**, en el detalle del trabajo, pide el PIN. El trabajo se va a **Trabajos > Papelera** con sus sesiones: deja de aparecer en el tablero, la hoja de horas, los reportes y los promedios. Desde la papelera, **Restaurar** lo regresa con sus etapas, piezas, fotos y las sesiones que se borraron con él (quien estaba marcado queda con salida a la hora del borrado). **Borrar para siempre** y **Vaciar papelera** piden el PIN y no se pueden deshacer; solo un respaldo anterior lo recupera.
- **Historial de cambios** en el detalle de cada trabajo.
- **Secciones plegables**: en el detalle del trabajo, **Etapas**, **Sesiones** e **Historial de cambios** empiezan cerradas; toca el título para abrirlas o cerrarlas. Cerradas muestran un resumen (etapas terminadas y la etapa actual, o el número de sesiones y de esperas), y **Agregar sesión** funciona sin abrir la sección. La app recuerda en este equipo cuáles dejaste abiertas.

## 7. Seguridad y respaldo
- El PIN se pide al abrir la app y tras inactividad. Lo cambias en **Ajustes > PIN y bloqueo**.
- Borrar un trabajo y borrarlo para siempre de la papelera también piden el PIN.
- **Respaldo:** **Ajustes > Respaldo > Crear respaldo**. Es un archivo cifrado con contraseña; guárdalo fuera del dispositivo. Para pasar tus datos a otro equipo, impórtalo allá.
- **Modo presentación:** solo lectura, para mostrar la app sin riesgo de cambiar nada. Para salir pide el PIN.
- **Modo Personal / Empresa:** el modo Personal oculta los datos de empresa (clientes, órdenes, fichas).

Guía de instalación y solución de problemas: [INSTALL.md](INSTALL.md).
