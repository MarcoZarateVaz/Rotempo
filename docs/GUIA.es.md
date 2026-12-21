# Guía paso a paso de Rotempo

_Para quien abre la app por primera vez. Cada paso trae una animación grabada de la app real con datos de prueba._ · Guía para la versión 1.33.0

**Rotempo** mide cuánto tarda cada reconstrucción de cabezales, spindles y chucks. El jefe de área la usa en un teléfono o tablet: marca la **entrada** y la **salida** de cada persona en cada **etapa** del trabajo (desarmado, limpieza, inspección…), toma fotos, anota mediciones de torque y saca un **PDF** del trabajo.

Funciona **sin internet** y guarda todo **solo en ese dispositivo**. No hay cuentas ni nube: por eso es tan importante el **respaldo** (paso 16).

> Cómo leer esta guía: el **círculo rosa** en las animaciones marca dónde tocar, y la franja de abajo dice qué está pasando. Las animaciones se repiten solas.

**Idioma:** **Español** · [English](GUIA.en.md) · [Italiano](GUIA.it.md)

## Contenido

0. [Antes de empezar: instalar la app](#0-antes-de-empezar-instalar-la-app)
1. [Primer uso: idioma y PIN](#1-primer-uso-idioma-y-pin)
2. [Agregar a tu gente](#2-agregar-a-tu-gente)
3. [Crear un trabajo](#3-crear-un-trabajo)
4. [Marcar entrada](#4-marcar-entrada)
5. [Marcar salida (pausar)](#5-marcar-salida-pausar)
6. [Ver y corregir tiempos](#6-ver-y-corregir-tiempos)
7. [Terminar una etapa](#7-terminar-una-etapa)
8. [Poner un trabajo en espera](#8-poner-un-trabajo-en-espera)
9. [Tomar fotos y marcarlas](#9-tomar-fotos-y-marcarlas)
10. [Terminar el trabajo](#10-terminar-el-trabajo)
11. [Practicar con datos de prueba](#11-practicar-con-datos-de-prueba)
12. [Medir spindles (máquina de prueba)](#12-medir-spindles-máquina-de-prueba)
13. [Medir cabezales (llave de torque)](#13-medir-cabezales-llave-de-torque)
14. [Sacar el PDF del trabajo](#14-sacar-el-pdf-del-trabajo)
15. [Administración: resumen y promedios](#15-administración-resumen-y-promedios)
16. [Hacer un respaldo (¡importante!)](#16-hacer-un-respaldo-importante)
- [Preguntas frecuentes](#preguntas-frecuentes)
- [Palabras que usa la app](#palabras-que-usa-la-app)

## 0. Antes de empezar: instalar la app

1. Abre **https://marcozaratevaz.github.io/Rotempo/** en **Chrome** (Android o PC) o **Safari** (iPhone/iPad).
2. Android/PC: toca **Instalar app** cuando la app lo ofrezca, o el menú ⋮ de Chrome > **Instalar app**. iPhone: **Compartir** > **Agregar a inicio**.
3. Abre Rotempo desde el ícono nuevo. Desde ahí funciona aunque no haya internet.

Instalación y solución de problemas: [INSTALL.md](INSTALL.md)

---

**Parte 1 · Lo básico del día a día**

## 1. Primer uso: idioma y PIN

La primera vez que abres la app te pide tres cosas, y listo.

<img src="../public/guia/gifs/es/01-primer-uso.gif" alt="Primer uso: idioma y PIN" width="320">

1. Elige tu **idioma** (español, English o italiano) y toca **Siguiente**.
2. Crea un **PIN** de 4 a 8 números. La app lo pedirá al abrirse y después de un rato sin usarla.
3. Escribe el mismo PIN otra vez para confirmarlo.
4. Lee el aviso de cómo proteger tus datos y toca **Empezar**.

> **Consejo:** Apunta el PIN en un lugar seguro. Si lo olvidas, solo se recuperan los datos desde un respaldo.

## 2. Agregar a tu gente

Antes de marcar tiempos, la app necesita saber quién trabaja.

<img src="../public/guia/gifs/es/02-personal.gif" alt="Agregar a tu gente" width="320">

1. En el tablero, escribe el **nombre** de la primera persona y toca **Agregar persona**.
2. Para agregar a los demás, toca **Administrar personal**.
3. Escribe cada nombre, elige su **puesto** (Técnico, Jefe de área o Manager) y toca **Agregar persona**.
4. Regresa al tablero con el botón de la **llave** (arriba). Ya puedes elegir a cada persona.

> **Consejo:** Solo los técnicos cuentan para los promedios, a menos que actives **Cuenta para promedios** en otra persona.

## 3. Crear un trabajo

Un trabajo es lo que llega al taller: una orden con una o varias piezas.

<img src="../public/guia/gifs/es/03-nuevo-trabajo.gif" alt="Crear un trabajo" width="320">

1. En el tablero, toca **Nuevo trabajo**.
2. Escribe el **número de orden** y el **cliente** (si es nuevo, en **Cliente nuevo**).
3. Elige el **tipo** (Cabezal, Spindle o Chuck) y el **modelo**, o escribe uno en **Modelo nuevo**.
4. Pon la **cantidad** de piezas con **+** y **−**.
5. Deja **Por etapas** para medir cada paso por separado.
6. Toca **Guardar**. El trabajo aparece en el tablero.

> **Consejo:** La próxima vez el cliente y el modelo ya salen en la lista. En el detalle de un trabajo, **Duplicar** crea uno igual. ¿Piezas de distintos modelos en la misma orden (por ejemplo 13 spindles y 13 cabezales)? Crea un trabajo por modelo con el mismo número de orden; **PDF de toda la orden** los imprime juntos.

## 4. Marcar entrada

Así empieza a contar el tiempo de una etapa.

<img src="../public/guia/gifs/es/04-entrada.gif" alt="Marcar entrada" width="320">

1. Cada trabajo muestra sus etapas. Toca **Entrada** en la etapa donde van a trabajar.
2. Elige a las personas que entran (puedes elegir varias).
3. La **hora** viene sola. Si alguien olvidó marcar, cámbiala a la hora real.
4. Toca **Entrada**. La etapa se pone verde y el tiempo empieza a contar.

> **Consejo:** Si alguien ya estaba en otra etapa u otro trabajo, la app le marca la salida allá sola. El tiempo sigue contando aunque cierres la app.

## 5. Marcar salida (pausar)

Para comida, cambio de tarea o fin del día.

<img src="../public/guia/gifs/es/05-salida.gif" alt="Marcar salida (pausar)" width="320">

1. Toca **Salida** en la etapa.
2. Revisa quiénes salen y la hora, y toca **Salida**.
3. La etapa queda **En pausa**. Para seguir, toca **Entrada** otra vez: los tiempos se suman.

> **Consejo:** Para sacar a una sola persona, elígela arriba en **Personal** y toca **Salida**. Solo cuenta el tiempo dentro del horario laboral (Ajustes > Horario laboral), sin la comida.

## 6. Ver y corregir tiempos

¿Alguien marcó tarde o se le olvidó salir? Se corrige en segundos.

<img src="../public/guia/gifs/es/06-corregir-tiempos.gif" alt="Ver y corregir tiempos" width="320">

1. Debajo de la etapa dice cuántos tiempos lleva ("2 tiempos · 4 h 20 min"). Tócalo.
2. Ves cada tiempo: quién, desde qué hora y hasta qué hora.
3. Toca **Editar**, corrige la hora y toca **Guardar**.
4. Listo: el cambio queda en el historial del trabajo.

> **Consejo:** Si te equivocaste de botón, **Deshacer** (arriba del tablero) corrige la última acción hasta 10 minutos después. **Borrar** quita un tiempo iniciado por error.

## 7. Terminar una etapa

Cuando un paso está listo, se termina y se pasa al siguiente.

<img src="../public/guia/gifs/es/07-terminar-etapa.gif" alt="Terminar una etapa" width="320">

1. Toca **Terminar** en la etapa.
2. La app ofrece pasar a la misma gente a la **siguiente etapa**. Revisa y toca **Entrada** (o **Cancelar** para dejarlos libres).
3. El trabajo avanza: "Etapa 2 de 8".
4. Las etapas terminadas se ocultan. **Ver las etapas** las muestra todas con su ✓.

> **Consejo:** En el botón **⋯** de cada etapa puedes **Saltar** una etapa que no aplica, reabrir una terminada por error o agregar **tiempo extra**.

## 8. Poner un trabajo en espera

Si el trabajo se detiene por algo ajeno al taller, el tiempo se separa.

<img src="../public/guia/gifs/es/08-espera.gif" alt="Poner un trabajo en espera" width="320">

1. Toca **En espera** abajo de la tarjeta del trabajo.
2. Elige el motivo: **Falta de partes**, **Parte equivocada**, **Urgencia** u **Otro**.
3. El trabajo queda en espera: la gente sale y la espera se cuenta aparte, no como trabajo.
4. Cuando se pueda seguir, toca **Quitar espera**.

> **Consejo:** Los motivos se cambian en Administración > Catálogos > Motivos de pausa.

## 9. Tomar fotos y marcarlas

Evidencia de cómo llegó la pieza y qué se encontró. Salen en el PDF.

<img src="../public/guia/gifs/es/09-foto.gif" alt="Tomar fotos y marcarlas" width="320">

1. Toca la **cámara** de la etapa (o la de arriba de la tarjeta para una foto general) y luego **Cámara**.
2. La cámara se abre **dentro de la app**. Apunta y toca **Tomar foto**.
3. Antes de guardar, toca **Marcar o escribir en la foto**.
4. Elige **Círculo** (o Flecha, Cuadro, Lápiz) y un **color**, y arrastra el dedo sobre lo que quieres señalar.
5. Con **Texto** tocas la foto y escribes. Toca **Guardar**.
6. Escribe un **comentario** si quieres y toca **Confirmar**.

> **Consejo:** La foto original no se toca: las marcas van encima y se pueden mover o borrar después con **Mover**. Si la cámara no abre, la app ofrece **Usar la cámara del teléfono**.

## 10. Terminar el trabajo

Cuando todas las piezas están listas.

<img src="../public/guia/gifs/es/10-terminar-trabajo.gif" alt="Terminar el trabajo" width="320">

1. Toca **Terminar trabajo** abajo de la tarjeta.
2. Confirma tocando **Terminar trabajo**.
3. El trabajo sale del tablero y queda en **Administración > Trabajos**, donde cuenta para los promedios.

> **Consejo:** Desde el detalle del trabajo puedes **Reabrir trabajo** si faltó algo, o **Marcar como entregado a almacén** cuando lo entregas a almacén.

---

**Parte 2 · Mediciones, reportes y respaldo**

## 11. Practicar con datos de prueba

Para aprender sin miedo, la app trae trabajos y personas ficticios.

<img src="../public/guia/gifs/es/11-datos-de-prueba.gif" alt="Practicar con datos de prueba" width="320">

1. Ve a **Administración** (botón del medidor, arriba) > **Ajustes**.
2. Baja hasta **Cargar datos de prueba**.
3. Escribe **DEMO** para confirmar y toca **Cargar datos de prueba**.
4. La app se reinicia: escribe tu PIN. Ya tienes datos para practicar.

> **Consejo:** ⚠️ Cargar datos de prueba **borra tus datos**. Úsalo solo para aprender, antes de empezar a usar la app de verdad (o después de un respaldo). Para probar el PDF sin borrar nada: Ajustes > PDF de ejemplo > **Ver 5 ejemplos**.

## 12. Medir spindles (máquina de prueba)

Se copian los valores que muestra la máquina de prueba, uno por spindle.

<img src="../public/guia/gifs/es/12-medir-spindles.gif" alt="Medir spindles (máquina de prueba)" width="320">

1. Toca el **nombre del trabajo** en el tablero: se abre su detalle.
2. Baja a **Mediciones de torque** y toca **Medir spindles**.
3. Escribe el **SN** del spindle (el número que lleva grabado).
4. Copia **Min, Mean, Max, Oscil y Dev** como los marca la máquina (punto o coma decimal).
5. **Correcto** viene marcado: sale con un **check verde** en el PDF. Toca **Agregar fila**.
6. La app sugiere el SN siguiente. Escribe los valores y agrega otra fila.
7. Toca **Listo**.

> **Consejo:** Si una lectura no está bien, desmarca **Correcto** y saldrá una **X roja**. Arriba de la tabla salen como referencia los límites de la máquina (Torque limit 0.550 y Dev limit 0.070 N·m). ¿Muchos spindles? **Importar desde Excel** los agrega todos de una vez; **Plantilla de Excel** baja el archivo con las columnas listas.

## 13. Medir cabezales (llave de torque)

Un valor en lb·ft por cada torque de prueba.

<img src="../public/guia/gifs/es/13-medir-cabezales.gif" alt="Medir cabezales (llave de torque)" width="320">

1. En **Mediciones de torque**, toca **Medir cabezales**.
2. Escribe el **cabezal** o pieza.
3. Toca el **torque de prueba**: **10, 16 o 25 lb·ft**, o escribe otro.
4. Escribe lo que marcó la llave y toca **Agregar fila**.
5. Un mismo cabezal puede llevar varias filas, una por torque.
6. Toca **Listo**. Spindles y cabezales quedan en tablas separadas, también en el PDF.

> **Consejo:** Los botones rápidos 10/16/25 se cambian en Ajustes > Torques rápidos de cabezales.

## 14. Sacar el PDF del trabajo

El reporte para el cliente: tiempos, fotos, mediciones y firma.

<img src="../public/guia/gifs/es/14-pdf.gif" alt="Sacar el PDF del trabajo" width="320">

1. En el detalle del trabajo toca **Descargar PDF** (sale en inglés), o **Más opciones del PDF** para elegir idioma.
2. Elige el **idioma del reporte** y toca **Descargar PDF**. **Compartir** lo manda por WhatsApp o correo.
3. El PDF se arma en el teléfono, sin internet, y queda en Descargas.

> **Consejo:** El PDF también se descarga desde el tablero (ícono de descarga en la tarjeta). Para tu logo y nombre del taller: Administración > Reportes > Encabezado de reportes.

## 15. Administración: resumen y promedios

La vista para revisar, no para marcar.

<img src="../public/guia/gifs/es/15-administracion.gif" alt="Administración: resumen y promedios" width="320">

1. Toca el botón del **medidor** (arriba). **Tablero**: quién trabaja, horas de la semana y trabajos atrasados.
2. **Trabajos**: todos los trabajos, abiertos y terminados, con buscador. Aquí está la **Papelera**.
3. **Hoja de horas**: horas por persona y por día, como un reloj checador.
4. **Promedios**: cuánto tarda cada modelo y cada etapa, y un estimado para trabajos nuevos.

> **Consejo:** También están **Salud del taller**, **Personal**, **Catálogos** (etapas, modelos, checklists), **Reportes** (Excel) y **Ajustes**. Para volver a marcar tiempos, toca la **llave**.

## 16. Hacer un respaldo (¡importante!)

Tus datos viven solo en este teléfono. Si se pierde o se borra el navegador, el respaldo es lo único que los recupera.

<img src="../public/guia/gifs/es/16-respaldo.gif" alt="Hacer un respaldo (¡importante!)" width="320">

1. Ve a **Administración > Ajustes > Respaldo** y toca **Crear respaldo**.
2. Escribe una **contraseña** dos veces. Sin ella el respaldo no se abre: no la olvides.
3. Toca **Crear respaldo**: se descarga un archivo cifrado (.rtbk).
4. Guarda el archivo **fuera del teléfono**: tu correo, una USB o la PC.

> **Consejo:** Haz uno cada semana (la app te lo recuerda). Para pasar tus datos a otro teléfono, en el nuevo toca **Importar respaldo**.

---

## Preguntas frecuentes

**Se me olvidó marcar la entrada a tiempo.**  
Al marcar **Entrada**, cambia la **hora** a la hora real. Si ya pasó, usa **Ver y corregir tiempos** (paso 6) o **Captura manual** en el tablero para días pasados.

**¿Cuenta las horas de la noche si alguien se queda marcado?**  
No. Solo cuenta lo que cae dentro del horario laboral, sin la comida ni los días festivos (Ajustes > Horario laboral). El tiempo extra se agrega a mano: botón **⋯** de la etapa > **Agregar tiempo extra**.

**Toqué un botón por error.**  
**Deshacer**, arriba del tablero, corrige la última acción durante 10 minutos.

**Olvidé el PIN.**  
No se puede recuperar. La única salida es borrar todo y restaurar un **respaldo**. Por eso conviene apuntarlo y hacer respaldos.

**¿Cómo paso mis datos a otro teléfono?**  
En el viejo: **Crear respaldo**. Copia el archivo al nuevo, instala la app y en la primera pantalla toca **Restaurar desde un respaldo**.

**¿Para qué es el modo Empresa?**  
En Ajustes > Datos, **modo Empresa** agrega números de serie, fichas técnicas por pieza, refacciones, firma de aprobación y etiquetas QR. El modo Personal los oculta para una app más sencilla.

**¿Puedo sacar todo a Excel?**  
Sí: Administración > Reportes > **Exportar a Excel**.

**¿Cómo le paso un solo trabajo a un compañero?**  
En el detalle del trabajo toca **Compartir trabajo** y mándalo por WhatsApp o correo. Él, en **Trabajos > Importar trabajo**, elige el archivo y toca **Agregar trabajo**: le aparece como un trabajo nuevo, con etapas, sesiones, fotos y mediciones.

## Palabras que usa la app

- **Tablero de punch:** La pantalla principal (botón de la llave), donde se marcan entradas y salidas.
- **Etapa:** Cada paso del trabajo: desarmado, limpieza, inspección, armado, prueba…
- **Entrada / Salida:** Cuando una persona empieza o deja de trabajar en una etapa.
- **Horas-hombre:** La suma del tiempo de cada persona. Dos personas 1 hora = 2 horas-hombre.
- **En espera:** Tiempo detenido por algo ajeno al taller (partes, visto bueno). No cuenta como trabajo.
- **Respaldo:** Archivo cifrado con todos tus datos, para no perderlos.

Manual completo (todas las funciones): [MANUAL.es.md](MANUAL.es.md) · Instalación y solución de problemas: [INSTALL.md](INSTALL.md)
