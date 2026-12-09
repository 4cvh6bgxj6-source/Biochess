import type { AcademyLesson } from './academy-types';

export const ACADEMY_LEVEL_4_LESSONS: AcademyLesson[] = [
  {
    id: 'l4-01-calcolo-profondo',
    levelId: 'esperto',
    order: 1,
    title: 'Calcolo profondo',
    objective: 'Calcolare varianti forzanti di 3 o più mosse fino al matto o alla conquista decisiva, senza fermarsi alla prima idea.',
    keyTakeaway: 'Nel calcolo profondo verifica ogni risposta forzata fino alla posizione quieta o al matto: una singola casa di fuga o difesa nascosta può ribaltare l’ordine delle mosse.',
    themeTag: 'Calcolo profondo',
    steps: [
      {
        id: 'l4-01-s1',
        kind: 'concept',
        title: 'Sacrificio di Torre con matto forzato in 3 mosse',
        explanation:
          'Il tuo pedone in f6 toglie la casa g7 al Re nero, mentre f7 e la Torre in f8 bloccano la fuga a sinistra. Per aprire la colonna h senza dare tempo al Nero di difendersi devi visualizzare tutta la sequenza forzante di tre mosse prima di muovere.',
        commentedSequence:
          '1. Th8+! Rxh8 (forzata) 2. Dh3+ Rg8 (unica legale) 3. Dh7# protetta dal Cavallo in g5 mentre il pedone f6 toglie g7!',
        commonMistake:
          'Giocare subito 1. Dh3? senza il sacrificio di Torre prima: dai al Nero il tempo di difendere h7 con ...Tf8-e8 o ...Dxg5.',
        prompt: 'Visualizza tutta la rete di matto in 3 mosse ed esegui la sequenza forzante che apre la colonna h sul Re nero.',
        fen: '3q1rk1/5p2/5Pp1/6N1/8/5Q1R/5PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'h3', to: 'h8', reply: { from: 'g8', to: 'h8' } },
          { from: 'f3', to: 'h3', reply: { from: 'h8', to: 'g8' } },
          { from: 'h3', to: 'h7' },
        ],
        arrows: [
          { from: 'h3', to: 'h8', color: 'green' },
          { from: 'f3', to: 'h3', color: 'orange' },
        ],
        highlights: [{ square: 'f6', color: 'green' }],
        hintText: 'Sacrifica prima la Torre nell’angolo con 1. Th8+! Rxh8, poi entra con la Regina in h3+ e chiudi in h7#.',
        hintArrow: { from: 'h3', to: 'h8', color: 'green' },
        solutionExplanation:
          '1. Th8+! Rxh8 2. Dh3+ Rg8 3. Dh7# è un matto forzato in 3 mosse reso possibile dal Cavallo in g5 e dal pedone cuneo in f6.',
        successFeedback: 'Calcolo impeccabile in 3 mosse forzate!',
        wrongFeedback: 'Calcola la sequenza di scacchi forzanti che attira il Re nell’angolo per liberare la colonna h alla Regina.',
        specificWrongFeedback: {
          'f3-g4': '1. Dg4?? è troppo lenta perché non è scacco: il Nero si salva subito con 1...Dg5 o 1...Te8!',
        },
      },
      {
        id: 'l4-01-s2',
        kind: 'practice',
        title: 'Doppia deviazione sull’ottava traversa',
        explanation:
          'In posizioni tattiche serrate i difensori dell’ottava traversa sembrano reggere, finché una sequenza precisa di catture e sacrifici forzanti non li sovraccarica uno dopo l’altro. Invertire anche di una mossa l’ordine può trasformare una vittoria in una sconfitta!',
        commentedSequence:
          '1. Txc8! Dxc8 (forzata per non perdere la Torre) 2. De8+! Dxe8 (unica) 3. Txe8# scacco matto sull’ottava traversa!',
        commonMistake:
          'Iniziare con 1. De8+?? pensando di avere comunque lo sfondamento su e8: inverti i difensori e perdi materiale.',
        prompt: 'Calcola l’ordine esatto delle catture forzanti per abbattere entrambi i difensori dell’ottava traversa e dare matto in 3 mosse.',
        fen: '2r2qk1/5ppp/8/8/8/4Q3/5PPP/2R1R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'c1', to: 'c8', reply: { from: 'f8', to: 'c8' } },
          { from: 'e3', to: 'e8', reply: { from: 'c8', to: 'e8' } },
          { from: 'e1', to: 'e8' },
        ],
        highlights: [
          { square: 'c8', color: 'red' },
          { square: 'e8', color: 'orange' },
        ],
        hintText: 'Elimina prima la Torre in c8 con 1. Txc8!, attira la Regina in e8 con 2. De8+! e poi chiudi con 3. Txe8#.',
        hintArrow: { from: 'c1', to: 'c8', color: 'green' },
        solutionExplanation:
          '1. Txc8! Dxc8 elimina la Torre difensore di e8 e lascia sola la Regina, che cade dopo 2. De8+! Dxe8 3. Txe8#.',
        successFeedback: 'Esatto! Con 1. Txc8! 2. De8+! 3. Txe8# hai eliminato in sequenza entrambi i difensori di e8.',
        wrongFeedback: 'Verifica l’ordine preciso delle catture sull’ottava traversa: ogni scambio deve lasciare l’altro pezzo senza via d’uscita.',
        specificWrongFeedback: {
          'e3-e8': 'Se giochi subito 1. De8+, dopo 1...Txe8 2. Txe8+ Dxe8 3. Txc8 Dxc8 perdi una Torre netta!',
        },
      },
      {
        id: 'l4-01-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Geometria del matto in 3',
        explanation:
          'Anche se la tua Regina in d3 è sulla stessa colonna della Torre nera in d8, la coordinazione tra Cavallo, Regina e Torre crea una variante di matto forzato in 3 mosse se scegli l’ordine esatto tra scacco preparatorio e sacrificio.',
        commentedSequence:
          '1. Ce7+! Rh8 (unica casa legale!) 2. Dxh7+! Rxh7 3. Th3# — in e7 il Cavallo toglie sia g8 che g6!',
        commonMistake:
          'Sacrificare subito 1. Dxh7+?? senza aver prima piazzato il Cavallo in e7: il Re nero fugge in h8 dopo lo scacco di Torre.',
        prompt: 'Esercizio finale: calcola l’intera variante forzante in 3 mosse fino al matto senza sbagliare l’ordine dei colpi.',
        fen: '3r1rk1/pp3ppp/8/3N4/8/3QR3/PP3PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd5', to: 'e7', reply: { from: 'g8', to: 'h8' } },
          { from: 'd3', to: 'h7', reply: { from: 'h8', to: 'h7' } },
          { from: 'e3', to: 'h3' },
        ],
        highlights: [
          { square: 'e7', color: 'blue' },
          { square: 'h7', color: 'red' },
        ],
        hintText: '1. Ce7+! Rh8 (unica legale) 2. Dxh7+! Rxh7 3. Th3# con il Cavallo che chiude g8 e g6!',
        hintArrow: { from: 'd5', to: 'e7', color: 'green' },
        solutionExplanation:
          '1. Ce7+ Rh8 2. Dxh7+! Rxh7 3. Th3# forza il Re nell’angolo e poi sfrutta lo schema del Matto di Anastasia.',
        successFeedback: 'Visione magistrale! Ce7+, Dxh7+ e Th3# chiudono ogni fuga al Re nero.',
        wrongFeedback: 'Inizia posizionando il Cavallo con scacco per togliere la fuga al Re, poi apri la colonna h con il sacrificio.',
        specificWrongFeedback: {
          'd3-h7': '1. Dxh7+? subito fallisce! Dopo 1...Rxh7 2. Th3+ Rg8 3. Ce7+ il Re nero scappa tranquillamente in h8!',
        },
      },
    ],
  },
  {
    id: 'l4-02-posizioni-complesse',
    levelId: 'esperto',
    order: 2,
    title: 'Analisi di posizioni complesse',
    objective: 'Bilanciare fattori statici (struttura pedonale) e dinamici (spazio, attività e sicurezza del Re) nelle posizioni ricche di tensione.',
    keyTakeaway: 'In posizioni complesse non liquidare la tensione senza motivo: valuta quale pezzo migliora, quale spinta guadagna spazio e dove crei bersagli duraturi.',
    themeTag: 'Valutazione complessa',
    steps: [
      {
        id: 'l4-02-s1',
        kind: 'concept',
        title: 'Sfruttare la tensione centrale per l’attacco',
        explanation:
          'Entrambi gli schieramenti hanno completato lo sviluppo nel centro. Liquidare subito in c5 o d5 libererebbe i pezzi neri; invece, avanzando il pedone centrale al momento giusto guadagni spazio vitale, scacci il principale difensore dell’arrocco (Cf6) e apri la diagonale b1-h7.',
        commentedSequence:
          '1. e5! guadagna spazio e costringe il Cavallo in f6 a ritirarsi (es. 1...Cd7), lasciando l’ala di Re scoperta per futuri sacrifici su h7.',
        commonMistake:
          'Liquidare la tensione centrale prendendo in c5 o d5 e regalando così gioco facile e sviluppo gratuito ai pezzi neri.',
        prompt: 'Mantieni la tensione senza cambiare: trova la spinta centrale che guadagna spazio, respinge Cf6 e accende l’attacco sull’ala di Re.',
        fen: 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3PP3/2PB1N2/PP3PPP/RNBQR1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e4', to: 'e5' }],
        arrows: [
          { from: 'e4', to: 'e5', color: 'green' },
          { from: 'd3', to: 'h7', color: 'orange' },
        ],
        highlights: [{ square: 'f6', color: 'red' }],
        hintText: 'Avanza il pedone centrale in e5 per respingere il Cavallo in f6 lontano dall’arrocco.',
        hintArrow: { from: 'e4', to: 'e5', color: 'green' },
        solutionExplanation:
          '1. e5 fissa un forte vantaggio di spazio, caccia Cf6 dalla difesa di h7 e libera il gioco bianco sul fianco del Re.',
        successFeedback: 'Ottima valutazione! 1. e5 fissa il centro e prepara l’attacco sull’ala di Re.',
        wrongFeedback: 'Evita i cambi prematuri al centro: cerca la spinta che guadagna spazio e caccia il Cavallo da f6.',
        specificWrongFeedback: {
          'd4-c5': 'Catturare in c5 cede la tensione centrale e attiva subito l’Alfiere nero in e7.',
          'e4-d5': 'Cambiare in d5 regala al Nero una casa comoda in e5 e semplifica la sua difesa.',
        },
      },
      {
        id: 'l4-02-s2',
        kind: 'practice',
        title: 'Valanga di pedoni su arrocchi eterogenei',
        explanation:
          'Nell’Attacco Inglese contro la Siciliana il Bianco ha arroccato lungo (Rc1) e deve aprire linee sull’arrocco nero prima che il contrattacco nero sull’ala di Donna (...b5-b4) prenda velocità. Scegli la spinta più energica e coordina l’avanzata in due tempi!',
        commentedSequence:
          '1. g4! (sostenuta da f3 e Ae3) non si ferma: dopo il controgioco 1...b5, prosegui subito con 2. g5! cacciando Cf6 e aprendo la colonna g/h.',
        commonMistake:
          'Difendersi passivamente sull’ala di Donna con a3 o Rb1 invece di accelerare il proprio attacco sul Re nero.',
        prompt: 'Su arrocchi opposti il tempo è tutto: avvia in due mosse la rottura decisiva contro il Re nero prima che ...b5-b4 sfondi.',
        fen: '2rq1rk1/1p2bppp/p2pbn2/4p3/4P3/1NN1BP2/PPPQ2PP/2KR3R w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'g2', to: 'g4', reply: { from: 'b7', to: 'b5' } },
          { from: 'g4', to: 'g5' },
        ],
        highlights: [
          { square: 'f6', color: 'red' },
          { square: 'g8', color: 'orange' },
        ],
        hintText: 'Inizia con 1. g4! (protetto da f3/Ae3) e dopo 1...b5 spingi subito 2. g5 per respingere Cf6!',
        hintArrow: { from: 'g2', to: 'g4', color: 'green' },
        solutionExplanation:
          '1. g4! e 2. g5 attacca immediatamente Cf6, costringe il Nero sulla difensiva e prepara h4-h5 per aprire la colonna h.',
        successFeedback: 'Giusto! Con g4 e g5 prendi il tempo decisivo sull’ala di Re.',
        wrongFeedback: 'Lancia subito i pedoni sul lato del Re nero per minacciare il Cavallo difensore in f6.',
        specificWrongFeedback: {
          'a2-a3': '1. a3? è passiva e regala al Nero un tempo prezioso per attaccare sulla colonna c.',
        },
      },
      {
        id: 'l4-02-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Conquistare il cardine d5',
        explanation:
          'In molte strutture siciliane la casa d5 è il cardine strategico della partita. Per trasformare il potenziale dinamico in dominio statico permanente, devi prima aumentare la pressione sul difensore in f6, eliminarlo e solo allora piantare il Cavallo in d5.',
        commentedSequence:
          '1. Ag5! inchioda/attacca Cf6; dopo lo sviluppo difensivo 1...Ae6, 2. Axf6! Axf6 permette 3. Cd5 controllando per sempre le case chiare.',
        commonMistake:
          'Saltare subito in d5 prima di avere tolto Cf6: il Nero cambia ...Cxd5 exd5 chiudendo la colonna e risolvendo i suoi problemi.',
        prompt: 'Esercizio finale: prepara la conquista dell’avamposto d5 pressionando Cf6 e, quando il Nero sviluppa in e6, completa la liquidazione dei difensori.',
        fen: '2rq1rk1/pp2bppp/3p1n2/4p3/4P3/2N1BP2/PPPQ2PP/2KR3R w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e3', to: 'g5', reply: { from: 'c8', to: 'c6' } },
          { from: 'g5', to: 'f6', reply: { from: 'e7', to: 'f6' } },
          { from: 'c3', to: 'd5' },
        ],
        highlights: [
          { square: 'f6', color: 'red' },
          { square: 'd5', color: 'green' },
        ],
        hintText: '1. Ag5! inchioda Cf6; dopo 1...Tc6 esegui 2. Axf6 Axf6 e piazza subito 3. Cd5!',
        hintArrow: { from: 'e3', to: 'g5', color: 'green' },
        solutionExplanation:
          '1. Ag5 Tc6 2. Axf6 Axf6 3. Cd5 elimina il difensore principale di d5 e installa un Cavallo inamovibile al centro.',
        successFeedback: 'Manovra strategica impeccabile! Hai trasformato la tensione in un dominio eterno su d5.',
        wrongFeedback: 'Prima metti sotto pressione il Cavallo in f6, poi rimuovilo e occupa l’avamposto centrale d5.',
        specificWrongFeedback: {
          'c3-d5': 'Prematuro! Dopo 1. Cd5 Cxd5 2. exd5 o 2. Dxd5 cedi il controllo dinamico di d5!',
        },
      },
    ],
  },
  {
    id: 'l4-03-preparazione-aperture',
    levelId: 'esperto',
    order: 3,
    title: 'Preparazione delle aperture',
    objective: 'Riconoscere idee critiche, trappole teoriche e confutazioni tattiche in apertura per non cadere in errori preparati.',
    keyTakeaway: 'Studiare le aperture non significa memorizzare mosse a vuoto, ma conoscere fino in fondo i motivi tattici che puniscono gli ordini di mosse imprecisi.',
    themeTag: 'Teoria e trappole',
    steps: [
      {
        id: 'l4-03-s1',
        kind: 'concept',
        title: 'La Trappola dell’Elefante nel Gambetto di Donna',
        explanation:
          'Il Bianco ha appena catturato il pedone in d5 con 6. Cxd5?? credendo che il tuo Cavallo in f6 sia inchiodato dall’Alfiere in g5 contro la Regina in d8. In realtà è una celebre trappola d’apertura in cui la pseudo-inchiodatura viene ribaltata con uno scacco decisivo!',
        commentedSequence:
          '6...Cxd5! 7. Axd8 Ab4+! 8. Dd2 Axd2+ 9. Rxd2 Rxd8 — la Regina torna subito indietro e il Nero resta con un pezzo leggero intero in più!',
        commonMistake:
          'Accettare passivamente l’inchiodatura ritirando o difendendo Cf6 invece di calcolare la replica 7...Ab4+.',
        prompt: 'Con il Nero, punisci l’avidità del Bianco eseguendo tutta la sequenza della Trappola dell’Elefante fino a guadagnare un pezzo netto.',
        fen: 'r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [
          { from: 'f6', to: 'd5', reply: { from: 'g5', to: 'd8' } },
          { from: 'f8', to: 'b4', reply: { from: 'd1', to: 'd2' } },
          { from: 'b4', to: 'd2' },
        ],
        arrows: [
          { from: 'f6', to: 'd5', color: 'green' },
          { from: 'f8', to: 'b4', color: 'orange' },
        ],
        hintText: '1...Cxd5! 2. Axd8 Ab4+! (unica copertura possibile è Dd2) 3...Axd2+ lasciando poi catturare d8 al Re!',
        hintArrow: { from: 'f6', to: 'd5', color: 'green' },
        solutionExplanation:
          '6...Cxd5! 7. Axd8 Ab4+ 8. Dd2 Axd2+ 9. Rxd2 Rxd8 recupera la Regina e lascia il Nero avanti di un Cavallo intero.',
        successFeedback: 'Perfetto! Hai applicato la Trappola dell’Elefante vincendo un pezzo netto in apertura.',
        wrongFeedback: 'Non temere la perdita temporanea della Regina: calcola cosa succede con lo scacco di Alfiere dopo 6...Cxd5 7. Axd8.',
      },
      {
        id: 'l4-03-s2',
        kind: 'practice',
        title: 'La Trappola dell’Arca di Noè nella Spagnola',
        explanation:
          'Nella Partita Spagnola il Bianco ha catturato imprudentemente in d4 con la Regina (8. Dxd4) confidando nella ritirata dell’Alfiere in b3. Esiste però una celebre sequenza teorica di 4 mosse che chiude la porta in faccia all’Alfiere bianco intrappolandolo!',
        commentedSequence:
          '8...c5! 9. Dd5 Ae6! (para sia Dxf7# sia Dxa8!) 10. Dc6+ Ad7 11. Dd5 c4! — ora b3 è tagliato fuori e cadrà per un pedone!',
        commonMistake:
          'Giocare subito 8...Ae6 senza 8...c5, oppure 9...c4?? prima di aver difeso f7 e a8 permettendo 10. Dxf7#.',
        prompt: 'Con il Nero, esegui l’intera sequenza teorica dell’Arca di Noè in 4 mosse per intrappolare l’Alfiere in b3.',
        fen: 'r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [
          { from: 'c7', to: 'c5', reply: { from: 'd4', to: 'd5' } },
          { from: 'c8', to: 'e6', reply: { from: 'd5', to: 'c6' } },
          { from: 'e6', to: 'd7', reply: { from: 'c6', to: 'd5' } },
          { from: 'c5', to: 'c4' },
        ],
        highlights: [
          { square: 'b3', color: 'red' },
          { square: 'f7', color: 'orange' },
        ],
        hintText: '8...c5! 9. Dd5 Ae6! (difende f7 e a8) 10. Dc6+ Ad7 11. Dd5 c4! chiudendo la gabbia ad Ab3!',
        hintArrow: { from: 'c7', to: 'c5', color: 'green' },
        solutionExplanation:
          '8...c5 9. Dd5 Ae6 10. Dc6+ Ad7 11. Dd5 c4 intrappola l’Alfiere bianco in b3 difeso da nessun’altra via di fuga.',
        successFeedback: 'Da manuale! Hai completato tutte e 4 le mosse dell’Arca di Noè intrappolando l’Alfiere.',
        wrongFeedback: 'Attacca la Regina centrale con il pedone c, poi copri contemporaneamente f7 e a8 prima di chiudere la trappola su b3.',
      },
      {
        id: 'l4-03-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Punire la falsa simmetria nella Petrov',
        explanation:
          'Dopo 1. e4 e5 2. Cf3 Cf6 3. Cxe5, il Nero ha giocato l’errore classico 3...Cxe4?? invece di 3...d6! Cxe4. Esiste una confutazione preparatoria precisa in due mosse che conquista subito la Regina.',
        commentedSequence:
          '4. De2! attacca Ce4 mentre allinea De2 con Re8; quando 4...Cf6 (se 4...De7 5. Dxe4 d6 6. d4 perde un pezzo) segue 5. Cc6+! scacco di scoperta sulla Regina d8!',
        commonMistake:
          'Giocare subito 4. Cc6? pensando sia scacco di scoperta: Ce4 schermerebbe ancora Re8 e il Nero giocherebbe 4...dxc6 o 4...De7!',
        prompt: 'Esercizio finale: trova l’unica mossa preparatoria in apertura che punisce la simmetria nera e poi sfrutta lo scacco di scoperta vincente!',
        fen: 'rnbqkb1r/pppp1ppp/8/4N3/4n3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 4',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd1', to: 'e2', reply: { from: 'e4', to: 'f6' } },
          { from: 'e5', to: 'c6' },
        ],
        highlights: [
          { square: 'e8', color: 'red' },
          { square: 'd8', color: 'orange' },
        ],
        hintText: 'Incolonna la Regina davanti al Re con 1. De2! e dopo la ritirata del Cavallo nero colpisci con 2. Cc6+!',
        hintArrow: { from: 'd1', to: 'e2', color: 'green' },
        solutionExplanation:
          '4. De2! fissa la colonna e; dopo 4...Cf6, 5. Cc6+! scopre lo scacco di De2 e cattura la Regina nera in d8.',
        successFeedback: 'Perfetto! 4. De2! e 5. Cc6+! è la confutazione teorica fondamentale della Petrov.',
        wrongFeedback: 'Incolonna prima un pezzo pesante sulla colonna e contro il Re nero per trasformare il Cavallo in e5 in una scoperta letale.',
        specificWrongFeedback: {
          'e5-c6': '1. Cc6?? subito NON è scacco perché il Cavallo nero in e4 scherma la colonna e! Il Nero vince con 1...dxc6 o 1...De7!',
        },
      },
    ],
  },
  {
    id: 'l4-04-repertorio-aperture',
    levelId: 'esperto',
    order: 4,
    title: 'Repertorio di aperture',
    objective: 'Costruire un repertorio coerente comprendendo piani tipici e rotture tematiche per Bianco e Nero.',
    keyTakeaway: 'Un buon repertorio collega mosse d’apertura, struttura pedonale e piani di mediogioco coerenti con il tuo stile di gioco.',
    themeTag: 'Repertorio',
    steps: [
      {
        id: 'l4-04-s1',
        kind: 'concept',
        title: 'Repertorio col Bianco: la Partita Catalana',
        explanation:
          'Nella Partita Catalana il Bianco fianchetta l’Alfiere in g2 per esercitare pressione a lungo raggio sulla grande diagonale chiara (h1-a8). Dopo 6. O-O, il Nero attacca c4 o resta solido: la mossa tematica di repertorio difende c4 in modo flessibile, controlla e4 e libera la prima traversa alle Torri.',
        commentedSequence:
          '7. Dc2! difende c4 (evitando di perdere tempi con Axc4), prepara e4 e coordina la batteria su c4/d3/b7.',
        commonMistake:
          'Giocare subito e4 senza difesa su c4, oppure spingere a4 lasciando indebolita b4 senza compenso.',
        prompt: 'Esegui la mossa tematica di repertorio della Catalana che difende c4, controlla e4 e coordina l’intera prima traversa.',
        fen: 'rnbq1rk1/ppp1bppp/4pn2/3p4/2PP4/5NP1/PP2PPBP/RNBQ1RK1 w - - 4 7',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd1', to: 'c2' }],
        arrows: [
          { from: 'd1', to: 'c2', color: 'green' },
          { from: 'g2', to: 'b7', color: 'blue' },
        ],
        hintText: 'Porta la Regina bianca in c2, la casa ideale nella Catalana per sostenere c4 ed e4.',
        hintArrow: { from: 'd1', to: 'c2', color: 'green' },
        solutionExplanation:
          '7. Dc2 è il cardine strategico della Catalana: difende c4, controlla e4 e apre la prima traversa per Ta1-d1.',
        successFeedback: 'Eccellente! Dc2 è la pietra angolare di molti repertori magistrali nella Catalana.',
        wrongFeedback: 'Scegli la casa naturale della Regina che difende il pedone c4 senza ostacolare Ag2 né Cc3/Cd2.',
      },
      {
        id: 'l4-04-s2',
        kind: 'practice',
        title: 'Repertorio col Nero contro 1. e4: la Siciliana Najdorf',
        explanation:
          'Contro 6. Ae2 nella Siciliana Najdorf, il Nero accetta consapevolmente la creazione di una casa debole in d5 pur di ottenere immediatamente spazio centrale, cacciare il Cavallo attivo da d4 e aprire la diagonale dell’Alfiere c8!',
        commentedSequence:
          '6...e5! costringe Cd4 a ritirarsi (7. Cb3 Ae7/Ae6), assicurando al Nero sviluppo rapido e controgioco centrale.',
        commonMistake:
          'Temere la debolezza di d5 e giocare passivamente 6...e6, finendo in una struttura Scheveningen più angusta contro Ae2/f4.',
        prompt: 'Con il Nero, gioca la spinta dinamica che definisce il repertorio della Siciliana Najdorf contro 6. Ae2!',
        fen: 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP1BPPP/R1BQK2R b KQkq - 1 6',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'e7', to: 'e5' }],
        highlights: [
          { square: 'd4', color: 'red' },
          { square: 'e5', color: 'green' },
        ],
        hintText: 'Avanza il pedone e di due passi in e5 per attaccare subito Cd4 e conquistare il centro.',
        hintArrow: { from: 'e7', to: 'e5', color: 'green' },
        solutionExplanation:
          '6...e5 guadagna subito un tempo su Cd4, apre Ac8 e lancia il piano dinamico della Najdorf (...Ae7, ...O-O, ...Ae6).',
        successFeedback: 'Bravissimo! 6...e5 è il cuore dinamico della Najdorf contro 6. Ae2.',
        wrongFeedback: 'Colpisci subito il Cavallo bianco centralizzato in d4 accettando una partita dinamica.',
      },
      {
        id: 'l4-04-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Controgioco nella Nimzo-Indiana',
        explanation:
          'Nella Difesa Nimzo-Indiana il Nero blocca lo sviluppo con Ab4 e si arrocca rapido. Prima che il Bianco arrochi e stabilizzi il centro con e4, il Nero colpisce la base pedonale bianca sul lato di Donna per creare tensione immediata!',
        commentedSequence:
          '6...c5! attacca d4; se 7. cxd5 exd5 crea un centro dinamico, mentre su 7. O-O cxd4 8. exd4 dxc4 i pedoni bianchi si isolano o restano sospesi.',
        commonMistake:
          'Sviluppare passivamente con ...b6 o ...Cc6 senza sfidare il centro bianco in d4 prima che il Bianco arrochi.',
        prompt: 'Esercizio finale: con il Nero, esegui la rottura tematica di repertorio che mette subito sotto pressione il centro d4.',
        fen: 'rnbq1rk1/ppp2ppp/4pn2/3p4/1bPP4/2NBPN2/PP3PPP/R1BQK2R b KQ - 4 6',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'c7', to: 'c5' }],
        highlights: [{ square: 'd4', color: 'red' }],
        hintText: 'Attacca il pedone d4 avanzando con il pedone c in c5 (rottura tipica della Nimzo-Indiana).',
        hintArrow: { from: 'c7', to: 'c5', color: 'green' },
        solutionExplanation:
          '6...c5 colpisce immediatamente la catena centrale bianca in d4 prima che il Bianco completi O-O e Te1.',
        successFeedback: 'Perfetto! 6...c5 mette subito sotto pressione d4 e mantiene l’iniziativa dinamica del Nero.',
        wrongFeedback: 'Non lasciare consolidare il centro al Bianco: colpisci subito d4 con una spinta di pedone laterale.',
      },
    ],
  },
  {
    id: 'l4-05-transizioni',
    levelId: 'esperto',
    order: 5,
    title: 'Transizioni tra mediogioco e finale',
    objective: 'Capire quando conviene cambiare le Regine per convertire un vantaggio e quando invece i cambi favoriscono chi difende.',
    keyTakeaway: 'Prima di cambiare le Regine valuta il finale risultante: semplifica verso finali di pedoni o Torri vinti, ma rifiuta cambi che portano a finali patti.',
    themeTag: 'Transizioni',
    steps: [
      {
        id: 'l4-05-s1',
        kind: 'concept',
        title: 'Cambiare le Regine per il pedone passato lontano',
        explanation:
          'Hai una maggioranza di due pedoni contro uno sull’ala di Donna (a4-b4 contro b7). Finché le Regine restano sulla scacchiera l’avversario può cercare scacchi perpetui; cambiando forzatamente le Regine in c6, entri in un finale di Re e pedoni vinto grazie al pedone passato lontano!',
        commentedSequence:
          '1. Dxc6! bxc6 (se 1...bxc6 il Nero perde una mossa, ma già 2. a5! avvia la corsa vincente verso a8).',
        commonMistake:
          'Spostare la Regina lontano per evitare il cambio, lasciando al Nero risorse tattiche o scacchi perpetui con la propria Regina.',
        prompt: 'Calcola il finale risultante: imponi il cambio delle Regine e poi avvia subito il pedone passato lontano sull’ala di Donna!',
        fen: '6k1/1p3ppp/2q5/8/PP6/2Q5/5PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'c3', to: 'c6', reply: { from: 'b7', to: 'c6' } },
          { from: 'a4', to: 'a5' },
        ],
        arrows: [
          { from: 'c3', to: 'c6', color: 'green' },
          { from: 'a4', to: 'a5', color: 'orange' },
        ],
        hintText: 'Cattura prima la Regina in c6 (1. Dxc6 bxc6), poi lancia subito 2. a5! verso la promozione.',
        hintArrow: { from: 'c3', to: 'c6', color: 'green' },
        solutionExplanation:
          '1. Dxc6! bxc6 elimina ogni controgioco di Regina e permette 2. a5!, creando un pedone passato lontano imparabile dal Re nero.',
        successFeedback: 'Transizione perfetta! Senza Regine il pedone passato lontano decide il finale senza rischi.',
        wrongFeedback: 'Valuta il finale puro di Re e pedoni: quale cambio elimina il controgioco avversario e lancia la maggioranza?',
      },
      {
        id: 'l4-05-s2',
        kind: 'practice',
        title: 'Evitare il cambio verso Alfieri di colore contrario',
        explanation:
          'Sei avanti di un pedone, ma gli Alfieri sono di colore contrario (Ad3 su case chiare contro Ae7 su case scure). Se cambi le Regine in d6, il finale risultante è una patta teorica quasi automatica! Devi rifiutare il cambio con un colpo attivo sull’ottava traversa e poi mantenere la pressione sull’arrocco.',
        commentedSequence:
          '1. Da8+! Af8 (forzata, paralizzando l’Alfiere) 2. De4! — ora minacci Dxh7# costringendo l’indebolimento ...g6 e conservando intatte le Regine!',
        commonMistake:
          'Catturare subito 1. Dxd6??: entri nel classico finale con Alfieri di colore contrario dove il difensore blocca le case del suo colore e patta.',
        prompt: 'Rifiuta il cambio verso il finale patto! Invadi con scacco sull’ottava traversa e poi punta direttamente allo scacco matto sull’arrocco nero.',
        fen: '6k1/2p1bppp/3q4/3Q4/8/P2B4/5PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd5', to: 'a8', reply: { from: 'e7', to: 'f8' } },
          { from: 'a8', to: 'e4' },
        ],
        highlights: [
          { square: 'a8', color: 'green' },
          { square: 'h7', color: 'red' },
        ],
        hintText: '1. Da8+! costringe 1...Af8; poi 2. De4! minaccia Dxh7# e fissa i pezzi neri in difesa passiva.',
        hintArrow: { from: 'd5', to: 'a8', color: 'green' },
        solutionExplanation:
          '1. Da8+ Af8 2. De4 evita il cambio delle Regine, inchioda Af8 sulla prima traversa e minaccia Dxh7# grazie alla batteria con Ad3.',
        successFeedback: 'Ottima decisione! Hai evitato la patta degli Alfieri di colore contrario conservando l’attacco vincente.',
        wrongFeedback: 'Non cambiare le Regine con Alfieri di colore contrario: cerca un’invasione attiva con scacco.',
        specificWrongFeedback: {
          'd5-d6': 'TRAPPOLA POSIZIONALE! 1. Dxd6?? cxd6 porta a un finale di Alfieri di colore contrario che il Nero patta con facilità!',
        },
      },
      {
        id: 'l4-05-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Semplificare nel finale di pedoni vinto',
        explanation:
          'Hai un pedone di vantaggio e una maggioranza vincente sull’ala di Donna (a3 e b4 contro a7), mentre il Nero difende attivamente con Re e Torre. Semplificare al momento giusto porta direttamente a un finale di pedoni elementare da vincere con la corsa del Re e della maggioranza!',
        commentedSequence:
          '1. Txd5! Rxd5 2. Rf1! (attiva subito il Re verso il centro/ala di Donna per sostenere la creazione del pedone passato lontano sul lato b).',
        commonMistake:
          'Mantenere le Torri spingendo subito i pedoni senza protezione o restando con il Re passivo in g1.',
        prompt: 'Esercizio finale: esegui la semplificazione vincente e avvia immediatamente il pezzo più importante del finale di pedoni!',
        fen: '8/p4ppp/4k3/3r4/1P6/P7/3R1PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd2', to: 'd5', reply: { from: 'e6', to: 'd5' } },
          { from: 'g1', to: 'f1' },
        ],
        highlights: [
          { square: 'd5', color: 'orange' },
          { square: 'b4', color: 'green' },
        ],
        hintText: '1. Txd5! Rxd5 2. Rf1! (porta il Re verso il centro e l’ala di Donna mentre la tua maggioranza b4-a3 crea il pedone passato).',
        hintArrow: { from: 'd2', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Txd5 Rxd5 2. Rf1 entra in un finale di pedoni tecnicamente vinto grazie al pedone extra sull’ala di Donna e alla rapida attivazione del Re.',
        successFeedback: 'Calcolo esemplare! Hai semplificato al momento esatto e attivato subito il Re.',
        wrongFeedback: 'Valuta il cambio delle Torri e poi ricorda qual è la prima regola tecnica in un finale di soli pedoni.',
      },
    ],
  },
  {
    id: 'l4-06-finali-tecnici',
    levelId: 'esperto',
    order: 6,
    title: 'Finali tecnici',
    objective: 'Applicare manovre difensive e vincenti classiche ad alta precisione: difesa di Vancura, Alfiere sbagliato e studio di Réti.',
    keyTakeaway: 'Nei finali tecnici la precisione millimetrica e la geometria del Re fanno la differenza tra vittoria, patta e sconfitta.',
    themeTag: 'Finali tecnici',
    steps: [
      {
        id: 'l4-06-s1',
        kind: 'concept',
        title: 'La Difesa di Vancura nei finali di Torre',
        explanation:
          'Il Bianco ha un pedone di Torre avanzato in a6 e vuole spingerlo in a7 con il Re di scorta. Il segreto della celebre Difesa di Vancura (quando la Torre difendente è dietro o laterale e non davanti al pedone) è attaccare il Re bianco LATERALMENTE dalla 6ª traversa e continuare ad alternare attacco al pedone a6 e scacchi laterali!',
        commentedSequence:
          '1...Tf6+! attacca sia Rb6 sia il pedone a6 sulla sesta traversa; dopo 2. Rb7 Tf7+! impedisce al Re di coprirsi e tiene inchiodato il pedone a6.',
        commonMistake:
          'Dare scacchi inutili da dietro (es. 1...Tg3+) lasciando che il Bianco spinga a7 e metta la Torre in prima/ottava fila per vincere.',
        prompt: 'Con il Nero, applica la celebre Difesa di Vancura per bloccare per sempre il pedone di Torre con scacchi laterali.',
        fen: '8/8/PK6/8/8/5r2/6k1/3R4 b - - 0 1',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [
          { from: 'f3', to: 'f6', reply: { from: 'b6', to: 'b7' } },
          { from: 'f6', to: 'f7' },
        ],
        arrows: [
          { from: 'f3', to: 'f6', color: 'green' },
          { from: 'f6', to: 'a6', color: 'blue' },
        ],
        hintText: '1...Tf6+! (sulla stessa traversa del pedone a6!) e dopo 2. Rb7 segui il Re con 2...Tf7+!',
        hintArrow: { from: 'f3', to: 'f6', color: 'green' },
        solutionExplanation:
          '1...Tf6+ 2. Rb7 Tf7+ realizza la Difesa di Vancura: se il Re bianco si allontana da a6 cade il pedone, se torna in b6 ripeti gli scacchi laterali.',
        successFeedback: 'Perfetto! La Difesa di Vancura neutralizza con precisione il pedone di Torre in sesta traversa.',
        wrongFeedback: 'Posiziona la Torre lateralmente sulla stessa traversa del pedone a6 e incalza il Re bianco.',
      },
      {
        id: 'l4-06-s2',
        kind: 'practice',
        title: 'L’Alfiere sbagliato e la fortezza d’angolo',
        explanation:
          'Il Bianco ha un pedone di Torre in h6 e un Alfiere campochiaro (Af5). Poiché la casa di promozione h8 è SCURA, questo è il classico finale dell’"Alfiere sbagliato": se il tuo Re entra nell’angolo h8, l’Alfiere bianco non potrà mai dargli scacco per sloggiarlo e la posizione finirà in stallo!',
        commentedSequence:
          '1...Rg8! 2. Rf6 Rh8! — da h8 il Re oscilla tra h8 e g8 e qualsiasi tentativo bianco porta allo stallo.',
        commonMistake:
          'Muovere il Re verso il centro (es. 1...Re7) permettendo al Re bianco di tagliare fuori l’accesso all’angolo h8 con Rg7!',
        prompt: 'Con il Nero, raggiungi in due mosse la casa invincibile che garantisce la patta teorica contro l’Alfiere sbagliato!',
        fen: '5k2/8/4K2P/5B2/8/8/8/8 b - - 0 1',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [
          { from: 'f8', to: 'g8', reply: { from: 'e6', to: 'f6' } },
          { from: 'g8', to: 'h8' },
        ],
        highlights: [{ square: 'h8', color: 'green' }],
        hintText: 'Corri dritto nell’angolo scuro h8 (1...Rg8 e poi 2...Rh8): l’Alfiere chiaro non può controllarlo!',
        hintArrow: { from: 'f8', to: 'g8', color: 'green' },
        solutionExplanation:
          '1...Rg8 2. Rf6 Rh8 piazza il Re nella fortezza dell’angolo di colore opposto all’Alfiere avversario: il Bianco non può mai vincere.',
        successFeedback: 'Patta teorica garantita! In h8 il tuo Re è completamente inattaccabile dall’Alfiere campochiaro.',
        wrongFeedback: 'Non allontanarti dal bordo: raggiungi al più presto la casa d’angolo h8!',
        specificWrongFeedback: {
          'f8-e8': '1...Re8?? permette 2. h7 o 2. Ag6+ tagliando fuori per sempre il tuo Re dalla fortezza in h8!',
        },
      },
      {
        id: 'l4-06-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Il celebre Studio di Réti',
        explanation:
          'Posizione leggendaria composta da Richard Réti nel 1921: il pedone h5 sembra imprendibile in corsa retta, mentre il Re nero può mangiare il pedone c6. Eppure sulla scacchiera la diagonale impiega gli stessi tempi della linea retta, permettendo al Re bianco di perseguire due obiettivi insieme!',
        commentedSequence:
          '1. Rg7! h4 2. Rf6! Rb6 3. Re5! — ora minacci sia Rf4 (entrando nel quadrato di h4) sia Rd6 (sostenendo c6-c7-c8=D)!',
        commonMistake:
          'Inseguire subito in orizzontale verso c6 (1. Rg8? h4 2. Rf7 h3) arrivando un tempo tardi sia sul pedone h sia su c6!',
        prompt: 'Esercizio finale: trova la leggendaria marcia diagonale di 3 mosse con cui il Re bianco salva una posizione apparentemente persa.',
        fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'h8', to: 'g7', reply: { from: 'h5', to: 'h4' } },
          { from: 'g7', to: 'f6', reply: { from: 'a6', to: 'b6' } },
          { from: 'f6', to: 'e5' },
        ],
        highlights: [
          { square: 'c6', color: 'blue' },
          { square: 'h4', color: 'red' },
        ],
        hintText: 'Muovi il Re in diagonale verso il centro: 1. Rg7! h4 2. Rf6! Rb6 3. Re5! minacciando insieme c7 e Rf4!',
        hintArrow: { from: 'h8', to: 'g7', color: 'green' },
        solutionExplanation:
          '1. Rg7 h4 2. Rf6 Rb6 3. Re5 realizza lo Studio di Réti: se 3...Rxc6, 4. Rf4 entra nel quadrato di h4; se 3...h3, 4. Rd6 promuove c7-c8 con patta!',
        successFeedback: 'Capolavoro geometrico! Hai appena eseguito lo Studio di Réti, una delle idee più celebrate nella storia degli scacchi.',
        wrongFeedback: 'Ricorda la geometria della scacchiera: camminando in diagonale il Re si avvicina sia al pedone h sia al proprio pedone c6!',
      },
    ],
  },
  {
    id: 'l4-07-strategia-avanzata',
    levelId: 'esperto',
    order: 7,
    title: 'Strategia avanzata',
    objective: 'Padroneggiare il cambio profilattico dei pezzi buoni avversari, l’attacco di minoranza e la profilassi preventiva.',
    keyTakeaway: 'La strategia avanzata si gioca impedendo i piani avversari (profilassi) e cambiando il difensore chiave nemico prima di invadere le case deboli.',
    themeTag: 'Strategia avanzata',
    steps: [
      {
        id: 'l4-07-s1',
        kind: 'concept',
        title: 'Cambiare l’Alfiere buono dell’avversario',
        explanation:
          'I pedoni neri in d6 ed e5 fissano molte case scure, rendendo l’Alfiere campochiaro in e6 il miglior difensore del Nero (controlla d5 e c4). Il tuo Alfiere in e2 al contrario è passivo. Offrendo lo scambio di questi due Alfieri conquisti il dominio strategico permanente sulle case chiare!',
        commentedSequence:
          '1. Ag4! costringe prima o poi il cambio in g4; scomparso Ae6, il tuo Cavallo in c3 salta indisturbato su d5 e il Nero resta con il suo Alfiere più debole o senza difesa su d5.',
        commonMistake:
          'Lasciare l’Alfiere buono avversario in e6 e giocare un piano lento sull’ala di Re dove il Nero si consolida facilmente.',
        prompt: 'Individua il miglior difensore del Nero e proponi subito lo scambio posizionale con il tuo Alfiere passivo!',
        fen: 'r2q1rk1/pp3ppp/3pb3/4p3/4P3/2N5/PPP1BPPP/R2Q1RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'g4' }],
        arrows: [
          { from: 'e2', to: 'g4', color: 'green' },
          { from: 'c3', to: 'd5', color: 'orange' },
        ],
        highlights: [{ square: 'e6', color: 'red' }],
        hintText: 'Porta il tuo Alfiere da e2 a g4 per proporre lo scambio dell’Alfiere buono in e6 e liberare d5.',
        hintArrow: { from: 'e2', to: 'g4', color: 'green' },
        solutionExplanation:
          '1. Ag4 scambia l’Alfiere buono nero in e6: dopo Axg4 Dxg4 o ...f5/Cd5, il Bianco domina le case chiare e la casa d5.',
        successFeedback: 'Strategia pura! Eliminato l’Alfiere in e6, il tuo Cavallo avrà campo libero verso d5.',
        wrongFeedback: 'Individua il pezzo difensivo chiave del Nero (l’Alfiere campochiaro) e vai a proporne il cambio diretto.',
      },
      {
        id: 'l4-07-s2',
        kind: 'practice',
        title: 'L’attacco di minoranza nella struttura di Carlsbad',
        explanation:
          'Nella celebre struttura di Carlsbad hai solo 2 pedoni contro 3 sull’ala di Donna (a2-b4 contro a7-b7-c6). Questa apparente inferiorità si trasforma in un’arma posizionale temibile spingendo la minoranza fino a colpire la catena nera per creare un pedone debole permanente!',
        commentedSequence:
          '1. b5! attacca c6: se il Nero cattura 1...cxb5 crei un pedone d5 isolato; se il Nero resta passivo, 2. bxc6 bxc6 lascia c6 arretrato sulla colonna c aperta alle Torri!',
        commonMistake:
          'Fermare il pedone in b4 o bloccare la colonna c cambiando in modo prematuro senza forzare la rottura su c6.',
        prompt: 'Esegui la spinta tematica dell’attacco di minoranza per spaccare la catena pedonale nera sull’ala di Donna.',
        fen: '2rq1rk1/pp2bppp/2p1pn2/3p4/1P1P4/2N1PN2/P1Q1BPPP/2R2RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b4', to: 'b5' }],
        highlights: [
          { square: 'c6', color: 'red' },
          { square: 'b5', color: 'green' },
        ],
        hintText: 'Spingi il pedone b fino a b5 per forzare la rottura della catena c6-d5.',
        hintArrow: { from: 'b4', to: 'b5', color: 'green' },
        solutionExplanation:
          '1. b5! è il cuore dell’attacco di minoranza: in ogni variante il Nero eredita un pedone debole in c6 o d5 sotto il tiro delle Torri.',
        successFeedback: 'Da manuale! La spinta b5 indebolisce c6 e d5 rendendoli bersagli permanenti sull’ala di Donna.',
        wrongFeedback: 'Usa i tuoi due pedoni sul lato di Donna per attaccare direttamente la catena dei tre pedoni neri.',
      },
      {
        id: 'l4-07-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Profilassi pura contro la spinta liberatrice',
        explanation:
          'Nella struttura Maroczy (pedoni in c4 ed e4) controlli enormemente d5 e c5. L’unica vera risorsa liberatoria del Nero sull’ala di Donna è spingere ...b7-b5 per cambiare un pedone laterale e attivare i propri pezzi. Un vero giocatore posizionale stronca quell’idea prima che nasca.',
        commentedSequence:
          '10. a4! controlla b5 con pedone e Alfiere, impedendo ...b5 per tutto il mediogioco e fissando a6 e b7 come future debolezze.',
        commonMistake:
          'Iniziare un piano lento sull’ala di Re (es. f3/Rh1) lasciando che il Nero spinga subito ...b5 e riequilibri la partita.',
        prompt: 'Esercizio finale: individua la rottura liberatrice che il Nero prepara sull’ala di Donna e fermala preventivamente per tutta la partita.',
        fen: '2rq1rk1/1p2bppp/p1np1n2/4p3/2P1P3/2N1BN2/PP2BPPP/R2Q1RK1 w - - 0 10',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a2', to: 'a4' }],
        highlights: [{ square: 'b5', color: 'orange' }],
        hintText: 'Blocca definitivamente ...b5 spingendo il pedone laterale a in a4!',
        hintArrow: { from: 'a2', to: 'a4', color: 'green' },
        solutionExplanation:
          '10. a4 esercita profilassi pura sulla casa b5: impedita la spinta liberatrice ...b5, il Nero soffre per la mancanza di spazio.',
        successFeedback: 'Profilassi da Grande Maestro! Congelata ...b5, il Nero resta privo di controgioco.',
        wrongFeedback: 'Chiediti cosa vuole fare il Nero al prossimo turno sull’ala di Donna e togligli quella casa di spinta.',
      },
    ],
  },
  {
    id: 'l4-08-attacco-difesa',
    levelId: 'esperto',
    order: 8,
    title: 'Attacco e difesa',
    objective: 'Saper condurre una corsa d’attacco su arrocchi opposti e difendersi attivamente con il controgioco al centro o sulle debolezze avversarie.',
    keyTakeaway: 'Contro un attacco laterale reagisci al centro; quando sei sotto pressione cerca sempre una minaccia attiva o un doppio attacco invece di difenderti passivamente.',
    themeTag: 'Attacco e difesa',
    steps: [
      {
        id: 'l4-08-s1',
        kind: 'concept',
        title: 'Corsa d’attacco su arrocchi eterogenei',
        explanation:
          'Quando i Re sono arroccati su lati opposti vince chi apre per primo una colonna contro l’arrocco nemico. Il pedone nero in g6 funge da "gancio": lanciando il pedone di Torre a contatto del fianchetto, costringi l’apertura immediata della colonna h alla tua Torre in h1!',
        commentedSequence:
          '1. h5! attacca il gancio in g6; dopo ...gxh5 o ...Cxh5 la colonna h si spalanca direttamente contro Rg8!',
        commonMistake:
          'Giocare mosse difensive lente sul lato di Donna mentre il Nero apre le colonne sull’ala di Donna con ...b5-b4.',
        prompt: 'Sfrutta il gancio del fianchetto nero in g6 per aprire con forza la colonna h contro il Re arroccato.',
        fen: '2r2rk1/ppq2pbp/2np1np1/4p3/4P1PP/2N1BP2/PPPQB3/2KR3R w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'h4', to: 'h5' }],
        arrows: [
          { from: 'h4', to: 'h5', color: 'green' },
          { from: 'h1', to: 'h8', color: 'orange' },
        ],
        hintText: 'Spingi subito h4 → h5 per agganciare g6 e aprire la colonna alla Torre h1.',
        hintArrow: { from: 'h4', to: 'h5', color: 'green' },
        solutionExplanation:
          '1. h5! attacca g6 sfruttando la batteria Th1-h4 e apre la colonna h per un attacco diretto su Rg8.',
        successFeedback: 'Attacco diretto! La rottura h5 costringe il Nero a subire sulla colonna h.',
        wrongFeedback: 'Spingi il pedone che colpisce subito il gancio g6 per spalancare la colonna alla Torre.',
      },
      {
        id: 'l4-08-s2',
        kind: 'practice',
        title: 'Contrattacco al centro contro l’assalto laterale',
        explanation:
          'Il Bianco ha spinto prematuramente g4 e h4 sull’ala di Re lasciando però il proprio Re ancora al centro in e1 e senza aver completato l’arrocco! Il principio strategico classico insegna: "Un attacco sul fianco si confuta sempre con una rottura al centro!"',
        commentedSequence:
          '8...d5! colpisce immediatamente il centro bianco: se 9. e5, il Cavallo prende in g4; se 9. exd5 exd5 si aprono colonne dirette contro Re1!',
        commonMistake:
          'Difendersi passivamente spingendo ...h6 davanti al proprio Re, regalando al Bianco il gancio perfetto per g5!',
        prompt: 'Con il Nero, punisci l’attacco prematuro sul fianco applicando la regola classica del contrattacco centrale!',
        fen: 'r1bq1rk1/pp1pbppp/2n1pn2/8/3PP1PP/2N2N2/PP3P2/R1BQKB1R b KQ - 0 8',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'd7', to: 'd5' }],
        highlights: [
          { square: 'e1', color: 'red' },
          { square: 'd5', color: 'green' },
        ],
        hintText: 'Rompi il centro spingendo ...d7-d5 per aprire linee contro il Re bianco fermo in e1!',
        hintArrow: { from: 'd7', to: 'd5', color: 'green' },
        solutionExplanation:
          '8...d5! apre il centro mentre il Re bianco è ancora in e1, sgonfiando completamente l’attacco sul fianco.',
        successFeedback: 'Principio strategico applicato al 100%! Aprire il centro punisce l’avanzata prematura sul fianco.',
        wrongFeedback: 'Non toccare i pedoni davanti al tuo Re: apri subito il centro dove si trova il Re bianco non arroccato!',
        specificWrongFeedback: {
          'h7-h6': '8...h6?? regala al Bianco il gancio perfetto per 9. g5 hxg5 10. hxg5 aprendo la colonna h sul tuo Re!',
        },
      },
      {
        id: 'l4-08-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Ribaltare la partita con difesa attiva',
        explanation:
          'Sei sotto pressione e la Torre nera è già penetrata in settima traversa (c2), sostenuta dalla Regina in a5. Una difesa passiva ti condannerebbe a subire. Calcola una sequenza forzante di 3 mosse di puro contrattacco che ribalta la partita!',
        commentedSequence:
          '1. De8+! Rh7 (forzata) 2. De4+! Rg8 (forzata o coperta con perdita di pezzo) 3. Dxc2! — hai usato un doppio attacco di scacco e cattura per eliminare la Torre invasora!',
        commonMistake:
          'Giocare passivamente Tf1 o Td2 lasciando l’iniziativa totale alle Torri e alla Regina nera.',
        prompt: 'Esercizio finale: non difenderti passivamente! Trova la sequenza di contrattacco di 3 mosse che forza il Re e cattura l’invasore.',
        fen: '6k1/1p3pp1/7p/q7/8/4Q3/2r2PPP/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e3', to: 'e8', reply: { from: 'g8', to: 'h7' } },
          { from: 'e8', to: 'e4', reply: { from: 'h7', to: 'g8' } },
          { from: 'e4', to: 'c2' },
        ],
        highlights: [{ square: 'c2', color: 'red' }],
        hintText: '1. De8+! Rh7 (unica) 2. De4+! (doppio attacco su Re e Torre c2!) 2...Rg8 3. Dxc2!',
        hintArrow: { from: 'e3', to: 'e8', color: 'green' },
        solutionExplanation:
          '1. De8+ Rh7 2. De4+ Rg8 3. Dxc2 trasforma una posizione difensiva difficile in vittoria netta di una Torre grazie alla geometria del doppio attacco.',
        successFeedback: 'Straordinaria difesa attiva! Da posizione sotto pressione hai vinto la Torre con un contrattacco fulmineo.',
        wrongFeedback: 'Cerca uno scacco sull’ottava traversa che prepari un doppio attacco di Regina su Re e Torre in c2.',
      },
    ],
  },
  {
    id: 'l4-09-analisi-partite',
    levelId: 'esperto',
    order: 9,
    title: 'Analisi di partite complete',
    objective: 'Seguire l’evoluzione strategica di una partita modello dall’apertura al mediogioco fino alla tecnica di finale.',
    keyTakeaway: 'Analizzare partite complete mostra come le scelte d’apertura preparino le combinazioni del mediogioco e i vantaggi tecnici del finale.',
    themeTag: 'Partita modello',
    steps: [
      {
        id: 'l4-09-s1',
        kind: 'concept',
        title: 'Fase 1 (Apertura) · Disinnescare l’Alfiere d’attacco',
        explanation:
          'In questa partita modello con pedone di Donna isolato, l’Alfiere nero in d6 punta dritto verso il tuo arrocco (h2). Prima di lanciare il tuo piano offensivo sull’ala di Re, togli di mezzo il pezzo nero più attivo con un salto di Cavallo tematico!',
        commentedSequence:
          '10. Cb5! attacca l’Alfiere in d6 costringendolo a ritirarsi (perdere tempo e diagonale) oppure a farsi cambiare contro Cc3, lasciando il tuo Alfiere d3 padrone della diagonale!',
        commonMistake:
          'Ignorare la forza di Ad6 permettendo al Nero di consolidarsi con ...Dc7 o ...Te8 mantenendo la coppia diagonale contro h2.',
        prompt: 'Fase d’apertura: attacca e neutralizza il pezzo nero più pericoloso puntato verso il tuo arrocco.',
        fen: 'r1bq1rk1/pp3ppp/2nbpn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 10',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c3', to: 'b5' }],
        arrows: [{ from: 'c3', to: 'b5', color: 'green' }],
        highlights: [{ square: 'd6', color: 'orange' }],
        hintText: 'Salta con il Cavallo in b5 per attaccare direttamente l’Alfiere in d6.',
        hintArrow: { from: 'c3', to: 'b5', color: 'green' },
        solutionExplanation:
          '10. Cb5! obbliga il Nero a cedere l’Alfiere buono in d6 o a subire la perdita di un tempo importante nella battaglia per la diagonale b1-h7.',
        successFeedback: 'Ottima mossa d’apertura! Hai tolto al Nero la sua diagonale più pericolosa.',
        wrongFeedback: 'Individua il pezzo nero meglio piazzato contro il tuo arrocco e disturbalo con un Cavallo.',
      },
      {
        id: 'l4-09-s2',
        kind: 'practice',
        title: 'Fase 2 (Mediogioco) · L’esplosione sull’arrocco (3 mosse)',
        explanation:
          'Undici mosse dopo hai eliminato l’Alfiere nero e radunato tutte le forze sull’ala di Re mentre la Regina nera è distratta in c7. È arrivato il momento critico: calcola il sacrificio tematico del Dono Greco con la spinta di follow-up della Regina!',
        commentedSequence:
          '21. Axh7+! Rxh7 22. Cg5+ Rg8 (unica sicura davanti a Dh5) 23. Dd3! — ora Dd3 minaccia Dh7# costringendo enormi concessioni!',
        commonMistake:
          'Esitare con mosse lente lasciando che il Nero giochi ...Cf6 o ...g6 chiudendo la diagonale b1-h7.',
        prompt: 'Fase di mediogioco: esegui tutte e 3 le mosse dell’assalto decisivo su h7 fino a creare la minaccia diretta di matto con la batteria sulla diagonale!',
        fen: '1rb2rk1/ppqn1ppp/2n1p3/3p4/3P4/3B1N2/PP1Q1PPP/2R1R1K1 w - - 0 21',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd3', to: 'h7', reply: { from: 'g8', to: 'h7' } },
          { from: 'f3', to: 'g5', reply: { from: 'h7', to: 'g8' } },
          { from: 'd2', to: 'd3' },
        ],
        highlights: [
          { square: 'h7', color: 'red' },
          { square: 'g5', color: 'orange' },
        ],
        hintText: '21. Axh7+! Rxh7 22. Cg5+ Rg8 23. Dd3! puntando dritto al matto in h7!',
        hintArrow: { from: 'd3', to: 'h7', color: 'green' },
        solutionExplanation:
          '21. Axh7+ Rxh7 22. Cg5+ Rg8 23. Dd3! coordina Regina e Cavallo contro h7 e f7 con attacco travolgente.',
        successFeedback: 'Momento critico centrato alla perfezione! Con Dd3 l’attacco su h7 è inarrestabile.',
        wrongFeedback: 'Verifica la combinazione classica contro h7 seguita dallo scacco di Cavallo e dall’entrata della Regina.',
      },
      {
        id: 'l4-09-s3',
        kind: 'final_exam',
        title: 'Fase 3 (Finale) · Dominare l’unica colonna aperta',
        explanation:
          'Dopo l’attacco sei passato in un finale di Torri con un pedone di vantaggio (e5 contro e6). La tecnica in finale richiede subito di contestare e conquistare l’unica colonna completamente aperta prima dell’avversario!',
        commentedSequence:
          '38. Tc1! blocca il tentativo di Tb8 di invadere e prepara Tc7, paralizzando i pedoni neri sulla settima traversa.',
        commonMistake:
          'Muovere passivamente il Re o spingere i pedoni dell’ala di Re lasciando che la Torre nera invada c2.',
        prompt: 'Fase finale: applica la regola tecnica fondamentale dei finali di Torri prendendo possesso dell’unica colonna aperta.',
        fen: '1r4k1/5p2/4p1p1/p2pP2p/P2P4/6P1/5P1P/3R1K2 w - - 0 38',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd1', to: 'c1' }],
        highlights: [{ square: 'c7', color: 'orange' }],
        hintText: 'Porta subito la Torre in c1 per dominare l’unica colonna aperta e minacciare Tc7.',
        hintArrow: { from: 'd1', to: 'c1', color: 'green' },
        solutionExplanation:
          '38. Tc1 occupa l’unica colonna aperta prima di Tb8, preparando Tc5/Tc7 e assicurando la vittoria tecnica del finale.',
        successFeedback: 'Partita completa letta alla perfezione: apertura, attacco e tecnica di finale!',
        wrongFeedback: 'In un finale di Torri individua subito l’unica colonna priva di pedoni e occupala.',
      },
    ],
  },
  {
    id: 'l4-10-preparazione-agonistica',
    levelId: 'esperto',
    order: 10,
    title: 'Preparazione agonistica',
    objective: 'Gestire le situazioni pratiche di torneo: conversione senza controgioco, risorse di salvataggio e controllo del matto di corridoio.',
    keyTakeaway: 'In torneo non basta essere in vantaggio o rassegnarsi quando si è sotto: controlla sempre prima il controgioco avversario (luft e corridoio) e cerca ogni risorsa tattica residua.',
    themeTag: 'Agonismo',
    steps: [
      {
        id: 'l4-10-s1',
        kind: 'concept',
        title: 'Profilassi in conversione: zero controgioco!',
        explanation:
          'Sei avanti di una Torre netta! L’errore classico da stanchezza o fretta in torneo è raccogliere subito pedoni con Dxb7?? o dare scacchi inutili con Td8+?? dimenticando che il Nero minaccia ...De1# matto di corridoio sulla prima traversa!',
        commentedSequence:
          '1. h3! (o 1. g3!) crea la casa di fuga ("luft") per il Re bianco; azzerata la minaccia ...De1#, la Torre di vantaggio vince senza alcun rischio.',
        commonMistake:
          'Raccogliere pedoni con 1. Dxb7?? o dare uno scacco vuoto 1. Td8+?? regalando al Nero il matto immediato in e1!',
        prompt: 'Sei avanti di una Torre ma c’è una trappola mortale sulla prima traversa: esegui la mossa agonistica più fredda che azzera ogni controgioco!',
        fen: '7k/pp3pp1/7p/4q3/1Q6/8/PP1R1PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'h2', to: 'h3' }],
        alternativeFirstMoves: [{ from: 'g2', to: 'g3' }],
        arrows: [{ from: 'h2', to: 'h3', color: 'green' }],
        highlights: [{ square: 'e1', color: 'red' }],
        hintText: 'Crea una casa di fuga per il Re spingendo 1. h3 (o 1. g3) prima di muovere Regina o Torre!',
        hintArrow: { from: 'h2', to: 'h3', color: 'green' },
        solutionExplanation:
          '1. h3 (o 1. g3) elimina definitivamente il matto di corridoio ...De1#, consolidando la Torre di vantaggio.',
        successFeedback: 'Freddezza agonistica perfetta! Creata la fuga in h2, la tua Torre di vantaggio vince senza rischi.',
        wrongFeedback: 'Fermati prima di catturare pedoni o dare scacchi: controlla la sicurezza della prima traversa!',
        specificWrongFeedback: {
          'b4-b7': 'DISASTRO DI TORNEO! 1. Dxb7?? permette 1...De1# matto di corridoio immediato!',
          'd2-d8': 'Dopo 1. Td8+?? Rh7 lasci ancora la prima traversa indifesa contro ...De1#!',
        },
      },
      {
        id: 'l4-10-s2',
        kind: 'practice',
        title: 'Non arrendersi mai: trovare lo scacco perpetuo',
        explanation:
          'In torneo stai perdendo pesantemente di materiale (due Torri sotto e un pedone avversario in a2 a un passo dalla promozione), ma l’arrocco nero è scoperto sulla diagonale a1-h8 e sul fianco g-h. Non abbandonare prima di aver cercato una risorsa di patta forzata!',
        commentedSequence:
          '1. Dg5+! Rh8 (unica casa legale!) 2. Df6+! Rg8 (unica, perché f7 e Te8 bloccano) 3. Dg5+! scacco perpetuo infinito: mezzo punto salvato!',
        commonMistake:
          'Abbandonare per disperazione materiale o provare catture inutili invece di verificare gli scacchi perpetui sul Re scoperto.',
        prompt: 'La partita sembra persa di due Torri, ma il Re nero è esposto: salva mezzo punto forzando lo scacco perpetuo completo!',
        fen: '1r2r1k1/5p1p/8/8/8/4Q3/p1q2PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e3', to: 'g5', reply: { from: 'g8', to: 'h8' } },
          { from: 'g5', to: 'f6', reply: { from: 'h8', to: 'g8' } },
          { from: 'f6', to: 'g5' },
        ],
        highlights: [
          { square: 'g5', color: 'orange' },
          { square: 'f6', color: 'orange' },
        ],
        hintText: '1. Dg5+! Rh8 (unica) 2. Df6+! Rg8 (unica) 3. Dg5+ — il Re nero non può uscire dal ciclo!',
        hintArrow: { from: 'e3', to: 'g5', color: 'green' },
        solutionExplanation:
          '1. Dg5+ Rh8 2. Df6+ Rg8 3. Dg5+ incatena il Re nero in uno scacco perpetuo tra g8 e h8 salvando una partita persa.',
        successFeedback: 'Salvataggio eroico! Lo scacco perpetuo tra g5 e f6 ti regala una patta preziosissima in torneo.',
        wrongFeedback: 'Cerca i due scacchi alternati della Regina sul lato di Re che imprigionano il Re nero tra g8 e h8.',
      },
      {
        id: 'l4-10-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Conversione agonistica senza errori',
        explanation:
          'Sei avanti di materiale e prossimo alla vittoria, ma la Regina nera in e2 attacca la tua Torre in d1 mentre Te8 guarda la prima traversa. L’errore letale da stanchezza sarebbe proporre il cambio di Regine in d3 (permetteresti ...Te1# dopo i cambi!), oppure aprire subito una finestra dimenticando la Torre in presa!',
        commentedSequence:
          '1. Tf1! difende insieme f1 ed e1 mettendo al sicuro la Torre; dopo 1...Dc2, 2. h3! crea aria al Re azzerando per sempre ogni minaccia di matto di corridoio!',
        commonMistake:
          'Giocare 1. Dd3?? (dopo 1...Dxd3 2. Txd3 Te1# è matto!) oppure 1. h3?? (regala la Torre con 1...Dxd1+!).',
        prompt: 'Esercizio finale della BioChess Academy: salva la Torre senza cadere nella trappola del cambio di Regine e poi elimina definitivamente il matto di corridoio.',
        fen: '4r1k1/1p3pp1/7p/1P6/P7/6Q1/4qPPP/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd1', to: 'f1', reply: { from: 'e2', to: 'c2' } },
          { from: 'h2', to: 'h3' },
        ],
        highlights: [
          { square: 'f1', color: 'green' },
          { square: 'e1', color: 'red' },
        ],
        hintText: '1. Tf1! mette al sicuro la Torre e protegge e1; dopo 1...Dc2, 2. h3! dà aria al Re chiudendo ogni rischio!',
        hintArrow: { from: 'd1', to: 'f1', color: 'green' },
        solutionExplanation:
          '1. Tf1! Dc2 2. h3 evita sia 1. Dd3?? Te1# sia 1. h3?? Dxd1+, garantendo una conversione tecnica pulita.',
        successFeedback: 'Complimenti: hai completato tutta la BioChess Academy! Hai dimostrato calcolo, strategia, tecnica e freddezza agonistica da vero esperto.',
        wrongFeedback: 'Metti prima al sicuro la Torre controllando la prima traversa senza cadere nei cambi trappola, poi dai aria al Re.',
        specificWrongFeedback: {
          'g3-d3': 'TRAPPOLA LETALE! Dopo 1. Dd3?? Dxd3 2. Txd3 Te1# subisci scacco matto sull’ottava traversa!',
          'h2-h3': 'Giocare subito 1. h3?? lascia la Torre in d1 completamente in presa dopo 1...Dxd1+!',
        },
      },
    ],
  },
];
