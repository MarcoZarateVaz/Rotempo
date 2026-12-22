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
        '**Rotempo** mide cuánto tarda cada reconstrucción de cabezales, spindles y grippers. **Cada técnico** la usa en **su propio teléfono**: marca su **entrada** y **salida** en cada **etapa** del trabajo (desarmado, limpieza, inspección…), toma fotos y anota torque, grasa y cómo llegaron las piezas.',
        'Cuando termina un trabajo, el técnico toca **Enviar al líder**. El **líder de área** no marca tiempo: importa los archivos de todos y la app los junta en **un solo trabajo por orden y modelo**, con su **PDF**.',
        'Funciona **sin internet** y guarda todo **solo en ese teléfono**. No hay cuentas ni nube: por eso importan el envío al líder y el **respaldo** semanal (paso 13).',
    ],
    'en': [
        '**Rotempo** measures how long each rebuild of heads, spindles and grippers takes. **Each technician** uses it on **their own phone**: they **punch in** and **punch out** on each **stage** of the job (disassembly, cleaning, inspection…), take photos and write down torque, grease and how the pieces arrived.',
        'When they finish a job, the technician taps **Send to lead**. The **area lead** does not punch: they import everyone\'s files and the app joins them into **one job per order and model**, with its **PDF**.',
        'It works **offline** and keeps everything **only on that phone**. There are no accounts and no cloud: that is why sending to the lead and the weekly **backup** (step 13) matter.',
    ],
    'it': [
        "**Rotempo** misura quanto dura ogni ricostruzione di teste, spindle e gripper. **Ogni tecnico** la usa sul **proprio telefono**: registra **entrata** e **uscita** in ogni **fase** del lavoro (smontaggio, pulizia, ispezione…), scatta foto e annota coppia, grasso e come sono arrivati i pezzi.",
        "Quando finisce (o a fine giornata), il tecnico tocca **Invia al capo reparto**. Il **capo reparto** non timbra: importa i file di tutti e l'app li unisce in **un solo lavoro per ordine e modello**, con il suo **PDF**.",
        "Funziona **senza internet** e salva tutto **solo su quel telefono**. Non ci sono account né cloud: per questo contano l'invio al capo reparto e il **backup** settimanale (passo 13).",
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
        'es': ('Crear un trabajo', 'El técnico crea el trabajo cuando le toca la pieza. Si dos técnicos trabajan la misma orden, uno la crea y se la pasa al otro, y el líder junta las horas.', [
            'En **Mi tiempo**, toca **Nuevo trabajo**.',
            'Escribe los **6 números de la orden** (el **WO-** ya está puesto) y el **cliente**. ¿Todavía no tienes la orden? Déjala vacía y ponla después con **Agregar orden**, en el trabajo o en Control rápido.',
            'Elige el **tipo** (cabezal, spindle o gripper) y toca **Modelo**: sale todo lo que ya está registrado y se filtra al escribir. Si no está, toca **Crear**. ¿Un nombre quedó mal? Toca su lápiz para corregirlo o borrarlo.',
            'Pon cuántas **piezas** son con **+** y **−**. ¿Son de varios tipos, como 4 grippers y 4 cabezales? Toca **Agregar otro tipo de pieza**: todo queda en una sola tarjeta, con un lado y un tiempo para cada tipo. La fecha de llegada es opcional.',
            'Toca **Guardar**. El trabajo aparece en Mi tiempo con sus etapas.',
            '¿Lo va a trabajar otro técnico también? Toca **Pasar a un compañero** en el trabajo: sale un código. En el otro teléfono toca **Recibir**, apunta con la cámara y **Agregar a mis trabajos**. Pasa el formato, no tus horas ni fotos.',
        ], 'La orden siempre es WO- y 6 números. Agrégala antes de enviar: el líder junta los archivos por orden y modelo.'),
        'en': ('Create a job', 'The technician creates the job when they get the piece. If two technicians work the same order, one creates it and passes it to the other, and the lead joins the hours.', [
            'In **My time**, tap **New job**.',
            'Type the **6 digits of the order** (**WO-** is already there) and the **customer**. No order yet? Leave it empty and add it later with **Add order**, on the job or in Quick control.',
            "Pick the **type** (head, spindle or gripper) and tap **Model**: everything already saved comes up, and typing filters it. If it isn't there, tap **Create**. Is a name wrong? Tap its pencil to correct or delete it.",
            'Set how many **pieces** with **+** and **−**. Several kinds, like 4 grippers and 4 heads? Tap **Add another kind of piece**: it all stays on one card, with a side and a time for each kind. The arrival date is optional.',
            'Tap **Save**. The job shows up in My time with its stages.',
            'Is another technician working on it too? Tap **Pass to a coworker** on the job: a code comes up. On the other phone tap **Receive**, point the camera at it and **Add to my jobs**. The format goes, not your hours or photos.',
        ], 'The order is always WO- and 6 digits. Add it before sending: the lead joins the files by order and model.'),
        'it': ('Creare un lavoro', 'Il tecnico crea il lavoro quando gli tocca il pezzo. Se due tecnici lavorano lo stesso ordine, uno lo crea e lo passa all\'altro, e il capo reparto unisce le ore.', [
            'In **Il mio tempo**, tocca **Nuovo lavoro**.',
            "Scrivi le **6 cifre dell'ordine** (**WO-** c'è già) e il **cliente**. Non hai ancora l'ordine? Lascialo vuoto e aggiungilo dopo con **Aggiungi ordine**, nel lavoro o in Controllo rapido.",
            "Scegli il **tipo** (testa, spindle o gripper) e tocca **Modello**: esce tutto quello già registrato e si filtra mentre scrivi. Se non c'è, tocca **Crea**. Un nome è sbagliato? Tocca la matita per correggerlo o eliminarlo.",
            'Imposta quanti **pezzi** con **+** e **−**. Di più tipi, come 4 gripper e 4 teste? Tocca **Aggiungi un altro tipo di pezzo**: tutto resta su una sola scheda, con un lato e un tempo per ogni tipo. La data di arrivo è facoltativa.',
            'Tocca **Salva**. Il lavoro compare in Il mio tempo con le sue fasi.',
            'Ci lavora anche un altro tecnico? Tocca **Passa a un collega** nel lavoro: esce un codice. Sull\'altro telefono tocca **Ricevi**, inquadralo e **Aggiungi ai miei lavori**. Passa il formato, non le tue ore né le foto.',
        ], "L'ordine è sempre WO- e 6 cifre. Aggiungilo prima di inviare: il capo reparto unisce i file per ordine e modello."),
    }),
    ('entrada-salida', '03-entrada-salida', 1, {
        'es': ('Marcar entrada y salida', 'Un toque para entrar y uno para salir. Solo marcas tu propio tiempo.', [
            'Toca **Entrada** en la etapa en la que vas a trabajar. No hay que elegir nada más.',
            'Arriba, la tarjeta **Hola** dice en qué trabajo y etapa estás y desde qué hora.',
            'Para la comida o para cambiar de tarea, toca **Salida** en esa tarjeta.',
            'Para seguir, toca **Entrada** otra vez. Los tiempos se suman.',
        ], '¿Se te olvidó marcar? **Captura manual** (arriba en Mi tiempo) agrega un tiempo con la hora real. **Deshacer** corrige un toque por error.'),
        'en': ('Punch in and out', 'One tap to go in and one to go out. You only punch your own time.', [
            'Tap **Punch in** on the stage you will work on. Nothing else to pick.',
            'At the top, the **Hello** card shows the job, the stage and since when.',
            'For lunch or to switch tasks, tap **Punch out** on that card.',
            'To go on, tap **Punch in** again. The times add up.',
        ], 'Forgot to punch? **Manual entry** (top of My time) adds a time with the real hours. **Undo** fixes a tap made by mistake.'),
        'it': ('Timbrare entrata e uscita', 'Un tocco per entrare e uno per uscire. Timbri solo il tuo tempo.', [
            'Tocca **Entrata** nella fase su cui lavori. Non serve scegliere altro.',
            'In alto, la scheda **Ciao** mostra lavoro, fase e da che ora.',
            'Per il pranzo o per cambiare attività, tocca **Uscita** su quella scheda.',
            'Per continuare, tocca di nuovo **Entrata**. I tempi si sommano.',
        ], "Dimenticato di timbrare? **Inserimento manuale** (in alto in Il mio tempo) aggiunge un tempo con l'ora vera. **Annulla** corregge un tocco sbagliato."),
    }),
    ('terminar-etapa', '04-terminar-etapa', 1, {
        'es': ('Terminar una etapa y seguir', 'Así el trabajo avanza etapa por etapa.', [
            'Cuando acabas la etapa, toca **Terminar** en ella.',
            'La app te ofrece entrar a la **siguiente etapa**. Toca **Entrada** (o **Cancelar** para quedar libre).',
            'Las etapas terminadas llevan **✓** y se ocultan; **Ver las etapas** las muestra todas.',
            'Si la pieza se detiene por partes o visto bueno, toca **En espera**. Al acabar todo, **Terminar trabajo**.',
        ], 'El botón **⋯** de cada etapa sirve para saltarla o agregar tiempo extra.'),
        'en': ('Finish a stage and go on', 'This is how the job moves stage by stage.', [
            'When the stage is done, tap **Finish** on it.',
            'The app offers to go into the **next stage**. Tap **Punch in** (or **Cancel** to stay free).',
            'Finished stages get a **✓** and are hidden; **See the stages** shows them all.',
            'If the piece stops for parts or approval, tap **On hold**. When everything is done, **Finish job**.',
        ], 'Each stage\'s **⋯** button lets you skip it or add overtime.'),
        'it': ('Finire una fase e continuare', 'Così il lavoro avanza fase per fase.', [
            'Quando la fase è finita, tocca **Finisci**.',
            "L'app propone di entrare nella **fase successiva**. Tocca **Entrata** (o **Annulla** per restare libero).",
            'Le fasi finite hanno la **✓** e si nascondono; **Vedi le fasi** le mostra tutte.',
            'Se il pezzo si ferma per ricambi o approvazione, tocca **In attesa**. Alla fine di tutto, **Termina lavoro**.',
        ], 'Il tasto **⋯** di ogni fase serve per saltarla o aggiungere straordinari.'),
    }),
    ('control-rapido', '14-control-rapido', 1, {
        'es': ('Control rápido', 'Lo de todos los días con un dedo, como un reproductor de música. No reemplaza nada: Mi tiempo y el trabajo siguen igual.', [
            'En **Mi tiempo** toca **Control rápido** (o el **mini control** de abajo, que está en todas las pantallas).',
            'Arriba está el trabajo. Con **◀ ▶** o deslizando cambias entre tus trabajos; el **2/3** de arriba dice en cuál estás y cuántos hay. Los terminados que falta enviar al líder salen juntos en la última tarjeta, en una lista: envíalos todos juntos o uno por uno. Si la orden tiene varios tipos de pieza, toca **Cabezal**, **Spindle** o **Gripper** para voltear la tarjeta. Si resulta que eran dos órdenes o más, toca **Separar orden** y ponle a cada pieza su número: cada una conserva su tiempo.',
            'Toca el botón grande **Entrada**. El cronómetro corre y abajo ves cuánto llevas hoy en ese trabajo. El mismo botón es **Salida**.',
            '**Terminar** pregunta una vez y te pasa directo a la siguiente etapa, con tu tiempo corriendo ahí.',
            'Si la etapa la hizo otra persona y no sabes su tiempo, toca **Lo hizo otro** (puedes decir quién). Queda terminada sin sumar tiempo en tu teléfono.',
            '**Foto**, **En espera** y **Deshacer** también están a la mano.',
            'Con las **flechas ◀ ▶** a los lados de la etapa ves las demás. Solo miras: tu tiempo no se mueve hasta que toques **Entrada** en la etapa que está en pantalla.',
            '¿Se te olvidó marcar la entrada? Abajo de todo está **Olvidé marcar entrada**: pon la hora en que empezaste y tu tiempo cuenta desde ahí. Si ya estás dentro, el mismo botón dice **Corregir hora de entrada**.',
        ], 'Con "Lo hizo otro", si esa persona envía su tiempo al líder, cuenta el tiempo real. Si nadie lo envía, sale "sin tiempo registrado" y no baja los promedios. Saltar una etapa sigue en el menú ⋯.'),
        'en': ('Quick control', 'The everyday taps with one finger, like a music player. It replaces nothing: My time and the job page stay the same.', [
            'In **My time** tap **Quick control** (or the **mini control** at the bottom, which is on every screen).',
            'The job is at the top. With **◀ ▶** or a swipe you move between your jobs; the **2/3** at the top says which one you are on and how many there are. Finished ones not sent to the lead are together on the last card, as a list: send them all together or one by one. If the order has several kinds of piece, tap **Head**, **Spindle** or **Gripper** to turn the card. If it turns out to be two orders or more, tap **Split order** and give each piece its number: each one keeps its time.',
            'Tap the big **Punch in** button. The timer runs and below you see your time today on that job. The same button is **Punch out**.',
            '**Finish** asks once and takes you straight to the next stage, with your time running there.',
            'If someone else did the stage and you don\'t know their time, tap **Someone else did it** (you can say who). It is finished without adding time on your phone.',
            '**Photo**, **On hold** and **Undo** are at hand too.',
            'The **arrows ◀ ▶** beside the stage show the others. You are only looking: your time does not move until you tap **Punch in** on the stage on screen.',
            'Forgot to punch in? At the very bottom is **I forgot to punch in**: enter the time you started and your time counts from there. If you are already in, the same button says **Correct punch in time**.',
        ], 'With "Someone else did it", if that person sends their time to the lead, the real time counts. If nobody does, it shows "no time recorded" and does not pull the averages down. Skipping a stage is still in the ⋯ menu.'),
        'it': ('Controllo rapido', 'Le azioni di ogni giorno con un dito, come un lettore musicale. Non sostituisce niente: Il mio tempo e il lavoro restano uguali.', [
            'In **Il mio tempo** tocca **Controllo rapido** (o il **mini controllo** in basso, presente in tutte le schermate).',
            'In alto c\'è il lavoro. Con **◀ ▶** o scorrendo passi tra i tuoi lavori; il **2/3** in alto dice a quale sei e quanti sono. Quelli finiti da inviare al capo reparto sono insieme nell\'ultima scheda, in un elenco: inviali tutti insieme o uno per uno. Se l\'ordine ha più tipi di pezzo, tocca **Testa**, **Mandrino** o **Gripper** per girare la scheda. Se risulta che erano due ordini o più, tocca **Dividi ordine** e dai a ogni pezzo il suo numero: ognuno conserva il suo tempo.',
            'Tocca il tasto grande **Entrata**. Il cronometro corre e sotto vedi quanto hai fatto oggi su quel lavoro. Lo stesso tasto è **Uscita**.',
            '**Finisci** chiede una volta e ti porta subito alla fase successiva, con il tempo che continua lì.',
            'Se la fase l\'ha fatta un altro e non sai il suo tempo, tocca **L\'ha fatto un altro** (puoi dire chi). Resta finita senza aggiungere tempo sul tuo telefono.',
            'Anche **Foto**, **In attesa** e **Annulla** sono a portata di mano.',
            'Con le **frecce ◀ ▶** ai lati della fase vedi le altre. Stai solo guardando: il tuo tempo non si sposta finché non tocchi **Entrata** nella fase sullo schermo.',
            'Hai dimenticato l\'entrata? In fondo c\'è **Ho dimenticato l\'entrata**: inserisci l\'ora in cui hai iniziato e il tempo conta da lì. Se sei già dentro, lo stesso tasto dice **Correggi ora di entrata**.',
        ], 'Con "L\'ha fatto un altro", se quella persona invia il suo tempo al capo reparto, conta il tempo reale. Se nessuno lo invia, risulta "nessun tempo registrato" e non abbassa le medie. Saltare una fase resta nel menu ⋯.'),
    }),
    ('como-llegaron', '05-como-llegaron', 1, {
        'es': ('Cabezales: cómo llegaron', 'Antes de reparar un cabezal, anota cómo venía. Sale en el PDF.', [
            'Toca el nombre del trabajo para abrirlo.',
            'Abre **Cómo llegaron** (justo arriba de las etapas).',
            'Por cada pieza: **número de serie**, torque **set al llegar** y el **real** que da (lb·ft).',
            'Toca **Resorte 1** y elige el color de la tabla: cada color trae sus **kilos**. Luego toca **Líneas del resorte 2** y elige de **3 a 7** (u otro número). Todo se guarda solo.',
        ], 'Solo aparece en trabajos de cabezales.'),
        'en': ('Heads: how they arrived', 'Before repairing a head, write down how it came in. It prints in the PDF.', [
            'Tap the job\'s name to open it.',
            'Open **How they arrived** (right above the stages).',
            'For each piece: **serial number**, **set torque on arrival** and the **real** torque it gives (lb·ft).',
            'Tap **Spring 1** and pick the colour from the chart: each colour comes with its **kilos**. Then tap **Spring 2 lines** and pick **3 to 7** (or another number). Everything saves by itself.',
        ], 'It only shows on head jobs.'),
        'it': ('Teste: come sono arrivate', 'Prima di riparare una testa, annota come è arrivata. Esce nel PDF.', [
            'Tocca il nome del lavoro per aprirlo.',
            'Apri **Come sono arrivati** (proprio sopra le fasi).',
            'Per ogni pezzo: **numero di serie**, coppia **impostata all\'arrivo** e coppia **reale** (lb·ft).',
            'Tocca **Molla 1** e scegli il colore dalla tabella: ogni colore ha i suoi **chili**. Poi tocca **Linee della molla 2** e scegli da **3 a 7** (o un altro numero). Tutto si salva da solo.',
        ], 'Compare solo nei lavori di teste.'),
    }),
    ('foto', '06-foto', 1, {
        'es': ('Tomar fotos y marcarlas', 'Las fotos quedan en la etapa y salen en el PDF.', [
            'Toca la **cámara** de la etapa y luego **Cámara**. Se abre dentro de la app.',
            'Apunta y toca **Tomar foto**.',
            'Toca **Marcar o escribir en la foto** para encerrar en un círculo o escribir. Luego **Guardar**.',
            'Escribe un **comentario** si quieres y toca **Confirmar**.',
        ], 'Para una foto de todo el trabajo usa la cámara de la tarjeta del trabajo, arriba a la derecha.'),
        'en': ('Take photos and mark them', 'Photos stay on the stage and print in the PDF.', [
            'Tap the stage **camera** and then **Camera**. It opens inside the app.',
            'Aim and tap **Take photo**.',
            'Tap **Mark up or write on the photo** to circle or write. Then **Save**.',
            'Add a **comment** if you like and tap **Confirm**.',
        ], 'For a photo of the whole job use the camera on the job card, top right.'),
        'it': ('Scattare foto e segnarle', 'Le foto restano nella fase ed escono nel PDF.', [
            "Tocca la **fotocamera** della fase e poi **Fotocamera**. Si apre dentro l'app.",
            'Inquadra e tocca **Scatta foto**.',
            'Tocca **Segna o scrivi sulla foto** per cerchiare o scrivere. Poi **Salva**.',
            'Scrivi un **commento** se vuoi e tocca **Conferma**.',
        ], "Per una foto di tutto il lavoro usa la fotocamera sulla scheda del lavoro, in alto a destra."),
    }),
    ('torque', '07-torque', 1, {
        'es': ('Medir torque', 'Los cabezales se miden con llave; los spindles con la máquina de prueba.', [
            'En el trabajo, abre **Mediciones de torque**.',
            'Toca **Medir cabezales** (o **Medir spindles**).',
            'Escribe el cabezal, toca el torque de prueba (**10**, **16** o **25** lb·ft) y escribe lo que marcó la llave.',
            'Toca **Agregar fila** por cada medición y al final **Listo**.',
        ], 'En el mismo trabajo está **Grasa**: contesta si se llenaron de grasa o se entregaron vacíos.'),
        'en': ('Measure torque', 'Heads are measured with a wrench; spindles with the test machine.', [
            'On the job, open **Torque measurements**.',
            'Tap **Measure heads** (or **Measure spindles**).',
            'Type the head, tap the test torque (**10**, **16** or **25** lb·ft) and type what the wrench showed.',
            'Tap **Add row** for each reading and **Done** at the end.',
        ], 'The same job has **Grease**: answer whether they were filled with grease or delivered empty.'),
        'it': ('Misurare la coppia', 'Le teste si misurano con la chiave; gli spindle con la macchina di prova.', [
            'Nel lavoro, apri **Misure di coppia**.',
            'Tocca **Misura teste** (o **Misura spindle**).',
            'Scrivi la testa, tocca la coppia di prova (**10**, **16** o **25** lb·ft) e scrivi il valore della chiave.',
            'Tocca **Aggiungi riga** per ogni misura e alla fine **Fatto**.',
        ], 'Nello stesso lavoro c\'è **Grasso**: rispondi se sono stati riempiti di grasso o consegnati vuoti.'),
    }),
    ('enviar', '08-enviar-al-lider', 1, {
        'es': ('Enviar al líder', 'Tu tiempo vive en tu teléfono hasta que lo envías. El líder solo ve lo que le mandas.', [
            'Al terminar un trabajo (**Terminar trabajo**), la app ofrece enviarlo. Si lo dejas para después, se queda entre los abiertos con la etiqueta **Falta enviar al líder**.',
            'Toca **Enviar al líder**. Se crea un archivo **.rtjob** con tu nombre.',
            'Mándalo al líder por **correo** o **Drive**.',
            'El trabajo pasa a terminados. Si después le corriges algo, la etiqueta sale otra vez: envíalo de nuevo. El líder solo recibe lo nuevo, sin duplicar.',
        ], 'No hace falta enviar todos los días. Si tienes varios terminados, un solo botón los manda juntos.'),
        'en': ('Send to the lead', 'Your time lives on your phone until you send it. The lead only sees what you send.', [
            'When you finish a job (**Finish job**), the app offers to send it. If you leave it for later, it stays among the open ones with the tag **Not sent to the lead yet**.',
            'Tap **Send to lead**. An **.rtjob** file with your name is made.',
            'Send it to the lead by **email** or **Drive**.',
            'The job moves to finished. If you correct something later the tag comes back: send it again. The lead only gets what is new, with no duplicates.',
        ], 'No need to send every day. With several finished jobs, one button sends them together.'),
        'it': ('Inviare al capo reparto', 'Il tuo tempo resta sul tuo telefono finché non lo invii. Il capo reparto vede solo quello che mandi.', [
            "Quando finisci un lavoro, l'app propone di inviarlo. Se lo lasci per dopo, resta tra gli aperti con l'etichetta **Da inviare al capo**.",
            'Tocca **Invia al capo reparto**. Si crea un file **.rtjob** con il tuo nome.',
            'Mandalo al capo reparto via **email** o **Drive**.',
            "Il lavoro passa tra i finiti. Se poi correggi qualcosa, l'etichetta torna: invialo di nuovo. Il capo reparto riceve solo le novità, senza doppioni.",
        ], 'Non serve inviare ogni giorno. Con più lavori finiti, un solo pulsante li manda insieme.'),
    }),
    ('hoja-de-horas', '09-hoja-de-horas', 1, {
        'es': ('Tu hoja de horas', 'Para revisar cuánto trabajaste en la semana.', [
            'Toca el botón de **Trabajos** (arriba) y luego **Hoja de horas**.',
            'Cada día muestra tus entradas y salidas por trabajo y el **total del día**.',
            'Con las flechas pasas a la **semana anterior** o **siguiente**.',
        ], 'Solo cuenta el tiempo dentro del horario, sin la comida.'),
        'en': ('Your timesheet', 'To check how much you worked this week.', [
            'Tap the **Jobs** button (top) and then **Timesheet**.',
            'Each day shows your punches per job and the **day total**.',
            'The arrows move to the **previous** or **next week**.',
        ], 'Only time inside the work schedule counts, without lunch.'),
        'it': ('Il tuo foglio ore', 'Per controllare quanto hai lavorato in settimana.', [
            'Tocca il tasto **Lavori** (in alto) e poi **Foglio ore**.',
            'Ogni giorno mostra entrate e uscite per lavoro e il **totale del giorno**.',
            'Con le frecce passi alla settimana **precedente** o **successiva**.',
        ], "Conta solo il tempo dentro l'orario, senza pranzo."),
    }),
    ('lider-importar', '10-lider-importar', 2, {
        'es': ('Líder: juntar los archivos de los técnicos', 'El líder de área no marca tiempo. Recibe los archivos y la app arma un solo trabajo por orden y modelo.', [
            'En su teléfono, el líder elige **Soy líder de área** la primera vez.',
            'Ve a **Trabajos** y toca **Importar trabajo**. Puedes elegir **varios archivos a la vez**.',
            'La app dice **quién envía** cada uno. Toca **Importar todos**.',
            'Cada archivo se **une a su trabajo** (misma orden y modelo) o entra como nuevo. Si alguien lo manda otra vez, solo entra lo nuevo.',
            'Cada tarjeta dice en chiquito **quiénes participaron**.',
        ], '**Ajustes > Cambiar técnico / líder** cambia el papel del teléfono si te equivocaste.'),
        'en': ('Lead: gather the technicians\' files', 'The area lead does not punch. They receive the files and the app builds one job per order and model.', [
            'On their phone, the lead picks **I\'m the area lead** the first time.',
            'Go to **Jobs** and tap **Import job**. You can pick **several files at once**.',
            'The app shows **who sent** each one. Tap **Import all**.',
            'Each file **joins its job** (same order and model) or comes in as a new one. If someone sends it again, only what is new comes in.',
            'Each card shows, in small print, **who worked on it**.',
        ], '**Settings > Change technician / lead** switches the phone\'s role if you picked the wrong one.'),
        'it': ('Capo reparto: raccogliere i file dei tecnici', "Il capo reparto non timbra. Riceve i file e l'app crea un solo lavoro per ordine e modello.", [
            'Sul suo telefono, il capo reparto sceglie **Sono il capo reparto** la prima volta.',
            'Vai in **Lavori** e tocca **Importa lavoro**. Puoi scegliere **più file insieme**.',
            "L'app dice **chi ha inviato** ciascuno. Tocca **Importa tutti**.",
            'Ogni file **si unisce al suo lavoro** (stesso ordine e modello) o entra come nuovo. Se qualcuno lo rimanda, entra solo la novità.',
            'Ogni scheda mostra in piccolo **chi ci ha lavorato**.',
        ], '**Impostazioni > Cambia tecnico / capo reparto** cambia il ruolo del telefono se hai sbagliato.'),
    }),
    ('pdf', '11-pdf', 2, {
        'es': ('Sacar el PDF del trabajo', 'El reporte con horas por técnico, cómo llegaron, torque, grasa y fotos.', [
            'Toca un trabajo para abrirlo.',
            'Toca **Descargar PDF**, o **Más opciones del PDF** para elegir el idioma o quitar las fotos.',
            '**Compartir** lo manda directo por correo u otra app.',
        ], 'Si una orden tiene varios modelos, sale también **PDF de toda la orden**.'),
        'en': ('Get the job PDF', 'The report with hours per technician, how they arrived, torque, grease and photos.', [
            'Tap a job to open it.',
            'Tap **Download PDF**, or **More PDF options** to pick the language or leave out photos.',
            '**Share** sends it straight by email or another app.',
        ], 'If an order has several models, there is also a **PDF of the whole order**.'),
        'it': ('Ottenere il PDF del lavoro', 'Il rapporto con le ore per tecnico, come sono arrivati, coppia, grasso e foto.', [
            'Tocca un lavoro per aprirlo.',
            'Tocca **Scarica PDF**, o **Altre opzioni PDF** per scegliere la lingua o togliere le foto.',
            "**Condividi** lo invia subito via email o un'altra app.",
        ], "Se un ordine ha più modelli, c'è anche il **PDF di tutto l'ordine**."),
    }),
    ('almacen', '12-entregado-almacen', 2, {
        'es': ('Entregar a almacén', 'Al taller le importa entregar a almacén; lo que pasa después ya es de almacén.', [
            'Cuando el trabajo está **Terminado**, ábrelo.',
            'Toca **Marcar como entregado a almacén**.',
            'Si fue un error, **Reabrir trabajo** lo regresa.',
        ], 'En la lista de Trabajos, el filtro **Estado** muestra solo los entregados, terminados o en proceso.'),
        'en': ('Deliver to the warehouse', 'The shop cares about handing it to the warehouse; what happens next is the warehouse\'s job.', [
            'When the job is **Done**, open it.',
            'Tap **Mark as delivered to warehouse**.',
            'If it was a mistake, **Reopen job** brings it back.',
        ], 'In the Jobs list, the **Status** filter shows only delivered, done or in-progress jobs.'),
        'it': ('Consegnare al magazzino', "All'officina importa consegnare al magazzino; il resto è compito del magazzino.", [
            'Quando il lavoro è **Terminato**, aprilo.',
            'Tocca **Segna come consegnato al magazzino**.',
            'Se è stato un errore, **Riapri lavoro** lo riporta indietro.',
        ], 'Nella lista Lavori, il filtro **Stato** mostra solo i consegnati, terminati o in corso.'),
    }),
    ('respaldo', '13-respaldo', 2, {
        'es': ('Respaldo semanal (todos los teléfonos)', 'Los datos viven solo en el teléfono. Si se pierde o se borra, el respaldo los recupera.', [
            'Cada semana la app te lo recuerda. Ve a **Ajustes** y toca **Crear respaldo**.',
            'Por defecto es **Solo datos**: pesa poco y se hace en segundos.',
            '¿Quieres las fotos? Toca **Incluir también las fotos** y confirma otra vez: el archivo pesa mucho más.',
            'Escribe una **contraseña** dos veces y toca **Crear respaldo**. Guarda el archivo **fuera del teléfono** (Drive, correo o PC).',
        ], 'Sin la contraseña el respaldo no se abre. No la compartas en chats.'),
        'en': ('Weekly backup (every phone)', 'Data lives only on the phone. If it is lost or wiped, the backup brings it back.', [
            'The app reminds you every week. Go to **Settings** and tap **Create backup**.',
            'By default it is **Data only**: small and done in seconds.',
            'Want the photos? Tap **Also include photos** and confirm again: the file gets much bigger.',
            'Type a **password** twice and tap **Create backup**. Keep the file **off the phone** (Drive, email or PC).',
        ], 'Without the password the backup cannot be opened. Do not share it in chats.'),
        'it': ('Backup settimanale (tutti i telefoni)', 'I dati vivono solo sul telefono. Se si perde o si cancella, il backup li recupera.', [
            "L'app te lo ricorda ogni settimana. Vai in **Impostazioni** e tocca **Crea backup**.",
            'Di base è **Solo dati**: pesa poco e si fa in pochi secondi.',
            'Vuoi le foto? Tocca **Includi anche le foto** e conferma di nuovo: il file diventa molto più grande.',
            'Scrivi una **password** due volte e tocca **Crea backup**. Tieni il file **fuori dal telefono** (Drive, email o PC).',
        ], 'Senza password il backup non si apre. Non condividerla nelle chat.'),
    }),
]

FAQ = {
    'es': [
        ('Se me olvidó marcar la entrada a tiempo.', 'En **Mi tiempo** toca **Captura manual** y agrega el tiempo con la hora real. Si ya está marcado, abre el trabajo > **Sesiones** y edítalo.'),
        ('Toqué un botón por error.', '**Deshacer**, arriba en Mi tiempo, corrige la última acción durante 10 minutos.'),
        ('¿Cuenta las horas de la noche si me quedo marcado?', 'No. Solo cuenta lo que cae dentro del horario laboral, sin la comida.'),
        ('Dos técnicos trabajamos la misma orden.', 'Cada uno crea el trabajo en su teléfono con la **misma orden y modelo** y lo envía. El líder importa los dos archivos y quedan en un solo trabajo con el tiempo de ambos.'),
        ('Mandé el archivo dos veces.', 'No pasa nada: al importarlo otra vez solo entra lo nuevo, sin duplicar.'),
        ('Me equivoqué y elegí líder (o técnico).', '**Ajustes > Cambiar técnico / líder**.'),
        ('Olvidé el PIN.', 'No se puede recuperar. La única salida es borrar todo y restaurar un **respaldo**.'),
        ('¿Cómo paso mis datos a otro teléfono?', 'En el viejo: **Crear respaldo** (con fotos si las quieres). En el nuevo, en la primera pantalla, **Restaurar desde un respaldo**.'),
        ('¿Funciona sin internet?', 'Sí. Solo se necesita internet para instalarla y para mandar el archivo al líder.'),
    ],
    'en': [
        ('I forgot to punch in on time.', 'In **My time** tap **Manual entry** and add the time with the real hours. If it is already punched, open the job > **Sessions** and edit it.'),
        ('I tapped a button by mistake.', '**Undo**, at the top of My time, reverts the last action for 10 minutes.'),
        ('Does it count night hours if I stay punched in?', 'No. Only time inside the work schedule counts, without lunch.'),
        ('Two of us work the same order.', 'Each one creates the job on their phone with the **same order and model** and sends it. The lead imports both files and they become one job with both people\'s time.'),
        ('I sent the file twice.', 'No problem: importing it again only brings in what is new, with no duplicates.'),
        ('I picked lead (or technician) by mistake.', '**Settings > Change technician / lead**.'),
        ('I forgot my PIN.', 'It cannot be recovered. The only way out is to erase everything and restore a **backup**.'),
        ('How do I move my data to another phone?', 'On the old one: **Create backup** (with photos if you want them). On the new one, on the first screen, **Restore from a backup**.'),
        ('Does it work offline?', 'Yes. Internet is only needed to install it and to send the file to the lead.'),
    ],
    'it': [
        ('Ho dimenticato di timbrare in tempo.', "In **Il mio tempo** tocca **Inserimento manuale** e aggiungi il tempo con l'ora vera. Se è già timbrato, apri il lavoro > **Sessioni** e modificalo."),
        ('Ho toccato un tasto per errore.', "**Annulla**, in alto in Il mio tempo, annulla l'ultima azione per 10 minuti."),
        ('Conta le ore di notte se resto timbrato?', "No. Conta solo il tempo dentro l'orario di lavoro, senza pranzo."),
        ('Lavoriamo in due sullo stesso ordine.', 'Ognuno crea il lavoro sul suo telefono con lo **stesso ordine e modello** e lo invia. Il capo reparto importa i due file e diventano un solo lavoro con il tempo di entrambi.'),
        ('Ho inviato il file due volte.', 'Nessun problema: importandolo di nuovo entra solo la novità, senza doppioni.'),
        ('Ho scelto capo reparto (o tecnico) per errore.', '**Impostazioni > Cambia tecnico / capo reparto**.'),
        ('Ho dimenticato il PIN.', "Non si può recuperare. L'unica via è cancellare tutto e ripristinare un **backup**."),
        ('Come passo i dati a un altro telefono?', 'Sul vecchio: **Crea backup** (con le foto se le vuoi). Sul nuovo, nella prima schermata, **Ripristina da un backup**.'),
        ('Funziona senza internet?', 'Sì. Internet serve solo per installarla e per mandare il file al capo reparto.'),
    ],
}

GLOSSARY = {
    'es': [
        ('Mi tiempo', 'La pantalla principal del técnico (botón de la llave), donde marca entrada y salida.'),
        ('Etapa', 'Cada paso del trabajo: desarmado, limpieza, inspección, armado, prueba…'),
        ('Entrada / Salida', 'Cuando empiezas o dejas de trabajar en una etapa.'),
        ('Enviar al líder', 'Crea un archivo .rtjob con tu trabajo para que el líder lo junte con los demás.'),
        ('Entregado a almacén', 'El último estado: el taller ya entregó la pieza a almacén.'),
        ('En espera', 'Tiempo detenido por algo ajeno al taller (partes, visto bueno). No cuenta como trabajo.'),
        ('Respaldo', 'Archivo cifrado (.rtbk) con todos los datos del teléfono, para no perderlos.'),
    ],
    'en': [
        ('My time', "The technician's main screen (wrench button), where they punch in and out."),
        ('Stage', 'Each step of the job: disassembly, cleaning, inspection, assembly, test…'),
        ('Punch in / Punch out', 'When you start or stop working on a stage.'),
        ('Send to lead', 'Makes an .rtjob file with your job so the lead can join it with the others.'),
        ('Delivered to warehouse', 'The last status: the shop has handed the piece to the warehouse.'),
        ('On hold', 'Time stopped by something outside the shop (parts, approval). It does not count as work.'),
        ('Backup', 'An encrypted file (.rtbk) with all the phone\'s data, so you never lose it.'),
    ],
    'it': [
        ('Il mio tempo', 'La schermata principale del tecnico (tasto chiave inglese), dove timbra entrata e uscita.'),
        ('Fase', 'Ogni passo del lavoro: smontaggio, pulizia, ispezione, montaggio, prova…'),
        ('Entrata / Uscita', 'Quando inizi o smetti di lavorare in una fase.'),
        ('Invia al capo reparto', 'Crea un file .rtjob con il tuo lavoro perché il capo reparto lo unisca agli altri.'),
        ('Consegnato al magazzino', "L'ultimo stato: l'officina ha consegnato il pezzo al magazzino."),
        ('In attesa', "Tempo fermo per cause esterne all'officina (ricambi, approvazione). Non conta come lavoro."),
        ('Backup', 'Un file cifrato (.rtbk) con tutti i dati del telefono, per non perderli.'),
    ],
}
