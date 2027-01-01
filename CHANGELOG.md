# Changelog

## [1.67.1] - 2027-01-01 · Arreglos de la auditoría

### Corregido
- **Las fotos vuelven al cambiar de teléfono:** con un respaldo sin fotos y **Reemplazar todo**, el teléfono nuevo del líder recibe otra vez sus trabajos del servidor, con sus fotos. Lo que ya había borrado no regresa.
- **La última salida del día llega al líder:** al guardar el teléfono o cambiar de app, lo que el técnico acaba de hacer se manda en ese momento. Antes, si lo guardaba en los primeros segundos, esperaba hasta la siguiente vez que abriera la app.
- **El equipo de un trabajo con nombre repetido:** al contestar quién es, al gerente ya no le queda en "sin equipo".
- **El historial ya no crece con cada envío:** solo se anota cuando cambió algo del trabajo, y lo que ya no se puede deshacer se borra. Los respaldos nuevos crecen mucho menos.
- **Restaurar un respaldo grande** es mucho más rápido.
- **Nombre repetido en el servidor:** si el servidor le pone a un teléfono el nombre de otra persona que ya está ahí, **Ajustes > Modo de trabajo** lo avisa.
- **El modo de trabajo y el código de un respaldo** ya no pasan a otro teléfono: cada uno conserva los suyos.
- La lista de **Trabajos** lee los trabajos una sola vez.

### Quitado
- Código de las fichas técnicas viejas que ya nadie usaba, y un reporte de velocidad de diciembre.

## [1.67.0] - 2027-01-01 · Quién es quién, y ayuda entre equipos

### Agregado
- **Nombre, puesto, equipo y líder a la vista:** en **Mi tiempo** del técnico y en **Trabajos** del líder y del gerente. El líder ve también los nombres de sus técnicos. El gerente ve a todos los líderes, y al tocar uno salen sus técnicos. En las demás pantallas, el nombre, el puesto, el equipo y el líder salen en una línea discreta debajo del menú. Los datos salen del servidor. En el modo Sin internet, el técnico ve su nombre y su puesto.
- **Trabajos del gerente divididos por equipo:** cada equipo con su título, su líder y cuántos trabajos tiene. Arriba hay un botón por equipo para ver solo ese. Un trabajo de ayuda sale con el equipo que la recibe.
- **Ayudar a otro equipo,** en el modo Sincronizado y cuando hay más de un equipo. Los trabajos de un técnico van siempre a su equipo; para trabajar con otro está el botón **Ayudar a otro equipo**, en **Mi tiempo**: elige el equipo y empieza el trabajo. Un trabajo que ya existe se marca o se regresa al equipo propio desde su menú **⋯**.
- **Señalado en todos lados:** ese trabajo les llega al líder del técnico, al líder del equipo que recibe la ayuda y al gerente, con **Ayuda de Norte a Sur** en la lista, en las horas, en el PDF y en Excel. Si el otro equipo tiene la misma orden y el mismo modelo, las horas se juntan y las de ayuda siguen señaladas.

### Cambiado
- **El logo y los colores siguen al dispositivo:** en **Ajustes > Este teléfono > Tema** hay una tercera opción, **Automático**: claro u oscuro según esté el teléfono o la computadora, y cambia solo con la app abierta. Viene puesta. Quien tenía **Claro** se queda en claro; quien tenía **Oscuro**, que era lo que venía de fábrica, pasa a **Automático** una vez. También cambian la barra del teléfono y el logo de la pestaña del navegador. El ícono de la app instalada no cambia.
- **Un solo estilo en toda la app:** lo elegido se ve igual en todos lados (filtros, equipos, pestañas, idioma y tema), y las casillas, las listas para elegir, los títulos y el botón de regresar también. **Salud del taller** usa las mismas tarjetas que **Resumen**. En **Personal**, cada persona ocupa menos espacio. En **Catálogos**, borrar es el bote de basura.
- **Mejor acomodo de cada pantalla (maquetación):** en un teléfono angosto y con nombres largos, nada sale encimado, cortado ni apretado. Las horas ya no se parten en dos renglones, los filtros se quedan en una sola línea que se desliza, el nombre del cliente o de la pieza usa todo el ancho y el estado va junto a la orden. Las etapas de un trabajo, el tablero, **Personal**, **Salud del taller**, **Promedios** y **Ajustes** tienen menos cosas por renglón. En el teléfono, el botón **Actualizar** es más chico: el símbolo y la hora.
- **Más movimiento, con el mismo estilo:** las ventanas también se animan al cerrarse, las listas entran renglón por renglón, y los avisos, las casillas y los primeros pasos se mueven al aparecer. Con "reducir movimiento" en el teléfono, nada se mueve.

## [1.66.0] - 2027-01-01 · Etapa y equipo a la vista, y todo se asigna en el servidor

### Agregado
- **Etapa actual en la lista de Trabajos:** cada trabajo empezado dice en qué etapa va, o cuál sigue si la anterior ya se terminó. En una orden con varias piezas, cada pieza dice la suya.
- **Nombre del equipo:** en el botón **Actualizar** de cada aparato. El gerente ve **Todos los equipos**. **Ajustes > Modo de trabajo** dice también cómo se llama el aparato en el servidor.
- **Aparatos paso a paso:** en el servidor, `agregar` solo pregunta el puesto (gerente, líder o técnico), el equipo y el nombre, y da el código. Sigue con el siguiente aparato hasta que digas que no ([cómo](docs/SERVIDOR.md)).
- **Menú del servidor en inglés, español e italiano:** `menu` pregunta primero el idioma y luego qué hacer: agregar, ver la lista, renombrar, cambiar de equipo o quitar.
- **Modo de trabajo en los pasos iniciales:** en la dirección del servidor, Rotempo pregunta si el aparato va a trabajar Sincronizado o Sin internet. Con el código ya sabe de quién es, su puesto y su equipo, y no pregunta más.
- **Código en cuatro espacios de cinco:** al llenar uno pasa solo al siguiente. También se puede pegar completo.
- **Cambiar mi nombre,** en Ajustes > Este teléfono, solo en el modo Sin internet. Las horas siguen siendo de la misma persona.
- **Servidor:** `renombrar` le cambia el nombre a un aparato sin cambiar su código. El aparato lo toma solo, y el líder lo ve con el siguiente cambio que le llegue.

### Cambiado
- **En el modo Sincronizado todo lo administrativo se decide en el servidor:** en el aparato no se puede cambiar el nombre, el puesto, el equipo ni el personal, ni borrar todo. El modo y el código solo los cambia quien escribe el código de ese aparato. Restaurar un respaldo tampoco los cambia. El modo Sin internet sigue igual.

## [1.65.0] - 2027-01-01 · Todo se sincroniza al momento

### Agregado
- **Modo de trabajo,** primero en Ajustes: **Sin internet** (como viene: nada sale solo y los trabajos se pasan como archivo) o **Sincronizado** (con el servidor de la empresa). Se cambia de uno a otro cuando quieras, sin perder nada.
- **Botón flotante para actualizar,** en el teléfono del técnico y en el del líder, con la hora de la última sincronización. Solo sale en el modo Sincronizado.
- **Quién está trabajando:** el líder ve en cada trabajo qué técnico tiene la entrada marcada y desde qué hora.
- **Trabajo borrado por un técnico:** con la sincronización, al líder le sale un aviso en Trabajos. Lo abre, elige **Conservar** o **Borrar**, y confirma. Lo borrado se va a su papelera.
- **Equipos:** con varios líderes, cada uno recibe solo lo de sus técnicos. Se arman en el servidor con `agregar` y `equipo` ([cómo](docs/SERVIDOR.md)). Sin equipos todo sigue igual.
- **Gerente:** un código que recibe lo de todos los equipos. En Trabajos ve de qué equipo es cada uno y puede filtrar.

### Cambiado
- **Sincronización automática:** cada cambio de un trabajo le llega al líder, no solo los terminados: trabajos nuevos, entradas y salidas, etapas, fotos, mediciones y notas. Sale unos 15 a 30 segundos después del último cambio, o al tocar el botón. El líder revisa cada 20 segundos.
- El aviso de **Llegó 1 trabajo** sale solo cuando un trabajo está terminado o hay algo que revisar.

## [1.64.2] - 2027-01-01 · Enviar a mano con la sincronización encendida

### Corregido
- **Sincronización automática:** con la sincronización encendida, tocar **Enviar al líder** al terminar un trabajo lo marcaba como enviado y ya no salía hacia el servidor. Ahora solo cuenta como enviado cuando el servidor lo recibe. Un trabajo que se quedó así sale al cambiarle cualquier dato, por ejemplo una nota.

## [1.64.1] - 2026-12-29 · Arreglos de la auditoría

### Corregido
- **Horas deshechas:** si un técnico deshace algo después de enviar el trabajo y lo vuelve a enviar, el líder también deja de contarlo. Lo que el líder corrigió se queda como está. Las horas que ya estaban mal en el teléfono del líder no se arreglan solas.
- **Total del PDF:** cada fila del registro de tiempos cuenta minutos completos, así que las filas siempre suman el total.
- **Tiempo extra a mano:** se acomoda después del tiempo extra que ya se había marcado ese día, no encima.
- **Captura por duración:** los minutos de la captura anterior ya no se quedan puestos.
- **Sincronización automática:** un trabajo que no se puede preparar ya no frena el envío de los demás.
- **Borrar todo** también quita la lista de trabajos que llegaron solos y las marcas de enviado.
- **Nombre del respaldo y fechas del Excel:** usan la hora local.

### Quitado
- La copia de prueba en `/beta/`, que seguía en la 1.42.0.
- Restos de funciones que ya no se usaban: fecha prometida, guardar fichas técnicas (las viejas se siguen imprimiendo), modo Personal, modo presentación y textos sin uso. Un teléfono que siguiera en modo Personal o presentación pasa al modo normal.

## [1.64.0] - 2026-12-27 · Sincronización automática, lista para activar

### Agregado
- **Sincronización automática,** apagada de fábrica, en **Ajustes > Este teléfono**. Con el servidor de la empresa, los trabajos terminados le llegan solos al líder y se unen como al importar. Se activa con un botón; la primera vez pide el código del teléfono. Sin servidor, la app sigue igual.
- **El servidor** (`server/rotempo-server.mjs`): entrega la app y guarda los trabajos enviados. Un código por teléfono, que se puede quitar si se pierde. Cómo instalarlo: [docs/SERVIDOR.md](docs/SERVIDOR.md).

## [1.63.1] - 2026-12-26 · Lector de Excel al día

### Seguridad
- El componente que lee los archivos de Excel pasa a la versión 0.20.3: la anterior tenía fallas conocidas al abrir un archivo hecho con mala intención. La app se usa igual.

## [1.63.0] - 2026-12-27 · Arreglos de la revisión completa

### Corregido
- **Horas duplicadas:** si el líder unía dos trabajos (o borraba uno y lo importaba otra vez), vaciaba la papelera y el técnico reenviaba, las horas entraban de nuevo.
- **Total del PDF:** suma las horas de todos, también de quien no tiene marcado **Cuenta para promedios**. Ahora coincide con la lista de horas.
- **Respaldo con fotos:** ya no tiene límite de tamaño por el texto del archivo; antes fallaba con unas 400 fotos. Si algo falla al crear o al restaurar un respaldo, la app lo dice.
- **Dos toques rápidos en Guardar** ya no crean dos trabajos.
- **Si no se pueden abrir los datos** (por ejemplo, sin espacio en el teléfono), sale un aviso con qué hacer en lugar de una pantalla vacía.

### Cambiado
- **Cambiar la hora o los días del horario vale desde hoy.** Los días anteriores se quedan con el horario que tenían, así que lo ya cobrado no cambia.
- **Al agregar o corregir horas a mano,** la app avisa si esa persona ya tiene tiempo a esa hora. Se puede guardar de todos modos. Si solo se escribe la duración, se acomoda después de lo que ya tenía ese día.
- **Un archivo hecho con una versión más nueva de Rotempo** no se importa a medias: la app pide actualizar primero.
- **Salud del taller** abre rápido aunque haya muchos trabajos.

## [1.62.0] - 2026-12-24 · Descargar la foto editada

### Agregado
- **Descargar foto,** junto a **Guardar** en el editor: baja al teléfono o a la computadora una copia de la foto como se ve, con sus marcas y su recorte. No cambia la foto del trabajo.

### Corregido
- **Al dejar el dedo quieto sobre la foto** para poner una marca exacta, el teléfono ya no abre su menú de copiar o guardar imagen.

## [1.61.1] - 2026-12-24 · El cliente al importar trabajos

### Corregido
- **Al importar varios archivos, el líder ve el cliente de cada trabajo** junto a la orden, antes de importar y en el resumen del final. Antes solo salía al importar un archivo solo. Si el trabajo viene sin cliente, dice "Sin cliente".

## [1.61.0] - 2026-12-24 · Grosor de 1 a 100 % en el editor de fotos

### Cambiado
- **El grosor se elige de 1 a 100 %** deslizando el dedo, en lugar de tres pasos. El porcentaje se ve al lado. Sirve para líneas, formas, texto y cotas, también para cambiar una marca ya puesta. El 50 % es el grosor medio de antes y ahora se puede más delgado y más grueso.

## [1.60.1] - 2026-12-23 · Botones más sobrios en Formas y Cota

### Cambiado
- **Los dibujos de los botones de Formas y Cota** son ahora de línea fina y en blanco, como en un plano. El color elegido se ve en el círculo de color.

## [1.60.0] - 2026-12-24 · Editor de fotos con menú deslizante

### Agregado
- **Marcador y resaltador:** además del lápiz. El marcador pinta más grueso; el resaltador deja ver lo que hay debajo, por ejemplo un número de serie. También salen así en el PDF.
- **Cuatro tipos de cota:** **Rayas** (una raya atravesada en cada extremo, el tipo inicial), **Guías** (la línea va separada de la pieza para no taparla), **Flechas** (como antes) y **Puntos**. El último que uses queda para la siguiente foto. A una cota ya puesta también se le cambia el tipo; las guardadas siguen con flechas.

### Cambiado
- **El menú del editor se desliza,** como en los editores de los teléfonos: **Dibujar, Formas, Texto, Cota, Mover** y **Recortar**. Al elegir uno, arriba aparecen sus opciones con animación: los lápices suben, o entran la flecha, el círculo y el cuadro.
- **Los colores y el grosor se despliegan** al tocar el círculo de color, o al tocar otra vez el lápiz o la forma en uso. Se vuelven a cerrar al dibujar.
- Con "reducir movimiento" activado en el teléfono, todo aparece sin animación.

## [1.59.0] - 2026-12-24 · Editor de fotos nuevo, con zoom y recorte

### Agregado
- **Zoom al editar una foto:** con dos dedos, con los botones **−** y **+** o con la rueda del mouse, hasta 6 veces. Las marcas quedan donde las pones. Con **Mover**, un dedo en un lugar vacío recorre la foto.
- **Recortar:** arrastra las esquinas o los lados y toca **Recortar**. Las marcas se quedan en su lugar, y la parte recortada es la que sale en la app y en el PDF. La foto completa se conserva: con **Recortar > Foto completa** la recuperas cuando quieras.
- **Ver y editar fotos** en Control rápido: abre las fotos ya guardadas de ese trabajo. Toca una y luego **Editar foto** para mover, corregir o borrar sus marcas, agregar otras o recortarla. Un trabajo ya enviado vuelve a salir por enviar.

### Cambiado
- **El editor de fotos ocupa toda la pantalla:** la foto se ve lo más grande posible y las herramientas quedan abajo, con botones más grandes y con relieve. Cada botón enseña su marca en el color elegido.
- **Las marcas resaltan más:** llevan un borde fino y sombra para verse sobre cualquier foto, y las flechas se ensanchan hacia la punta. También en el PDF y en las fotos que ya estaban marcadas.

### Corregido
- **Dibujar de lado en una foto cambiaba de trabajo:** en Control rápido, un trazo horizontal en el editor también pasaba al trabajo de al lado, y la foto se guardaba en ese otro.

## [1.58.1] - 2026-12-23 · El logo nuevo llega a los teléfonos

### Corregido
- **El icono de la app instalada se puede actualizar:** el logo cambió en la 1.53.0, pero los archivos conservaban la misma dirección y Chrome no notaba el cambio. Ahora la dirección cambia cada vez que cambia el dibujo. No hay que desinstalar la app; los trabajos guardados no se tocan.

## [1.58.0] - 2026-12-23 · PTO y días libres con su motivo

### Agregado
- **Al agregar un día libre, la app pregunta el motivo:** toca **PTO** o escribe otro (permiso, vacaciones…). También se puede dejar vacío. Está en **Ajustes > Horario y feriados**, y ese día no cuenta, igual que un feriado.
- Toca un día de la lista para ponerle o cambiarle el motivo.
- Si ese día ya tenía horas marcadas, la app avisa cuántas dejan de contar antes de guardarlo. Un trabajo ya enviado que cambie por eso vuelve a salir por enviar.
- El motivo se queda en el teléfono: el líder recibe las horas correctas, pero no el motivo.

## [1.57.0] - 2026-12-23 · Buscar trabajo y día sin lunch

### Agregado
- **Buscar en Control rápido:** la lupa de arriba abre la lista de tus trabajos. Escribe parte del cliente, la orden o el modelo, la lista se filtra y tocas el que buscas. Buscar no marca entrada ni salida. Sale cuando tienes dos trabajos o más.
- **Hoy no tomé lunch:** un botón al final de Control rápido. Ese día no se te descuenta el lunch: si tenías la entrada marcada a esa hora, cuenta como trabajada, también en el PDF y en lo que recibe el líder. Vale solo para ti y solo por ese día. **Quitar** lo regresa. Si ya habías enviado un trabajo de esa hora, vuelve a salir por enviar.

### Cambiado
- **Inspección va antes de Pulido** en todos los trabajos, abiertos y terminados, y en las listas de etapas. Los tiempos, fotos y etapas ya marcados no cambian. Lo que llega de un teléfono sin actualizar, o de un respaldo viejo, también se acomoda.

## [1.56.0] - 2026-12-23 · Cotas en las fotos

### Agregado
- **Cota**, un botón nuevo al marcar una foto: arrastras de un punto al otro de lo que mides, escribes el número y queda una línea con flecha en cada punta y el número en medio. Si la línea es muy corta, el número va al lado para no taparla. Sale igual en el PDF.
- **Cada punta se mueve sola:** arrastra su círculo para ponerla exacta. Mientras la mueves, una lupa enseña el punto que tapa el dedo.
- Toca el número de una cota para corregirlo. También se le cambian el color y el grosor, y con **Mover** se arrastra completa.

### Cambiado
- Si escribes un texto o una medida y tocas **Guardar** sin haberlo puesto, ya no se pierde: se guarda en la foto.

## [1.55.0] - 2026-12-23 · Medidas con foto

### Agregado
- **Medidas al llegar:** los trabajos de grippers (chucks) tienen una sección nueva debajo de **Etapas**, para anotar cómo llegaron. Trae una primera medida, «Punta a collar», con su **foto de referencia** y un espacio en mm para cada gripper. El lápiz le cambia el nombre o la borra.
- **Agregar otra medida:** agrega las que hagan falta, cada una con su nombre y su foto. A la foto se le pueden poner flechas y marcas, como a las demás.
- **El siguiente trabajo del mismo modelo ya empieza con las mismas medidas y fotos**, y solo hay que escribir los números.
- **En los cabezales también se puede:** al final de **Cómo llegaron** hay un botón pequeño, **Agregar medidas**. La sección **Medidas al llegar** solo aparece en los cabezales que las llevan.
- Las medidas viajan al enviar el trabajo al líder y salen en el PDF. Si dos técnicos midieron piezas distintas, se juntan. Si anotaron números distintos para la misma pieza, quedan las dos para revisarlas.

## [1.54.2] - 2026-12-23 · Sin preguntas si no hay entrada

### Cambiado
- **«¿Sigues trabajando en esto?» solo sale si dejaste una entrada abierta de otro día.** Si no hay entrada marcada, la app no pregunta nada.
- Con una entrada abierta, espera a la hora de entrada de tu horario (7:00), también en el turno de noche. Antes salía desde las 5:00 a. m.

## [1.54.1] - 2026-12-23 · Guía paso a paso nueva

### Cambiado
- **La guía paso a paso está hecha de nuevo con las pantallas de ahora**, en español, inglés e italiano: 15 pasos, cada uno con su animación. Los textos ya hablan de Mi tiempo como lista, de Control rápido y del menú ⋯.
- Dos pasos nuevos: **Se me olvidó marcar** y **Pasar un trabajo a un compañero**.
- La página de la guía usa los colores de la app. Está en **Ajustes > Abrir la guía**.

## [1.54.0] - 2026-12-23 · PDF con encabezado blanco

### Cambiado
- **El PDF de los trabajos usa los colores de la app, turquesa y coral, con encabezado blanco.** Las secciones y su orden son los mismos. El coral marca la orden y los totales de horas.
- La portada de toda la orden también lleva el logo. Si pusiste tu propio logo en los reportes, sale el tuyo.

### Corregido
- **Etapas ahora muestra el total de horas de cada etapa**, y suman lo mismo que el trabajo. Antes salían por pieza sin decirlo.
- El nombre largo de un cliente ya no se encima con el renglón de abajo, y el recuadro de días ya no se sale.
- Los títulos, los renglones y el total de horas ya no quedan cortados o solos en otra hoja.
- Los títulos de las columnas quedan sobre sus números.

## [1.53.0] - 2026-12-23 · Logo e icono nuevos

### Cambiado
- **El logo y el icono ahora son un resorte de cabezal con forma de reloj de arena:** la pieza que se repara y el tiempo que se mide. El icono es de color coral para encontrarlo rápido en el teléfono.
- Cambia en la pantalla del teléfono, al abrir la app, en la computadora, en la pestaña del navegador y en el PDF. Si pusiste tu propio logo en los reportes, el PDF sigue usando el tuyo.
- Android puede tardar unos días en cambiar el icono de la app ya instalada. En iPhone hay que quitarla de la pantalla de inicio y volver a agregarla; **antes de quitarla, haz un respaldo**.

## [1.52.0] - 2026-12-23 · Mi tiempo es la lista, Control rápido es el reloj

### Cambiado
- **Mi tiempo ahora es solo la lista de tus trabajos abiertos.** El trabajo en el que estás sale primero, resaltado, con su etapa y lo que llevas hoy. Se quitó el recuadro grande con el reloj.
- **Al tocar un trabajo se abre su Control rápido**, también cuando estás trabajando en otro. El botón verde de la lista sigue marcando Entrada con un toque.
- **Un solo número en el reloj:** lo que llevas hoy en ese trabajo, en horas y minutos y sin contar la comida. Antes, al marcar Salida, el número cambiaba porque pasaba a contar otra cosa.
- La barra de abajo (Foto, Salida y Terminar) también está en Mi tiempo.
- **Captura manual**, **Pasar a un compañero**, **Abrir el trabajo** y **Terminar trabajo** están en **⋯** de Control rápido. Cuando ya no quedan etapas, el botón grande es **Terminar trabajo**.

### Quitado
- La pestaña **Horas** del técnico y del líder, con la hoja de horas y las horas por equipo. Los tiempos no se borran: siguen en cada trabajo, en el PDF y en el Excel.
- El campo **Equipo** en Personal, que solo servía para esa pantalla.

## [1.51.0] - 2026-12-23 · Medidor de torque y animaciones

### Nuevo
- **El reloj ahora es un medidor de torque.** En Mi tiempo y en Control rápido, el tiempo va en el centro y cada marca del borde es una etapa: verde las terminadas, coral la actual y gris las que faltan. Las rayitas se encienden con los segundos.
- **La app se mueve.** Las páginas entran de lado, el menú y las pestañas deslizan la marca de lo elegido, las ventanas suben desde abajo, las listas entran una por una y las secciones se abren y cierran con suavidad.
- **Entrada y Salida se notan:** el icono salta y sale un aro del botón. Al terminar una etapa, su marca se llena en el medidor.
- En Control rápido, el trabajo siguiente entra por el lado al que pasaste.
- Al cambiar entre claro y oscuro, la pantalla se funde de un tema al otro.
- Las animaciones son cortas y no hay que esperarlas para tocar. Con **reducir movimiento** activado en el teléfono, se apagan todas.

### Cambiado
- Colores nuevos en toda la app, con tema claro y oscuro: verde azulado de base, verde para lo que corre y coral para Salida y lo elegido. También cambian la letra, el logo y el icono.
- El PDF se queda como estaba.
- Los GIF de la guía todavía muestran el estilo anterior.

## [1.50.0] - 2026-12-22 · Pantallas más simples

### Cambiado
- **Un solo menú, con nombres.** El técnico ve Mi tiempo, Trabajos, Horas y Ajustes; el líder, Trabajos, Horas, Taller y Más. El tema y el idioma se cambian en **Ajustes > Este teléfono**.
- **Mi tiempo en una sola pantalla:** arriba el trabajo en el que estás, con el cliente y la orden en grande, y Entrada o Salida, Terminar y Foto. Abajo los demás trabajos, cada uno con su botón de entrada. Lo que se usa poco está en **⋯**. **Recibir de un compañero** ahora está en Nuevo trabajo.
- **Trabajos:** un buscador, cuatro botones de estado y **Filtros** para lo demás. La papelera está al final de la lista.
- **Página del trabajo más corta:** el cliente es el título, hay un botón grande con lo que sigue y tres chicos (Foto, PDF y Enviar). Editar, En espera, Terminar trabajo, Duplicar y Borrar están en **⋯**. Las secciones son una lista que dice en amarillo lo que falta. Las sesiones están dentro de **Horas**, y **Fotos** muestra todas las del trabajo.
- **Ajustes en grupos:** una lista corta y cada renglón abre lo suyo.
- **Foto abre la cámara de una vez**, con la galería adentro.
- En **Nuevo trabajo**, Guardar siempre está a la vista.
- La letra más chica creció de 11 y 12 a 13 puntos.
- La hoja de horas ya no muestra los días que faltan por llegar.
- El Resumen del líder dice el cliente y la orden completa de cada trabajo.
- Los botones de las ventanas ocupan todo el ancho en el teléfono, y Foto en Control rápido es gris: el amarillo queda para Salida.

### Corregido
- En el tema oscuro, el icono del calendario salía negro sobre negro.
- Un trabajo sin tiempo decía «En pausa»; ahora dice «Sin empezar».
- Salud del taller usa la misma letra que el resto de la app.
- Se quitaron menciones a funciones que ya no existen (fichas y firma), y «jefe de área» y «líder de área» ahora son solo «líder».

## [1.49.1] - 2026-12-22 · El «WO-» se lee bien

### Corregido
- En el campo del número de orden, el **«WO-»** salía en letra negra sobre fondo casi negro con el tema claro. Ahora va sobre gris claro (gris oscuro en el tema oscuro) y se lee bien en los dos.

## [1.49.0] - 2026-12-22 · Editar y borrar clientes y piezas

### Nuevo
- **Editar y borrar clientes y modelos de pieza, también en el teléfono del técnico.** Al crear un trabajo, cada nombre de la lista tiene un lápiz. También están todos juntos en **Ajustes > Clientes y piezas**, con cuántos trabajos tiene cada uno.
- **Al corregir un nombre**, cambia en todos los trabajos de ese teléfono que ya lo tienen.
- **Al borrar**, solo deja de salir en la lista: los trabajos que ya lo tienen conservan el nombre, el tiempo y las fotos.
- **Si el nombre nuevo ya existe**, la app ofrece **unirlos**: sirve cuando el mismo cliente o modelo quedó escrito de dos formas.

### Cambiado
- En **Catálogos** (líder), borrar un cliente o un modelo ahora pide confirmación, y un nombre repetido ya no se guarda dos veces.
- Un trabajo que llega de otro teléfono encuentra su cliente y su modelo aunque aquí se les haya cambiado el nombre, se hayan unido o se hayan borrado: no se vuelven a agregar a la lista.
- Cada teléfono tiene su propia lista: un nombre corregido en uno no cambia en los demás.

## [1.48.0] - 2026-12-22 · Feriados de la empresa

### Nuevo
- **Los días de descanso de la empresa ya vienen puestos** en **Ajustes > Horario laboral**, con su nombre: los de la hoja 2026 y los mismos de 2027. Un trabajo que quede abierto no suma tiempo esos días, y si alguien marca entrada, la app pregunta si es tiempo extra.
- **2027 está calculado con las mismas reglas**, porque la empresa aún no publica su lista. El 4 de julio cae en domingo y se puso el lunes 5. Cualquier día se puede quitar o agregar, y el que se quite no vuelve.
- La lista **se abre y se cierra** tocando su título. Cerrada solo dice cuál es el próximo feriado, y el teléfono recuerda cómo se dejó.
- Los días que ya pasaron quedan guardados aparte. Si alguno ya tenía tiempo registrado, no se agrega, para no cambiar horas ya reportadas.

## [1.47.0] - 2026-12-22 · Separar una orden

### Nuevo
- **Separar orden:** cuando una orden con varios tipos de pieza resulta ser dos o más, el botón muestra todas sus tarjetas y deja ponerle a cada una su número. Está en Control rápido y en la página del trabajo, solo si la orden tiene más de una pieza.
- **Cada pieza conserva su tiempo, etapas y fotos**, y el reloj sigue corriendo. Las que queden con el mismo número siguen en una sola tarjeta; las demás se terminan, se envían al líder y sacan su PDF por separado.
- Antes de guardar dice cómo queda cada pieza. Si aún no se sabe el otro número, se puede dejar vacío y agregarlo después.

## [1.46.0] - 2026-12-22 · Flechas para ver las etapas

### Nuevo
- **Control rápido: flechas ◀ ▶ a los lados de la etapa** para ver las demás etapas del trabajo. Solo cambian lo que se ve: no mueven el tiempo ni terminan nada. **Entrada**, **Foto**, **Terminar** y **Lo hizo otro** aplican a la etapa que está en pantalla.
- **Si el tiempo está corriendo en otra etapa**, la pantalla dice en cuál, el reloj sigue en verde y hay un botón para **volver** a ella. Entrada pasa el tiempo a la etapa que se está viendo.
- En una etapa ya terminada se ve cómo quedó, y avisa que Entrada la vuelve a abrir.

### Cambiado
- Con varias etapas empezadas, al marcar salida el control se queda en la última en la que se trabajó, no en la primera del trabajo.

## [1.45.0] - 2026-12-22 · Entrada olvidada

### Nuevo
- **Control rápido: Olvidé marcar entrada**, un botón discreto debajo de los demás. Se pone la hora en que se empezó y el tiempo cuenta desde ahí y sigue corriendo. Antes de aceptar dice cuánto se cuenta hasta ahora.
- Si ya se marcó la entrada, pero tarde, el mismo botón es **Corregir hora de entrada**.
- **Las horas no se cuentan dos veces:** si a esa hora ya había tiempo en otro trabajo, la app lo avisa y no la acepta. Si se estaba trabajando en otro, ese termina a la hora puesta.
- Se quita con **Deshacer**.

## [1.44.0] - 2026-12-22 · Una sola tarjeta para enviar al líder

### Cambiado
- **Control rápido:** los trabajos terminados que falta enviar al líder ya no salen en una tarjeta cada uno. Están todos en **una sola tarjeta, la última, en forma de lista**: orden, cliente, piezas y horas de cada uno, con **un botón que los envía juntos** en un solo archivo y **Enviar solo este** en cada uno.
- En el contador (2/3) esa tarjeta vale como una.
- Si a uno de la lista le falta la orden de trabajo, ahí mismo está **Agregar orden**.

## [1.43.0] - 2026-12-22 · Nuevo trabajo más fácil

### Nuevo
- **Una sola tarjeta por orden de trabajo, con un lado para cada tipo de pieza** (cabezales, spindles, grippers…). Se toca un lado y la tarjeta se voltea: cada uno con sus etapas y su tiempo, y abajo el **total de la orden**. Aplica en Control rápido, Mi tiempo, la lista de trabajos y la página del trabajo, también si los tipos se crearon por separado con la misma orden.
- **La orden se envía al líder una sola vez**, cuando todos sus tipos de pieza están terminados. El PDF de toda la orden sigue igual.
- **Pasar a un compañero** pasa la orden completa en un solo código QR (los tipos que falta terminar). Un teléfono con 1.42 solo lee el primero: actualicen todos.
- **La orden de trabajo ya no es obligatoria.** Se puede empezar sin ella y ponerla después con **Agregar orden**: en el trabajo, en Control rápido o al terminar, antes de enviar al líder.
- **Varios tipos de pieza en un solo formulario** (4 grippers y 4 cabezales): **Agregar otro tipo de pieza**. Cada tipo lleva sus etapas y su propio tiempo, para no mezclar los promedios. La orden que se ponga en uno se pone también en los demás.
- **Buscador de modelos y clientes:** al tocar el campo sale todo lo registrado, se filtra al escribir (sin importar acentos, espacios ni guiones) y, si no está, **Crear** lo agrega.
- **Teléfono del líder:** si a un trabajo que llegó sin orden se le pone una que ya tiene otro del mismo modelo, ofrece **Unir con este**. Los envíos que lleguen después caen en el trabajo unido, sin repetir horas.

### Cambiado
- Al importar un trabajo sin orden, la app avisa y muestra los trabajos abiertos del mismo modelo.
- Si un trabajo unido de varios teléfonos no tenía orden, toma la primera que llegue de cualquiera.

## [1.42.0] - 2026-12-22 · Equipos y pasar trabajos

Junta las betas 1 y 2 (el detalle está abajo).

- **Pasar un trabajo a otro técnico** con un código QR: orden, cliente, piezas y etapas, sin horas ni fotos.
- **Contador en Control rápido** (2/3), con los terminados que falta enviar al líder.
- **El trabajo se envía al líder cuando se termina**, no cada día, y el líder lo cierra cuando todos terminaron su parte.
- **Equipo:** la semana de todos en el teléfono del líder.
- Las 8 fallas de la prueba con 4 equipos, corregidas.
- **Guía:** nueva animación de Enviar al líder y de Control rápido, y cómo pasar un trabajo.
- Actualicen todos los teléfonos: una versión anterior no puede leer los envíos de varios trabajos juntos.

## [1.42.0-beta.2] - 2026-12-22 · Beta: pasar un trabajo a otro técnico

### Nuevo
- **Pasar a un compañero** (en cada trabajo abierto, en cualquier etapa): sale un código QR con el formato del trabajo. El otro técnico toca **Recibir**, apunta con la cámara y ya lo tiene, sin crearlo de nuevo.
  - Pasa: orden, cliente, tipo, modelo, cantidad y etapas. No pasa: horas, fotos ni mediciones.
  - Las etapas ya hechas llegan marcadas como hechas por quien lo pasó, sin horas. El líder ve el tiempo real cuando cada quien envía su trabajo.
  - El código lleva todo adentro: no usa internet ni Bluetooth. Si el otro no está cerca, **enviar archivo**.
  - Si ya tenía ese trabajo, avisa y no lo repite.
- **Control rápido:** arriba a la derecha dice en qué trabajo estás y cuántos hay, como páginas (2/3). Cuenta los abiertos y los terminados que falta enviar al líder, que ahora también salen ahí con **Enviar al líder**.

## [1.42.0-beta.1] - 2026-12-22 · Beta: equipos

Arregla las 8 fallas y agrega las 5 mejoras de la prueba con 4 equipos.

### Cambiado
- **El trabajo se envía al líder cuando se termina, no cada día.** Al tocar Terminar trabajo sale **Enviar al líder**. Si se deja para después, el trabajo se queda en Abiertos con la etiqueta **Falta enviar al líder** hasta que se envía. Un trabajo en curso ya no avisa nada.
- **Terminar es por persona:** en el teléfono del líder el trabajo se cierra cuando no quedan etapas y todos los que lo enviaron terminaron. Mientras tanto dice quién ya terminó su parte. Si quedan etapas sin empezar, el técnico elige con un toque **Terminé todo el trabajo** o **Solo terminé mi parte**.

### Nuevo
- **Equipo** (Hoja de horas del líder): la semana de todos, horas por día y último envío de cada quien.
- **Enviar los terminados juntos:** con dos o más, un botón los manda en un solo archivo.
- **No vine esos días:** en la pregunta de la mañana, cuando hubo días completos sin abrir la app.
- **Enviar avance al equipo:** el líder regresa el trabajo a los técnicos con las etapas y horas de todos.
- **Equipo por persona** (opcional, en Personal) para filtrar.

### Corregido
- Lo que el líder corrige o borra en un tiempo se queda, aunque el técnico envíe otra vez. La importación dice qué hora traía el archivo.
- Avisa cuando entran horas a un trabajo que ya estaba terminado o entregado a almacén.
- Las horas de cada técnico se cuentan con su propio turno, no con el del teléfono del líder.
- Los turnos que cruzan la medianoche (22:00 a 6:00) ya cuentan, y cada noche queda en el día en que empieza.
- Dos personas con el mismo nombre en teléfonos distintos ya no se juntan solas: la app pregunta si es la misma.
- Combinar los respaldos de dos líderes ya no deja dos veces la misma orden y modelo.

## [1.41.1] - 2026-12-22 · Cliente en el control rápido

### Nuevo
- **Control rápido:** el nombre del cliente sale debajo del número de orden, completo aunque sea largo. Si el trabajo no tiene cliente, dice "Sin cliente".

## [1.41.0] - 2026-12-22 · Sin marcar salida

Junta todo lo de las betas 1 a 4 (el detalle está abajo).

- **Ya no hace falta marcar la salida.** Un trabajo que se deja abierto cuenta el horario laboral de cada día (7:00 a 4:00, menos la comida).
- **Una sola pregunta al día** en el teléfono del técnico: ¿Sigues trabajando en esto? Con **Corregir** se cambia un día que fue distinto.
- **Tiempo extra:** al entrar o salir fuera del turno la app pregunta si es extra.
- **Enviar al líder:** las correcciones del técnico y el tiempo que siguió corriendo llegan al enviar otra vez; si los dos cambiaron lo mismo, se avisa.
- Corregido: PIN tapado por una ventana abierta, personas, modelos y piezas repetidos, trabajos repetidos, y el control rápido que cambiaba de trabajo sin querer.

## [1.41.0-beta.4] - 2026-12-22 · Beta: sin marcar salida

### Cambiado
- **Ya no hace falta marcar la salida todos los días.** Un trabajo que se deja abierto cuenta solo el horario laboral de cada día (de 7:00 a 4:00, menos la comida), aunque no se abra la app.
- **Una sola pregunta al día:** ¿Sigues trabajando en esto? Ya no pregunta ¿Saliste a las 4:00 p.m.?; los días anteriores quedan con salida a las 4:00 y la ventana lo dice en una línea, con **Corregir** por si un día fue distinto.
- El cronómetro de un trabajo que quedó abierto muestra solo lo que cuenta hoy, no la noche.
- Si se cierra sin contestar, el trabajo abierto sigue corriendo. En sábado o después del turno no pregunta nada.
- Al marcar salida, cambiar de trabajo o enviar, los días anteriores también se cierran a las 4:00 sin preguntar. Solo pregunta la hora si la entrada fue después del turno, porque esa salida no se puede suponer.

## [1.41.0-beta.3] - 2026-12-22 · Beta: ¿Sigues trabajando en esto?

### Nuevo
- **Pregunta de cada mañana** (teléfono del técnico): la primera vez que se abre la app en un día laboral, después del PIN, muestra el último trabajo y etapa y pregunta **¿Sigues trabajando en esto?**
  - **Sí, sigo en esto** marca la entrada desde el inicio del turno (7:00); con **Cambiar hora** se corrige. **No, voy a otra etapa o trabajo** lleva a Mi tiempo. **Hoy no estoy trabajando** no cuenta nada.
  - Si quedó una salida olvidada, sale en la misma ventana, arriba: ¿Saliste a las 4:00 p.m.?
  - No sale si ya hay una entrada ese día, si el trabajo terminó o está en espera, después del turno, ni en días no laborales. Si se cierra sin contestar, no cuenta el día y vuelve a preguntar la próxima vez que se abra la app.

## [1.41.0-beta.2] - 2026-12-22 · Beta: ¿Saliste a las 4:00?

### Cambiado
- **Salida olvidada:** la app da por hecho que saliste al terminar el turno (4:00 p.m.) y ya no pide escribir la hora. Al abrir la app sale una sola ventana, **¿Saliste a las 4:00 p.m.?**, con una fila por cada día pendiente (antier, ayer, hoy), todas en **Sí**: con **Confirmar todos** quedan guardadas.
  - En **No** se pone la hora real (después del turno cuenta como tiempo extra) o **No trabajé ese día**.
  - El primer día cuenta desde la entrada real y los demás desde el inicio del turno. Hoy solo se pregunta cuando ya terminó el turno; antes sigue corriendo. Los días no laborales no salen.
  - Si se cierra la ventana sin contestar, quedan a las 4:00 y se pueden corregir en los tiempos de la etapa.

## [1.41.0-beta.1] - 2026-12-22 · Beta: lo que falló en la prueba con usuarios imaginarios

### Corregido
- **PIN tapado:** si la app se bloqueaba con una ventana abierta (foto, captura manual, Terminar), la ventana quedaba encima del teclado y no se podía entrar. Ahora la ventana se guarda al bloquear y vuelve, con lo que habías escrito, después del PIN.
- **Salida olvidada:** si la entrada es de otro día, al marcar salida, terminar, cambiar de trabajo, poner en espera o enviar, la app pregunta **¿A qué hora saliste?** y propone el fin de ese turno. Antes contaba los días completos. El control rápido ya dice de qué día es la entrada.
- **Fuera del turno:** al entrar (más de 30 minutos antes, después del turno, o en día no laboral) o al salir 30 minutos o más después del turno, pregunta **¿Es tiempo extra?** Antes ese tiempo no contaba y no avisaba.
- **Enviar al líder con la entrada abierta:** cada envío alarga el tiempo que ya tenía el líder, y el técnico ve un aviso para volver a enviarlo cuando salga.
- **Correcciones del técnico:** cantidad, notas, cliente, orden, modelo, estado (por ejemplo, espera por partes) y etapas reabiertas ya llegan al líder cuando se envía otra vez. Lo que el líder cambió en su teléfono se queda; si los dos cambiaron lo mismo, se avisa con los dos valores.
- **Respaldo > Combinar** en un teléfono nuevo ya no deja dos personas con el mismo nombre ni repite tipos, etapas, modelos o clientes.
- **Piezas:** al juntar trabajos, la misma serie es la misma pieza (antes salía dos veces). Avisa si quedan más piezas que la cantidad.
- **Nombres parecidos:** VP 730, VP-730 y VP730 son el mismo modelo, y José y Jose la misma persona. Si la orden ya existe con otro tipo o modelo, la importación lo dice.
- **Trabajo repetido:** al crear uno con la misma orden y modelo, la app ofrece abrir el que ya está.
- **Control rápido:** solo cambia de trabajo si deslizas de lado, y el cronómetro cabe con la letra grande. Los números de más en la orden se avisan en vez de quitarse en silencio.

## [1.40.2] - 2026-12-22

### Corregido
- **Enviar al líder** en Android seguía sin abrir nada: el teléfono decía que sí podía compartir el .rtjob y al momento de compartir lo rechazaba, y el botón se quedaba en "Enviar ahora". Ahora siempre se manda como adjunto de texto (`…rtjob.txt`). Si el teléfono lo vuelve a rechazar, el archivo se guarda en Descargas y la app dice dónde quedó, en vez de quedarse esperando.

## [1.40.1] - 2026-12-22

### Corregido
- **Enviar al líder** no abría nada en el teléfono ni en Windows: el menú para compartir no acepta archivos .rtjob, así que el archivo se guardaba sin avisar en Descargas. Ahora se manda como adjunto de texto (`…rtjob.txt`), que sí abre el menú de compartir (correo, WhatsApp, Drive, Bluetooth…). El líder lo importa igual que antes. Si un dispositivo no tiene menú para compartir, la app guarda el archivo y dice dónde quedó.

## [1.40.0] - 2026-12-22 · Un teléfono por técnico

Versión oficial con todo lo probado en la beta (1.40.0-beta.1 a beta.26; el detalle de cada paso está abajo).

### Lo principal
- **Cada técnico lleva su tiempo en su propio teléfono.** La primera vez la app pregunta "¿Quién usa este teléfono?": técnico (con su nombre) o líder de área. Los teléfonos que ya tenían la app conservan todos sus trabajos y lo preguntan una sola vez.
- **Enviar al líder**: el técnico manda su trabajo como archivo y el líder lo importa. Los archivos de varios técnicos se juntan solos en un mismo trabajo por **orden WO- + modelo**.
- **Control rápido** y **mini control** para marcar entrada, salida, terminar etapa, "Lo hizo otro", foto y espera con un dedo.
- El teléfono del líder abre en **Trabajos**. El PDF resalta la orden, el cliente y el registro de tiempos (para contabilidad).
- Orden siempre **WO-** y 6 números; **Cómo llegaron** para cabezales (serie, torque, resorte 1 por color y kilos, líneas del resorte 2); chucks se llaman **Gripper**; etapa **Pulido** en lugar de Limpieza; estado **Entregado a almacén**.
- Respaldos **solo datos** por defecto, con recordatorio semanal; bloqueo a los **15 minutos**.
- Se quitaron fichas técnicas, láser, QR, firma, barra de estimado, modo presentación y la fecha prometida.
- Manual paso a paso nuevo, con GIFs para técnico y líder.

## [1.40.0-beta.26] - 2026-12-21 · Beta: un trabajo a la vez y etapa Pulido

### Cambiado
- La etapa **Limpieza** ahora se llama **Pulido** (Polishing / Lucidatura). Después de desarmar, las piezas van a la lavadora y el siguiente trabajo del técnico es pulirlas. Es la misma etapa, así que los trabajos y archivos enviados se siguen juntando igual.

### Corregido
- Un técnico **solo puede estar en un trabajo a la vez**. Entrar a un trabajo ya cerraba el anterior, pero había dos caminos que podían dejar a alguien en dos trabajos: **unir un respaldo** que traía una sesión abierta y **Deshacer** una acción vieja. Ahora, en esos casos y al abrir la app, se queda abierta solo la entrada más reciente y la otra se cierra a la hora en que empezó la nueva.

## [1.40.0-beta.25] - 2026-12-21 · Beta: control rápido para técnicos

### Nuevo
- **Control rápido** (teléfono del técnico): una pantalla tipo reproductor con todo a la mano. Se abre con el botón **Control rápido** de *Mi tiempo* o tocando el mini control de abajo.
  - Arriba, el trabajo (WO y modelo). Con **◀ ▶** o deslizando se cambia entre los trabajos abiertos.
  - Al centro, la etapa (por ejemplo "Etapa 2 de 8 · Limpieza"), si estás trabajando y desde qué hora, el cronómetro grande y cuánto llevas hoy en ese trabajo. Abajo, una barra con todas las etapas.
  - Un botón grande de **Entrada / Salida**. A los lados, **Lo hizo otro** y **Terminar**: Terminar pregunta una vez y te pasa directo a la siguiente etapa con tu tiempo corriendo.
  - Debajo: **Foto** (de la etapa, con la cámara de la app), **En espera** y **Deshacer**.
- **Mini control** fijo abajo en todas las pantallas del técnico: trabajo · etapa, el tiempo, y los botones Foto, Entrada/Salida y Terminar.
- **Lo hizo otro**: marca la etapa como hecha por otra persona sin sumar tiempo en tu teléfono (puedes decir quién, o "No sé"). Si estabas recién entrado en esa etapa (menos de 5 minutos), tu tiempo pasa a la siguiente.
  - Cuando el líder junta los trabajos, si esa persona envió su tiempo de la etapa, cuenta el tiempo real.
  - Si nadie lo envió, la etapa queda como "La hizo … · sin tiempo registrado" (también en el PDF) y no cuenta en los promedios.
- Saltar etapa sigue en el menú ⋯ de la etapa. Nada de lo que ya existía cambió.

## [1.40.0-beta.24] - 2026-12-21 · Beta: líneas del resorte 2

### Cambiado
- En **Cómo llegaron**, las **líneas del resorte 2** (notches) se eligen con botones grandes **3, 4, 5, 6 y 7**, como el color del resorte 1. Si alguna vez es otro número, se puede escribir.

## [1.40.0-beta.23] - 2026-12-21 · Beta: resortes por color y kilos

### Cambiado
- En **Cómo llegaron**, el **resorte 1** ya no se escribe: se toca y se elige de la **tabla de resortes compensadores** (cabezales 300/400/500/700): Sin color 4 kg, Amarillo 8, Café 12, Blanco 16, Rojo 20, Azul 25, Verde 32, Violeta 61 y Negro 100. Cada opción muestra el color, los kilos y el número de parte.
- El PDF imprime el color con sus kilos (por ejemplo "Rojo · 20 kg"). Lo que se haya escrito a mano antes se queda igual.

## [1.40.0-beta.22] - 2026-12-21 · Beta: número de orden WO-

### Cambiado
- El **número de orden** es siempre **WO-** seguido de **6 números** (por ejemplo WO-104172). En el formulario el "WO-" ya está puesto y solo se escriben los 6 números; si faltan, la app avisa y no guarda. Si pegas "WO-104172" completo, toma solo los números.
- Al importar, el líder junta los trabajos por la orden aunque llegue escrita distinto ("wo 104172", "WO104172" o "104172" cuentan como WO-104172), y el modelo.
- Los trabajos guardados antes con otra forma de orden se quedan como estaban; al editarlos, la app sugiere cambiarla a WO-.

## [1.40.0-beta.21] - 2026-12-21 · Beta: PDF para contabilidad

### Cambiado
- El teléfono del **líder de área** abre directo en **Trabajos** (el líder no marca tiempo).
- PDF del trabajo: el **número de orden** (en un recuadro amarillo) y el **cliente** van grandes en el encabezado, resaltados en "Datos del trabajo" y arriba de cada página.
- PDF del trabajo: el **registro de tiempos** va resaltado (fondo amarillo, nombre y total de cada persona) y, si trabajaron varias personas, cierra con el **total de horas de todos**. Contabilidad toma de ahí las horas para cobrar al cliente.

## [1.40.0-beta.20] - 2026-12-21 · Beta: guía paso a paso nueva

### Cambiado
- La **guía paso a paso** (Ajustes > Guía paso a paso) se rehízo para el modo nuevo, en español, inglés e italiano, con 13 animaciones grabadas de la app real con datos de prueba:
  - **Técnico:** primer uso (idioma, "Soy técnico" y nombre, PIN), crear un trabajo, entrada y salida en un toque, terminar una etapa, cómo llegaron (cabezales), fotos con marcas, torque, enviar al líder y hoja de horas.
  - **Líder de área:** importar varios archivos a la vez, PDF del trabajo, entregado a almacén y respaldo semanal (solo datos, fotos con doble confirmación).
- Preguntas frecuentes y glosario al día (dos técnicos en la misma orden, archivo enviado dos veces, cambiar técnico / líder).

## [1.40.0-beta.19] - 2026-12-21 · Beta: teléfonos que ya tenían la app

### Agregado
- Un teléfono que ya tenía Rotempo (el tablero de un solo teléfono) pregunta **una sola vez**, al abrir la versión nueva, "¿Quién usa este teléfono?": técnico (con su nombre, eligiéndolo de la lista de personal) o líder de área. Si tiene PIN, primero pide el PIN. Sus trabajos y datos se quedan como estaban.

## [1.40.0-beta.18] - 2026-12-21 · Beta: cómo llegaron antes de las etapas

### Cambiado
- **"Cómo llegaron"** (cabezales) ahora se abre y se cierra como Etapas; cerrado muestra "N de M piezas con datos" y recuerda si lo dejaste abierto. Está justo **antes de las etapas** en el detalle del trabajo.
- Al **crear** un trabajo de cabezales ya no se piden los números de serie: se llenan en "Cómo llegaron". Spindles y grippers siguen igual.

## [1.40.0-beta.17] - 2026-12-21 · Beta: falta enviar al líder y entregado a almacén

### Agregado
- **Falta enviar al líder** (teléfono de técnico): en "Mi tiempo" un aviso lista los trabajos con cambios que el líder todavía no recibe, cada uno con su enlace. En la lista de Trabajos y junto a "Enviar al líder" sale la marca "Sin enviar al líder". Al compartir o guardar el archivo se quita; si después se vuelve a trabajar en él, regresa. Se lleva solo en ese teléfono.

### Cambiado
- "Enviado" ahora es **"Entregado a almacén"** (estado, botón "Marcar como entregado a almacén", PDF, Excel y filtros). Lo que importa al taller es entregarlo a almacén; el envío al cliente ya es cosa de almacén. La pregunta de grasa dice "entregados vacíos". La guía de texto también cambió.

## [1.40.0-beta.16] - 2026-12-21 · Beta: importar varios a la vez y quién participó

### Agregado
- **Importar varios archivos a la vez**: en "Importar trabajo" se pueden elegir varios .rtjob. Se importan del más viejo al más nuevo, cada uno se une a su trabajo (o entra como nuevo) y al final sale un resumen por archivo: quién lo envía, qué trabajo, nuevas/actualizadas y avisos. Un archivo que no es trabajo se señala y no detiene a los demás.
- **Quién participó**: cada tarjeta de la lista de Trabajos muestra en chico, con un ícono de personas, los nombres de quienes tienen tiempo en el trabajo.

## [1.40.0-beta.15] - 2026-12-21 · Beta: importar después de borrar

### Corregido
- Si un trabajo importado se manda a la papelera y se vuelve a importar, las sesiones ya no se duplican con cada envío siguiente. Las filas que chocan con una copia en la papelera usan un id fijo, así que un reenvío actualiza en vez de repetir.

## [1.40.0-beta.14] - 2026-12-21 · Beta: quién envía el trabajo

### Agregado
- Al importar un trabajo se ve **"Lo envía: (nombre)"**. Los archivos nuevos llevan el nombre del técnico dueño del teléfono; en archivos anteriores se muestran las personas que tienen tiempo en el archivo.

## [1.40.0-beta.13] - 2026-12-21 · Beta: bloqueo a los 15 minutos

### Cambiado
- El bloqueo de fábrica queda en **15 minutos** sin usar la app (pedido de Joker). Los teléfonos con 5 minutos o con las 4 horas de la beta.12 pasan a 15 una sola vez; otro tiempo elegido a mano se respeta.

## [1.40.0-beta.12] - 2026-12-21 · Beta: bloqueo menos seguido y cerrar trabajos al juntar

### Cambiado
- **Bloqueo**: de fábrica pide el PIN tras **4 horas** sin usar la app (antes 5 minutos). Los teléfonos que tenían los 5 minutos de fábrica pasan a 4 horas una sola vez; si alguien eligió otro tiempo, se respeta. Nuevas opciones: 1, 2, 4 y 8 horas.
- **Reabrir la app ya no pide el PIN** si se usó hace poco (Android suele cerrar la app en segundo plano). Lo pide si pasó el tiempo de bloqueo, si estaba bloqueada o si se eligió "Solo al abrir la app".
- **Juntar envíos cierra el trabajo**: el líder se queda con el estado más avanzado (por ejemplo, si un técnico tocó Terminar, el trabajo queda terminado con su hora de cierre). Si todas las etapas quedan hechas entre varios técnicos, el trabajo pasa a prueba, igual que al marcar tiempo. Un archivo viejo nunca lo regresa.

## [1.40.0-beta.11] - 2026-12-21 · Beta: respaldo semanal solo datos

### Cambiado
- **Respaldo "solo datos" por defecto**: trabajos, tiempos, torques, grasa y catálogos, sin fotos. Pesa poco y se crea en segundos. Archivo `rotempo-respaldo-datos-….rtbk`.
- **Fotos con doble confirmación**: botón "Incluir también las fotos" y luego "¿Respaldar también las fotos?" → "Sí, incluir las fotos". Archivo `rotempo-respaldo-con-fotos-….rtbk`.
- El aviso de respaldo (cada 7 días de fábrica, en el inicio de todos los teléfonos, técnico o líder) ahora abre el respaldo ahí mismo con "Hacer respaldo". También cuenta los trabajos ya enviados.
- Restaurar un respaldo sin fotos (aunque sea "Reemplazar todo") deja como están las fotos del teléfono.

## [1.40.0-beta.10] - 2026-12-20 · Beta: cambiar técnico / líder más a la vista

### Cambiado
- Ajustes, primer recuadro: ahora se llama "Este teléfono: técnico o líder de área" y el botón dice "Cambiar técnico / líder", para encontrar más fácil cómo pasar un teléfono de técnico a líder y al revés.

## [1.40.0-beta.9] - 2026-12-20 · Beta: resortes en cómo llegaron

### Agregado
- "Cómo llegaron" (cabezales): por cada pieza, también el **color del resorte 1** (texto libre) y **cuántas líneas tiene el resorte 2** (número entero). Van en una segunda línea bajo la serie, el set y el real, y salen como dos columnas más en la tabla del PDF.

### Corregido
- Una casilla de "Cómo llegaron" ya no deja de guardarse cuando las otras de la misma pieza no cambiaron.

## [1.40.0-beta.8] - 2026-12-20 · Beta: cómo llegaron los cabezales

Solo en la beta.

- En los trabajos de **cabezales** hay una tabla nueva, **Cómo llegaron**: una fila por pieza con su **número de serie**, el **torque en que venía ajustado (set)** y el **torque que realmente da**, en lb·ft, antes de reparar. Se guarda al salir de cada casilla. Los números de serie que escribas al crear el trabajo ya aparecen ahí.
- El PDF lleva esa tabla antes de las mediciones de torque, solo si se anotó algún torque.

## [1.40.0-beta.7] - 2026-12-20 · Beta: Grippers y piezas solo con número de serie

Solo en la beta.

- El tipo **Chuck** ahora se llama **Gripper** (en los tres idiomas). Si en tu teléfono le cambiaste el nombre a mano, se queda el tuyo.
- La lista de piezas del trabajo queda solo con el **número de serie**: se quita la **posición**.

## [1.40.0-beta.6] - 2026-12-20 · Beta: fecha de llegada opcional, sin fecha de compromiso

Solo en la beta.

- La **fecha de llegada** ya no es obligatoria y empieza vacía: muchas veces no se sabe cuándo llegó la pieza a almacén. Si se deja vacía, no sale en el trabajo, la lista, el PDF ni el Excel.
- Se quita la **fecha de compromiso**: ya no se pide, ni sale en el trabajo, el PDF o el Excel, y no hay avisos de "Vence pronto" ni "Atrasado". En el Resumen, el recuadro de atrasados pasa a **Trabajos en espera**, y en Salud se quita "A tiempo".

## [1.40.0-beta.5] - 2026-12-20 · Beta: Administración en 6 secciones

Solo en la beta.

- El menú de Administración pasa de 9 secciones a 6: **Salud del taller**, **Trabajos**, **Hoja de horas**, **Personal**, **Catálogos** y **Ajustes**.
- **Salud del taller** junta lo que antes eran tres pantallas, en pestañas: **Resumen** (el antiguo "Tablero" de Administración), **Salud** y **Promedios**. Ya no hay dos cosas que se llamen "Tablero".
- **Reportes** se quita del menú: la descarga de **Excel** y el **encabezado del PDF** están ahora en **Ajustes** (solo en el teléfono del líder). Los enlaces viejos llevan a Ajustes.

## [1.40.0-beta.4] - 2026-12-20 · Beta: pantallas más cortas

Solo en la beta.

- **Detalle del trabajo** más corto:
  - Arriba quedan **Marcar entrada**, **Editar** y el PDF. **Compartir trabajo**, **Duplicar** y **Borrar** pasan al botón **⋯ Más**. En el teléfono del técnico, **Enviar al líder** sigue a la vista.
  - **Guardar y volver a trabajos** queda solo al final.
  - Primero va lo que se llena (etapas, checklist, torque, grasa, refacciones, fotos) y después las **Horas**. De las horas se ven 3 números (horas-hombre, espera y días), y el resto está en **Ver más números**, junto con Retrabajo y Caso especial.
  - **Marcar como enviado** y **Reabrir** están junto a los botones de marcar.
- **Refacciones**: el formulario se abre con **Agregar refacción**.
- **Grasa**: terminar la etapa **Llenado de grasa** contesta solo **Sí, llenos de grasa**, y saltarla contesta **No, enviados vacíos**. Deshacer también lo regresa.
- **Fotos** sin etiquetas (Antes, Después, Daño…) ni filtro: la etapa ya dice cuándo se tomó. El comentario y el editor de marcas siguen. Las fotos viejas conservan sus etiquetas en el PDF.
- **Hoja de horas por persona**: una tarjeta por día con los trabajos, entrada y salida y horas. Ya no salen las filas de "Trabajo en espera". En el teléfono del técnico muestra sus propias horas; el líder elige a la persona.
- **Nuevo trabajo**: un solo campo para **Cliente** y otro para **Modelo**. Se elige de la lista o se escribe uno nuevo, y avisa cuando es nuevo (así se ve si alguien lo escribió distinto). Forma de medir, Retrabajo y Caso especial están en **Más opciones**.

## [1.40.0-beta.3] - 2026-12-20 · Beta: Enviar al líder

Solo en la beta.

- En el teléfono de un técnico, el botón del trabajo ahora dice **Enviar al líder**. Manda un archivo `.rtjob` (por correo, Drive…) con su nombre: `rotempo-trabajo-OT-77-Ana.rtjob`.
- En el teléfono del líder, **Trabajos > Importar trabajo** pregunta **¿Dónde va?**:
  - **Unir a (trabajo)**: se elige solo si ya existe el mismo trabajo (enviado antes) o uno con la **misma orden y el mismo modelo**.
  - **Unir a otro trabajo**: para cuando la orden venía mal escrita.
  - **Agregar como trabajo nuevo**.
- Al unir, solo entra lo nuevo. Las sesiones, fotos y mediciones que ya estaban no se repiten, y lo que cambió en el teléfono del técnico (una sesión que cerró después, una foto editada, una sesión borrada) se actualiza. Las sesiones de varios técnicos en la misma etapa quedan en esa etapa, así que el PDF sale como un solo reporte.
- Si una persona trae tiempo que se encima con otro tiempo suyo, la app lo avisa para que revises si está repetido. Si el archivo trae otra respuesta de grasa, notas o fecha de entrega, se deja la que ya tenías y te dice cuál era distinta.
- Una vez unido, el trabajo se reconoce aunque el técnico cambie después el número de orden.

## [1.40.0-beta.2] - 2026-12-20 · Beta: un teléfono por técnico

Solo en la beta.

- Al instalar, la app pregunta **¿Quién usa este teléfono?**: **Soy técnico** (y tu nombre) o **Soy líder de área**. Se puede cambiar en **Ajustes > Este teléfono**.
- En el teléfono de un técnico:
  - La pantalla principal se llama **Mi tiempo** (sin el texto largo de explicación). Arriba sale **Hola, (nombre)**: dónde está marcado, desde qué hora, sus horas de hoy y un botón grande de **Salida**.
  - **Entrada** en una etapa marca al técnico con **un solo toque**, sin ventana. Si se equivoca, **Deshacer** sigue arriba.
  - Ya no hay lista de personas para elegir ni "Administrar personal".
  - Las pestañas de arriba dicen **Mi tiempo** y **Trabajos**. En Trabajos solo ve **Trabajos**, **Hoja de horas** (abre con sus propias horas) y **Ajustes**.
- En el teléfono del líder de área todo sigue como antes.
- Los teléfonos nuevos usan todo (fotos, refacciones, números de serie). El modo **Personal / Empresa** ya no aparece en Ajustes, salvo en un teléfono que siga en Personal, para salir de él.

## [1.40.0-beta.1] - 2026-12-20 · Beta: fuera lo que no se usa

Solo en la beta (https://marcozaratevaz.github.io/Rotempo/beta/).

- Se quitan las **fichas técnicas** de llegada y salida y el **marcado láser** (y su configuración en cada modelo). La lista de piezas con número de serie se queda.
- Se quitan las **etiquetas QR** y el botón **Escanear QR** del tablero.
- Se quita la **aprobación final con firma**. El PDF ya no lleva el recuadro de firma vacío (los trabajos que sí se firmaron antes la siguen mostrando).
- Se quita la barra **"X de ~Y estimadas"** de cada trabajo en el tablero. El estimado sigue en el detalle del trabajo y en Salud del taller.
- Se quita el **modo presentación** de Ajustes.
- Los datos guardados de estas funciones no se borran: si se regresa a la versión anterior, siguen ahí.

## [1.39.1] - 2026-12-20 · Copia beta para probar antes que el equipo

- Nueva **copia de prueba** en **https://marcozaratevaz.github.io/Rotempo/beta/**. Ahí se publicarán los cambios grandes (un teléfono por técnico, pantallas más cortas) para probarlos **solo tú** antes de pasarlos a todo el equipo.
- La beta tiene **sus propios datos**: no ve ni cambia los trabajos de la app normal. Se instala aparte como **Rotempo Beta** y muestra la etiqueta **BETA** arriba.
- La app normal (**/Rotempo/**) no cambia.

## [1.39.0] - 2026-12-15 · Llenado de grasa en los trabajos abiertos

- En la 1.38 la etapa **Llenado de grasa** solo salía en trabajos de spindle **nuevos**, así que no se veía en los que ya estaban en el tablero. Ahora, al actualizar, **los trabajos de spindle abiertos** (recibidos, en proceso o esperando partes) también la reciben, como etapa **pendiente** justo después de **Armado**. Si en alguno ya no aplica, se puede **saltar**.
- Esto pasa **una sola vez** por dispositivo: si después quitas la etapa de un trabajo, no vuelve. Los trabajos en prueba, terminados o enviados no cambian.
- Los tipos de trabajo creados a mano cuyo nombre dice **Spindle** también la traen activada.
- Manual de usuario actualizado.

## [1.38.0] - 2026-12-15 · Etapa Llenado de grasa

- Nueva etapa **Llenado de grasa**, aparte de **Armado**, para medir cuánto tiempo toma llenar de grasa. Los trabajos de **spindle** nuevos la traen justo después de Armado. Funciona igual que cualquier etapa (entrada, salida, terminar, saltar, fotos) y su tiempo sale en el PDF, en **Promedios** y en **Salud del taller**.
- Los **cabezales** y **chucks** no la traen; si también se les pone grasa, se activa en **Catálogos > Etapas por tipo/modelo**.
- Los trabajos que ya existían se quedan con sus etapas (no se les agrega). Si la etapa se borra del catálogo, no vuelve a aparecer.
- Manual de usuario actualizado.

## [1.37.0] - 2026-12-15 · Torque plegable y apartado de grasa

- **Mediciones de torque** ahora se **abre y se cierra** como **Etapas** y **Sesiones**: empieza cerrada y el dispositivo recuerda cómo la dejaste. Cerrada muestra un resumen, por ejemplo **30 spindles · 4 cabezales** o **Sin mediciones**.
- Nuevo apartado **Grasa** en el detalle del trabajo, debajo del torque: **¿Se llenaron de grasa o se enviaron vacíos?** con dos botones, **Sí, llenos de grasa** y **No, enviados vacíos**. Tocar otra vez el botón elegido, o **Quitar respuesta**, lo deja sin contestar.
- En el **PDF del trabajo** sale un apartado **Grasa** con **Sí, se llenaron de grasa** o **No, se enviaron vacíos (sin grasa)**, solo si está contestado. Si no está contestado no aparece nada.
- El Excel tiene una columna **Llenos de grasa** (Sí / No / vacío) en la hoja de trabajos. La respuesta viaja en el respaldo y al compartir el trabajo (.rtjob).
- Manual de usuario actualizado.

## [1.36.0] - 2026-12-15 · Tiempos en horas y minutos

- **Los tiempos ya no salen en fracciones de hora** (por ejemplo 1.95 h): ahora salen en **horas y minutos**, como **1 h 57 min**, con el mismo formato que la app ya usaba en otros lugares. Aplica en el **PDF del trabajo** (cuadros de arriba, etapas, equipo, registro de tiempos, esperas), en el **PDF de toda la orden**, en **Inicio**, **Salud del taller**, la **Hoja de horas** y el total por día de las sesiones.
- **El PDF ya no compara contra el promedio:** se quitó el cuadro **Contra el promedio**, el "Promedio:" debajo de **Por pieza** y la raya amarilla del promedio en las barras de etapas. La pantalla **Salud del taller** de la app sigue mostrando la comparación.
- Al **agregar una sesión por duración** ahora se escriben **horas** y **minutos** en dos campos (antes era un solo número con decimales, como 2.5).
- El **Excel** sigue con horas en decimal para que se puedan sumar con fórmulas.
- Manual de usuario actualizado.

## [1.35.0] - 2026-12-15 · Cliente y orden en la lista de Trabajos

- En **Trabajos**, cada tarjeta muestra primero el **cliente** (en grande) y el **número de orden**, para distinguir trabajos con las mismas piezas. Debajo van tipo y modelo, la fecha de llegada y las horas; el estado queda junto al cliente. Si falta alguno dice **Sin cliente** o **Sin número de orden**.
- Ya **no se corta nada con "…"** en el teléfono: los nombres largos pasan a la siguiente línea.
- Se corrigió **"Invalid Date"**: pasaba cuando se borraba la **fecha de llegada** al guardar un trabajo. Ahora esa fecha es obligatoria, y los trabajos que ya estaban así se arreglan solos al abrir la app (toman la hora de su primera sesión o, si no tienen, la hora en que se crearon). También al importar un trabajo.
- Manual de usuario actualizado.

## [1.34.0] - 2026-12-15 · Tiempo por día en el PDF

- En el PDF del trabajo, el **Registro de tiempos** ahora trae **una tabla aparte para cada persona** (nombre, puesto y su total de horas), con **una fila por día**. Si alguien entró el lunes a las 8:00 y salió el miércoles a las 11:00 con un solo punch in y un solo punch out, salen tres filas: lunes de 8:00 a 4:00 p.m., martes de 7:00 a 4:00 p.m. y miércoles de 7:00 a 11:00 (con el horario de **Ajustes > Horario laboral**).
- El primer día empieza a la hora real de entrada y el último termina a la hora real de salida; los días de en medio siguen el turno. Las horas de cada fila descuentan la comida, igual que antes.
- Los fines de semana y feriados no salen (no cuentan horas). Una sesión marcada como **tiempo extra** se corta a medianoche, porque ahí sí cuenta el tiempo fuera del turno.
- Las personas van en orden alfabético y sus filas por fecha. Las sesiones guardadas no cambian: es solo cómo se imprimen. Los totales por persona y por etapa son los mismos.
- Manual de usuario actualizado.

## [1.33.0] - 2026-12-14 · Un trabajo por modelo y PDF de toda la orden

- **Se quitó "Varios modelos en un mismo trabajo"** (1.28): mezclaba los modelos y así no se podían sacar bien los promedios por tipo y modelo. Para una orden con piezas distintas (por ejemplo 13 spindles y 13 cabezales) se crea **un trabajo por modelo con el mismo número de orden**.
- **Los trabajos que ya tenían varios modelos se dividen solos** al abrir la app: el primer modelo se queda en el trabajo (con sus sesiones, fotos y mediciones) y cada otro modelo pasa a un trabajo nuevo con la misma orden, cliente, fechas y estado, llevándose sus mediciones de torque. No se borra nada. Lo mismo pasa al importar un trabajo compartido desde 1.28 a 1.32.
- **PDF de toda la orden:** en el detalle de un trabajo, si hay otros con el mismo número de orden, aparece **PDF de toda la orden (N trabajos)** con **Descargar PDF** y **Compartir**. Arma un solo PDF con una portada (los trabajos de la orden con tipo, modelo, cantidad, estado y horas-hombre, y el total de piezas) y después el reporte completo de cada trabajo, cada uno con sus tablas y su comparación con el promedio.
- Manual de usuario y guía actualizados.

## [1.32.0] - 2026-12-14 · El botón regresa a Trabajos

- El botón del detalle del trabajo ahora se llama **Guardar y volver a trabajos** y te regresa a la **lista de Trabajos** (antes iba al tablero de punch). Sigue guardando lo que estabas escribiendo antes de salir.
- Manual de usuario actualizado.

## [1.31.0] - 2026-12-14 · Guardar y volver al inicio

- En el detalle de un trabajo hay un botón nuevo, **Guardar y volver al inicio**: arriba, junto a **Entrada**, y otra vez al final de la página. Guarda lo que estabas escribiendo (por ejemplo las **condiciones de la prueba**, que se guardan al salir del campo) y te regresa al **tablero de punch**.
- Lo demás de esa página ya se guardaba solo al cambiarlo; el botón es para salir sin dudas. Una fila de torque a medio escribir sigue necesitando **Agregar fila**.
- Manual de usuario actualizado.

## [1.30.0] - 2026-12-14 · Compartir un solo trabajo

- **Compartir trabajo:** en el detalle de un trabajo, el botón nuevo prepara un archivo **.rtjob** con **solo ese trabajo**: etapas, sesiones, esperas, fotos (con sus marcas y comentarios), fichas, refacciones, checklists, firma, los modelos del trabajo y las mediciones de torque. En el teléfono abre el menú de compartir (WhatsApp, correo…); donde no se puede, el archivo se descarga para mandarlo a mano.
- **Importar trabajo:** en **Trabajos**, el botón nuevo lee el archivo, muestra qué trae (nombre, orden, cliente, cuántas etapas, sesiones, fotos y mediciones) y con **Agregar trabajo** lo agrega como **un trabajo nuevo**. Tus trabajos no cambian, y si importas el mismo archivo dos veces quedan dos copias.
- En el otro dispositivo, los tipos, modelos, cliente, etapas, motivos de espera y personal **se buscan por nombre** y solo se crean si faltan. Las personas que no estaban quedan **inactivas** (no salen en el tablero hasta activarlas en Personal), así sus horas se conservan sin llenar el tablero.
- Una sesión que seguía abierta en el teléfono que compartió queda **cerrada a la hora en que se hizo el archivo**.
- No es el respaldo: no lleva los demás trabajos ni los ajustes, y **no lleva contraseña**, así que compártelo solo con quien deba verlo. Un respaldo (.rtbk) se sigue cargando en Ajustes > Respaldo; la app avisa si eliges uno por error.
- Manual de usuario y guía actualizados.

## [1.29.0] - 2026-12-14 · Importar spindles desde Excel

- **Importar desde Excel:** en **Medir spindles**, toca **Importar desde Excel** y elige un archivo .xlsx o .csv con una fila por spindle. La app muestra cuántos spindles encontró y una **vista previa** con sus valores; toca **Agregar N filas** y entran todas de una vez a la tabla, con los límites de la máquina de hoy, igual que si las escribieras.
- **Plantilla de Excel:** el botón descarga **rotempo-plantilla-spindles.xlsx** con las columnas **SN, Min, Mean, Max, Oscil, Dev, OK y Nota**, y una hoja **Cómo llenarla**.
- También lee hojas que ya tengas: busca los títulos en las primeras filas, en cualquier orden y en español, inglés o italiano (SN, Serie, Mínimo, Media, Promedio, Desviación…), con o sin unidades. Sin títulos, lee las columnas en el orden de la plantilla. Acepta punto o coma decimal, y CSV con coma o punto y coma.
- Las filas **sin valores se saltan** (por ejemplo spindles que faltan por medir) y se dice en qué líneas. Una fila con un valor que no es número también se salta.
- Los **SN que ya están en la tabla no se agregan otra vez**; si sí quieres agregarlos, desmarca la casilla.
- Escribe **NO** en la columna OK para que la fila salga como no correcta (X roja en el PDF). Vacío = correcto (check verde).
- En un trabajo con varios modelos, se importa al modelo cuyo formulario está abierto.
- Manual de usuario y guía actualizados.

## [1.28.0] - 2026-12-14 · Varios modelos en un mismo trabajo

- **Un trabajo puede llevar piezas de distintos modelos**, por ejemplo **13 spindles DS-2 y 13 cabezales H-40** en la misma orden. Al crear o editar el trabajo, en **Otros modelos en este trabajo**, toca **Agregar otro modelo** y elige tipo, modelo (o escribe uno nuevo) y cantidad. Se pueden agregar los que hagan falta y **Quitar** cualquiera.
- El nombre del trabajo muestra todos: **Spindle · DS-2 ×13 + Cabezal · H-40 ×13**, en el tablero, la lista de trabajos y el PDF.
- **Mediciones de torque:** sale un botón por modelo (**Medir spindles · Spindle · DS-2 ×13**, **Medir cabezales · Cabezal · H-40 ×13**) y cada modelo tiene su propia tabla, con su numeración. Los spindles se miden con la máquina de prueba y los cabezales con la llave de torque, como siempre.
- **PDF:** en *Datos del trabajo* aparece cada modelo (Modelo 1, Modelo 2…) y el **total de piezas**; después van las tablas de torque de cada modelo con su nombre. Todo en un solo PDF.
- **Excel:** la hoja de trabajos tiene la columna **Otros modelos en este trabajo** y la de torque, la columna **Modelo del trabajo**.
- Las horas por pieza se dividen entre **todas** las piezas del trabajo. Las etapas, las estimaciones y las comparaciones siguen al primer modelo.
- **Duplicar** copia también los otros modelos. Si quitas un modelo que ya tenía mediciones, no se pierden: pasan al primer modelo.
- Los trabajos de antes no cambian. Manual de usuario actualizado.

## [1.27.0] - 2026-12-14 · Spindles: un solo campo SN

- En **Medir spindles**, el campo que decía **Spindle** ahora dice **SN**, y **se quitó el campo SN aparte**. Escribes el SN del spindle, copias los 5 valores y **Agregar fila**; la app sigue sugiriendo el SN siguiente (2717 → 2718) y lo puedes cambiar si el próximo no es consecutivo.
- La tabla de spindles, el PDF y el Excel dicen **SN** en la columna del spindle.
- Filas guardadas antes: si solo tenían el SN aparte (sin número de spindle), ese SN pasa a ser su SN. Si tenían los dos, no se pierde nada: el SN aparte se sigue viendo como **SN del controlador**, y al editar esa fila aparece su campo para cambiarlo o borrarlo.
- Manual de usuario y guía actualizados.

## [1.26.0] - 2026-12-12 · Arreglos de la revisión automática (versiones 1.16 a 1.22)

Correcciones de los fallos que encontró la revisión automática de código (Graphify) en las versiones 1.16 a 1.22. Varios ya se habían corregido antes de publicar cada versión; estos son los que quedaban:

- **Cámara: Cancelar mientras se toma la foto ya no la guarda.** Antes, si tocabas Cancelar justo después de **Tomar foto**, la foto llegaba igual a la vista previa.
- **Cámara: si una foto falla, se puede intentar de nuevo dentro de la app.** Antes la cámara se quitaba y solo quedaba **Usar la cámara del teléfono**. Ahora la cámara sigue abierta con **Intentar de nuevo**, y la cámara del teléfono queda como opción extra.
- **Editor de fotos: una marca ya no se puede sacar de la foto.** Al arrastrarla con **Mover** se detiene en la orilla; antes podía quedar fuera, sin verse y sin forma de tomarla otra vez.
- **Editor de fotos: editar un texto ya no puede cambiar otra marca ni perder lo escrito.** Mientras el texto se edita, la foto queda quieta (tocar otra marca no hace nada) y **Borrar esta marca**, **Deshacer**, **Rehacer** y **Borrar anotaciones** esperan a que guardes o canceles el texto.
- **Límites de la máquina de prueba: si cambiaron entre una fila y otra**, la tabla de spindles y el PDF muestran los límites **de cada fila** en dos columnas (Torque limit y Dev limit), en lugar de una sola línea arriba que no decía cuál era de cuál. Con un solo juego de límites (lo normal) todo se ve igual que antes. Siguen siendo solo referencia: no marcan ninguna fila.
- **Sesiones: el resumen de la sección cerrada cuenta aparte las sesiones y las esperas** (por ejemplo **2 sesiones · 1 espera**); antes sumaba las esperas como sesiones.
- **Salud del taller:** el panel del trabajo y la ficha que aparece al pasar sobre un punto ya no se desacomodan si se abren mientras la página todavía está entrando con su animación.
- **Animaciones:** en páginas con más de seis bloques, los bloques siguen entrando uno tras otro hasta el décimo (antes del séptimo en adelante entraban todos juntos).
- Pruebas nuevas para cada arreglo. Manual de usuario actualizado.

## [1.25.0] - 2026-12-11 · Día de la semana al elegir fecha y hora

- **Todos los campos de fecha y hora muestran el día de la semana** justo debajo, por ejemplo **Viernes · 11 dic 2026 · 2:00 p.m.** El selector del teléfono (Establecer fecha y hora) no lo muestra y la app no lo puede cambiar, así que la app lo escribe debajo y se actualiza al mover la fecha.
- Está en **Entrada**, **Salida**, **Editar** y **Agregar tiempo**, **Tiempo extra**, **Recibido** y **Fecha de entrega** del trabajo, los filtros **Desde / Hasta** de Trabajos y Reportes, y los **días festivos** de Ajustes.
- Las fechas que la app ya mostraba (tablero, trabajos, historial, PDF) ya llevaban el día abreviado (vie, 11 dic 2026) y siguen igual.
- Manual de usuario actualizado.

## [1.24.0] - 2026-12-11 · Check verde curvo en el PDF

- El **check verde** de cada spindle y cabezal correcto en el PDF ahora es una **palomita curva**, con un trazo corto, una esquina gruesa y un trazo largo curvado que termina en punta, en lugar de una "V" de dos líneas rectas.
- La cruz roja de las filas marcadas como no correctas no cambia.

## [1.23.0] - 2026-12-11 · Guía paso a paso con animaciones

- **Guía nueva para quien empieza**, en español, inglés e italiano: 16 pasos (primer uso, personal, crear un trabajo, entrada, salida, corregir tiempos, terminar etapa, espera, fotos con marcas, terminar trabajo, datos de prueba, medir spindles y cabezales, PDF, administración y respaldo), cada uno con un **GIF grabado de la app real** con datos inventados (la cámara filma una pieza dibujada, ninguna foto del taller), los pasos numerados, un consejo, preguntas frecuentes y glosario.
- Se publica con la app en **/guia/** (https://marcozaratevaz.github.io/Rotempo/guia/) y está en `docs/GUIA.es.md`, `GUIA.en.md` y `GUIA.it.md`.
- En la app: **Ajustes > Guía paso a paso > Abrir la guía**, y en el tablero, mientras no hay personal, **¿Primera vez con Rotempo? Abrir la guía**. Se abre en el navegador en el idioma de la app; necesita internet (la app sigue funcionando sin internet y no descarga los GIFs).
- Los manuales apuntan a la guía. Los GIFs se vuelven a grabar con `scripts/guide/` cuando cambie una pantalla.

## [1.22.0] - 2026-12-11 · Cámara dentro de la app y marcas que se pueden mover

- **Arreglado: al tomar una foto con la cámara, la app se bloqueaba, pedía el PIN y la foto se perdía.** La cámara del teléfono mandaba la app al fondo y Android la cerraba para liberar memoria. Ahora **Cámara** abre la cámara **dentro de la app**, que no sale de la pantalla: tomas la foto con **Tomar foto** y sigue igual que antes (vista previa, comentario, marcas). Usa la resolución completa de la cámara cuando el navegador lo permite, y si la cámara tiene **Linterna**, aparece el botón.
- Si la app no puede abrir la cámara (sin permiso o navegador sin soporte), ofrece **Usar la cámara del teléfono** como antes.
- **Editor de fotos: nueva herramienta Mover.** Toca una marca (flecha, círculo, cuadro, trazo o texto) para elegirla, queda con un recuadro punteado, y arrástrala a otro lugar.
- Con una marca elegida, los botones de **color** y **grosor** se la cambian, **Borrar esta marca** (botón rojo en la esquina de la foto) la quita y en un texto **Editar texto** cambia lo escrito.
- **Deshacer** y **Rehacer** también deshacen movimientos, cambios de color y borrados.
- Manual de usuario actualizado.

## [1.21.0] - 2026-12-11 · Formulario de spindles más simple

- **Nuevo spindle** ya no tiene el desplegable **Cabeza**, y **SN del controlador** ahora se llama solo **SN**. Las filas que ya tenían cabeza la conservan y se sigue viendo.
- El número del spindle puede ser **cualquiera**: la app sugiere el siguiente (2706 → 2707), pero si el próximo no es consecutivo solo escribe su número. Los pasos del formulario ahora lo dicen.
- Manual de usuario actualizado.

## [1.20.0] - 2026-12-11 · Editor para marcar y escribir en las fotos

- **Al tomar o agregar una foto** hay un botón **Marcar o escribir en la foto** antes de confirmarla. Abre un editor pequeño para señalar detalles.
- Herramientas: **Lápiz** (trazo libre), **Flecha**, **Círculo** (se dibuja arrastrando de esquina a esquina, sirve también para óvalos), **Cuadro** y **Texto**: tocas la foto donde va el texto y lo escribes.
- **Seis colores** (amarillo, rojo, verde, azul, blanco y negro) y **tres grosores**; el grosor también cambia el tamaño del texto. El texto lleva un contorno para que se lea sobre cualquier fondo.
- **Deshacer**, **Rehacer** y **Borrar anotaciones**. Si cancelas con cambios, la app pregunta antes de descartarlos.
- La vista previa muestra las marcas y el botón cambia a **Editar marcas**. En fotos ya guardadas, el botón **Marcar en la foto** (antes **Anotar**) abre el mismo editor.
- **La foto original no se toca**: las marcas se guardan encima y salen dibujadas en el **PDF**. Las marcas hechas antes con flechas, círculos y texto se siguen viendo igual.
- Manual de usuario actualizado.

## [1.19.0] - 2026-12-11 · Check verde de correcto y límites de la máquina en las mediciones de torque

- **Check verde de "correcto"** en el PDF para cada spindle y cada cabezal, en una columna **OK**. En la app cada fila trae **Correcto** marcado; si una lectura no está bien se desmarca y en el PDF sale una **X roja** en vez del check. La tabla de la app muestra lo mismo, y el Excel tiene la columna Correcto (Sí/No).
- **Límites de la máquina de prueba como referencia**: los mismos de la pantalla **Heads parameters**: **Torque limit 0.550 N·m** y **Torque dev limit 0.070 N·m**. Salen arriba de la tabla de spindles, debajo del formulario y en el PDF. La app no marca ninguna fila.
- Se cambian en **Ajustes > Límites de la máquina de prueba (spindles)**, con un botón para volver a 0.550 y 0.070. Un campo vacío lo oculta.
- Cada fila **guarda los límites con los que se midió**. **Excel**: columnas Torque limit y Dev limit.
- Los cabezales (llave de torque, lb·ft) no cambian.
- Manual de usuario actualizado.

## [1.18.0] - 2026-12-10 · Animaciones al cambiar de página

- **Cada cambio de pantalla se anima**: la página nueva entra deslizándose desde la derecha al avanzar (abrir un trabajo, editar, ir a una sección más abajo del menú) y desde la izquierda al regresar (botón Atrás o una sección más arriba).
- Al pasar entre **Trabajo** y **Administración** la pantalla entra con un acercamiento suave.
- Después, los bloques de la página aparecen uno tras otro, como en **Salud del taller**.
- Las animaciones son cortas (menos de un segundo en total) y solo usan movimiento y transparencia, para que se vean fluidas en el teléfono. El menú de Administración no se mueve: solo cambia el contenido.
- Si el equipo tiene activado **Reducir movimiento**, la app no anima.
- Manual de usuario actualizado.

## [1.17.0] - 2026-12-10 · Secciones plegables en el trabajo

- En el detalle del trabajo, **Etapas** y **Sesiones** ahora se abren y se cierran tocando el título, igual que **Historial de cambios**. Las tres tienen el mismo aspecto, con una flecha.
- Empiezan cerradas y muestran un resumen: "N de M terminadas · etapa actual" en Etapas y el número de sesiones en Sesiones.
- **Agregar sesión** sigue en el encabezado y funciona sin abrir la sección.
- La app recuerda en cada equipo qué secciones dejaste abiertas.
- Manual de usuario actualizado.

## [1.16.0] - 2026-12-10 · Mediciones de torque más fáciles de capturar

- **Dos botones claros** en **Mediciones de torque**: **Medir spindles** (máquina de prueba: Min, Mean, Max, Oscil y Dev en N·m) y **Medir cabezales** (llave de torque: un valor en lb·ft). Sustituyen al selector "Cómo se mide".
- **Formulario guiado**: se abre al tocar un botón, con su título ("Nuevo spindle" o "Nueva lectura de cabezal") y los pasos a seguir en una línea. **Listo** lo cierra. Los campos que no tocan con ese tipo de pieza ya no aparecen.
- **Tablas con nombre**: "Spindles · máquina de prueba (N·m)" y "Cabezales · llave de torque (lb·ft)", cada una con su número de filas, también en el PDF.
- **Editar** abre el formulario de esa fila; al guardar se cierra.
- Las **condiciones de la prueba** quedan debajo de las tablas y dicen que son opcionales.
- Manual de usuario actualizado.

## [1.15.0] - 2026-12-10 · Mediciones de torque de spindles y cabezales

- **Mediciones de torque** en el detalle de cada trabajo (en los dos modos): **Agregar mediciones** abre una tabla con una fila por spindle, como la hoja de papel: número o serie, cabeza A/B y SN del controlador (opcionales), **Min, Mean, Max, Oscil y Dev** en N·m, y una nota por fila.
- **Condiciones de la prueba**: un campo arriba de la tabla para lo que se anota en la esquina de la hoja (programa, velocidad, carga…).
- **Captura rápida**: al agregar una fila, el número del spindle sube solo (2706 → 2707) y la cabeza y el SN se quedan, así solo se escriben los valores. Acepta punto o coma decimal. Si una pieza tiene serie, aparece como sugerencia.
- **Aviso de valores raros**: si Min queda arriba de Mean, o Mean arriba de Max, la app lo avisa al capturar y marca la fila (no impide guardarla). No hay rangos de aceptación.
- **Editar** y **Borrar** cada fila (borrar pide confirmación); todo queda en el historial de cambios del trabajo.
- Si todas las filas son de la misma cabeza y controlador, se muestran una sola vez arriba de la tabla en vez de repetirse en cada fila.
- **PDF del trabajo**: nueva sección con las condiciones y la tabla de mediciones. **Excel**: nueva hoja "Mediciones de torque".
- **Cabezales con llave de torque**: en **Cómo se mide**, arriba del formulario, se elige **Máquina de prueba** (Min, Mean, Max, Oscil y Dev en N·m) o **Llave de torque** (un valor en lb·ft por cabezal o pieza). Los trabajos de cabezal empiezan en llave de torque y los demás en máquina de prueba.
- **Trabajos mixtos**: cada fila guarda cómo se midió, así un mismo trabajo puede llevar cabezales con llave de torque y spindles de la máquina de prueba (o chucks con cualquiera de las dos). La app muestra una tabla por cada forma de medir, cada una con su numeración, y el PDF y el Excel las incluyen todas. Al editar una fila, el formulario cambia solo a su forma de medir. Con llave, cada fila lleva su **torque de prueba**: botones rápidos (de inicio **10, 16 y 25 lb·ft**, se cambian en **Ajustes > Torques rápidos de cabezales**, hasta 6) o cualquier otro valor escrito a mano, así un mismo cabezal se puede medir a varios torques. El torque elegido se queda para la siguiente fila y el siguiente trabajo empieza con el último que se usó. El PDF y el Excel muestran el torque de prueba y la lectura de cada fila.
- **Fechas con día de la semana** en toda la app, en el PDF y en el Excel (por ejemplo "mié, 10 dic 2026").
- Borrar para siempre un trabajo de la papelera también borra sus mediciones. Los respaldos las incluyen.
- Manual de usuario y README actualizados.

## [1.14.0] - 2026-12-10 · Confirmar la foto al tomarla

- **Vista previa al tomar una foto**: después de tomarla (o de elegirla de la galería) la app la muestra antes de guardarla, con **Confirmar**, **Volver a tomar** (o **Elegir otra** si vino de la galería) y **Cancelar**. Solo se guarda al confirmar.
- **Comentario ahí mismo**: en esa vista previa hay un campo de comentario opcional (hasta 500 caracteres) que se guarda con la foto y sale debajo de ella en el PDF. Se puede editar o borrar después, como en 1.13.0.
- **Varias fotos de la galería a la vez**: también se muestran antes de guardarse, cada una con su propio comentario opcional. Se puede quitar una de la selección, **Elegir otras** o **Guardar N fotos**.
- Si una foto no se puede guardar (un archivo que el navegador no puede leer, o falta de espacio), la vista previa se queda abierta con un aviso en vez de perderla sin decir nada; las que ya se guardaron salen de la lista para no repetirlas.
- Manual de usuario y README actualizados.

## [1.13.0] - 2026-12-10 · Papelera de trabajos y comentarios en fotos

**Nuevo**
- **Papelera** en **Trabajos > Papelera (N)**: ahí quedan los trabajos borrados, con la fecha del borrado y sus horas. **Restaurar** regresa el trabajo con sus etapas, piezas, fotos y las sesiones que se borraron con él; las sesiones borradas a mano antes siguen borradas, y quien estaba marcado queda con salida a la hora del borrado. Los trabajos borrados en versiones anteriores también aparecen y se pueden restaurar.
- **Borrar para siempre** (por trabajo) y **Vaciar papelera** borran el trabajo con todo lo suyo (sesiones, etapas, piezas, fotos, fichas, marcados, refacciones, checklists, aprobación e historial de cambios) y liberan espacio. Piden el PIN y no se pueden deshacer; solo un respaldo anterior lo recupera.
- **Borrar un trabajo pide el PIN.** Si no hay PIN, la app lo pide crear antes en Ajustes. El trabajo borrado deja de aparecer en el tablero, la hoja de horas, los reportes y los promedios, igual que antes.
- **El PDF del trabajo ya no muestra las etapas saltadas**, ni en la lista de etapas ni en las fotos (si una etapa saltada tenía fotos, salen en las fotos generales).
- **Comentario en cada foto** (opcional): al abrir una foto, **Agregar comentario**; después se puede **Editar** o **Borrar** (pide confirmación). Hasta 500 caracteres. Las fotos con comentario muestran un globito en la miniatura. Sustituye al campo "Descripción", y lo que ya tenía se conserva como comentario.
- **Fotos en el PDF que no se desacomodan**: dos por fila bajo el nombre de su etapa, con la etiqueta y la hora, y debajo el comentario completo en varias líneas. Cada fila se mide antes de dibujarla, así que fotos y comentarios nunca se enciman ni se salen de la hoja, sin importar cuántas fotos haya ni qué tan largo sea el comentario. Las fotos verticales de celular usan un marco más alto, y el nombre de la etapa ya no se queda solo al final de una hoja.

**Correcciones**
- En las ventanas que piden el PIN, **Enter** pulsaba también el botón Cancelar. Ahora solo confirma el PIN.

- Manual de usuario y README actualizados.

## [1.12.0] - 2026-12-10 · Menos ruido, más ayuda en el tablero

**Nuevo**
- **Nuevo trabajo desde el tablero**, sin pasar por Administración (ni su PIN). Al guardar regresa al tablero.
- **Duplicar** en el detalle del trabajo: empieza uno nuevo con el mismo tipo, modelo, cantidad, forma de medir, cliente y notas (nunca la orden, las series ni las fechas).
- **Estimado contra real** en cada tarjeta del tablero: horas-hombre que lleva contra el estimado del historial de su modelo, con una barra verde, ámbar o roja.
- **Marcado desde días anteriores**: quien sigue marcado desde ayer o antes aparece en ámbar ("marcado desde ayer", "marcado hace 3 días") y su hora de entrada muestra la fecha.
- **Días festivos y cierres** en **Ajustes > Horario laboral**: no cuentan como días laborales, así que no suman tiempo a quien quedó marcado.
- **Escanear QR** en el tablero (modo Empresa): lee con la cámara la etiqueta de una pieza y lleva a la tarjeta de su trabajo. Usa el lector del navegador si existe (Android) y si no, jsQR (iPhone); todo en el dispositivo.
- **Protección de datos**: al terminar el asistente inicial la app pide al navegador almacenamiento persistente. El tablero avisa arriba cuando toca respaldo o cuando el navegador podría borrar los datos, con botones **Hacer respaldo** y **Proteger datos**.
- **Carga más ligera**: las pantallas de Administración se cargan al abrirlas. El archivo principal bajó de 270 a 230 KB comprimidos, y ya no se guardan en caché unos 380 KB de módulos de PDF que nunca se usan.

**Se quitó**
- El **historial global de cambios** de Reportes (cada trabajo conserva el suyo).
- El botón **Reporte PDF** del detalle del trabajo: quedan Descargar y Compartir, y un enlace **Más opciones del PDF** (idioma, sin fotos, etiquetas QR).
- El **selector de estado** del detalle y del formulario del trabajo: el estado sigue a los botones de punch. A mano solo quedan **Marcar como enviado** y **Reabrir trabajo**.
- El **dictado por voz** en las notas (casi ningún navegador lo permite sin internet).
- El **selector de idioma** de la barra superior: ahora está en **Ajustes > Idioma** (y sigue en la pantalla del PIN).
- Ajustes y textos que quedaron del cronómetro y ya no se usaban.

**Correcciones**
- El teclado del PIN podía perder dígitos si se tecleaban muy rápido en un teclado físico.
- **Deshacer** ya no puede devolver un tiempo corregido o borrado a mano, aunque después se hayan hecho muchas otras marcas.

- Manual de usuario, README y lista de mejoras actualizados.

## [1.11.0] - 2026-12-09 · Tablero compacto

- **El tablero muestra solo las etapas en curso** de cada trabajo: la actual, la siguiente, las que tienen gente y las que quedaron en pausa. Las terminadas y las que faltan se ocultan; **Ver las N etapas** las muestra todas y **Ver solo las etapas en curso** vuelve a la vista corta. En el celular, con los datos de prueba, el tablero pasó de unos 4 600 a 2 500 píxeles de alto.
- Al terminar una etapa, la oferta de marcar a su gente en la siguiente sigue abierta aunque la etapa terminada se oculte.
- Manual de usuario actualizado.

## [1.10.0] - 2026-12-09 · Corregir y borrar tiempos desde el tablero

- **Tiempos de cada etapa en el tablero**: la línea "N tiempos · horas" de cada etapa se puede tocar (también **⋯ > Ver y corregir tiempos**). Muestra cada tiempo con quién y a qué hora, y permite **Salida** a la hora en que la persona se fue, **Editar** inicio y fin, **Borrar** un tiempo iniciado por error (con confirmación; deja de contar en horas y promedios) y **Agregar tiempo**. Funciona igual en el detalle del trabajo y en los trabajos sin etapas. Todo queda en el historial de cambios del trabajo.
- Un tiempo corregido o borrado a mano ya no regresa con **Deshacer**. Al editar no se puede dejar a una persona marcada en dos lugares.
- Corrección: en el celular, con alguien trabajando en la etapa, los botones Entrada, Salida y Terminar empujaban el botón **⋯** fuera de la pantalla. Ahora los tres caben, con el ícono sobre el texto.
- Corrección: **Mantener la pantalla encendida en el tablero de punch** (Ajustes) se guardaba pero no hacía nada. Ahora sí mantiene la pantalla encendida en la vista Trabajo.
- Se quitó la casilla **Trabajo pasado (capturaré las sesiones a mano)** del formulario del trabajo: no tenía ningún efecto.
- Manual de usuario actualizado.

## [1.9.0] - 2026-12-09 · Tiempo del trabajo, extra a mano

- La app mide **cuánto tarda cada trabajo**, no es para nómina. El tiempo corre desde la entrada hasta la salida (o el cierre manual) y solo cuenta el horario laboral, sin la comida, aunque nadie marque salida en varios días (lunes 14:00 a miércoles 9:00 = 12 horas).
- Se quitaron los avisos de "sigue marcado después de la salida", la casilla **Tiempo extra** al marcar entrada y la opción de Ajustes "Avisar si una sesión dura más de".
- **Agregar tiempo extra** en el botón ⋯ de cada etapa (tablero y detalle del trabajo): quién, qué día y cuántas horas, con nota opcional. Se registra después de la hora de salida de ese día; dos capturas de la misma persona el mismo día se suman. Se puede deshacer durante 10 minutos. El tiempo extra ya registrado se conserva.
- Manual de usuario actualizado.

## [1.8.0] - 2026-12-09 · Saltar y borrar etapas, PDF de ejemplo

- **Botón ⋯ en cada etapa** (tablero y detalle del trabajo): **Saltar etapa** (queda como terminada sin trabajarla; no cuenta en los promedios), **Cancelar terminado / Cancelar salto** (reabre una etapa terminada o saltada por error, con sus tiempos) y **Borrar etapa** (por error de dedo; pide confirmación y sus tiempos se quedan en el trabajo sin etapa). Todo se puede deshacer durante 10 minutos.
- Si todas las etapas quedan terminadas o saltadas, el trabajo pasa a prueba; al reabrir una, vuelve a En proceso.
- **Detalle del trabajo en Administración con las mismas acciones que el tablero**: Entrada, Salida, Terminar y ⋯ por etapa, Salida de todo el equipo, En espera / Quitar espera, Terminar trabajo y Deshacer. Se quitó el selector de estado de etapa, que podía dejar gente marcada; elegir "Terminado" en el estado del trabajo ahora cierra las marcas abiertas.
- **Ajustes > PDF de ejemplo**: cinco trabajos ficticios, guardados en una base aparte, para probar Descargar y Compartir sin tocar tus datos.
- Manual de usuario actualizado.

## [1.7.0] - 2026-12-09 · Punch por etapa y compartir PDF

- **Punch solo por etapa**: cada etapa del tablero tiene su **Entrada** y **Salida**. Se puede entrar y salir de una etapa las veces que haga falta: salir es como se pausa, y todos los tiempos se suman. Cada etapa muestra cuántos tiempos lleva y sus horas, y queda **En pausa** cuando ya se trabajó y no hay nadie.
- Se quitaron la Entrada y la Salida generales del trabajo y el botón Pasar aquí. Los trabajos sin etapas (solo tiempo total) siguen marcándose desde la tarjeta.
- **Terminar etapa** es una acción aparte, en cada etapa: saca a quien siga en ella y ofrece marcarlos en la siguiente etapa (se puede cancelar). Una etapa terminada se reabre al marcar entrada en ella. Varias etapas de un mismo trabajo pueden trabajarse a la vez.
- **Compartir PDF** en lugar de Imprimir: en el celular abre el menú de compartir (WhatsApp, correo…); donde no se puede compartir, descarga el PDF.
- Manual de usuario actualizado (tablero de punch por etapa, personal, salud del taller, PDF).
- Corrección: al **borrar un trabajo**, sus registros de tiempo ya no siguen en la hoja de horas, promedios ni reportes. Los registros de trabajos borrados antes se limpian solos al actualizar (base de datos v5; quedan guardados en el dispositivo, solo se marcan como borrados).

## [1.6.0] - 2026-12-09 · Inglés por defecto y PDF en cualquier etapa

- La app arranca en **inglés** en un dispositivo nuevo (el asistente inicial permite cambiarlo; quien ya la usa conserva su idioma).
- El **reporte PDF sale en inglés** por defecto; en la página del reporte se puede elegir otro idioma.
- **Descargar PDF e Imprimir** en un toque, en cualquier etapa del trabajo: en cada tarjeta del tablero de punch y en el detalle del trabajo.

## [1.5.0] - 2026-12-08 · Reporte PDF del trabajo

- **Reporte PDF rediseñado**: encabezado grafito con logo, estado y número de orden; tarjetas con horas-hombre, por pieza, contra el promedio, duración, espera, horas extra, personas y días; datos del trabajo; etapas con barras de horas-hombre por pieza contra el promedio del modelo; equipo con horas por persona; registro de tiempos; esperas; fichas, refacciones, checklists y notas; **fotos agrupadas por etapa** con su etiqueta y fecha; y la firma del cliente.
- Botón **Imprimir** junto a Descargar PDF: abre el reporte en otra pestaña para imprimirlo desde el navegador.
- El reporte PDF está disponible en ambos modos (antes solo en modo Empresa).

## [1.4.0] - 2026-12-08 · Tablero por etapas

- Tablero de punch: el personal ya no se muestra en tarjetas. Se elige a la persona en un **menú desplegable** (agrupado en "Trabajando" y "Libre") y aparecen sus botones grandes Entrada, Cambiar y Salida.
- **Hora manual** al marcar entrada y salida: viene con la hora actual y se puede mover atrás si se olvidó marcar (nunca a una hora futura; la salida no puede quedar antes de la entrada).
- Cada trabajo abierto muestra **todas sus etapas, una por una**: en cuál está el equipo y desde qué hora, cuáles están hechas y cuáles pendientes. Desde cada etapa: **Terminar etapa**, **Pasar aquí** (el equipo salta a esa etapa; al avanzar, la etapa que deja queda hecha; al regresar, queda pendiente), **Empezar aquí** cuando no hay nadie marcado, y **foto** de esa etapa.
- Botón **Salida** en cada trabajo, para sacar a todo su equipo de una vez, y botón de foto general del trabajo.
- **Orden de trabajo y cliente** se capturan siempre al crear un trabajo, también en modo Personal. El modo Personal sigue sin guardar números de serie, fichas ni fotos. Clientes aparece siempre en Catálogos.
- Detalle del trabajo: las fotos de cada etapa ahora tienen un botón claro **Fotos (n)** en lugar de una línea que se desplegaba.

## [1.3.0] - 2026-12-08 · Salud del taller

- **Salud del taller** (nuevo en Administración): cada trabajo es un punto según cuánto se desvió del promedio de su modelo (a la izquierda más rápido, a la derecha más lento), con tamaño según sus horas-hombre. Lleno = terminado, hueco = abierto. Si el modelo aún no tiene historial se compara con el promedio del tipo de pieza.
- Los trabajos abiertos se comparan solo en las etapas ya trabajadas, para que un trabajo a medias no parezca rápido. Las personas que no cuentan para promedios quedan fuera.
- Vista combinada o por tipo de pieza (los puntos se reacomodan con animación), filtro por tipo, periodo (30 días a todo), indicadores (abiertos, horas-hombre de la semana, entregados a tiempo, horas en espera, horas extra) y lista **Para vigilar** (atrasados, en espera o más de 35 % arriba del promedio).
- Al tocar un punto o una fila se abre un panel con horas por etapa contra el promedio, equipo, espera y horas extra, y un enlace al trabajo. **Ver tabla** muestra los mismos datos en números.
- Datos de prueba más completos: 24 trabajos terminados de los tres tipos, con fechas compromiso, un trabajo atrasado y uno en espera de partes.

## [1.2.1] - 2026-12-08 · Cantidad más fácil de capturar

- Campo Cantidad (nuevo trabajo y estimador): teclado numérico en el celular, al tocarlo se selecciona el valor para escribir encima sin borrar el 1, y botones grandes − / + en lugar de las flechas pequeñas.
- Cantidad de refacciones: también se selecciona al tocarla.

## [1.2.0] - 2026-12-08 · Registro de tiempos por persona

- Sin cronómetro: la vista Trabajo es ahora el **tablero de punch**. El jefe de área marca entrada y salida de cada persona por trabajo y etapa, o captura el tiempo a mano (inicio y fin, o solo la duración).
- **Personal** (nuevo en Administración): técnicos, jefes de área y managers. Por defecto solo los técnicos cuentan para los promedios; los demás se pueden marcar en un trabajo sin alterar los promedios (se puede cambiar por persona).
- Varios trabajos abiertos a la vez. Un trabajo se pone **en espera** con su motivo (partes, visto bueno del cliente, paro); el tiempo de espera se guarda aparte. Una persona solo está marcada en un lugar a la vez: al marcarla en otro trabajo se cierra su registro anterior.
- **Horario laboral**: lunes a viernes de 7:00 a 16:00 con lunch de 12:00 a 13:00 (8 h efectivas). Solo cuenta el tiempo dentro del horario; lo de fuera cuenta como **horas extra** si el registro se marca como tiempo extra. La espera cuenta solo en horas laborales.
- **Promedios** por tipo de pieza y por modelo, por etapa (duración y horas-hombre), por tamaño de equipo y por persona; tiempo en espera por motivo. El estimador usa horas-hombre por pieza.
- **Fotos por etapa**: botón de cámara en cada trabajo del tablero y galería por etapa en el detalle del trabajo (en ambos modos).
- Hoja de horas por persona con columna de horas extra; el Excel y el PDF incluyen persona y horas efectivas.
- Migración sin pérdida de datos (base de datos v4): los registros anteriores quedan asignados a la persona "Sin asignar" y el horario por defecto anterior (8–17) pasa a 7–16 solo si no se había cambiado.
- Corrección: las fuentes ya no se incrustan como data: URL (la CSP las bloqueaba).

## [1.1.0] - 2026-12-08 · Rediseño visual

- Paleta industrial: acero y grafito para fondos y paneles; amarillo, verde y rojo de seguridad solo para estados y la acción principal (Iniciar/Reanudar en verde, Siguiente etapa en amarillo, borrar en rojo). Modo claro y oscuro.
- Números (cronómetro, indicadores, órdenes, horas) en JetBrains Mono, incluida localmente; el resto sigue en Inter.
- Un solo set de íconos SVG (lucide, incluido en la app) en lugar de emojis; los estados siguen mostrando ícono + texto.
- Barra superior grafito con selector Trabajo / Administración; en móvil cabe completa (antes se cortaba el selector de idioma a 390 px).
- Vista Trabajo: panel del cronómetro con franja de estado (luz verde trabajando, ámbar en pausa) y barra de avance por etapa; en móvil los botones grandes ponen el ícono sobre el texto.
- Administración: menú lateral en PC y pestañas deslizables en móvil y tablet; indicadores del tablero con franja de estado y avisos con borde de color.
- Respuesta al tacto y al ratón en botones, tarjetas con enlace y fotos; todo queda quieto con "reducir movimiento".
- Sin cambios en datos, lógica ni traducciones.

## [1.0.0] - 2026-12-08 · Fase 4 y cierre

- Documentación de la Fase 4 (sin código de nube): sincronización, cuentas y roles con opciones, costos y condiciones ([docs/FUTURE.md](docs/FUTURE.md)).
- Guía de instalación y publicación en 11 pasos con comparación de hosting gratuito ([docs/INSTALL.md](docs/INSTALL.md)).
- Manual de usuario breve en español, inglés e italiano; lista de mejoras sugeridas; README actualizado.
- Accesibilidad: región principal en el asistente inicial y tamaño fijo de los logos (Lighthouse: rendimiento, accesibilidad y buenas prácticas en 100).
- Prueba de rendimiento con 3 000 trabajos y 60 000 sesiones.

## [0.4.0] - 2026-12-08 · Fase 3: gestión y reportes

- Base de datos v3 (solo agrega tablas e índices; probada desde v1 y v2 sin pérdida de datos).
- Checklists editables por tipo, modelo y etapa; se marcan en la vista Trabajo (botones grandes) y en el detalle del trabajo.
- Refacciones por trabajo: número de parte, cantidad, si almacén la entregó correcta, qué estuvo mal y tiempo de espera.
- Alertas de fecha compromiso: "vence pronto" (2 días) y "atrasado", en tablero, lista y detalle.
- Tablero con tendencias: horas por semana, tiempo típico por pieza por tipo, causas de retraso por motivo de pausa, errores de almacén y fallas más frecuentes de las fichas de llegada.
- Exportar a Excel (.xlsx): trabajos, etapas, sesiones y pausas, refacciones, fichas técnicas y promedios, con filtro por fechas.
- Reporte PDF por orden en español, inglés o italiano: logo y nombre del taller, datos de la orden, tiempos, fichas llegada/salida, marcados láser, refacciones, checklists, fotos con anotaciones y firma.
- Etiquetas QR imprimibles por pieza (se generan en el dispositivo) que abren la ficha de la pieza.
- Aprobación final con nombre, fecha y firma en pantalla.
- Historial global de cambios en Reportes, con filtro por tipo de registro.
- Dictado en las notas del trabajo (solo si el navegador lo hace en el dispositivo).
- Salir del modo presentación pide el PIN.

## [0.3.0] - 2026-12-08 · Fase 2: fichas y evidencias (modo Empresa)

- Base de datos v2 (migración que solo agrega tablas; probada desde v1 sin pérdida de datos).
- Catálogo de modelos: foto principal, documentos, diagramas y PDF adjuntos.
- Especificaciones de referencia por modelo y por cliente, capturadas por el usuario (mín., máx. o valor esperado; unidades lbf·in / N·m).
- Ficha técnica por pieza con columnas AL LLEGAR y AL SALIR: torque ajustado o posición, torque medido con varias lecturas y promedio, color del resorte grande, líneas del resorte pequeño, daños, piezas reemplazadas y observaciones.
- Campos y opciones editables por tipo y por modelo; campos propios; tolerancia de comparación definida por el usuario.
- Comparación automática llegada/salida con resaltado, motivo obligatorio cuando cambia un valor, botón "copiar ajustes de llegada" (el torque medido nunca se copia) y aviso fuera de especificación.
- Configuración anterior del mismo cliente y modelo, e historial por número de serie.
- Marcado láser por pieza: contenido, ubicación, parámetros opcionales (con valores guardados por modelo y material), verificación de marca correcta y legible, remarcados con motivo y foto de evidencia.
- Fotos desde cámara o galería ligadas a trabajo, etapa, pieza, modelo o marcado; etiquetas; anotaciones (flechas, círculos, texto); compresión configurable con opción de conservar el original; galería con vista ampliada.

## [0.2.0] - 2026-12-08 · Fase 1: seguridad, respaldo y tiempos

### 1a. Seguridad y datos
- Asistente inicial: idioma, PIN de 4 a 8 dígitos con confirmación y explicación de respaldos.
- PIN guardado solo como hash PBKDF2-SHA256 con salt; espera progresiva tras 3 intentos fallidos (30 s que se duplican hasta 15 min).
- Bloqueo al abrir y por inactividad (1, 5, 15 o 30 min, o solo al abrir); el cronómetro sigue contando bloqueado.
- Cambiar PIN (pide el actual), desactivar el bloqueo, PIN para la vista administrativa, huella / Face ID opcional (WebAuthn local).
- "Olvidé mi PIN": borra los datos con doble confirmación y permite restaurar un respaldo.
- Respaldo completo cifrado (AES-GCM 256, PBKDF2 600 000 iteraciones), exportar e importar (reemplazar o combinar sin duplicar). El PIN nunca viaja en el respaldo.
- Recordatorio de respaldo y fecha del último respaldo; modo Personal / Empresa; datos de prueba y borrar todo con doble confirmación; modo presentación de solo lectura.
### 1b. Tiempos
- Trabajos (tipo, modelo, cantidad, notas, estado, fecha de llegada y compromiso; en modo Empresa cliente, orden y números de serie o posiciones).
- Cronómetro por etapas o solo total, basado en marcas de tiempo guardadas; un solo cronómetro activo.
- Sesiones de entrada y salida para trabajos de varios días o semanas; captura y corrección manual de fecha y hora.
- Pausas con motivo (espera o no laborable), siguiente etapa, terminar sesión, terminar trabajo, deshacer (10 min).
- Avisos de sesión demasiado larga y de cronómetro encendido después del fin de jornada, con opción de cortar a la hora de salida.
- Hoja de horas semanal (horas decimales por día y trabajo), jornada laboral configurable.
- Promedios por tipo, modelo y etapa (promedio, mediana, mínimo, máximo, registros), exclusión de retrabajos, filtros por periodo y estimador con rango.
- Catálogos editables: tipos, modelos, etapas, etapas por tipo/modelo, motivos de pausa y clientes. Historial de cambios por trabajo.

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
