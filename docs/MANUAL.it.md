# Breve manuale d'uso: Rotempo

Rotempo registra tempi e avanzamento della ricostruzione di teste, mandrini (spindle) e autocentranti (chuck). Funziona senza internet e salva tutto **solo sul tuo dispositivo**.

## 1. Primo utilizzo
1. Scegli la lingua (español, English, italiano). Puoi cambiarla in qualsiasi momento in alto a destra.
2. Crea un PIN da 4 a 8 cifre.
3. Leggi l'avviso: cancellando i dati del browser si perdono le informazioni. **Fai dei backup.**
4. Per esplorare, vai in **Impostazioni > Carica dati demo**. I dati sono fittizi: Cliente A, Modelo Demo 1, Serie DEMO-001.
5. Per provare **Scarica PDF** e **Condividi** senza toccare i tuoi dati: **Impostazioni > PDF di esempio > Vedi 5 esempi**. Sono cinque lavori fittizi tenuti a parte.

## 2. Due viste
- **Lavoro:** la **bacheca presenze** del capo reparto, con pulsanti grandi per l'officina (anche con i guanti). Più lavori possono essere aperti insieme.
- **Amministrazione:**
  - **Cruscotto:** lavori aperti, ore della settimana, ritardi e tendenze.
  - **Lavori**, **Foglio ore**, **Medie**, **Salute officina**, **Personale**, **Cataloghi**, **Report** e **Impostazioni**.

## 3. Registrare un lavoro
1. **Nuovo lavoro:** tipo, modello, quantità, ordine di lavoro, cliente, data di arrivo e data di consegna (facoltativa).
   - In modalità Azienda inserisci anche numeri di serie o posizioni.
2. Scegli come misurare: **per fasi** (smontaggio, pulizia, ispezione…) o **solo tempo totale**.
3. Aggiungi le persone in **Amministrazione > Personale** (tecnici, capi reparto, manager). Di default solo i tecnici contano per le medie.
4. In **Lavoro**, ogni lavoro aperto mostra solo **le fasi in corso**: quella attuale, la successiva, quelle con persone e quelle rimaste in pausa. **Vedi tutte le N fasi** le mostra tutte, anche quelle finite. Il tempo si registra **per fase**:
   - **Entrata** in una fase: scegli le persone e l'ora (parte dall'ora attuale e si può spostare indietro se ci si è dimenticati). Chi era già in un'altra fase o lavoro ne esce automaticamente.
   - **Uscita** da una fase: è così che si **mette in pausa**. Si può entrare e uscire dalla stessa fase tutte le volte che serve; tutti i tempi si sommano. Una fase già lavorata senza nessuno appare **In pausa**.
   - **Tempi di una fase**: tocca la riga "N tempi · ore" sotto la fase (o **⋯ > Vedi e correggi i tempi**). Mostra ogni tempo con chi e quando, e puoi registrare l'**Uscita** all'ora in cui la persona è davvero uscita, **Modificare** inizio e fine, **Eliminare** un tempo avviato per errore (chiede conferma) o **Aggiungere un tempo**. Tutto resta nella cronologia delle modifiche del lavoro.
   - **Finisci fase** è un'azione a parte: fa uscire chi è ancora nella fase e propone di farli entrare nella fase successiva. Una fase finita si riapre se qualcuno vi registra l'entrata.
   - Il pulsante **⋯** di ogni fase permette **Salta fase** (risulta finita senza lavorarla e non conta nelle medie), **Annulla fine / Annulla salto** (riapre una fase finita o saltata per errore, con i suoi tempi) ed **Elimina fase** (se è stata aggiunta per errore; i suoi tempi restano sul lavoro senza fase). Tutto si può annullare per 10 minuti.
   - Più persone possono lavorare in fasi diverse dello stesso lavoro contemporaneamente.
   - **Foto** in ogni fase e foto generale del lavoro.
5. Altri pulsanti:
   - In alto, il menu **Persona** mostra dove si trova ciascuno, con **Entrata**, **Cambia** e **Uscita**.
   - **In attesa** (con motivo: ricambi, approvazione del cliente, fermo): il tempo di attesa si salva a parte. **Riprendi** la toglie.
   - **Termina lavoro**.
   - **Annulla azione:** corregge l'ultima azione, fino a 10 minuti dopo.
   - **Inserimento manuale:** tempo di giorni passati, con inizio e fine o solo la durata.
6. Il tempo si calcola dagli orari salvati: continua a contare anche se chiudi l'app. Conta solo il tempo dentro l'orario di lavoro (**Impostazioni**, senza la pausa pranzo), anche se qualcuno resta registrato per giorni: per esempio, da lunedì 14:00 a mercoledì 9:00 sono 12 ore. L'app misura quanto dura ogni lavoro; non serve per le buste paga, quindi non avvisa se qualcuno non ha registrato l'uscita. Lo **straordinario** si aggiunge a mano in ogni fase (**⋯ > Aggiungi straordinario**): chi, quale giorno e quante ore. Il dettaglio del lavoro (Amministrazione) ha gli stessi pulsanti della bacheca: Entrata, Uscita, Termina e ⋯ per fase, In attesa, Termina lavoro e Annulla; lì puoi anche aggiungere o correggere sessioni.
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
  - foto con frecce, cerchi e testo;
  - storico per numero di serie.

## 6. Gestione e rapporti
- **Checklist:** si definiscono in **Cataloghi > Checklist** per tipo, modello e fase. Si spuntano nella vista Lavoro e nel dettaglio del lavoro.
- **Ricambi:** codice, quantità, se il magazzino l'ha consegnato corretto, cosa era sbagliato e quanto hai atteso.
- **Approvazione finale:** nome, data e firma con il dito sullo schermo.
- **Rapporto PDF del lavoro**, in qualsiasi fase, in inglese di default (spagnolo o italiano dalla pagina del rapporto), con il tuo logo (**Report > Intestazione dei rapporti**). Include tempi per fase e per persona, schede, foto per fase e firma. **Scarica PDF** o **Condividi** (sul telefono apre il menu di condivisione: WhatsApp, e-mail…) dalla bacheca o dal dettaglio del lavoro.
- **Etichette QR** stampabili: scansionandole si apre la scheda del pezzo.
- **Excel:** **Report > Esporta in Excel** esporta lavori, fasi, sessioni, ricambi, schede e medie.
- **Cronologia globale delle modifiche** in Report.

## 7. Sicurezza e backup
- Il PIN viene chiesto all'apertura e dopo un periodo di inattività. Si cambia in **Impostazioni > PIN e blocco**.
- **Backup:** **Impostazioni > Backup > Crea backup**. È un file cifrato con password; conservalo fuori dal dispositivo. Per passare i dati a un altro dispositivo, importalo lì.
- **Modalità presentazione:** sola lettura, per mostrare l'app senza rischio di modifiche. Per uscire chiede il PIN.
- **Modalità Personale / Azienda:** la modalità Personale nasconde i dati aziendali (clienti, ordini, schede).

Guida di installazione e risoluzione dei problemi (in spagnolo): [INSTALL.md](INSTALL.md).
