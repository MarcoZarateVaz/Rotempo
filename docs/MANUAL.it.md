# Breve manuale d'uso: Rotempo

Rotempo registra tempi e avanzamento della ricostruzione di teste, mandrini (spindle) e autocentranti (chuck). Funziona senza internet e salva tutto **solo sul tuo dispositivo**.

> **Prima volta?** Inizia dalla [guida passo passo con animazioni](GUIA.it.md) ([pagina web](https://marcozaratevaz.github.io/Rotempo/guia/it.html)). Nell'app è in **Impostazioni > Guida passo passo** e nella bacheca finché non c'è personale. Questo manuale descrive brevemente tutte le funzioni.

## 1. Primo utilizzo
1. Scegli la lingua (español, English, italiano). Poi la cambi in **Impostazioni > Lingua** o nella schermata del PIN.
2. Crea un PIN da 4 a 8 cifre.
3. Leggi l'avviso: cancellando i dati del browser si perdono le informazioni. **Fai dei backup.** Quando tocchi **Inizia**, l'app chiede al browser di non cancellare i suoi dati anche se manca spazio.
4. Per esplorare, vai in **Impostazioni > Carica dati demo**. I dati sono fittizi: Cliente A, Modelo Demo 1, Serie DEMO-001.
5. Per provare **Scarica PDF** e **Condividi** senza toccare i tuoi dati: **Impostazioni > PDF di esempio > Vedi 5 esempi**. Sono cinque lavori fittizi tenuti a parte.

## 2. Due viste
- **Lavoro:** la **bacheca presenze** del capo reparto, con pulsanti grandi per l'officina (anche con i guanti). Più lavori possono essere aperti insieme.
- **Amministrazione:**
  - **Cruscotto:** lavori aperti, ore della settimana, ritardi e tendenze.
  - **Lavori**, **Foglio ore**, **Medie**, **Salute officina**, **Personale**, **Cataloghi**, **Report** e **Impostazioni**.
- Quando cambi schermata, la nuova entra con una breve animazione: da destra quando vai avanti (apri un lavoro o una sezione più in basso), da sinistra quando torni indietro, e con un leggero zoom passando tra Lavoro e Amministrazione. Se il telefono o il computer hanno attivo **Riduci movimento**, l'app non anima.

## 3. Registrare un lavoro
1. **Nuovo lavoro** (dalla bacheca o da Amministrazione): tipo, modello, quantità, ordine di lavoro, cliente, data di arrivo e data di consegna (facoltativa). **Duplica**, nel dettaglio di un lavoro, ne inizia uno nuovo con stesso tipo, modello, quantità, cliente e note. Nel dettaglio di un lavoro, **Salva e torna ai lavori** (in alto, accanto a Entrata, e in fondo alla pagina) salva quello che stavi scrivendo e ti riporta all'elenco dei **Lavori**. Tutto il resto di quella pagina si salva già da solo quando lo cambi. **Pezzi di modelli diversi nello stesso ordine** (per esempio 13 spindle e 13 teste): crea **un lavoro per modello** con lo **stesso numero d'ordine**, così ognuno conta nella media del suo tipo e modello. Nel dettaglio di uno qualsiasi compare **PDF di tutto l'ordine (N lavori)**: un solo PDF con una copertina che elenca i lavori dell'ordine (tipo, modello, quantità, stato e ore-uomo, con il totale dei pezzi) e poi il report completo di ogni lavoro.
   - In modalità Azienda inserisci anche numeri di serie o posizioni.
   - Nell'elenco **Lavori**, ogni scheda mostra prima il **cliente** e il **numero d'ordine** (per intero, mai tagliati), poi tipo e modello, data di arrivo, ore e stato. Se manca uno dei due compare **Nessun cliente** o **Nessun numero d'ordine**. La data di arrivo è obbligatoria.
2. Scegli come misurare: **per fasi** (smontaggio, pulizia, ispezione…) o **solo tempo totale**.
3. Aggiungi le persone in **Amministrazione > Personale** (tecnici, capi reparto, manager). Di default solo i tecnici contano per le medie.
4. In **Lavoro**, ogni lavoro aperto mostra solo **le fasi in corso**: quella attuale, la successiva, quelle con persone e quelle rimaste in pausa. **Vedi tutte le N fasi** le mostra tutte, anche quelle finite. Il tempo si registra **per fase**:
   - **Entrata** in una fase: scegli le persone e l'ora (parte dall'ora attuale e si può spostare indietro se ci si è dimenticati). Sotto ogni campo di data e ora l'app mostra il giorno della settimana, per esempio **Venerdì · 11 dic 2026 · 14:00**, perché il selettore del telefono non lo fa. Chi era già in un'altra fase o lavoro ne esce automaticamente.
   - **Uscita** da una fase: è così che si **mette in pausa**. Si può entrare e uscire dalla stessa fase tutte le volte che serve; tutti i tempi si sommano. Una fase già lavorata senza nessuno appare **In pausa**.
   - **Tempi di una fase**: tocca la riga "N tempi · ore" sotto la fase (o **⋯ > Vedi e correggi i tempi**). Mostra ogni tempo con chi e quando, e puoi registrare l'**Uscita** all'ora in cui la persona è davvero uscita, **Modificare** inizio e fine, **Eliminare** un tempo avviato per errore (chiede conferma) o **Aggiungere un tempo**. Tutto resta nella cronologia delle modifiche del lavoro.
   - **Finisci fase** è un'azione a parte: fa uscire chi è ancora nella fase e propone di farli entrare nella fase successiva. Una fase finita si riapre se qualcuno vi registra l'entrata.
   - Il pulsante **⋯** di ogni fase permette **Salta fase** (risulta finita senza lavorarla e non conta nelle medie), **Annulla fine / Annulla salto** (riapre una fase finita o saltata per errore, con i suoi tempi) ed **Elimina fase** (se è stata aggiunta per errore; i suoi tempi restano sul lavoro senza fase). Tutto si può annullare per 10 minuti.
   - Più persone possono lavorare in fasi diverse dello stesso lavoro contemporaneamente.
   - **Foto** in ogni fase e foto generale del lavoro.
   - Ogni scheda mostra le ore-uomo finora rispetto alla **stima** dallo storico del suo modello: verde nella norma, ambra sopra la stima, rosso sopra il solito.
   - Chi è ancora registrato da un giorno precedente appare in ambra con **registrato da N giorni**, così non gonfia le ore senza che nessuno se ne accorga.
5. Altri pulsanti:
   - In alto, il menu **Persona** mostra dove si trova ciascuno, con **Entrata**, **Cambia** e **Uscita**.
   - **In attesa** (con motivo: ricambi, approvazione del cliente, fermo): il tempo di attesa si salva a parte. **Riprendi** la toglie.
   - **Termina lavoro**.
   - **Annulla azione:** corregge l'ultima azione, fino a 10 minuti dopo.
   - **Inserimento manuale:** tempo di giorni passati, con inizio e fine o solo la durata.
   - **Scansiona QR** (modalità Azienda): legge con la fotocamera l'etichetta QR di un pezzo e porta alla scheda del suo lavoro nella bacheca.
   - Se serve un backup, o il browser potrebbe cancellare i dati, la bacheca lo avvisa in alto con un pulsante per risolverlo.
6. Il tempo si calcola dagli orari salvati: continua a contare anche se chiudi l'app. Conta solo il tempo dentro l'orario di lavoro (**Impostazioni**, senza la pausa pranzo), anche se qualcuno resta registrato per giorni: per esempio, da lunedì 14:00 a mercoledì 9:00 sono 12 ore. I **festivi e le chiusure** (**Impostazioni > Orario di lavoro**) non contano come giorni lavorativi. L'app misura quanto dura ogni lavoro; non serve per le buste paga, quindi non avvisa se qualcuno non ha registrato l'uscita. Lo **straordinario** si aggiunge a mano in ogni fase (**⋯ > Aggiungi straordinario**): chi, quale giorno e quante ore. Il dettaglio del lavoro (Amministrazione) ha gli stessi pulsanti della bacheca: Entrata, Uscita, Termina e ⋯ per fase, In attesa, Termina lavoro e Annulla; lì puoi anche aggiungere o correggere sessioni. Lo stato del lavoro segue quei pulsanti; a mano si segna solo **Spedito** o si usa **Riapri lavoro**.
7. Se elimini un lavoro, anche i suoi tempi escono dal foglio ore, dalle medie e dai report.

## 4. Foglio ore e medie
- **Foglio ore:** ore per giorno, persona e lavoro, con straordinari e attese, come un marcatempo. Filtrabile per persona ed esportabile.
- **Salute officina:** ogni lavoro è un punto in base a quanto si discosta dalla media del suo modello, con una lista da tenere d'occhio (in ritardo, in attesa o molto sopra la media).
- **Medie:**
  - tempo per pezzo per tipo, modello e fase (media, mediana, minimo e massimo);
  - stima per un nuovo lavoro.
- Rilavorazioni e casi speciali vengono esclusi se li contrassegni.

## 5. Schede tecniche ed evidenze (modalità Azienda)
- Ogni pezzo ha una scheda con colonne **All'arrivo** e **All'uscita**. Inserisci tu tutti i valori; l'app non inventa specifiche né coppie.
- Usa **Copia impostazioni d'arrivo**. La coppia misurata non viene mai copiata, perché si misura di nuovo.
- Se un valore cambia tra arrivo e uscita, viene evidenziato e l'app chiede il motivo.
- Altre funzioni della scheda:
  - registro della marcatura laser;
  - foto con segni e un **commento** facoltativo su ogni foto. **Segna o scrivi sulla foto** (prima di confermarla, o dopo con **Segna sulla foto** aprendola) apre un piccolo editor: **Penna** (a mano libera), **Freccia**, **Cerchio**, **Riquadro** e **Testo** (tocca la foto dove va e scrivilo), in sei colori e tre spessori, con annulla, ripeti e cancella tutto. Con **Sposta** tocchi un segno per sceglierlo e lo trascini; scelto, se ne cambia colore o spessore, il pulsante rosso nell'angolo lo elimina e un testo si può modificare. Un segno non si può portare fuori dalla foto: trascinandolo si ferma al bordo. Mentre modifichi un testo, la foto resta ferma finché non salvi o annulli il testo. **Fotocamera** apre la fotocamera dentro l'app (così Android non chiude l'app mentre scatti); se non può, offre **Usa la fotocamera del telefono**. Se una foto non si è potuta scattare, la fotocamera resta aperta con **Riprova**; se annulli mentre scatta, non si salva nulla. La foto originale non viene toccata: i segni sono salvati sopra e disegnati nel PDF. Una foto appena scattata, o una o più scelte dalla galleria, vengono mostrate prima: **Conferma**, **Scatta di nuovo** (o **Scegline altre**) o **Annulla**, con un commento per ogni foto lì stesso; da una selezione della galleria si può togliere una foto prima di salvare. Si può aggiungere, modificare o eliminare dopo aprendo la foto, stampato sotto la foto nel PDF;
  - storico per numero di serie.

## 6. Gestione e rapporti
- **Checklist:** si definiscono in **Cataloghi > Checklist** per tipo, modello e fase. Si spuntano nel dettaglio del lavoro.
- **Misure di coppia:** nel dettaglio del lavoro ci sono due pulsanti: **Misura spindle** (macchina di prova) e **Misura teste** (chiave dinamometrica). Ognuno apre il suo modulo con i passi scritti sopra; **Fatto** lo chiude. Gli spindle hanno una riga per spindle: il suo **SN** (qualsiasi, non deve essere consecutivo), **Min, Mean, Max, Oscil e Dev** in N·m come li mostra la macchina di prova, e una nota. Sotto le tabelle vanno le **condizioni della prova** (facoltative) (programma, velocità, carico…). Dopo ogni riga l'app propone l'SN successivo (2706 → 2707); se il prossimo spindle non è consecutivo, scrivi il suo. Le righe salvate prima della versione 1.27 con un SN a parte lo conservano e lo mostrano come **SN controller**. Va bene il punto o la virgola decimale. Se Min supera Mean o Mean supera Max l'app avvisa (non blocca). Ogni riga si può **modificare** o **eliminare** e resta nello storico modifiche. La tabella esce nel PDF del lavoro e in un foglio Excel. **Importa da Excel:** con il modulo **Misura spindle** aperto, **Importa da Excel** legge un .xlsx o .csv con una riga per spindle (SN, Min, Mean, Max, Oscil, Dev e, facoltativi, OK e Nota) e mostra un'anteprima prima di aggiungere. **Modello Excel** scarica il file con le colonne pronte. I titoli possono essere in qualsiasi ordine e in italiano, spagnolo o inglese; le righe senza valori si saltano e gli SN già in tabella non si aggiungono di nuovo (a meno che non togli la spunta). Scrivi **NO** nella colonna OK per stampare la riga con una X rossa. Con **Misura teste** c'è una riga per testa o pezzo con il valore in **lb·ft**, e la sua **coppia di prova**: pulsanti **10, 16 e 25 lb·ft** (si cambiano in **Impostazioni > Coppie rapide per teste**) o qualsiasi altro valore scritto a mano. La stessa testa può avere più righe, una per coppia. La coppia scelta resta per la riga successiva. Un lavoro può **mescolare** teste, spindle e chuck: ogni pulsante aggiunge righe alla sua tabella, nell'app e nel PDF. Sopra la tabella degli spindle e nel PDF compaiono, come riferimento, i **limiti della macchina di prova** (schermata Heads parameters): **Torque limit 0.550 N·m** e **Torque dev limit 0.070 N·m**. Ogni riga (spindle o testa) ha **Corretto** spuntato e nel PDF compare una **spunta verde** nella colonna OK; se una lettura non va bene, togli la spunta e comparirà una **X rossa**. I limiti non segnalano nessuna riga. Si cambiano in **Impostazioni > Limiti della macchina di prova (spindle)**; lasciare vuoto un campo lo nasconde. Ogni riga conserva i limiti con cui è stata misurata, e sono anche nell'Excel. Se i limiti sono cambiati tra una riga e l'altra, la tabella e il PDF mostrano quelli di ogni riga in due colonne, invece di una riga sopra.
- **Condividere un lavoro:** nel dettaglio del lavoro, **Condividi lavoro** prepara un file **.rtjob** solo con quel lavoro (fasi, sessioni, attese, foto, schede, ricambi, checklist, firma e misure) e apre il menu per mandarlo via WhatsApp o e-mail; dove non si può condividere, viene scaricato. Sull'altro dispositivo, **Lavori > Importa lavoro** mostra cosa contiene e **Aggiungi lavoro** lo aggiunge come lavoro nuovo, senza toccare gli altri. Tipi, modelli, cliente, fasi e personale si cercano per nome e si creano solo se mancano; le persone nuove restano **inattive** (fuori dalla bacheca). Una sessione ancora aperta viene chiusa all'ora del file. Il file non ha password: condividilo solo con chi deve vederlo. Per passare **tutto** a un altro dispositivo continua a usare il **backup**.
- **Ricambi:** codice, quantità, se il magazzino l'ha consegnato corretto, cosa era sbagliato e quanto hai atteso.
- **Approvazione finale:** nome, data e firma con il dito sullo schermo.
- **Rapporto PDF del lavoro**, in qualsiasi fase, in inglese di default (spagnolo o italiano dalla pagina del rapporto), con il tuo logo (**Report > Intestazione dei rapporti**). Include tempi per fase e per persona, schede, foto per fase con il loro commento e firma. Nel **Registro tempi** ogni persona ha **la sua tabella** con il suo totale, e **una riga per giorno**: se qualcuno ha timbrato l'entrata lunedì alle 8:00 e l'uscita mercoledì alle 11:00 con una sola entrata e una sola uscita, escono tre righe (lunedì dalle 8:00 a fine turno, martedì turno completo, mercoledì da inizio turno alle 11:00). I giorni non lavorativi e i festivi non compaiono, e una sessione con straordinari si taglia a mezzanotte. Le sessioni salvate non cambiano. Le fasi saltate non compaiono, e foto e commenti si dispongono da soli senza uscire dalla pagina, qualunque sia il loro numero. **Scarica PDF** o **Condividi** (sul telefono apre il menu di condivisione: WhatsApp, e-mail…) dalla bacheca o dal dettaglio del lavoro. **Altre opzioni PDF**, nel dettaglio, permette un'altra lingua, togliere le foto e stampare le etichette QR.
- **Etichette QR** stampabili: scansionandole con il telefono si apre la scheda del pezzo; **Scansiona QR** nella bacheca porta al suo lavoro.
- **Excel:** **Report > Esporta in Excel** esporta lavori, fasi, sessioni, ricambi, schede e medie.
- **Eliminare un lavoro e cestino:** **Elimina**, nel dettaglio del lavoro, chiede il PIN. Il lavoro va in **Lavori > Cestino** con le sue sessioni: esce dalla bacheca, dal foglio ore, dai report e dalle medie. Dal cestino, **Ripristina** lo riporta con fasi, pezzi, foto e le sessioni eliminate con esso (chi era timbrato resta in uscita all'ora dell'eliminazione). **Elimina per sempre** e **Svuota cestino** chiedono il PIN e non si possono annullare; solo un backup precedente lo recupera.
- **Cronologia delle modifiche** nel dettaglio di ogni lavoro.
- **Sezioni richiudibili**: nel dettaglio del lavoro, **Fasi**, **Sessioni** e **Cronologia delle modifiche** partono chiuse; tocca il titolo per aprirle o chiuderle. Da chiuse mostrano un riepilogo (fasi finite e fase attuale, o il numero di sessioni e di attese), e **Aggiungi sessione** funziona senza aprire la sezione. L'app ricorda su questo dispositivo quali hai lasciato aperte.

## 7. Sicurezza e backup
- Il PIN viene chiesto all'apertura e dopo un periodo di inattività. Si cambia in **Impostazioni > PIN e blocco**.
- Anche eliminare un lavoro, ed eliminarlo per sempre dal cestino, chiede il PIN.
- **Backup:** **Impostazioni > Backup > Crea backup**. È un file cifrato con password; conservalo fuori dal dispositivo. Per passare i dati a un altro dispositivo, importalo lì.
- **Modalità presentazione:** sola lettura, per mostrare l'app senza rischio di modifiche. Per uscire chiede il PIN.
- **Modalità Personale / Azienda:** la modalità Personale nasconde i dati aziendali (clienti, ordini, schede).

Guida di installazione e risoluzione dei problemi (in spagnolo): [INSTALL.md](INSTALL.md).
