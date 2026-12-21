"""Text of the beginner guide (docs/GUIA.*.md and public/guia/*.html), in es/en/it.

Each section points at one GIF in public/guia/gifs/<lang>/. The GIFs are recorded from the
real app with demo data by scripts/guide/record.mjs; run build.py after editing this file.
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
        'part1': 'Parte 1 · Lo básico del día a día',
        'part2': 'Parte 2 · Mediciones, reportes y respaldo',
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
        'part1': 'Part 1 · Everyday basics',
        'part2': 'Part 2 · Measurements, reports and backup',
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
        'part1': 'Parte 1 · Le basi di ogni giorno',
        'part2': 'Parte 2 · Misure, rapporti e backup',
    },
}

INTRO = {
    'es': [
        '**Rotempo** mide cuánto tarda cada reconstrucción de cabezales, spindles y chucks. El jefe de área la usa en un teléfono o tablet: marca la **entrada** y la **salida** de cada persona en cada **etapa** del trabajo (desarmado, limpieza, inspección…), toma fotos, anota mediciones de torque y saca un **PDF** del trabajo.',
        'Funciona **sin internet** y guarda todo **solo en ese dispositivo**. No hay cuentas ni nube: por eso es tan importante el **respaldo** (paso 16).',
    ],
    'en': [
        '**Rotempo** measures how long each rebuild of heads, spindles and chucks takes. The area lead uses it on a phone or tablet: they **punch in** and **punch out** each person on each **stage** of the job (disassembly, cleaning, inspection…), take photos, write down torque measurements and get a **PDF** of the job.',
        'It works **offline** and keeps everything **only on that device**. There are no accounts and no cloud: that is why the **backup** (step 16) matters so much.',
    ],
    'it': [
        "**Rotempo** misura quanto dura ogni ricostruzione di teste, spindle e autocentranti (chuck). Il capo reparto la usa su un telefono o tablet: registra l'**entrata** e l'**uscita** di ogni persona in ogni **fase** del lavoro (smontaggio, pulizia, ispezione…), scatta foto, annota le misure di coppia e genera un **PDF** del lavoro.",
        "Funziona **senza internet** e salva tutto **solo su quel dispositivo**. Non ci sono account né cloud: per questo il **backup** (passo 16) è così importante.",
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

# (id, gif, part) and per language: title, why, steps, tip
SECTIONS = [
    ('primer-uso', '01-primer-uso', 1, {
        'es': ('Primer uso: idioma y PIN', 'La primera vez que abres la app te pide tres cosas, y listo.', [
            'Elige tu **idioma** (español, English o italiano) y toca **Siguiente**.',
            'Crea un **PIN** de 4 a 8 números. La app lo pedirá al abrirse y después de un rato sin usarla.',
            'Escribe el mismo PIN otra vez para confirmarlo.',
            'Lee el aviso de cómo proteger tus datos y toca **Empezar**.',
        ], 'Apunta el PIN en un lugar seguro. Si lo olvidas, solo se recuperan los datos desde un respaldo.'),
        'en': ('First use: language and PIN', 'The first time you open the app it asks for three things, and that is it.', [
            'Pick your **language** (español, English or italiano) and tap **Next**.',
            'Create a **PIN** of 4 to 8 digits. The app asks for it when it opens and after a while without use.',
            'Type the same PIN again to confirm it.',
            'Read the note on how to protect your data and tap **Start**.',
        ], 'Write the PIN down somewhere safe. If you forget it, data can only come back from a backup.'),
        'it': ('Primo avvio: lingua e PIN', "La prima volta che apri l'app ti chiede tre cose, e basta.", [
            'Scegli la **lingua** (español, English o italiano) e tocca **Avanti**.',
            "Crea un **PIN** da 4 a 8 cifre. L'app lo chiede all'apertura e dopo un po' che non la usi.",
            'Scrivi di nuovo lo stesso PIN per confermarlo.',
            "Leggi l'avviso su come proteggere i dati e tocca **Inizia**.",
        ], 'Annota il PIN in un posto sicuro. Se lo dimentichi, i dati si recuperano solo da un backup.'),
    }),
    ('personal', '02-personal', 1, {
        'es': ('Agregar a tu gente', 'Antes de marcar tiempos, la app necesita saber quién trabaja.', [
            'En el tablero, escribe el **nombre** de la primera persona y toca **Agregar persona**.',
            'Para agregar a los demás, toca **Administrar personal**.',
            'Escribe cada nombre, elige su **puesto** (Técnico, Jefe de área o Manager) y toca **Agregar persona**.',
            'Regresa al tablero con el botón de la **llave** (arriba). Ya puedes elegir a cada persona.',
        ], 'Solo los técnicos cuentan para los promedios, a menos que actives **Cuenta para promedios** en otra persona.'),
        'en': ('Add your people', 'Before timing anything, the app needs to know who works.', [
            'On the board, type the first person\'s **name** and tap **Add person**.',
            'To add the others, tap **Manage staff**.',
            'Type each name, pick the **role** (Technician, Area lead or Manager) and tap **Add person**.',
            'Go back to the board with the **wrench** button (top). Now you can pick each person.',
        ], 'Only technicians count for the averages, unless you tick **Counts toward averages** on someone else.'),
        'it': ('Aggiungi le persone', "Prima di registrare i tempi, l'app deve sapere chi lavora.", [
            'Nella bacheca, scrivi il **nome** della prima persona e tocca **Aggiungi persona**.',
            'Per aggiungere gli altri, tocca **Gestisci personale**.',
            'Scrivi ogni nome, scegli il **ruolo** (Tecnico, Capo reparto o Manager) e tocca **Aggiungi persona**.',
            'Torna alla bacheca con il tasto della **chiave inglese** (in alto). Ora puoi scegliere ogni persona.',
        ], 'Solo i tecnici contano per le medie, a meno che tu attivi **Conta nelle medie** su altre persone.'),
    }),
    ('nuevo-trabajo', '03-nuevo-trabajo', 1, {
        'es': ('Crear un trabajo', 'Un trabajo es lo que llega al taller: una orden con una o varias piezas.', [
            'En el tablero, toca **Nuevo trabajo**.',
            'Escribe el **número de orden** y el **cliente** (si es nuevo, en **Cliente nuevo**).',
            'Elige el **tipo** (Cabezal, Spindle o Chuck) y el **modelo**, o escribe uno en **Modelo nuevo**.',
            'Pon la **cantidad** de piezas con **+** y **−**.',
            'Deja **Por etapas** para medir cada paso por separado.',
            'Toca **Guardar**. El trabajo aparece en el tablero.',
        ], 'La próxima vez el cliente y el modelo ya salen en la lista. En el detalle de un trabajo, **Duplicar** crea uno igual. ¿Piezas de distintos modelos en la misma orden (por ejemplo 13 spindles y 13 cabezales)? Crea un trabajo por modelo con el mismo número de orden; **PDF de toda la orden** los imprime juntos.'),
        'en': ('Create a job', 'A job is what arrives at the shop: an order with one or more pieces.', [
            'On the board, tap **New job**.',
            'Type the **order number** and the **customer** (a new one goes in **New customer**).',
            'Pick the **type** (Head, Spindle or Chuck) and the **model**, or type one in **New model**.',
            'Set the **quantity** with **+** and **−**.',
            'Keep **By stages** to time each step on its own.',
            'Tap **Save**. The job shows on the board.',
        ], 'Next time the customer and model are already in the list. On a job page, **Duplicate** makes a copy. Pieces of different models in the same order (for example 13 spindles and 13 heads)? Create one job per model with the same work order; **PDF of the whole order** prints them together.'),
        'it': ('Crea un lavoro', "Un lavoro è ciò che arriva in officina: un ordine con uno o più pezzi.", [
            'Nella bacheca, tocca **Nuovo lavoro**.',
            "Scrivi il **numero d'ordine** e il **cliente** (se è nuovo, in **Nuovo cliente**).",
            'Scegli il **tipo** (Testa, Spindle o Autocentrante) e il **modello**, o scrivine uno in **Nuovo modello**.',
            'Indica la **quantità** con **+** e **−**.',
            'Lascia **Per fasi** per misurare ogni passo separatamente.',
            'Tocca **Salva**. Il lavoro appare nella bacheca.',
        ], 'La volta dopo cliente e modello sono già nella lista. Nel dettaglio di un lavoro, **Duplica** ne crea uno uguale. Pezzi di modelli diversi nello stesso ordine (per esempio 13 spindle e 13 teste)? Crea un lavoro per modello con lo stesso numero d\'ordine; **PDF di tutto l\'ordine** li stampa insieme.'),
    }),
    ('entrada', '04-entrada', 1, {
        'es': ('Marcar entrada', 'Así empieza a contar el tiempo de una etapa.', [
            'Cada trabajo muestra sus etapas. Toca **Entrada** en la etapa donde van a trabajar.',
            'Elige a las personas que entran (puedes elegir varias).',
            'La **hora** viene sola. Si alguien olvidó marcar, cámbiala a la hora real.',
            'Toca **Entrada**. La etapa se pone verde y el tiempo empieza a contar.',
        ], 'Si alguien ya estaba en otra etapa u otro trabajo, la app le marca la salida allá sola. El tiempo sigue contando aunque cierres la app.'),
        'en': ('Punch in', 'This is how a stage starts counting time.', [
            'Each job shows its stages. Tap **Punch in** on the stage they will work on.',
            'Pick the people going in (you can pick several).',
            'The **time** is filled in. If someone forgot to punch in, change it to the real time.',
            'Tap **Punch in**. The stage turns green and time starts counting.',
        ], 'If someone was already on another stage or job, the app punches them out there by itself. Time keeps counting even if you close the app.'),
        'it': ('Registra entrata', 'Così una fase inizia a contare il tempo.', [
            'Ogni lavoro mostra le sue fasi. Tocca **Entrata** nella fase in cui lavoreranno.',
            'Scegli le persone che entrano (anche più di una).',
            "L'**ora** è già compilata. Se qualcuno ha dimenticato di timbrare, mettila all'ora vera.",
            'Tocca **Entrata**. La fase diventa verde e il tempo inizia a contare.',
        ], "Se qualcuno era già in un'altra fase o lavoro, l'app registra lì la sua uscita da sola. Il tempo continua anche se chiudi l'app."),
    }),
    ('salida', '05-salida', 1, {
        'es': ('Marcar salida (pausar)', 'Para comida, cambio de tarea o fin del día.', [
            'Toca **Salida** en la etapa.',
            'Revisa quiénes salen y la hora, y toca **Salida**.',
            'La etapa queda **En pausa**. Para seguir, toca **Entrada** otra vez: los tiempos se suman.',
        ], 'Para sacar a una sola persona, elígela arriba en **Personal** y toca **Salida**. Solo cuenta el tiempo dentro del horario laboral (Ajustes > Horario laboral), sin la comida.'),
        'en': ('Punch out (pause)', 'For lunch, another task or the end of the day.', [
            'Tap **Punch out** on the stage.',
            'Check who leaves and the time, then tap **Punch out**.',
            'The stage is **Paused**. To go on, tap **Punch in** again: times add up.',
        ], 'To punch out just one person, pick them at the top under **Staff** and tap **Punch out**. Only time inside the work schedule counts (Settings > Work schedule), without lunch.'),
        'it': ('Registra uscita (pausa)', 'Per il pranzo, un altro compito o la fine della giornata.', [
            'Tocca **Uscita** nella fase.',
            "Controlla chi esce e l'ora, poi tocca **Uscita**.",
            'La fase resta **In pausa**. Per continuare tocca di nuovo **Entrata**: i tempi si sommano.',
        ], "Per far uscire una sola persona, sceglila in alto in **Personale** e tocca **Uscita**. Conta solo il tempo dentro l'orario di lavoro (Impostazioni > Orario di lavoro), senza il pranzo."),
    }),
    ('corregir', '06-corregir-tiempos', 1, {
        'es': ('Ver y corregir tiempos', '¿Alguien marcó tarde o se le olvidó salir? Se corrige en segundos.', [
            'Debajo de la etapa dice cuántos tiempos lleva ("2 tiempos · 4 h 20 min"). Tócalo.',
            'Ves cada tiempo: quién, desde qué hora y hasta qué hora.',
            'Toca **Editar**, corrige la hora y toca **Guardar**.',
            'Listo: el cambio queda en el historial del trabajo.',
        ], 'Si te equivocaste de botón, **Deshacer** (arriba del tablero) corrige la última acción hasta 10 minutos después. **Borrar** quita un tiempo iniciado por error.'),
        'en': ('See and fix times', 'Someone punched in late or forgot to punch out? It is fixed in seconds.', [
            'Under the stage it says how many times it has ("2 sessions · 4 h 20 min"). Tap it.',
            'You see each time: who, from when and until when.',
            'Tap **Edit**, fix the time and tap **Save**.',
            'Done: the change stays in the job history.',
        ], 'If you hit the wrong button, **Undo** (top of the board) reverts the last action for up to 10 minutes. **Delete** removes a time started by mistake.'),
        'it': ('Vedi e correggi i tempi', 'Qualcuno ha timbrato tardi o ha dimenticato di uscire? Si corregge in pochi secondi.', [
            'Sotto la fase c\'è scritto quanti tempi ha ("2 sessioni · 4 h 20 min"). Toccalo.',
            "Vedi ogni tempo: chi, da che ora e fino a che ora.",
            "Tocca **Modifica**, correggi l'ora e tocca **Salva**.",
            'Fatto: la modifica resta nella cronologia del lavoro.',
        ], "Se hai sbagliato tasto, **Annulla azione** (in alto nella bacheca) annulla l'ultima azione fino a 10 minuti dopo. **Elimina** toglie un tempo iniziato per errore."),
    }),
    ('terminar-etapa', '07-terminar-etapa', 1, {
        'es': ('Terminar una etapa', 'Cuando un paso está listo, se termina y se pasa al siguiente.', [
            'Toca **Terminar** en la etapa.',
            'La app ofrece pasar a la misma gente a la **siguiente etapa**. Revisa y toca **Entrada** (o **Cancelar** para dejarlos libres).',
            'El trabajo avanza: "Etapa 2 de 8".',
            'Las etapas terminadas se ocultan. **Ver las etapas** las muestra todas con su ✓.',
        ], 'En el botón **⋯** de cada etapa puedes **Saltar** una etapa que no aplica, reabrir una terminada por error o agregar **tiempo extra**.'),
        'en': ('Finish a stage', 'When a step is done, finish it and move to the next one.', [
            'Tap **Finish** on the stage.',
            'The app offers to move the same people to the **next stage**. Check and tap **Punch in** (or **Cancel** to leave them free).',
            'The job moves on: "Stage 2 of 8".',
            'Finished stages are hidden. **See all stages** shows them all with their ✓.',
        ], 'The **⋯** button on each stage lets you **Skip** a stage that does not apply, reopen one finished by mistake or add **overtime**.'),
        'it': ('Finisci una fase', 'Quando un passo è pronto, si finisce e si passa al successivo.', [
            'Tocca **Finisci** nella fase.',
            "L'app propone di passare le stesse persone alla **fase successiva**. Controlla e tocca **Entrata** (o **Annulla** per lasciarle libere).",
            'Il lavoro avanza: "Fase 2 di 8".',
            'Le fasi finite si nascondono. **Vedi tutte le fasi** le mostra con la loro ✓.',
        ], 'Il tasto **⋯** di ogni fase permette di **Saltare** una fase che non serve, riaprirne una finita per errore o aggiungere **straordinari**.'),
    }),
    ('espera', '08-espera', 1, {
        'es': ('Poner un trabajo en espera', 'Si el trabajo se detiene por algo ajeno al taller, el tiempo se separa.', [
            'Toca **En espera** abajo de la tarjeta del trabajo.',
            'Elige el motivo: **Falta de partes**, **Parte equivocada**, **Urgencia** u **Otro**.',
            'El trabajo queda en espera: la gente sale y la espera se cuenta aparte, no como trabajo.',
            'Cuando se pueda seguir, toca **Quitar espera**.',
        ], 'Los motivos se cambian en Administración > Catálogos > Motivos de pausa.'),
        'en': ('Put a job on hold', 'If the job stops for a reason outside the shop, that time is kept apart.', [
            'Tap **On hold** at the bottom of the job card.',
            'Pick the reason: **Missing parts**, **Wrong part**, **Urgent job** or **Other**.',
            'The job is on hold: people leave and the wait is counted apart, not as work.',
            'When work can go on, tap **Resume**.',
        ], 'Reasons are edited in Admin > Catalogs > Pause reasons.'),
        'it': ('Metti un lavoro in attesa', "Se il lavoro si ferma per motivi esterni all'officina, quel tempo si separa.", [
            'Tocca **In attesa** in fondo alla scheda del lavoro.',
            'Scegli il motivo: **Ricambi mancanti**, **Ricambio errato**, **Urgenza** o **Altro**.',
            "Il lavoro è in attesa: le persone escono e l'attesa si conta a parte, non come lavoro.",
            'Quando si può continuare, tocca **Riprendi**.',
        ], 'I motivi si cambiano in Amministrazione > Cataloghi > Motivi di pausa.'),
    }),
    ('fotos', '09-foto', 1, {
        'es': ('Tomar fotos y marcarlas', 'Evidencia de cómo llegó la pieza y qué se encontró. Salen en el PDF.', [
            'Toca la **cámara** de la etapa (o la de arriba de la tarjeta para una foto general) y luego **Cámara**.',
            'La cámara se abre **dentro de la app**. Apunta y toca **Tomar foto**.',
            'Antes de guardar, toca **Marcar o escribir en la foto**.',
            'Elige **Círculo** (o Flecha, Cuadro, Lápiz) y un **color**, y arrastra el dedo sobre lo que quieres señalar.',
            'Con **Texto** tocas la foto y escribes. Toca **Guardar**.',
            'Escribe un **comentario** si quieres y toca **Confirmar**.',
        ], 'La foto original no se toca: las marcas van encima y se pueden mover o borrar después con **Mover**. Si la cámara no abre, la app ofrece **Usar la cámara del teléfono**.'),
        'en': ('Take photos and mark them up', 'Evidence of how the part arrived and what was found. They print in the PDF.', [
            'Tap the stage **camera** (or the one at the top of the card for a general photo), then **Camera**.',
            'The camera opens **inside the app**. Aim and tap **Take photo**.',
            'Before saving, tap **Mark up or write on the photo**.',
            'Pick **Circle** (or Arrow, Box, Pen) and a **color**, and drag your finger over what you want to point out.',
            'With **Text** you tap the photo and type. Tap **Save**.',
            'Add a **comment** if you like and tap **Confirm**.',
        ], "The original photo is never changed: marks sit on top and can be moved or deleted later with **Move**. If the camera does not open, the app offers **Use the phone's camera**."),
        'it': ('Scatta foto e segnale', 'Prova di come è arrivato il pezzo e di cosa si è trovato. Escono nel PDF.', [
            'Tocca la **fotocamera** della fase (o quella in alto nella scheda per una foto generale), poi **Fotocamera**.',
            "La fotocamera si apre **dentro l'app**. Inquadra e tocca **Scatta foto**.",
            'Prima di salvare, tocca **Segna o scrivi sulla foto**.',
            'Scegli **Cerchio** (o Freccia, Riquadro, Penna) e un **colore**, e trascina il dito su ciò che vuoi indicare.',
            'Con **Testo** tocchi la foto e scrivi. Tocca **Salva**.',
            'Scrivi un **commento** se vuoi e tocca **Conferma**.',
        ], "La foto originale non si tocca: i segni stanno sopra e si possono spostare o cancellare dopo con **Sposta**. Se la fotocamera non si apre, l'app propone **Usa la fotocamera del telefono**."),
    }),
    ('terminar-trabajo', '10-terminar-trabajo', 1, {
        'es': ('Terminar el trabajo', 'Cuando todas las piezas están listas.', [
            'Toca **Terminar trabajo** abajo de la tarjeta.',
            'Confirma tocando **Terminar trabajo**.',
            'El trabajo sale del tablero y queda en **Administración > Trabajos**, donde cuenta para los promedios.',
        ], 'Desde el detalle del trabajo puedes **Reabrir trabajo** si faltó algo, o **Marcar como entregado a almacén** cuando lo entregas a almacén.'),
        'en': ('Finish the job', 'When every piece is ready.', [
            'Tap **Finish job** at the bottom of the card.',
            'Confirm by tapping **Finish job**.',
            'The job leaves the board and stays in **Admin > Jobs**, where it counts for the averages.',
        ], 'From the job page you can **Reopen job** if something was missing, or **Mark as delivered to warehouse** when you hand it to the warehouse.'),
        'it': ('Termina il lavoro', 'Quando tutti i pezzi sono pronti.', [
            'Tocca **Termina lavoro** in fondo alla scheda.',
            'Conferma toccando **Termina lavoro**.',
            'Il lavoro esce dalla bacheca e resta in **Amministrazione > Lavori**, dove conta per le medie.',
        ], 'Dal dettaglio del lavoro puoi **Riapri lavoro** se mancava qualcosa, o **Segna come consegnato al magazzino** quando lo consegni al magazzino.'),
    }),
    ('practicar', '11-datos-de-prueba', 2, {
        'es': ('Practicar con datos de prueba', 'Para aprender sin miedo, la app trae trabajos y personas ficticios.', [
            'Ve a **Administración** (botón del medidor, arriba) > **Ajustes**.',
            'Baja hasta **Cargar datos de prueba**.',
            'Escribe **DEMO** para confirmar y toca **Cargar datos de prueba**.',
            'La app se reinicia: escribe tu PIN. Ya tienes datos para practicar.',
        ], '⚠️ Cargar datos de prueba **borra tus datos**. Úsalo solo para aprender, antes de empezar a usar la app de verdad (o después de un respaldo). Para probar el PDF sin borrar nada: Ajustes > PDF de ejemplo > **Ver 5 ejemplos**.'),
        'en': ('Practice with demo data', 'To learn without worry, the app comes with made-up jobs and people.', [
            'Go to **Admin** (gauge button, top) > **Settings**.',
            'Scroll down to **Load demo data**.',
            'Type **DEMO** to confirm and tap **Load demo data**.',
            'The app restarts: type your PIN. Now you have data to practice with.',
        ], '⚠️ Loading demo data **erases your data**. Use it only to learn, before using the app for real (or after a backup). To try the PDF without erasing anything: Settings > Sample PDFs > **View 5 samples**.'),
        'it': ('Fai pratica con i dati demo', "Per imparare senza paura, l'app ha lavori e persone inventati.", [
            'Vai in **Amministrazione** (tasto del manometro, in alto) > **Impostazioni**.',
            'Scorri fino a **Carica dati demo**.',
            'Scrivi **DEMO** per confermare e tocca **Carica dati demo**.',
            "L'app si riavvia: scrivi il tuo PIN. Ora hai dati per fare pratica.",
        ], "⚠️ Caricare i dati demo **cancella i tuoi dati**. Usalo solo per imparare, prima di usare l'app sul serio (o dopo un backup). Per provare il PDF senza cancellare nulla: Impostazioni > PDF di esempio > **Vedi 5 esempi**."),
    }),
    ('spindles', '12-medir-spindles', 2, {
        'es': ('Medir spindles (máquina de prueba)', 'Se copian los valores que muestra la máquina de prueba, uno por spindle.', [
            'Toca el **nombre del trabajo** en el tablero: se abre su detalle.',
            'Baja a **Mediciones de torque** y toca **Medir spindles**.',
            'Escribe el **SN** del spindle (el número que lleva grabado).',
            'Copia **Min, Mean, Max, Oscil y Dev** como los marca la máquina (punto o coma decimal).',
            '**Correcto** viene marcado: sale con un **check verde** en el PDF. Toca **Agregar fila**.',
            'La app sugiere el SN siguiente. Escribe los valores y agrega otra fila.',
            'Toca **Listo**.',
        ], 'Si una lectura no está bien, desmarca **Correcto** y saldrá una **X roja**. Arriba de la tabla salen como referencia los límites de la máquina (Torque limit 0.550 y Dev limit 0.070 N·m). ¿Muchos spindles? **Importar desde Excel** los agrega todos de una vez; **Plantilla de Excel** baja el archivo con las columnas listas.'),
        'en': ('Measure spindles (test machine)', 'You copy the values the test machine shows, one row per spindle.', [
            'Tap the **job name** on the board: its page opens.',
            'Scroll to **Torque measurements** and tap **Measure spindles**.',
            'Type the spindle **SN** (the number engraved on it).',
            'Copy **Min, Mean, Max, Oscil and Dev** as the machine shows them (dot or comma decimal).',
            '**Correct** is ticked: it prints with a **green check** in the PDF. Tap **Add row**.',
            'The app suggests the next SN. Type the values and add another row.',
            'Tap **Done**.',
        ], 'If a reading is not right, untick **Correct** and it prints a **red X**. The machine limits (Torque limit 0.550 and Dev limit 0.070 N·m) show above the table for reference. Many spindles? **Import from Excel** adds them all at once; **Excel template** downloads the file with the columns ready.'),
        'it': ('Misura spindle (macchina di prova)', 'Si copiano i valori che mostra la macchina di prova, una riga per spindle.', [
            'Tocca il **nome del lavoro** nella bacheca: si apre il dettaglio.',
            'Scorri fino a **Misure di coppia** e tocca **Misura spindle**.',
            "Scrivi l'**SN** dello spindle (il numero inciso).",
            'Copia **Min, Mean, Max, Oscil e Dev** come li mostra la macchina (punto o virgola decimale).',
            '**Corretto** è spuntato: esce con una **spunta verde** nel PDF. Tocca **Aggiungi riga**.',
            "L'app propone l'SN seguente. Scrivi i valori e aggiungi un'altra riga.",
            'Tocca **Fatto**.',
        ], 'Se una lettura non va bene, togli la spunta a **Corretto** e uscirà una **X rossa**. Sopra la tabella ci sono, come riferimento, i limiti della macchina (Torque limit 0.550 e Dev limit 0.070 N·m). Molti spindle? **Importa da Excel** li aggiunge tutti insieme; **Modello Excel** scarica il file con le colonne pronte.'),
    }),
    ('cabezales', '13-medir-cabezales', 2, {
        'es': ('Medir cabezales (llave de torque)', 'Un valor en lb·ft por cada torque de prueba.', [
            'En **Mediciones de torque**, toca **Medir cabezales**.',
            'Escribe el **cabezal** o pieza.',
            'Toca el **torque de prueba**: **10, 16 o 25 lb·ft**, o escribe otro.',
            'Escribe lo que marcó la llave y toca **Agregar fila**.',
            'Un mismo cabezal puede llevar varias filas, una por torque.',
            'Toca **Listo**. Spindles y cabezales quedan en tablas separadas, también en el PDF.',
        ], 'Los botones rápidos 10/16/25 se cambian en Ajustes > Torques rápidos de cabezales.'),
        'en': ('Measure heads (torque wrench)', 'One value in lb·ft for each test torque.', [
            'In **Torque measurements**, tap **Measure heads**.',
            'Type the **head** or part.',
            'Tap the **test torque**: **10, 16 or 25 lb·ft**, or type another.',
            'Type what the wrench showed and tap **Add row**.',
            'One head can have several rows, one per torque.',
            'Tap **Done**. Spindles and heads go in separate tables, also in the PDF.',
        ], 'The 10/16/25 quick buttons are changed in Settings > Quick head torques.'),
        'it': ('Misura teste (chiave dinamometrica)', 'Un valore in lb·ft per ogni coppia di prova.', [
            'In **Misure di coppia**, tocca **Misura teste**.',
            'Scrivi la **testa** o il pezzo.',
            'Tocca la **coppia di prova**: **10, 16 o 25 lb·ft**, o scrivine un\'altra.',
            'Scrivi il valore della chiave e tocca **Aggiungi riga**.',
            'Una testa può avere più righe, una per coppia.',
            'Tocca **Fatto**. Spindle e teste restano in tabelle separate, anche nel PDF.',
        ], 'I tasti rapidi 10/16/25 si cambiano in Impostazioni > Coppie rapide per teste.'),
    }),
    ('pdf', '14-pdf', 2, {
        'es': ('Sacar el PDF del trabajo', 'El reporte para el cliente: tiempos, fotos, mediciones y firma.', [
            'En el detalle del trabajo toca **Descargar PDF** (sale en inglés), o **Más opciones del PDF** para elegir idioma.',
            'Elige el **idioma del reporte** y toca **Descargar PDF**. **Compartir** lo manda por WhatsApp o correo.',
            'El PDF se arma en el teléfono, sin internet, y queda en Descargas.',
        ], 'El PDF también se descarga desde el tablero (ícono de descarga en la tarjeta). Para tu logo y nombre del taller: Administración > Reportes > Encabezado de reportes.'),
        'en': ('Get the job PDF', 'The report for the customer: times, photos, measurements and signature.', [
            'On the job page tap **Download PDF** (in English), or **More PDF options** to pick a language.',
            'Pick the **report language** and tap **Download PDF**. **Share** sends it by WhatsApp or email.',
            'The PDF is built on the phone, offline, and lands in Downloads.',
        ], 'You can also download the PDF from the board (download icon on the card). For your logo and shop name: Admin > Reports > Report header.'),
        'it': ('Genera il PDF del lavoro', 'Il rapporto per il cliente: tempi, foto, misure e firma.', [
            'Nel dettaglio del lavoro tocca **Scarica PDF** (in inglese), o **Altre opzioni PDF** per scegliere la lingua.',
            'Scegli la **lingua del rapporto** e tocca **Scarica PDF**. **Condividi** lo invia via WhatsApp o email.',
            'Il PDF si crea sul telefono, senza internet, e va in Download.',
        ], 'Il PDF si scarica anche dalla bacheca (icona di download sulla scheda). Per logo e nome dell\'officina: Amministrazione > Report > Intestazione dei rapporti.'),
    }),
    ('administracion', '15-administracion', 2, {
        'es': ('Administración: resumen y promedios', 'La vista para revisar, no para marcar.', [
            'Toca el botón del **medidor** (arriba). **Tablero**: quién trabaja, horas de la semana y trabajos atrasados.',
            '**Trabajos**: todos los trabajos, abiertos y terminados, con buscador. Aquí está la **Papelera**.',
            '**Hoja de horas**: horas por persona y por día, como un reloj checador.',
            '**Promedios**: cuánto tarda cada modelo y cada etapa, y un estimado para trabajos nuevos.',
        ], 'También están **Salud del taller**, **Personal**, **Catálogos** (etapas, modelos, checklists), **Reportes** (Excel) y **Ajustes**. Para volver a marcar tiempos, toca la **llave**.'),
        'en': ('Admin: overview and averages', 'The view for reviewing, not for punching.', [
            'Tap the **gauge** button (top). **Dashboard**: who is working, hours this week and overdue jobs.',
            '**Jobs**: every job, open and finished, with search. The **Trash** is here.',
            '**Timesheet**: hours per person and per day, like a time clock.',
            '**Averages**: how long each model and stage takes, and an estimate for new jobs.',
        ], 'There is also **Shop health**, **Staff**, **Catalogs** (stages, models, checklists), **Reports** (Excel) and **Settings**. To punch again, tap the **wrench**.'),
        'it': ('Amministrazione: riepilogo e medie', 'La vista per controllare, non per timbrare.', [
            'Tocca il tasto del **manometro** (in alto). **Cruscotto**: chi lavora, ore della settimana e lavori in ritardo.',
            '**Lavori**: tutti i lavori, aperti e finiti, con ricerca. Qui c\'è il **Cestino**.',
            '**Foglio ore**: ore per persona e per giorno, come un marcatempo.',
            '**Medie**: quanto dura ogni modello e fase, e una stima per i nuovi lavori.',
        ], 'Ci sono anche **Salute officina**, **Personale**, **Cataloghi** (fasi, modelli, checklist), **Report** (Excel) e **Impostazioni**. Per timbrare di nuovo, tocca la **chiave inglese**.'),
    }),
    ('respaldo', '16-respaldo', 2, {
        'es': ('Hacer un respaldo (¡importante!)', 'Tus datos viven solo en este teléfono. Si se pierde o se borra el navegador, el respaldo es lo único que los recupera.', [
            'Ve a **Administración > Ajustes > Respaldo** y toca **Crear respaldo**.',
            'Escribe una **contraseña** dos veces. Sin ella el respaldo no se abre: no la olvides.',
            'Toca **Crear respaldo**: se descarga un archivo cifrado (.rtbk).',
            'Guarda el archivo **fuera del teléfono**: tu correo, una USB o la PC.',
        ], 'Haz uno cada semana (la app te lo recuerda). Para pasar tus datos a otro teléfono, en el nuevo toca **Importar respaldo**.'),
        'en': ('Make a backup (important!)', 'Your data lives only on this phone. If it is lost or the browser data is cleared, the backup is the only way back.', [
            'Go to **Admin > Settings > Backup** and tap **Create backup**.',
            'Type a **password** twice. Without it the backup cannot be opened: do not forget it.',
            'Tap **Create backup**: an encrypted file (.rtbk) downloads.',
            'Keep the file **off the phone**: your email, a USB stick or the PC.',
        ], 'Make one every week (the app reminds you). To move your data to another phone, tap **Import backup** on the new one.'),
        'it': ('Fai un backup (importante!)', 'I tuoi dati sono solo su questo telefono. Se si perde o si cancellano i dati del browser, il backup è l\'unico modo per recuperarli.', [
            'Vai in **Amministrazione > Impostazioni > Backup** e tocca **Crea backup**.',
            'Scrivi una **password** due volte. Senza di essa il backup non si apre: non dimenticarla.',
            'Tocca **Crea backup**: si scarica un file cifrato (.rtbk).',
            'Conserva il file **fuori dal telefono**: la tua email, una chiavetta USB o il PC.',
        ], "Fanne uno ogni settimana (l'app te lo ricorda). Per passare i dati a un altro telefono, su quello nuovo tocca **Importa backup**."),
    }),
]

FAQ = {
    'es': [
        ('Se me olvidó marcar la entrada a tiempo.', 'Al marcar **Entrada**, cambia la **hora** a la hora real. Si ya pasó, usa **Ver y corregir tiempos** (paso 6) o **Captura manual** en el tablero para días pasados.'),
        ('¿Cuenta las horas de la noche si alguien se queda marcado?', 'No. Solo cuenta lo que cae dentro del horario laboral, sin la comida ni los días festivos (Ajustes > Horario laboral). El tiempo extra se agrega a mano: botón **⋯** de la etapa > **Agregar tiempo extra**.'),
        ('Toqué un botón por error.', '**Deshacer**, arriba del tablero, corrige la última acción durante 10 minutos.'),
        ('Olvidé el PIN.', 'No se puede recuperar. La única salida es borrar todo y restaurar un **respaldo**. Por eso conviene apuntarlo y hacer respaldos.'),
        ('¿Cómo paso mis datos a otro teléfono?', 'En el viejo: **Crear respaldo**. Copia el archivo al nuevo, instala la app y en la primera pantalla toca **Restaurar desde un respaldo**.'),
        ('¿Para qué es el modo Empresa?', 'En Ajustes > Datos, **modo Empresa** agrega números de serie, fichas técnicas por pieza, refacciones, firma de aprobación y etiquetas QR. El modo Personal los oculta para una app más sencilla.'),
        ('¿Puedo sacar todo a Excel?', 'Sí: Administración > Reportes > **Exportar a Excel**.'),
        ('¿Cómo le paso un solo trabajo a un compañero?', 'En el detalle del trabajo toca **Compartir trabajo** y mándalo por WhatsApp o correo. Él, en **Trabajos > Importar trabajo**, elige el archivo y toca **Agregar trabajo**: le aparece como un trabajo nuevo, con etapas, sesiones, fotos y mediciones.'),
    ],
    'en': [
        ('I forgot to punch in on time.', 'When you tap **Punch in**, change the **time** to the real one. If it is already past, use **See and fix times** (step 6) or **Manual entry** on the board for past days.'),
        ('Does it count night hours if someone stays punched in?', 'No. Only time inside the work schedule counts, without lunch or holidays (Settings > Work schedule). Overtime is added by hand: the stage **⋯** button > **Add overtime**.'),
        ('I tapped a button by mistake.', '**Undo**, at the top of the board, reverts the last action for 10 minutes.'),
        ('I forgot my PIN.', 'It cannot be recovered. The only way out is to erase everything and restore a **backup**. That is why you should write it down and make backups.'),
        ('How do I move my data to another phone?', 'On the old one: **Create backup**. Copy the file to the new one, install the app and on the first screen tap **Restore from a backup**.'),
        ('What is Company mode for?', 'In Settings > Data, **Company mode** adds serial numbers, technical sheets per piece, spare parts, approval signature and QR labels. Personal mode hides them for a simpler app.'),
        ('Can I export everything to Excel?', 'Yes: Admin > Reports > **Export to Excel**.'),
        ('How do I pass a single job to a coworker?', 'On the job\'s page tap **Share job** and send it by WhatsApp or e-mail. They open **Jobs > Import job**, pick the file and tap **Add job**: it shows up as a new job, with stages, sessions, photos and readings.'),
    ],
    'it': [
        ('Ho dimenticato di timbrare in tempo.', "Quando tocchi **Entrata**, cambia l'**ora** con quella vera. Se è già passato, usa **Vedi e correggi i tempi** (passo 6) o **Inserimento manuale** nella bacheca per i giorni passati."),
        ('Conta le ore di notte se qualcuno resta timbrato?', "No. Conta solo il tempo dentro l'orario di lavoro, senza pranzo né festivi (Impostazioni > Orario di lavoro). Gli straordinari si aggiungono a mano: tasto **⋯** della fase > **Aggiungi straordinario**."),
        ('Ho toccato un tasto per errore.', "**Annulla azione**, in alto nella bacheca, annulla l'ultima azione per 10 minuti."),
        ('Ho dimenticato il PIN.', "Non si può recuperare. L'unica via è cancellare tutto e ripristinare un **backup**. Per questo conviene annotarlo e fare backup."),
        ('Come passo i dati a un altro telefono?', "Sul vecchio: **Crea backup**. Copia il file sul nuovo, installa l'app e nella prima schermata tocca **Ripristina da un backup**."),
        ('A cosa serve la modalità Azienda?', "In Impostazioni > Dati, la **modalità Azienda** aggiunge numeri di serie, schede tecniche per pezzo, ricambi, firma di approvazione ed etichette QR. La modalità Personale li nasconde per un'app più semplice."),
        ('Posso esportare tutto in Excel?', 'Sì: Amministrazione > Report > **Esporta in Excel**.'),
        ('Come passo un solo lavoro a un collega?', 'Nel dettaglio del lavoro tocca **Condividi lavoro** e mandalo via WhatsApp o e-mail. Il collega, in **Lavori > Importa lavoro**, sceglie il file e tocca **Aggiungi lavoro**: gli compare come lavoro nuovo, con fasi, sessioni, foto e misure.'),
    ],
}

GLOSSARY = {
    'es': [
        ('Tablero de punch', 'La pantalla principal (botón de la llave), donde se marcan entradas y salidas.'),
        ('Etapa', 'Cada paso del trabajo: desarmado, limpieza, inspección, armado, prueba…'),
        ('Entrada / Salida', 'Cuando una persona empieza o deja de trabajar en una etapa.'),
        ('Horas-hombre', 'La suma del tiempo de cada persona. Dos personas 1 hora = 2 horas-hombre.'),
        ('En espera', 'Tiempo detenido por algo ajeno al taller (partes, visto bueno). No cuenta como trabajo.'),
        ('Respaldo', 'Archivo cifrado con todos tus datos, para no perderlos.'),
    ],
    'en': [
        ('Punch board', 'The main screen (wrench button), where you punch in and out.'),
        ('Stage', 'Each step of the job: disassembly, cleaning, inspection, assembly, test…'),
        ('Punch in / Punch out', 'When a person starts or stops working on a stage.'),
        ('Man-hours', 'The sum of each person\'s time. Two people for 1 hour = 2 man-hours.'),
        ('On hold', 'Time stopped by something outside the shop (parts, approval). It does not count as work.'),
        ('Backup', 'An encrypted file with all your data, so you never lose it.'),
    ],
    'it': [
        ('Bacheca timbrature', 'La schermata principale (tasto chiave inglese), dove si registrano entrate e uscite.'),
        ('Fase', 'Ogni passo del lavoro: smontaggio, pulizia, ispezione, montaggio, prova…'),
        ('Entrata / Uscita', 'Quando una persona inizia o smette di lavorare in una fase.'),
        ('Ore-uomo', 'La somma del tempo di ogni persona. Due persone per 1 ora = 2 ore-uomo.'),
        ('In attesa', "Tempo fermo per cause esterne all'officina (ricambi, approvazione). Non conta come lavoro."),
        ('Backup', 'Un file cifrato con tutti i tuoi dati, per non perderli.'),
    ],
}
