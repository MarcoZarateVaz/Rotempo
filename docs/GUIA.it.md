# Guida passo passo di Rotempo

_Per chi apre l'app per la prima volta. Ogni passo ha un'animazione registrata dall'app vera con dati di prova._ · Guida per la versione 1.33.0

**Rotempo** misura quanto dura ogni ricostruzione di teste, spindle e autocentranti (chuck). Il capo reparto la usa su un telefono o tablet: registra l'**entrata** e l'**uscita** di ogni persona in ogni **fase** del lavoro (smontaggio, pulizia, ispezione…), scatta foto, annota le misure di coppia e genera un **PDF** del lavoro.

Funziona **senza internet** e salva tutto **solo su quel dispositivo**. Non ci sono account né cloud: per questo il **backup** (passo 16) è così importante.

> Come leggere questa guida: il **cerchio rosa** nelle animazioni indica dove toccare, e la striscia in basso dice cosa sta succedendo. Le animazioni si ripetono da sole.

**Lingua:** [Español](GUIA.es.md) · [English](GUIA.en.md) · **Italiano**

## Indice

0. [Prima di iniziare: installa l'app](#0-prima-di-iniziare-installa-lapp)
1. [Primo avvio: lingua e PIN](#1-primo-avvio-lingua-e-pin)
2. [Aggiungi le persone](#2-aggiungi-le-persone)
3. [Crea un lavoro](#3-crea-un-lavoro)
4. [Registra entrata](#4-registra-entrata)
5. [Registra uscita (pausa)](#5-registra-uscita-pausa)
6. [Vedi e correggi i tempi](#6-vedi-e-correggi-i-tempi)
7. [Finisci una fase](#7-finisci-una-fase)
8. [Metti un lavoro in attesa](#8-metti-un-lavoro-in-attesa)
9. [Scatta foto e segnale](#9-scatta-foto-e-segnale)
10. [Termina il lavoro](#10-termina-il-lavoro)
11. [Fai pratica con i dati demo](#11-fai-pratica-con-i-dati-demo)
12. [Misura spindle (macchina di prova)](#12-misura-spindle-macchina-di-prova)
13. [Misura teste (chiave dinamometrica)](#13-misura-teste-chiave-dinamometrica)
14. [Genera il PDF del lavoro](#14-genera-il-pdf-del-lavoro)
15. [Amministrazione: riepilogo e medie](#15-amministrazione-riepilogo-e-medie)
16. [Fai un backup (importante!)](#16-fai-un-backup-importante)
- [Domande frequenti](#domande-frequenti)
- [Parole che usa l'app](#parole-che-usa-lapp)

## 0. Prima di iniziare: installa l'app

1. Apri **https://marcozaratevaz.github.io/Rotempo/** in **Chrome** (Android o PC) o **Safari** (iPhone/iPad).
2. Android/PC: tocca **Installa app** quando l'app lo propone, o il menu ⋮ di Chrome > **Installa app**. iPhone: **Condividi** > **Aggiungi alla schermata Home**.
3. Apri Rotempo dalla nuova icona. Da lì funziona anche senza internet.

Installazione e risoluzione dei problemi: [INSTALL.md](INSTALL.md)

---

**Parte 1 · Le basi di ogni giorno**

## 1. Primo avvio: lingua e PIN

La prima volta che apri l'app ti chiede tre cose, e basta.

<img src="../public/guia/gifs/it/01-primer-uso.gif" alt="Primo avvio: lingua e PIN" width="320">

1. Scegli la **lingua** (español, English o italiano) e tocca **Avanti**.
2. Crea un **PIN** da 4 a 8 cifre. L'app lo chiede all'apertura e dopo un po' che non la usi.
3. Scrivi di nuovo lo stesso PIN per confermarlo.
4. Leggi l'avviso su come proteggere i dati e tocca **Inizia**.

> **Consiglio:** Annota il PIN in un posto sicuro. Se lo dimentichi, i dati si recuperano solo da un backup.

## 2. Aggiungi le persone

Prima di registrare i tempi, l'app deve sapere chi lavora.

<img src="../public/guia/gifs/it/02-personal.gif" alt="Aggiungi le persone" width="320">

1. Nella bacheca, scrivi il **nome** della prima persona e tocca **Aggiungi persona**.
2. Per aggiungere gli altri, tocca **Gestisci personale**.
3. Scrivi ogni nome, scegli il **ruolo** (Tecnico, Capo reparto o Manager) e tocca **Aggiungi persona**.
4. Torna alla bacheca con il tasto della **chiave inglese** (in alto). Ora puoi scegliere ogni persona.

> **Consiglio:** Solo i tecnici contano per le medie, a meno che tu attivi **Conta nelle medie** su altre persone.

## 3. Crea un lavoro

Un lavoro è ciò che arriva in officina: un ordine con uno o più pezzi.

<img src="../public/guia/gifs/it/03-nuevo-trabajo.gif" alt="Crea un lavoro" width="320">

1. Nella bacheca, tocca **Nuovo lavoro**.
2. Scrivi il **numero d'ordine** e il **cliente** (se è nuovo, in **Nuovo cliente**).
3. Scegli il **tipo** (Testa, Spindle o Autocentrante) e il **modello**, o scrivine uno in **Nuovo modello**.
4. Indica la **quantità** con **+** e **−**.
5. Lascia **Per fasi** per misurare ogni passo separatamente.
6. Tocca **Salva**. Il lavoro appare nella bacheca.

> **Consiglio:** La volta dopo cliente e modello sono già nella lista. Nel dettaglio di un lavoro, **Duplica** ne crea uno uguale. Pezzi di modelli diversi nello stesso ordine (per esempio 13 spindle e 13 teste)? Crea un lavoro per modello con lo stesso numero d'ordine; **PDF di tutto l'ordine** li stampa insieme.

## 4. Registra entrata

Così una fase inizia a contare il tempo.

<img src="../public/guia/gifs/it/04-entrada.gif" alt="Registra entrata" width="320">

1. Ogni lavoro mostra le sue fasi. Tocca **Entrata** nella fase in cui lavoreranno.
2. Scegli le persone che entrano (anche più di una).
3. L'**ora** è già compilata. Se qualcuno ha dimenticato di timbrare, mettila all'ora vera.
4. Tocca **Entrata**. La fase diventa verde e il tempo inizia a contare.

> **Consiglio:** Se qualcuno era già in un'altra fase o lavoro, l'app registra lì la sua uscita da sola. Il tempo continua anche se chiudi l'app.

## 5. Registra uscita (pausa)

Per il pranzo, un altro compito o la fine della giornata.

<img src="../public/guia/gifs/it/05-salida.gif" alt="Registra uscita (pausa)" width="320">

1. Tocca **Uscita** nella fase.
2. Controlla chi esce e l'ora, poi tocca **Uscita**.
3. La fase resta **In pausa**. Per continuare tocca di nuovo **Entrata**: i tempi si sommano.

> **Consiglio:** Per far uscire una sola persona, sceglila in alto in **Personale** e tocca **Uscita**. Conta solo il tempo dentro l'orario di lavoro (Impostazioni > Orario di lavoro), senza il pranzo.

## 6. Vedi e correggi i tempi

Qualcuno ha timbrato tardi o ha dimenticato di uscire? Si corregge in pochi secondi.

<img src="../public/guia/gifs/it/06-corregir-tiempos.gif" alt="Vedi e correggi i tempi" width="320">

1. Sotto la fase c'è scritto quanti tempi ha ("2 sessioni · 4 h 20 min"). Toccalo.
2. Vedi ogni tempo: chi, da che ora e fino a che ora.
3. Tocca **Modifica**, correggi l'ora e tocca **Salva**.
4. Fatto: la modifica resta nella cronologia del lavoro.

> **Consiglio:** Se hai sbagliato tasto, **Annulla azione** (in alto nella bacheca) annulla l'ultima azione fino a 10 minuti dopo. **Elimina** toglie un tempo iniziato per errore.

## 7. Finisci una fase

Quando un passo è pronto, si finisce e si passa al successivo.

<img src="../public/guia/gifs/it/07-terminar-etapa.gif" alt="Finisci una fase" width="320">

1. Tocca **Finisci** nella fase.
2. L'app propone di passare le stesse persone alla **fase successiva**. Controlla e tocca **Entrata** (o **Annulla** per lasciarle libere).
3. Il lavoro avanza: "Fase 2 di 8".
4. Le fasi finite si nascondono. **Vedi tutte le fasi** le mostra con la loro ✓.

> **Consiglio:** Il tasto **⋯** di ogni fase permette di **Saltare** una fase che non serve, riaprirne una finita per errore o aggiungere **straordinari**.

## 8. Metti un lavoro in attesa

Se il lavoro si ferma per motivi esterni all'officina, quel tempo si separa.

<img src="../public/guia/gifs/it/08-espera.gif" alt="Metti un lavoro in attesa" width="320">

1. Tocca **In attesa** in fondo alla scheda del lavoro.
2. Scegli il motivo: **Ricambi mancanti**, **Ricambio errato**, **Urgenza** o **Altro**.
3. Il lavoro è in attesa: le persone escono e l'attesa si conta a parte, non come lavoro.
4. Quando si può continuare, tocca **Riprendi**.

> **Consiglio:** I motivi si cambiano in Amministrazione > Cataloghi > Motivi di pausa.

## 9. Scatta foto e segnale

Prova di come è arrivato il pezzo e di cosa si è trovato. Escono nel PDF.

<img src="../public/guia/gifs/it/09-foto.gif" alt="Scatta foto e segnale" width="320">

1. Tocca la **fotocamera** della fase (o quella in alto nella scheda per una foto generale), poi **Fotocamera**.
2. La fotocamera si apre **dentro l'app**. Inquadra e tocca **Scatta foto**.
3. Prima di salvare, tocca **Segna o scrivi sulla foto**.
4. Scegli **Cerchio** (o Freccia, Riquadro, Penna) e un **colore**, e trascina il dito su ciò che vuoi indicare.
5. Con **Testo** tocchi la foto e scrivi. Tocca **Salva**.
6. Scrivi un **commento** se vuoi e tocca **Conferma**.

> **Consiglio:** La foto originale non si tocca: i segni stanno sopra e si possono spostare o cancellare dopo con **Sposta**. Se la fotocamera non si apre, l'app propone **Usa la fotocamera del telefono**.

## 10. Termina il lavoro

Quando tutti i pezzi sono pronti.

<img src="../public/guia/gifs/it/10-terminar-trabajo.gif" alt="Termina il lavoro" width="320">

1. Tocca **Termina lavoro** in fondo alla scheda.
2. Conferma toccando **Termina lavoro**.
3. Il lavoro esce dalla bacheca e resta in **Amministrazione > Lavori**, dove conta per le medie.

> **Consiglio:** Dal dettaglio del lavoro puoi **Riapri lavoro** se mancava qualcosa, o **Segna come consegnato al magazzino** quando lo consegni al magazzino.

---

**Parte 2 · Misure, rapporti e backup**

## 11. Fai pratica con i dati demo

Per imparare senza paura, l'app ha lavori e persone inventati.

<img src="../public/guia/gifs/it/11-datos-de-prueba.gif" alt="Fai pratica con i dati demo" width="320">

1. Vai in **Amministrazione** (tasto del manometro, in alto) > **Impostazioni**.
2. Scorri fino a **Carica dati demo**.
3. Scrivi **DEMO** per confermare e tocca **Carica dati demo**.
4. L'app si riavvia: scrivi il tuo PIN. Ora hai dati per fare pratica.

> **Consiglio:** ⚠️ Caricare i dati demo **cancella i tuoi dati**. Usalo solo per imparare, prima di usare l'app sul serio (o dopo un backup). Per provare il PDF senza cancellare nulla: Impostazioni > PDF di esempio > **Vedi 5 esempi**.

## 12. Misura spindle (macchina di prova)

Si copiano i valori che mostra la macchina di prova, una riga per spindle.

<img src="../public/guia/gifs/it/12-medir-spindles.gif" alt="Misura spindle (macchina di prova)" width="320">

1. Tocca il **nome del lavoro** nella bacheca: si apre il dettaglio.
2. Scorri fino a **Misure di coppia** e tocca **Misura spindle**.
3. Scrivi l'**SN** dello spindle (il numero inciso).
4. Copia **Min, Mean, Max, Oscil e Dev** come li mostra la macchina (punto o virgola decimale).
5. **Corretto** è spuntato: esce con una **spunta verde** nel PDF. Tocca **Aggiungi riga**.
6. L'app propone l'SN seguente. Scrivi i valori e aggiungi un'altra riga.
7. Tocca **Fatto**.

> **Consiglio:** Se una lettura non va bene, togli la spunta a **Corretto** e uscirà una **X rossa**. Sopra la tabella ci sono, come riferimento, i limiti della macchina (Torque limit 0.550 e Dev limit 0.070 N·m). Molti spindle? **Importa da Excel** li aggiunge tutti insieme; **Modello Excel** scarica il file con le colonne pronte.

## 13. Misura teste (chiave dinamometrica)

Un valore in lb·ft per ogni coppia di prova.

<img src="../public/guia/gifs/it/13-medir-cabezales.gif" alt="Misura teste (chiave dinamometrica)" width="320">

1. In **Misure di coppia**, tocca **Misura teste**.
2. Scrivi la **testa** o il pezzo.
3. Tocca la **coppia di prova**: **10, 16 o 25 lb·ft**, o scrivine un'altra.
4. Scrivi il valore della chiave e tocca **Aggiungi riga**.
5. Una testa può avere più righe, una per coppia.
6. Tocca **Fatto**. Spindle e teste restano in tabelle separate, anche nel PDF.

> **Consiglio:** I tasti rapidi 10/16/25 si cambiano in Impostazioni > Coppie rapide per teste.

## 14. Genera il PDF del lavoro

Il rapporto per il cliente: tempi, foto, misure e firma.

<img src="../public/guia/gifs/it/14-pdf.gif" alt="Genera il PDF del lavoro" width="320">

1. Nel dettaglio del lavoro tocca **Scarica PDF** (in inglese), o **Altre opzioni PDF** per scegliere la lingua.
2. Scegli la **lingua del rapporto** e tocca **Scarica PDF**. **Condividi** lo invia via WhatsApp o email.
3. Il PDF si crea sul telefono, senza internet, e va in Download.

> **Consiglio:** Il PDF si scarica anche dalla bacheca (icona di download sulla scheda). Per logo e nome dell'officina: Amministrazione > Report > Intestazione dei rapporti.

## 15. Amministrazione: riepilogo e medie

La vista per controllare, non per timbrare.

<img src="../public/guia/gifs/it/15-administracion.gif" alt="Amministrazione: riepilogo e medie" width="320">

1. Tocca il tasto del **manometro** (in alto). **Cruscotto**: chi lavora, ore della settimana e lavori in ritardo.
2. **Lavori**: tutti i lavori, aperti e finiti, con ricerca. Qui c'è il **Cestino**.
3. **Foglio ore**: ore per persona e per giorno, come un marcatempo.
4. **Medie**: quanto dura ogni modello e fase, e una stima per i nuovi lavori.

> **Consiglio:** Ci sono anche **Salute officina**, **Personale**, **Cataloghi** (fasi, modelli, checklist), **Report** (Excel) e **Impostazioni**. Per timbrare di nuovo, tocca la **chiave inglese**.

## 16. Fai un backup (importante!)

I tuoi dati sono solo su questo telefono. Se si perde o si cancellano i dati del browser, il backup è l'unico modo per recuperarli.

<img src="../public/guia/gifs/it/16-respaldo.gif" alt="Fai un backup (importante!)" width="320">

1. Vai in **Amministrazione > Impostazioni > Backup** e tocca **Crea backup**.
2. Scrivi una **password** due volte. Senza di essa il backup non si apre: non dimenticarla.
3. Tocca **Crea backup**: si scarica un file cifrato (.rtbk).
4. Conserva il file **fuori dal telefono**: la tua email, una chiavetta USB o il PC.

> **Consiglio:** Fanne uno ogni settimana (l'app te lo ricorda). Per passare i dati a un altro telefono, su quello nuovo tocca **Importa backup**.

---

## Domande frequenti

**Ho dimenticato di timbrare in tempo.**  
Quando tocchi **Entrata**, cambia l'**ora** con quella vera. Se è già passato, usa **Vedi e correggi i tempi** (passo 6) o **Inserimento manuale** nella bacheca per i giorni passati.

**Conta le ore di notte se qualcuno resta timbrato?**  
No. Conta solo il tempo dentro l'orario di lavoro, senza pranzo né festivi (Impostazioni > Orario di lavoro). Gli straordinari si aggiungono a mano: tasto **⋯** della fase > **Aggiungi straordinario**.

**Ho toccato un tasto per errore.**  
**Annulla azione**, in alto nella bacheca, annulla l'ultima azione per 10 minuti.

**Ho dimenticato il PIN.**  
Non si può recuperare. L'unica via è cancellare tutto e ripristinare un **backup**. Per questo conviene annotarlo e fare backup.

**Come passo i dati a un altro telefono?**  
Sul vecchio: **Crea backup**. Copia il file sul nuovo, installa l'app e nella prima schermata tocca **Ripristina da un backup**.

**A cosa serve la modalità Azienda?**  
In Impostazioni > Dati, la **modalità Azienda** aggiunge numeri di serie, schede tecniche per pezzo, ricambi, firma di approvazione ed etichette QR. La modalità Personale li nasconde per un'app più semplice.

**Posso esportare tutto in Excel?**  
Sì: Amministrazione > Report > **Esporta in Excel**.

**Come passo un solo lavoro a un collega?**  
Nel dettaglio del lavoro tocca **Condividi lavoro** e mandalo via WhatsApp o e-mail. Il collega, in **Lavori > Importa lavoro**, sceglie il file e tocca **Aggiungi lavoro**: gli compare come lavoro nuovo, con fasi, sessioni, foto e misure.

## Parole che usa l'app

- **Bacheca timbrature:** La schermata principale (tasto chiave inglese), dove si registrano entrate e uscite.
- **Fase:** Ogni passo del lavoro: smontaggio, pulizia, ispezione, montaggio, prova…
- **Entrata / Uscita:** Quando una persona inizia o smette di lavorare in una fase.
- **Ore-uomo:** La somma del tempo di ogni persona. Due persone per 1 ora = 2 ore-uomo.
- **In attesa:** Tempo fermo per cause esterne all'officina (ricambi, approvazione). Non conta come lavoro.
- **Backup:** Un file cifrato con tutti i tuoi dati, per non perderli.

Manuale completo (tutte le funzioni): [MANUAL.it.md](MANUAL.it.md) · Installazione e risoluzione dei problemi: [INSTALL.md](INSTALL.md)
