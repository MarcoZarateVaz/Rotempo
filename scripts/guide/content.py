"""Text of the beginner guide (docs/GUIA.*.md and public/guia/*.html), in es/en/it.

Each section points at one GIF in public/guia/gifs/<lang>/. The GIFs are recorded from the
real app with demo data by scripts/guide/record-tech.mjs and record-lead.mjs; run build.py after editing this file.
"""

UI = {
    'es': {
        'title': 'Guía paso a paso de Rotempo',
        'subtitle': 'Para quien abre la app por primera vez. Cada paso trae una animación grabada de la app real con datos de prueba.',
        'how': 'Cómo leer esta guía: el **círculo rosa** en las animaciones marca dónde tocar, y la franja de abajo dice qué está pasando. Las animaciones se repiten solas.',
        'toc': 'Contenido',
        'steps': 'Pasos',
        'tip': 'Consejo',
        'faq': 'Preguntas frecuentes',
        'glossary': 'Palabras que usa la app',
        'more': 'Manual completo (todas las funciones)',
        'install': 'Instalación y solución de problemas',
        'version': 'Guía para la versión',
        'top': 'Volver arriba',
        'langs': 'Idioma',
        'open_app': 'Abrir Rotempo',
        'part1': 'Parte 1 · Técnico: tu tiempo en tu teléfono',
        'part2': 'Parte 2 · Líder de área: juntar, reportar y respaldar',
    },
    'en': {
        'title': 'Rotempo step-by-step guide',
        'subtitle': 'For anyone opening the app for the first time. Every step has an animation recorded from the real app with demo data.',
        'how': 'How to read this guide: the **pink circle** in the animations shows where to tap, and the strip at the bottom says what is happening. The animations loop on their own.',
        'toc': 'Contents',
        'steps': 'Steps',
        'tip': 'Tip',
        'faq': 'Frequently asked questions',
        'glossary': 'Words the app uses',
        'more': 'Full manual (every feature)',
        'install': 'Installation and troubleshooting',
        'version': 'Guide for version',
        'top': 'Back to top',
        'langs': 'Language',
        'open_app': 'Open Rotempo',
        'part1': 'Part 1 · Technician: your time on your phone',
        'part2': 'Part 2 · Area lead: gather, report and back up',
    },
    'it': {
        'title': 'Guida passo passo di Rotempo',
        'subtitle': "Per chi apre l'app per la prima volta. Ogni passo ha un'animazione registrata dall'app vera con dati di prova.",
        'how': "Come leggere questa guida: il **cerchio rosa** nelle animazioni indica dove toccare, e la striscia in basso dice cosa sta succedendo. Le animazioni si ripetono da sole.",
        'toc': 'Indice',
        'steps': 'Passi',
        'tip': 'Consiglio',
        'faq': 'Domande frequenti',
        'glossary': "Parole che usa l'app",
        'more': 'Manuale completo (tutte le funzioni)',
        'install': 'Installazione e risoluzione dei problemi',
        'version': 'Guida per la versione',
        'top': "Torna all'inizio",
        'langs': 'Lingua',
        'open_app': 'Apri Rotempo',
        'part1': 'Parte 1 · Tecnico: il tuo tempo sul tuo telefono',
        'part2': 'Parte 2 · Capo reparto: unire, rapporti e backup',
    },
}

INTRO = {
    'es': [
        '**Rotempo** mide cuánto tarda cada reconstrucción de cabezales, spindles y grippers. **Cada técnico** la usa en **su propio teléfono**: marca su **entrada** y **salida** en cada **etapa** del trabajo (desarmado, inspección, pulido…), toma fotos y anota torque, grasa y cómo llegaron las piezas.',
        'Cuando termina un trabajo, el técnico toca **Enviar al líder**. El **líder de área** no marca tiempo: importa los archivos de todos y la app los junta en **un solo trabajo por orden y modelo**, con su **PDF**.',
        'Funciona **sin internet** y guarda todo **solo en ese teléfono**. No hay cuentas ni nube: por eso importan el envío al líder y el **respaldo** semanal (paso 15).',
    ],
    'en': [
        '**Rotempo** measures how long each rebuild of heads, spindles and grippers takes. **Each technician** uses it on **their own phone**: they **punch in** and **punch out** on each **stage** of the job (disassembly, inspection, polishing…), take photos and write down torque, grease and how the pieces arrived.',
        'When they finish a job, the technician taps **Send to lead**. The **area lead** does not punch: they import everyone\'s files and the app joins them into **one job per order and model**, with its **PDF**.',
        'It works **offline** and keeps everything **only on that phone**. There are no accounts and no cloud: that is why sending to the lead and the weekly **backup** (step 15) matter.',
    ],
    'it': [
        "**Rotempo** misura quanto dura ogni ricostruzione di teste, spindle e gripper. **Ogni tecnico** la usa sul **proprio telefono**: registra **entrata** e **uscita** in ogni **fase** del lavoro (smontaggio, ispezione, lucidatura…), scatta foto e annota coppia, grasso e come sono arrivati i pezzi.",
        "Quando finisce un lavoro, il tecnico tocca **Invia al capo reparto**. Il **capo reparto** non timbra: importa i file di tutti e l'app li unisce in **un solo lavoro per ordine e modello**, con il suo **PDF**.",
        "Funziona **senza internet** e salva tutto **solo su quel telefono**. Non ci sono account né cloud: per questo contano l'invio al capo reparto e il **backup** settimanale (passo 15).",
    ],
}

INSTALL = {
    'es': ('Antes de empezar: instalar la app', [
        'Abre **https://marcozaratevaz.github.io/Rotempo/** en **Chrome** (Android o PC) o **Safari** (iPhone/iPad).',
        'Android/PC: toca **Instalar app** cuando la app lo ofrezca, o el menú ⋮ de Chrome > **Instalar app**. iPhone: **Compartir** > **Agregar a inicio**.',
        'Abre Rotempo desde el ícono nuevo. Desde ahí funciona aunque no haya internet.',
    ]),
    'en': ('Before you start: install the app', [
        'Open **https://marcozaratevaz.github.io/Rotempo/** in **Chrome** (Android or PC) or **Safari** (iPhone/iPad).',
        'Android/PC: tap **Install app** when the app offers it, or Chrome menu ⋮ > **Install app**. iPhone: **Share** > **Add to Home Screen**.',
        'Open Rotempo from the new icon. From then on it works with no internet.',
    ]),
    'it': ("Prima di iniziare: installa l'app", [
        'Apri **https://marcozaratevaz.github.io/Rotempo/** in **Chrome** (Android o PC) o **Safari** (iPhone/iPad).',
        "Android/PC: tocca **Installa app** quando l'app lo propone, o il menu ⋮ di Chrome > **Installa app**. iPhone: **Condividi** > **Aggiungi alla schermata Home**.",
        "Apri Rotempo dalla nuova icona. Da lì funziona anche senza internet.",
    ]),
}

# (id, gif, part) and per language: title, why, steps, tip. Part 1 = technician, part 2 = area lead.
SECTIONS = [
    ('primer-uso', '01-primer-uso', 1, {
        'es': ('Primer uso: idioma, quién eres y PIN', 'La primera vez la app pregunta quién usa el teléfono. Cada técnico tiene el suyo.', [
            'Elige tu **idioma** y toca **Siguiente**.',
            'Toca **Soy técnico** y escribe **tu nombre**. Escríbelo siempre igual: así el líder junta bien tus trabajos con los de los demás.',
            'Crea un **PIN** de 4 a 8 números y escríbelo otra vez para confirmarlo.',
            'Lee el aviso de cómo proteger tus datos y toca **Empezar**. Llegas a **Mi tiempo**.',
        ], 'La app se bloquea tras 15 minutos sin usarla y pide el PIN. Si lo olvidas, los datos solo vuelven desde un respaldo.'),
        'en': ('First use: language, who you are and PIN', 'The first time, the app asks who uses the phone. Each technician has their own.', [
            'Pick your **language** and tap **Next**.',
            'Tap **I\'m a technician** and type **your name**. Always spell it the same way: that is how the lead joins your jobs with everyone else\'s.',
            'Create a **PIN** of 4 to 8 digits and type it again to confirm it.',
            'Read the note on how to protect your data and tap **Start**. You land on **My time**.',
        ], 'The app locks after 15 minutes without use and asks for the PIN. If you forget it, data only comes back from a backup.'),
        'it': ('Primo avvio: lingua, chi sei e PIN', "La prima volta l'app chiede chi usa il telefono. Ogni tecnico ha il suo.", [
            'Scegli la **lingua** e tocca **Avanti**.',
            'Tocca **Sono un tecnico** e scrivi **il tuo nome**. Scrivilo sempre uguale: così il capo reparto unisce bene i tuoi lavori a quelli degli altri.',
            'Crea un **PIN** da 4 a 8 cifre e riscrivilo per confermarlo.',
            "Leggi l'avviso su come proteggere i dati e tocca **Inizia**. Arrivi a **Il mio tempo**.",
        ], "L'app si blocca dopo 15 minuti senza uso e chiede il PIN. Se lo dimentichi, i dati tornano solo da un backup."),
    }),
    ('nuevo-trabajo', '02-nuevo-trabajo', 1, {
        'es': ('Crear un trabajo', 'El técnico crea el trabajo cuando le toca la pieza.', [
            'En **Mi tiempo**, toca **Nuevo**.',
            'Escribe los **6 números de la orden** (el **WO-** ya está puesto) y el **cliente**. ¿Todavía no tienes la orden? Déjala vacía y ponla después con **Agregar orden**.',
            'Elige el **tipo** (cabezal, spindle o gripper) y toca **Modelo**: sale lo que ya está registrado y se filtra al escribir. Si no está, toca **Crear**. ¿Un nombre quedó mal? Toca su lápiz para corregirlo o borrarlo.',
            'Pon cuántas **piezas** son con **+** y **−**.',
            '¿La orden trae otro tipo de pieza? Toca **Agregar otro tipo de pieza**: todo queda en una sola tarjeta, con un lado y un tiempo para cada tipo.',
            'Toca **Guardar**. El trabajo aparece en tu lista.',
        ], 'La orden siempre es WO- y 6 números. Agrégala antes de enviar: el líder junta los archivos por orden y modelo.'),
        'en': ('Create a job', 'The technician creates the job when they get the piece.', [
            'In **My time**, tap **New**.',
            'Type the **6 digits of the order** (**WO-** is already there) and the **customer**. No order yet? Leave it empty and add it later with **Add order**.',
            "Pick the **type** (head, spindle or gripper) and tap **Model**: what is already saved comes up, and typing filters it. If it isn't there, tap **Create**. Is a name wrong? Tap its pencil to correct or delete it.",
            'Set how many **pieces** with **+** and **−**.',
            'Does the order have another kind of piece? Tap **Add another kind of piece**: it all stays on one card, with a side and a time for each kind.',
            'Tap **Save**. The job shows up in your list.',
        ], 'The order is always WO- and 6 digits. Add it before sending: the lead joins the files by order and model.'),
        'it': ('Creare un lavoro', 'Il tecnico crea il lavoro quando gli tocca il pezzo.', [
            'In **Il mio tempo**, tocca **Nuovo**.',
            "Scrivi le **6 cifre dell'ordine** (**WO-** c'è già) e il **cliente**. Non hai ancora l'ordine? Lascialo vuoto e aggiungilo dopo con **Aggiungi ordine**.",
            "Scegli il **tipo** (testa, mandrino o gripper) e tocca **Modello**: esce quello già registrato e si filtra mentre scrivi. Se non c'è, tocca **Crea**. Un nome è sbagliato? Tocca la matita per correggerlo o eliminarlo.",
            'Imposta quanti **pezzi** con **+** e **−**.',
            "L'ordine ha un altro tipo di pezzo? Tocca **Aggiungi un altro tipo di pezzo**: tutto resta su una sola scheda, con un lato e un tempo per ogni tipo.",
            'Tocca **Salva**. Il lavoro compare nel tuo elenco.',
        ], "L'ordine è sempre WO- e 6 cifre. Aggiungilo prima di inviare: il capo reparto unisce i file per ordine e modello."),
    }),
    ('entrada-salida', '03-entrada-salida', 1, {
        'es': ('Marcar entrada y salida', 'Un toque para entrar y uno para salir. Solo marcas tu propio tiempo.', [
            'En **Mi tiempo**, toca el **botón verde** del trabajo en el que vas a trabajar.',
            'Ese trabajo sube al primer lugar, dice **Trabajando** y muestra la etapa y lo que llevas hoy.',
            'Para la comida o para cambiar de tarea, toca el **botón de pausa** en la barra de abajo. La barra está en todas las pantallas.',
            'Para seguir, toca el **botón verde** otra vez. Los tiempos se suman.',
        ], '¿Tocaste el trabajo equivocado? **Deshacer**, abajo de la lista, corrige el último toque durante 10 minutos.'),
        'en': ('Punch in and out', 'One tap to go in and one to go out. You only punch your own time.', [
            'In **My time**, tap the **green button** of the job you will work on.',
            'That job moves to the top, says **Working** and shows the stage and your time today.',
            'For lunch or to switch tasks, tap the **pause button** in the bar at the bottom. The bar is on every screen.',
            'To go on, tap the **green button** again. The times add up.',
        ], 'Tapped the wrong job? **Undo**, under the list, reverts the last tap for 10 minutes.'),
        'it': ('Timbrare entrata e uscita', 'Un tocco per entrare e uno per uscire. Timbri solo il tuo tempo.', [
            'In **Il mio tempo**, tocca il **tasto verde** del lavoro su cui lavorerai.',
            'Quel lavoro sale al primo posto, dice **Al lavoro** e mostra la fase e il tempo di oggi.',
            'Per il pranzo o per cambiare attività, tocca il **tasto pausa** nella barra in basso. La barra è in tutte le schermate.',
            'Per continuare, tocca di nuovo il **tasto verde**. I tempi si sommano.',
        ], "Hai toccato il lavoro sbagliato? **Annulla azione**, sotto l'elenco, corregge l'ultimo tocco per 10 minuti."),
    }),
    ('control-rapido', '04-control-rapido', 1, {
        'es': ('Control rápido', 'La pantalla de un trabajo, con botones grandes, como un reproductor de música.', [
            'En **Mi tiempo** toca un trabajo (o el nombre en la barra de abajo).',
            'El botón grande es **Entrada** y **Salida**. En el centro ves cuánto llevas hoy en ese trabajo; cada raya del medidor es una etapa.',
            'Con las flechas **◀ ▶** junto a la etapa ves las demás. Solo miras: tu tiempo no se mueve hasta que toques **Entrada** ahí.',
            'Con las flechas **◀ ▶** de arriba, o deslizando, cambias entre tus trabajos. El **1/2** dice en cuál estás y cuántos hay. Con la **lupa** buscas uno por cliente, orden o modelo.',
            '**Foto**, **En espera** (partes, visto bueno) y **Deshacer** están abajo. Lo que se usa poco está en **⋯**.',
        ], 'Si la orden tiene varios tipos de pieza, toca **Cabezal**, **Spindle** o **Gripper** para voltear la tarjeta. Si resulta que eran dos órdenes, **Separar orden** le pone a cada pieza su número y conserva su tiempo.'),
        'en': ('Quick control', "One job's screen, with big buttons, like a music player.", [
            'In **My time** tap a job (or its name in the bar at the bottom).',
            'The big button is **Punch in** and **Punch out**. In the centre you see your time today on that job; each mark on the gauge is a stage.',
            'The **◀ ▶** arrows beside the stage show the others. You are only looking: your time does not move until you tap **Punch in** there.',
            'The **◀ ▶** arrows at the top, or a swipe, move between your jobs. The **1/2** says which one you are on and how many there are. The **magnifier** finds one by customer, order or model.',
            '**Photo**, **On hold** (parts, approval) and **Undo** are at the bottom. What you seldom need is in **⋯**.',
        ], 'If the order has several kinds of piece, tap **Head**, **Spindle** or **Gripper** to turn the card. If it turns out to be two orders, **Split order** gives each piece its number and keeps its time.'),
        'it': ('Controllo rapido', 'La schermata di un lavoro, con tasti grandi, come un lettore musicale.', [
            'In **Il mio tempo** tocca un lavoro (o il nome nella barra in basso).',
            'Il tasto grande è **Entrata** e **Uscita**. Al centro vedi quanto hai fatto oggi su quel lavoro; ogni tacca del quadrante è una fase.',
            'Con le frecce **◀ ▶** accanto alla fase vedi le altre. Stai solo guardando: il tuo tempo non si sposta finché non tocchi **Entrata** lì.',
            'Con le frecce **◀ ▶** in alto, o scorrendo, passi tra i tuoi lavori. **1/2** dice a quale sei e quanti sono. Con la **lente** ne cerchi uno per cliente, ordine o modello.',
            '**Foto**, **In attesa** (ricambi, approvazione) e **Annulla azione** sono in basso. Quello che usi poco è in **⋯**.',
        ], "Se l'ordine ha più tipi di pezzo, tocca **Testa**, **Mandrino** o **Gripper** per girare la scheda. Se risulta che erano due ordini, **Dividi ordine** dà a ogni pezzo il suo numero e conserva il tempo."),
    }),
    ('terminar-etapa', '05-terminar-etapa', 1, {
        'es': ('Terminar una etapa y seguir', 'Así el trabajo avanza etapa por etapa, sin soltar el reloj.', [
            'En **Control rápido**, toca **Terminar** cuando acabas la etapa.',
            'Toca **Terminar y seguir**: pasas directo a la siguiente etapa y tu tiempo sigue corriendo ahí.',
            '¿Una etapa la hizo otra persona? Toca **Lo hizo otro**, di quién (si sabes) y confirma. Queda terminada sin sumar tiempo en tu teléfono.',
            'Las rayas del medidor se van llenando con las etapas terminadas.',
        ], '¿Terminaste una etapa por error? **Deshacer**, o búscala con **◀ ▶** y toca **Entrada**: se vuelve a abrir. Para saltar una etapa: **⋯ > Abrir el trabajo > Etapas**.'),
        'en': ('Finish a stage and go on', 'This is how the job moves stage by stage, without stopping the clock.', [
            'In **Quick control**, tap **Finish** when the stage is done.',
            'Tap **Finish and go on**: you go straight to the next stage and your time keeps running there.',
            'Did someone else do a stage? Tap **Someone else did it**, say who (if you know) and confirm. It is finished without adding time on your phone.',
            'The marks on the gauge fill in as stages are finished.',
        ], 'Finished a stage by mistake? **Undo**, or find it with **◀ ▶** and tap **Punch in**: it opens again. To skip a stage: **⋯ > Open the job > Stages**.'),
        'it': ('Finire una fase e continuare', 'Così il lavoro avanza fase per fase, senza fermare il cronometro.', [
            'Nel **Controllo rapido**, tocca **Finisci** quando la fase è finita.',
            'Tocca **Finisci e continua**: passi subito alla fase successiva e il tuo tempo continua lì.',
            "Una fase l'ha fatta un'altra persona? Tocca **L'ha fatto un altro**, indica chi (se lo sai) e conferma. Resta finita senza aggiungere tempo sul tuo telefono.",
            'Le tacche del quadrante si riempiono con le fasi finite.',
        ], 'Hai finito una fase per errore? **Annulla azione**, o cercala con **◀ ▶** e tocca **Entrata**: si riapre. Per saltare una fase: **⋯ > Apri il lavoro > Fasi**.'),
    }),
    ('foto', '06-foto', 1, {
        'es': ('Tomar fotos y marcarlas', 'Las fotos quedan en la etapa en la que vas y salen en el PDF.', [
            'En **Control rápido** toca **Foto** (o la cámara de la barra de abajo). La cámara se abre dentro de la app.',
            'Apunta y toca **Tomar foto**. Desde ahí también puedes elegir una de la **galería**.',
            'Toca **Marcar o escribir en la foto** para encerrar algo en un círculo o escribir. Luego **Guardar**.',
            'Escribe un **comentario** si quieres y toca **Confirmar**.',
        ], 'Las fotos se guardan solo en ese teléfono hasta que envías el trabajo.'),
        'en': ('Take photos and mark them', 'Photos stay on the stage you are on and print in the PDF.', [
            'In **Quick control** tap **Photo** (or the camera in the bar at the bottom). The camera opens inside the app.',
            'Aim and tap **Take photo**. From there you can also pick one from the **gallery**.',
            'Tap **Mark up or write on the photo** to circle something or write. Then **Save**.',
            'Add a **comment** if you like and tap **Confirm**.',
        ], 'Photos stay only on that phone until you send the job.'),
        'it': ('Scattare foto e segnarle', 'Le foto restano nella fase in cui sei ed escono nel PDF.', [
            "Nel **Controllo rapido** tocca **Foto** (o la fotocamera nella barra in basso). La fotocamera si apre dentro l'app.",
            'Inquadra e tocca **Scatta foto**. Da lì puoi anche sceglierne una dalla **galleria**.',
            'Tocca **Segna o scrivi sulla foto** per cerchiare qualcosa o scrivere. Poi **Salva**.',
            'Scrivi un **commento** se vuoi e tocca **Conferma**.',
        ], 'Le foto restano solo su quel telefono finché non invii il lavoro.'),
    }),
    ('como-llegaron', '07-como-llegaron', 1, {
        'es': ('Cabezales: cómo llegaron', 'Antes de reparar un cabezal, anota cómo venía. Sale en el PDF.', [
            'En **Control rápido** toca **⋯** y luego **Abrir el trabajo**.',
            'Abre **Cómo llegaron**, justo abajo de **Etapas**.',
            'Por cada pieza: **número de serie**, torque **set al llegar** y el **real** que da (lb·ft).',
            'Toca **Resorte 1** y elige el color de la tabla: cada color trae sus **kilos**. Luego toca **Líneas del resorte 2** y elige de **3 a 7** (u otro número). Todo se guarda solo.',
        ], 'Solo aparece en trabajos de cabezales.'),
        'en': ('Heads: how they arrived', 'Before repairing a head, write down how it came in. It prints in the PDF.', [
            'In **Quick control** tap **⋯** and then **Open the job**.',
            'Open **How they arrived**, right below **Stages**.',
            'For each piece: **serial number**, **set torque on arrival** and the **real** torque it gives (lb·ft).',
            'Tap **Spring 1** and pick the colour from the chart: each colour comes with its **kilos**. Then tap **Spring 2 lines** and pick **3 to 7** (or another number). Everything saves by itself.',
        ], 'It only shows on head jobs.'),
        'it': ('Teste: come sono arrivate', 'Prima di riparare una testa, annota come è arrivata. Esce nel PDF.', [
            'Nel **Controllo rapido** tocca **⋯** e poi **Apri il lavoro**.',
            'Apri **Come sono arrivati**, subito sotto **Fasi**.',
            'Per ogni pezzo: **numero di serie**, coppia **impostata all\'arrivo** e coppia **reale** (lb·ft).',
            'Tocca **Molla 1** e scegli il colore dalla tabella: ogni colore ha i suoi **chili**. Poi tocca **Linee della molla 2** e scegli da **3 a 7** (o un altro numero). Tutto si salva da solo.',
        ], 'Compare solo nei lavori di teste.'),
    }),
    ('torque', '08-torque', 1, {
        'es': ('Medir torque', 'Los cabezales se miden con llave; los spindles con la máquina de prueba.', [
            'Abre el trabajo (**⋯ > Abrir el trabajo**) y luego **Torque**.',
            'Toca **Medir cabezales** (o **Medir spindles**).',
            'Escribe el cabezal, toca el torque de prueba (**10**, **16** o **25** lb·ft) y escribe lo que marcó la llave.',
            'Toca **Agregar fila** por cada medición y al final **Listo**.',
        ], 'En el mismo trabajo está **Grasa**: contesta si se llenaron de grasa o se entregaron vacíos.'),
        'en': ('Measure torque', 'Heads are measured with a wrench; spindles with the test machine.', [
            'Open the job (**⋯ > Open the job**) and then **Torque**.',
            'Tap **Measure heads** (or **Measure spindles**).',
            'Type the head, tap the test torque (**10**, **16** or **25** lb·ft) and type what the wrench showed.',
            'Tap **Add row** for each reading and **Done** at the end.',
        ], 'The same job has **Grease**: answer whether they were filled with grease or delivered empty.'),
        'it': ('Misurare la coppia', 'Le teste si misurano con la chiave; gli spindle con la macchina di prova.', [
            'Apri il lavoro (**⋯ > Apri il lavoro**) e poi **Coppia**.',
            'Tocca **Misura teste** (o **Misura spindle**).',
            'Scrivi la testa, tocca la coppia di prova (**10**, **16** o **25** lb·ft) e scrivi il valore della chiave.',
            'Tocca **Aggiungi riga** per ogni misura e alla fine **Fatto**.',
        ], 'Nello stesso lavoro c\'è **Grasso**: rispondi se sono stati riempiti di grasso o consegnati vuoti.'),
    }),
    ('olvide-marcar', '09-olvide-marcar', 1, {
        'es': ('Se me olvidó marcar', 'Pasa. Se corrige en segundos, con la hora real.', [
            'En **Control rápido**, hasta abajo, toca **Olvidé marcar entrada**.',
            'Pon la hora en que empezaste. La app dice cuánto tiempo se cuenta.',
            'Toca **Entrar desde las…**: el reloj sigue corriendo desde esa hora.',
        ], '¿Ya estabas dentro pero con la hora mal? El mismo botón dice **Corregir hora de entrada**. Para agregar un rato completo que ya pasó: **⋯ > Captura manual**.'),
        'en': ('I forgot to punch', 'It happens. It takes seconds to fix, with the real time.', [
            'In **Quick control**, at the very bottom, tap **I forgot to punch in**.',
            'Enter the time you started. The app says how much time is counted.',
            'Tap **Punch in from…**: the clock keeps running from that time.',
        ], 'Already in but with the wrong time? The same button says **Correct punch in time**. To add a whole stretch that is already over: **⋯ > Manual entry**.'),
        'it': ('Ho dimenticato di timbrare', "Capita. Si corregge in pochi secondi, con l'ora vera.", [
            "Nel **Controllo rapido**, in fondo, tocca **Ho dimenticato l'entrata**.",
            "Inserisci l'ora in cui hai iniziato. L'app dice quanto tempo viene contato.",
            "Tocca **Entra dalle…**: il cronometro continua da quell'ora.",
        ], "Eri già dentro ma con l'ora sbagliata? Lo stesso tasto dice **Correggi ora di entrata**. Per aggiungere un periodo già passato: **⋯ > Inserimento manuale**."),
    }),
    ('pasar', '10-pasar-companero', 1, {
        'es': ('Pasar un trabajo a un compañero', 'Si dos técnicos trabajan la misma orden, uno la crea y se la pasa al otro. Nadie la escribe dos veces.', [
            'En **Control rápido** toca **⋯** y luego **Pasar a un compañero**. Sale un código.',
            'En el otro teléfono: **Mi tiempo > Nuevo > Recibir de un compañero**, y apunta con la cámara al código.',
            'Toca **Agregar a mis trabajos**. Cada quien marca su propio tiempo.',
        ], 'Pasa la orden, el cliente, las piezas y la etapa en la que va. No pasa tus horas ni tus fotos. ¿Tu compañero no está ahí? Manda el archivo con **No está aquí: enviar archivo**.'),
        'en': ('Pass a job to a coworker', 'If two technicians work the same order, one creates it and passes it to the other. Nobody types it twice.', [
            'In **Quick control** tap **⋯** and then **Pass to a coworker**. A code comes up.',
            'On the other phone: **My time > New > Receive from a teammate**, and point the camera at the code.',
            'Tap **Add to my jobs**. Each one punches their own time.',
        ], 'The order, customer, pieces and current stage go across. Your hours and photos do not. Is your coworker somewhere else? Send the file with **Not here: send a file**.'),
        'it': ('Passare un lavoro a un collega', "Se due tecnici lavorano lo stesso ordine, uno lo crea e lo passa all'altro. Nessuno lo scrive due volte.", [
            'Nel **Controllo rapido** tocca **⋯** e poi **Passa a un collega**. Esce un codice.',
            "Sull'altro telefono: **Il mio tempo > Nuovo > Ricevi da un collega**, e inquadra il codice con la fotocamera.",
            'Tocca **Aggiungi ai miei lavori**. Ognuno timbra il proprio tempo.',
        ], "Passano l'ordine, il cliente, i pezzi e la fase in corso. Non passano le tue ore né le tue foto. Il collega non è lì? Manda il file con **Non è qui: invia un file**."),
    }),
    ('enviar', '11-enviar-al-lider', 1, {
        'es': ('Terminar el trabajo y enviarlo al líder', 'Tu tiempo vive en tu teléfono hasta que lo envías. El líder solo ve lo que le mandas.', [
            'Cuando acabas, toca **⋯ > Terminar trabajo**. Si ya cerraste todas las etapas, el botón sale solo.',
            'Si quedan etapas sin empezar, la app pregunta: **Terminé todo el trabajo** o **Solo terminé mi parte**.',
            'Toca **Enviar al líder**. Se crea un archivo con tu nombre: mándalo por **correo** o **Drive**.',
            'El trabajo sale de tu lista. Si después le corriges algo, vuelve a salir por enviar: el líder solo recibe lo nuevo, sin duplicar.',
        ], 'Se envía al terminar el trabajo, no todos los días. ¿Lo dejas para **Después**? Los terminados se juntan en **Por enviar al líder**, y un solo botón los manda todos.'),
        'en': ('Finish the job and send it to the lead', 'Your time lives on your phone until you send it. The lead only sees what you send.', [
            'When you are done, tap **⋯ > Finish job**. If you already closed every stage, the button comes up by itself.',
            'If some stages were not started, the app asks: **The whole job is done** or **Only my part is done**.',
            'Tap **Send to lead**. A file with your name is made: send it by **email** or **Drive**.',
            'The job leaves your list. If you correct something later, it comes back to be sent: the lead only gets what is new, with no duplicates.',
        ], 'You send when the job is finished, not every day. Leaving it for **Later**? Finished jobs gather under **To send to the lead**, and one button sends them all.'),
        'it': ('Finire il lavoro e inviarlo al capo reparto', 'Il tuo tempo resta sul tuo telefono finché non lo invii. Il capo reparto vede solo quello che mandi.', [
            'Quando hai finito, tocca **⋯ > Termina lavoro**. Se hai già chiuso tutte le fasi, il tasto compare da solo.',
            "Se restano fasi non iniziate, l'app chiede: **Ho finito tutto il lavoro** o **Ho finito solo la mia parte**.",
            'Tocca **Invia al capo reparto**. Si crea un file con il tuo nome: mandalo via **email** o **Drive**.',
            'Il lavoro esce dal tuo elenco. Se poi correggi qualcosa, torna da inviare: il capo reparto riceve solo le novità, senza doppioni.',
        ], 'Si invia quando il lavoro è finito, non ogni giorno. Lo lasci per **Dopo**? I lavori finiti si raccolgono in **Da inviare al capo**, e un solo tasto li manda tutti.'),
    }),
    ('lider-importar', '12-lider-importar', 2, {
        'es': ('Líder: juntar los archivos de los técnicos', 'El líder de área no marca tiempo. Recibe los archivos y la app arma un solo trabajo por orden y modelo.', [
            'La primera vez, en su teléfono, el líder elige **Soy líder**.',
            'Ve a **Trabajos** y toca **Importar**. Puedes elegir **varios archivos a la vez**.',
            'La app dice **quién envía** cada uno. Toca **Importar todos**.',
            'Cada archivo se **une a su trabajo** (misma orden y modelo) o entra como nuevo. Si alguien lo manda otra vez, solo entra lo nuevo.',
            'Cada tarjeta dice en chiquito **quiénes participaron**.',
        ], '**Ajustes > Este teléfono > Cambiar técnico / líder** cambia el papel del teléfono si te equivocaste.'),
        'en': ('Lead: gather the technicians\' files', 'The area lead does not punch. They receive the files and the app builds one job per order and model.', [
            'The first time, on their phone, the lead picks **I\'m the lead**.',
            'Go to **Jobs** and tap **Import**. You can pick **several files at once**.',
            'The app shows **who sent** each one. Tap **Import all**.',
            'Each file **joins its job** (same order and model) or comes in as a new one. If someone sends it again, only what is new comes in.',
            'Each card shows, in small print, **who worked on it**.',
        ], '**Settings > This phone > Switch technician / lead** switches the phone\'s role if you picked the wrong one.'),
        'it': ('Capo reparto: raccogliere i file dei tecnici', "Il capo reparto non timbra. Riceve i file e l'app crea un solo lavoro per ordine e modello.", [
            'La prima volta, sul suo telefono, il capo reparto sceglie **Sono il responsabile**.',
            'Vai in **Lavori** e tocca **Importa**. Puoi scegliere **più file insieme**.',
            "L'app dice **chi ha inviato** ciascuno. Tocca **Importa tutti**.",
            'Ogni file **si unisce al suo lavoro** (stesso ordine e modello) o entra come nuovo. Se qualcuno lo rimanda, entra solo la novità.',
            'Ogni scheda mostra in piccolo **chi ci ha lavorato**.',
        ], '**Impostazioni > Questo telefono > Cambia tecnico / capo** cambia il ruolo del telefono se hai sbagliato.'),
    }),
    ('pdf', '13-pdf', 2, {
        'es': ('Sacar el PDF del trabajo', 'El reporte con horas por técnico, cómo llegaron, torque, grasa y fotos.', [
            'Toca un trabajo para abrirlo.',
            'Toca **PDF** y luego **Descargar PDF**. **Compartir** lo manda directo por correo u otra app.',
            'Para otro idioma o sin fotos, toca **Más opciones del PDF**.',
            'Arriba salen el cliente, la orden y las **horas totales**. Adentro, el tiempo de cada técnico por etapa y por día, y las fotos.',
        ], 'Si una orden tiene varios trabajos, sale también **PDF de toda la orden**, con una portada que suma todo.'),
        'en': ('Get the job PDF', 'The report with hours per technician, how they arrived, torque, grease and photos.', [
            'Tap a job to open it.',
            'Tap **PDF** and then **Download PDF**. **Share** sends it straight by email or another app.',
            'For another language or no photos, tap **More PDF options**.',
            'The customer, the order and the **total hours** are at the top. Inside, each technician\'s time per stage and per day, and the photos.',
        ], 'If an order has several jobs, there is also a **PDF of the whole order**, with a cover that adds everything up.'),
        'it': ('Ottenere il PDF del lavoro', 'Il rapporto con le ore per tecnico, come sono arrivati, coppia, grasso e foto.', [
            'Tocca un lavoro per aprirlo.',
            "Tocca **PDF** e poi **Scarica PDF**. **Condividi** lo invia subito via email o un'altra app.",
            "Per un'altra lingua o senza foto, tocca **Altre opzioni PDF**.",
            'In alto ci sono il cliente, l\'ordine e le **ore totali**. Dentro, il tempo di ogni tecnico per fase e per giorno, e le foto.',
        ], "Se un ordine ha più lavori, c'è anche il **PDF di tutto l'ordine**, con una copertina che somma tutto."),
    }),
    ('almacen', '14-entregado-almacen', 2, {
        'es': ('Entregar a almacén', 'Al taller le importa entregar a almacén; lo que pasa después ya es de almacén.', [
            'Cuando el trabajo está **Terminado**, ábrelo.',
            'Toca **Marcar como entregado a almacén**.',
            'Si fue un error, **⋯ > Reabrir trabajo** lo regresa.',
        ], 'En la lista de Trabajos, los botones **Abiertos**, **Terminados** y **En almacén** separan los trabajos.'),
        'en': ('Deliver to the warehouse', 'The shop cares about handing it to the warehouse; what happens next is the warehouse\'s job.', [
            'When the job is **Done**, open it.',
            'Tap **Mark as delivered to warehouse**.',
            'If it was a mistake, **⋯ > Reopen job** brings it back.',
        ], 'In the Jobs list, the **Open**, **Finished** and **In warehouse** buttons separate the jobs.'),
        'it': ('Consegnare al magazzino', "All'officina importa consegnare al magazzino; il resto è compito del magazzino.", [
            'Quando il lavoro è **Terminato**, aprilo.',
            'Tocca **Segna come consegnato al magazzino**.',
            'Se è stato un errore, **⋯ > Riapri lavoro** lo riporta indietro.',
        ], 'Nella lista Lavori, i tasti **Aperti**, **Finiti** e **In magazzino** separano i lavori.'),
    }),
    ('respaldo', '15-respaldo', 2, {
        'es': ('Respaldo semanal (todos los teléfonos)', 'Los datos viven solo en el teléfono. Si se pierde o se borra, el respaldo los recupera.', [
            'Cada semana la app te lo recuerda. Ve a **Ajustes > Respaldo y datos** (el líder lo tiene en **Más**) y toca **Crear respaldo**.',
            'Por defecto es **Solo datos**: pesa poco y se hace en segundos.',
            '¿Quieres las fotos? Toca **Incluir también las fotos** y confirma otra vez: el archivo pesa mucho más.',
            'Escribe una **contraseña** dos veces y toca **Crear respaldo**. Guarda el archivo **fuera del teléfono** (Drive, correo o PC).',
        ], 'Sin la contraseña el respaldo no se abre. No la compartas en chats.'),
        'en': ('Weekly backup (every phone)', 'Data lives only on the phone. If it is lost or wiped, the backup brings it back.', [
            'The app reminds you every week. Go to **Settings > Backup and data** (the lead finds it under **More**) and tap **Create backup**.',
            'By default it is **Data only**: small and done in seconds.',
            'Want the photos? Tap **Also include photos** and confirm again: the file gets much bigger.',
            'Type a **password** twice and tap **Create backup**. Keep the file **off the phone** (Drive, email or PC).',
        ], 'Without the password the backup cannot be opened. Do not share it in chats.'),
        'it': ('Backup settimanale (tutti i telefoni)', 'I dati vivono solo sul telefono. Se si perde o si cancella, il backup li recupera.', [
            "L'app te lo ricorda ogni settimana. Vai in **Impostazioni > Backup e dati** (il capo reparto lo trova in **Altro**) e tocca **Crea backup**.",
            'Di base è **Solo dati**: pesa poco e si fa in pochi secondi.',
            'Vuoi le foto? Tocca **Includi anche le foto** e conferma di nuovo: il file diventa molto più grande.',
            'Scrivi una **password** due volte e tocca **Crea backup**. Tieni il file **fuori dal telefono** (Drive, email o PC).',
        ], 'Senza password il backup non si apre. Non condividerla nelle chat.'),
    }),
]

FAQ = {
    'es': [
        ('Se me olvidó marcar la entrada a tiempo.', 'En **Control rápido**, hasta abajo, toca **Olvidé marcar entrada** (paso 9). Si ya pasó, abre el trabajo > **Horas** y corrige o agrega el tiempo ahí.'),
        ('Trabajé sin tomar lunch.', 'En **Control rápido**, hasta abajo, toca **Hoy no tomé lunch**. Ese día no se te descuenta; **Quitar** lo regresa.'),
        ('Pedí PTO o un día libre.', 'En **Ajustes > Horario y feriados**, abre **Días festivos, PTO y cierres**, elige la fecha y toca **Agregar día**. La app pregunta el motivo: **PTO** o lo que escribas. Ese día no cuenta.'),
        ('Toqué un botón por error.', '**Deshacer**, en Mi tiempo y en Control rápido, corrige la última acción durante 10 minutos.'),
        ('¿Cuenta las horas de la noche si me quedo marcado?', 'No. Solo cuenta lo que cae dentro del horario laboral, sin la comida.'),
        ('Dos técnicos trabajamos la misma orden.', 'Uno lo crea y se lo pasa al otro con **Pasar a un compañero** (paso 10). Cada quien marca su tiempo y lo envía. El líder importa los dos archivos y quedan en un solo trabajo con el tiempo de ambos.'),
        ('Mandé el archivo dos veces.', 'No pasa nada: al importarlo otra vez solo entra lo nuevo, sin duplicar.'),
        ('Me equivoqué y elegí líder (o técnico).', '**Ajustes > Este teléfono > Cambiar técnico / líder**.'),
        ('Olvidé el PIN.', 'No se puede recuperar. La única salida es borrar todo y restaurar un **respaldo**.'),
        ('¿Cómo paso mis datos a otro teléfono?', 'En el viejo: **Crear respaldo** (con fotos si las quieres). En el nuevo, en la primera pantalla, **Restaurar desde un respaldo**.'),
        ('¿Funciona sin internet?', 'Sí. Solo se necesita internet para instalarla y para mandar el archivo al líder.'),
    ],
    'en': [
        ('I forgot to punch in on time.', 'In **Quick control**, at the very bottom, tap **I forgot to punch in** (step 9). If it is already over, open the job > **Hours** and correct or add the time there.'),
        ('I worked through lunch.', 'In **Quick control**, at the very bottom, tap **I skipped lunch today**. Lunch is not taken off that day; **Remove** puts it back.'),
        ('I am taking PTO or a day off.', 'In **Settings > Work hours and holidays**, open **Holidays, PTO and closures**, pick the date and tap **Add day**. The app asks for the reason: **PTO** or whatever you type. That day does not count.'),
        ('I tapped a button by mistake.', '**Undo**, in My time and Quick control, reverts the last action for 10 minutes.'),
        ('Does it count night hours if I stay punched in?', 'No. Only time inside the work schedule counts, without lunch.'),
        ('Two of us work the same order.', 'One creates it and passes it to the other with **Pass to a coworker** (step 10). Each one punches their time and sends it. The lead imports both files and they become one job with both people\'s time.'),
        ('I sent the file twice.', 'No problem: importing it again only brings in what is new, with no duplicates.'),
        ('I picked lead (or technician) by mistake.', '**Settings > This phone > Switch technician / lead**.'),
        ('I forgot my PIN.', 'It cannot be recovered. The only way out is to erase everything and restore a **backup**.'),
        ('How do I move my data to another phone?', 'On the old one: **Create backup** (with photos if you want them). On the new one, on the first screen, **Restore from a backup**.'),
        ('Does it work offline?', 'Yes. Internet is only needed to install it and to send the file to the lead.'),
    ],
    'it': [
        ('Ho dimenticato di timbrare in tempo.', "Nel **Controllo rapido**, in fondo, tocca **Ho dimenticato l'entrata** (passo 9). Se è già passato, apri il lavoro > **Ore** e correggi o aggiungi il tempo lì."),
        ('Ho lavorato senza fare pranzo.', 'Nel **Controllo rapido**, in fondo, tocca **Oggi non ho fatto pranzo**. Quel giorno il pranzo non viene tolto; **Togli** lo rimette.'),
        ('Prendo PTO o un giorno libero.', "In **Impostazioni > Orario e festivi**, apri **Festivi, PTO e chiusure**, scegli la data e tocca **Aggiungi giorno**. L'app chiede il motivo: **PTO** o quello che scrivi. Quel giorno non conta."),
        ('Ho toccato un tasto per errore.', "**Annulla azione**, in Il mio tempo e nel Controllo rapido, annulla l'ultima azione per 10 minuti."),
        ('Conta le ore di notte se resto timbrato?', "No. Conta solo il tempo dentro l'orario di lavoro, senza pranzo."),
        ('Lavoriamo in due sullo stesso ordine.', 'Uno lo crea e lo passa a un altro con **Passa a un collega** (passo 10). Ognuno timbra il suo tempo e lo invia. Il capo reparto importa i due file e diventano un solo lavoro con il tempo di entrambi.'),
        ('Ho inviato il file due volte.', 'Nessun problema: importandolo di nuovo entra solo la novità, senza doppioni.'),
        ('Ho scelto capo reparto (o tecnico) per errore.', '**Impostazioni > Questo telefono > Cambia tecnico / capo**.'),
        ('Ho dimenticato il PIN.', "Non si può recuperare. L'unica via è cancellare tutto e ripristinare un **backup**."),
        ('Come passo i dati a un altro telefono?', 'Sul vecchio: **Crea backup** (con le foto se le vuoi). Sul nuovo, nella prima schermata, **Ripristina da un backup**.'),
        ('Funziona senza internet?', 'Sì. Internet serve solo per installarla e per mandare il file al capo reparto.'),
    ],
}

GLOSSARY = {
    'es': [
        ('Mi tiempo', 'La pantalla principal del técnico: la lista de sus trabajos abiertos.'),
        ('Control rápido', 'La pantalla de un trabajo, con los botones grandes de Entrada, Terminar y Foto.'),
        ('Etapa', 'Cada paso del trabajo: desarmado, inspección, pulido, armado, prueba…'),
        ('Entrada / Salida', 'Cuando empiezas o dejas de trabajar en una etapa.'),
        ('Enviar al líder', 'Crea un archivo .rtjob con tu trabajo para que el líder lo junte con los demás.'),
        ('Entregado a almacén', 'El último estado: el taller ya entregó la pieza a almacén.'),
        ('En espera', 'Tiempo detenido por algo ajeno al taller (partes, visto bueno). No cuenta como trabajo.'),
        ('Respaldo', 'Archivo cifrado (.rtbk) con todos los datos del teléfono, para no perderlos.'),
    ],
    'en': [
        ('My time', "The technician's main screen: the list of their open jobs."),
        ('Quick control', "One job's screen, with the big Punch in, Finish and Photo buttons."),
        ('Stage', 'Each step of the job: disassembly, inspection, polishing, assembly, test…'),
        ('Punch in / Punch out', 'When you start or stop working on a stage.'),
        ('Send to lead', 'Makes an .rtjob file with your job so the lead can join it with the others.'),
        ('Delivered to warehouse', 'The last status: the shop has handed the piece to the warehouse.'),
        ('On hold', 'Time stopped by something outside the shop (parts, approval). It does not count as work.'),
        ('Backup', 'An encrypted file (.rtbk) with all the phone\'s data, so you never lose it.'),
    ],
    'it': [
        ('Il mio tempo', 'La schermata principale del tecnico, con i suoi lavori aperti.'),
        ('Controllo rapido', 'La schermata di un lavoro, con i tasti grandi Entrata, Finisci e Foto.'),
        ('Fase', 'Ogni passo del lavoro: smontaggio, ispezione, lucidatura, montaggio, prova…'),
        ('Entrata / Uscita', 'Quando inizi o smetti di lavorare in una fase.'),
        ('Invia al capo reparto', 'Crea un file .rtjob con il tuo lavoro perché il capo reparto lo unisca agli altri.'),
        ('Consegnato al magazzino', "L'ultimo stato: l'officina ha consegnato il pezzo al magazzino."),
        ('In attesa', "Tempo fermo per cause esterne all'officina (ricambi, approvazione). Non conta come lavoro."),
        ('Backup', 'Un file cifrato (.rtbk) con tutti i dati del telefono, per non perderli.'),
    ],
}
