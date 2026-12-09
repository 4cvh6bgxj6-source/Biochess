import type { AcademyLesson } from './academy-types';

export const ACADEMY_LEVEL_3_LESSONS: AcademyLesson[] = [
  {
    id: 'l3-01-calcolo-varianti',
    levelId: 'avanzato',
    order: 1,
    title: 'Calcolo delle varianti',
    objective: 'Calcolare linee forzanti di 2–3 mosse usando l’ordine delle mosse candidate (scacchi, catture, minacce) e il concetto di Zwischenzug.',
    keyTakeaway: 'Nel calcolo concreto esamina sempre prima le mosse più forzanti (scacchi, poi catture, poi minacce dirette) e controlla sempre le risposte intermedie (Zwischenzug).',
    themeTag: 'Calcolo',
    steps: [
      {
        id: 'l3-01-s1',
        kind: 'concept',
        title: 'Calcolo del matto affogato (Philidor)',
        explanation:
          'Quando calcoli una variante forzata devi visualizzare nella tua mente l’intera sequenza fino alla posizione finale prima di muovere il primo pezzo. Nel "Matto Affogato" la casa g8 viene bloccata dalla stessa Torre nera attirata con un sacrificio di Regina, così il Cavallo dà scacco matto da solo.',
        commentedSequence:
          '1. Ch6+! (doppio scacco di Cavallo e Donna: 1...Rh8 è l’unica legale) 2. Dg8+! (sacrificio di attrazione: 2...Txg8 è forzata perché Rh8 non può prendere su g8 per il Cavallo!) 3. Cf7# matto affogato!',
        commonMistake:
          'Giocare subito 1. Dg8+? senza prima forzare il Re in h8 con il doppio scacco di Cavallo, oppure giocare 1. Cf7-d8? perdendo tutto il vantaggio.',
        prompt: 'Calcola tutta la sequenza forzante di 3 mosse fino allo scacco matto affogato ed eseguila sulla scacchiera.',
        fen: '5rk1/5Npp/8/8/2Q5/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'f7', to: 'h6', reply: { from: 'g8', to: 'h8' } },
          { from: 'c4', to: 'g8', reply: { from: 'f8', to: 'g8' } },
          { from: 'h6', to: 'f7' },
        ],
        arrows: [
          { from: 'f7', to: 'h6', color: 'green' },
          { from: 'c4', to: 'g8', color: 'orange' },
        ],
        hintText: '1. Ch6+ (doppio scacco, Rh8 forzato) 2. Dg8+! (Txg8 forzato) 3. Cf7# matto affogato!',
        hintArrow: { from: 'f7', to: 'h6', color: 'green' },
        solutionExplanation:
          '1. Ch6+ Rh8 2. Dg8+! Txg8 3. Cf7# chiude tutte le uscite del Re nero soffocato dai propri pezzi.',
        successFeedback: 'Calcolo perfetto! Hai eseguito con precisione il celebre Matto Affogato di Philidor.',
        wrongFeedback: 'Cerca la sequenza di scacchi forzanti partendo dal doppio scacco che spinge il Re nero nell’angolo h8.',
        specificWrongFeedback: {
          'c4-c6': '1. Dc6? non dà scacco e permette al Nero di difendersi comodamente (es. 1...Tf7)!',
          'f7-d6': '1. Cd6+? non è doppio scacco: il Nero cattura o fugge e perdi il matto.',
        },
      },
      {
        id: 'l3-01-s2',
        kind: 'practice',
        title: 'La mossa intermedia (Zwischenzug)',
        explanation:
          'Uno degli errori di calcolo più comuni è giocare automaticamente la cattura ovvia senza vedere uno scacco intermedio ("Zwischenzug") che cambia la gerarchia delle catture. Qui la tua Regina sembra attaccare una Regina indifesa in b4... ma controlla la prima traversa!',
        commentedSequence:
          'Se giochi subito 1. Dxb4?? prendi 1...Txd1+ 2. De1 Txe1# matto! Con la mossa intermedia 1. Txd8+! Rh7 (forzata o perde D) 2. Dxb4, vinci una Torre e la Regina!',
        commonMistake:
          'Catturare subito la Regina in b4 senza accorgersi della debolezza mortale del corridoio su d1/e1.',
        prompt: 'La Regina nera in b4 sembra in presa, ma c’è una trappola mortale sull’ultima traversa! Trova la sequenza corretta con mossa intermedia.',
        fen: '3r2k1/5pp1/7p/8/1q6/8/1Q3PPP/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd1', to: 'd8', reply: { from: 'g8', to: 'h7' } },
          { from: 'b2', to: 'b4' },
        ],
        highlights: [
          { square: 'd8', color: 'orange' },
          { square: 'b4', color: 'red' },
        ],
        hintText: 'Elimina prima la Torre in d8 con scacco (1. Txd8+!), e solo dopo 1...Rh7 cattura la Regina in b4!',
        hintArrow: { from: 'd1', to: 'd8', color: 'green' },
        solutionExplanation:
          '1. Txd8+! elimina con scacco il pezzo che minacciava il matto del corridoio; dopo 1...Rh7 il Bianco cattura impunemente 2. Dxb4.',
        successFeedback: 'Ottimo calcolo! Con lo Zwischenzug Txd8+ hai sventato il matto del corridoio e vinto Torre + Regina!',
        wrongFeedback: 'Controlla la sicurezza della prima traversa prima di catturare la Regina nera!',
        specificWrongFeedback: {
          'b2-b4': 'TRAPPOLA! 1. Dxb4?? permette 1...Txd1+ 2. De1 Txe1# scacco matto sull’ultima traversa!',
        },
      },
      {
        id: 'l3-01-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Visualizzare fino all’ultimo scacco',
        explanation:
          'Non fermarti alla prima mossa della variante: verifica sempre tutte le ricatture forzate dell’avversario fino alla fine della combinazione, sfruttando il coordinamento tra i pezzi pesanti sull’ottava traversa.',
        commentedSequence:
          '1. Dxd7! Txd7 (se non ricattura, il Bianco è già avanti di una Regina!) 2. Te8# scacco matto sulla traversa finale!',
        commonMistake:
          'Rinunciare a 1. Dxd7 credendo erroneamente che la Torre in d8 la difenda in modo sufficiente.',
        prompt: 'Esercizio finale: calcola fino in fondo e trova la sequenza forzata in due mosse che vince immediatamente.',
        fen: '3r2k1/pp1q1ppp/8/1Q6/8/8/PP3PPP/4R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b5', to: 'd7', reply: { from: 'd8', to: 'd7' } },
          { from: 'e1', to: 'e8' },
        ],
        highlights: [
          { square: 'd7', color: 'orange' },
          { square: 'e8', color: 'red' },
        ],
        hintText: '1. Dxd7! Se il Nero ricattura 1...Txd7, l’ottava traversa rimane sguarnita per 2. Te8#!',
        hintArrow: { from: 'b5', to: 'd7', color: 'green' },
        solutionExplanation:
          '1. Dxd7! distrae la Torre in d8 dall’ottava traversa: dopo 1...Txd7 segue 2. Te8# scacco matto.',
        successFeedback: 'Calcolo chirurgico! Dxd7 vince subito la Regina sfruttando la debolezza dell’ottava traversa.',
        wrongFeedback: 'Valuta la cattura in d7 calcolando cosa succede all’ottava traversa dopo la ricattura nera.',
        specificWrongFeedback: {
          'e1-e8': '1. Te8+?? subito perde materiale dopo 1...Txe8 2. Dxd7?? Te1#!',
        },
      },
    ],
  },
  {
    id: 'l3-02-combinazioni-tattiche',
    levelId: 'avanzato',
    order: 2,
    title: 'Combinazioni tattiche',
    objective: 'Fondere sacrificio, attrazione e schemi di matto classici (Anastasia, Boden, Partita dell’Opera) in sequenze uniche.',
    keyTakeaway: 'Una combinazione fonde almeno due temi tattici con un sacrificio iniziale che forza l’avversario in una rete di matto imparabile.',
    themeTag: 'Tattica avanzata',
    steps: [
      {
        id: 'l3-02-s1',
        kind: 'concept',
        title: 'Il Matto di Anastasia',
        explanation:
          'Nel celebre Matto di Anastasia, un Cavallo piazzato sulla settima traversa (e7) toglie al Re le case di fuga laterali (g8 e g6). Sacrificando un pezzo pesante sulla colonna h per attirare il Re sul bordo, la Torre chiude il matto sulla colonna h aperta.',
        commentedSequence:
          '1. Dxh7+! Rxh7 (forzata) 2. Th3# — il Cavallo in e7 toglie g8 e g6 e il Re è intrappolato sulla colonna h!',
        commonMistake:
          'Portare prima la Torre in h3 senza sacrificare la Regina in h7: dà al Nero il tempo di difendere la colonna h.',
        prompt: 'Esegui la combinazione completa del Matto di Anastasia contro il Re arroccato.',
        fen: '5r1k/4N1pp/8/8/8/3QR3/6PP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd3', to: 'h7', reply: { from: 'h8', to: 'h7' } },
          { from: 'e3', to: 'h3' },
        ],
        arrows: [
          { from: 'd3', to: 'h7', color: 'green' },
          { from: 'e3', to: 'h3', color: 'red' },
        ],
        hintText: '1. Dxh7+! Rxh7 2. Th3# scacco matto grazie al Cavallo in e7.',
        hintArrow: { from: 'd3', to: 'h7', color: 'green' },
        solutionExplanation:
          '1. Dxh7+! attira il Re in h7; poi 2. Th3# dà scacco matto sulla colonna h mentre Ce7 toglie g8 e g6.',
        successFeedback: 'Stupendo! Dxh7+ Rxh7 Th3# è il celebre Matto di Anastasia.',
        wrongFeedback: 'Sacrifica il pezzo che può attirare subito il Re nero sulla colonna h.',
        specificWrongFeedback: {
          'e3-h3': '1. Th3? senza sacrificio prima permette al Nero di difendere con 1...h6 o 1...Tf6.',
        },
      },
      {
        id: 'l3-02-s2',
        kind: 'practice',
        title: 'Il Matto di Boden',
        explanation:
          'Nel "Matto di Boden" i due Alfieri incrociano due diagonali parallele tagliando ogni via di fuga al Re arroccato lungo. Spesso serve sacrificare la Regina per demolire i pedoni che schermano la seconda diagonale!',
        commentedSequence:
          '1. Dxc6+! bxc6 (unica mossa, apre la diagonale f1-a6!) 2. Aa6# — i due Alfieri incrociano e chiudono tutte le case di fuga.',
        commonMistake:
          'Esitare davanti al sacrificio di Regina in c6, giocando mosse lente che permettono al Nero di spingere o cambiare un Alfiere.',
        prompt: 'Trova il sacrificio di apertura diagonale che permette ai due Alfieri di eseguire il Matto di Boden!',
        fen: '2kr4/pp1n4/2p5/8/5B2/2Q5/PPP5/2K2B2 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'c3', to: 'c6', reply: { from: 'b7', to: 'c6' } },
          { from: 'f1', to: 'a6' },
        ],
        highlights: [
          { square: 'c6', color: 'orange' },
          { square: 'a6', color: 'red' },
        ],
        hintText: '1. Dxc6+! (apre la diagonale f1-a6 costringendo bxc6) 2. Aa6# Matto di Boden!',
        hintArrow: { from: 'c3', to: 'c6', color: 'green' },
        solutionExplanation:
          '1. Dxc6+! bxc6 elimina il blocco sulla diagonale f1-a6 e permette 2. Aa6# matto con la coppia di Alfieri.',
        successFeedback: 'Combinazione da manuale! I due Alfieri in a6 e f4 incrociano perfettamente il Re nero.',
        wrongFeedback: 'Sfrutta la potenza della coppia di Alfieri aprendo con la forza la diagonale verso a6.',
      },
      {
        id: 'l3-02-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Il capolavoro di Morphy',
        explanation:
          'Nella celebre "Partita dell’Opera" (Parigi, 1858), Paul Morphy sfruttò l’inchiodatura del Cavallo d7 (da Ag5 sulla Regina d8? No, qui contro Rd8!) e un sacrificio di deviazione sull’ottava traversa per concludere con Td8#.',
        commentedSequence:
          '1. Db8+! Cxb8 (forzata perché il Re non può muovere e nessun altro difende b8) 2. Td8# — il Cavallo è stato deviato da d7 e Ag5 controlla e7 e d8!',
        commonMistake:
          'Giocare subito Td8+? o tentare scacchi di Donna su d7 senza aver prima attirato via il Cavallo difensore.',
        prompt: 'Esercizio finale: trova la storica combinazione in due mosse di Paul Morphy per dare matto sull’ottava traversa.',
        fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b3', to: 'b8', reply: { from: 'd7', to: 'b8' } },
          { from: 'd1', to: 'd8' },
        ],
        highlights: [
          { square: 'b8', color: 'orange' },
          { square: 'd8', color: 'red' },
        ],
        hintText: '1. Db8+! Cxb8 (forzata) 2. Td8# matto sostenuto dall’Alfiere in g5!',
        hintArrow: { from: 'b3', to: 'b8', color: 'green' },
        solutionExplanation:
          '1. Db8+! attira il Cavallo da d7 in b8 lasciando senza difesa la casa d8: segue 2. Td8# matto.',
        successFeedback: 'Leggendario! 16. Db8+!! Cxb8 17. Td8# — una delle combinazioni più famose della storia.',
        wrongFeedback: 'Il Cavallo in d7 è l’unico pezzo a difendere d8: devi deviarlo o attrarlo con uno scacco forzante.',
        specificWrongFeedback: {
          'b3-d3': 'Dd3 non forza nulla e lascia al Nero il tempo di cambiare o fuggire con 1...Ae7.',
        },
      },
    ],
  },
  {
    id: 'l3-03-sacrifici-posizionali',
    levelId: 'avanzato',
    order: 3,
    title: 'Sacrifici posizionali',
    objective: 'Sacrificare una qualità o un pedone per ottenere dominio duraturo su case, colonne o attacco sulla struttura del Re.',
    keyTakeaway: 'A differenza del sacrificio tattico, il sacrificio posizionale non vince subito materiale: compra debolezza cronica avversaria, colonne aperte e controllo di colore.',
    themeTag: 'Strategia avanzata',
    steps: [
      {
        id: 'l3-03-s1',
        kind: 'concept',
        title: 'Il sacrificio di qualità nella Siciliana (Txc3)',
        explanation:
          'Nella Difesa Siciliana con arrocchi eterogenei, la Torre nera sulla colonna c semiaperta vale molto più dello scambio se distrugge lo scudo davanti al Re bianco. Sacrificando la Torre per il Cavallo in c3 (11...Txc3!), il Nero sdoppia i pedoni davanti al Re bianco, lascia debole e4 e trasforma il proprio Alfiere in g7 in un mostro sulla grande diagonale.',
        commentedSequence:
          '11...Txc3! 12. bxc3 Da5 (o 12...Cxe4) — per una sola qualità il Bianco ha pedoni a pezzi sul lato di Donna, e4 cade e il Re in c1 è esposto.',
        commonMistake:
          'Considerare rigidamente i punti (Torre=5 > Cavallo=3) rinunciando a sacrificare per un compenso strategico permanente.',
        prompt: 'Con il Nero, esegui il celebre sacrificio posizionale di qualità della Siciliana per sfasciare lo scudo del Re bianco.',
        fen: '2rq1rk1/1p1bppbp/p2p1np1/4n3/3NP3/2N1BP2/PPPQ2PP/2KR1B1R b - - 0 11',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'c8', to: 'c3' }],
        arrows: [{ from: 'c8', to: 'c3', color: 'green' }],
        highlights: [
          { square: 'c3', color: 'red' },
          { square: 'c1', color: 'orange' },
        ],
        hintText: 'Cattura il Cavallo in c3 con la Torre (Txc3!) accettando di perdere la qualità per distruggere la struttura del Re bianco.',
        hintArrow: { from: 'c8', to: 'c3', color: 'green' },
        solutionExplanation:
          '11...Txc3! 12. bxc3 lascia il Re in c1 privo di protezione, isola a2 e c3 e apre il centro al gioco dinamico del Nero.',
        successFeedback: 'Eccellente! 11...Txc3! è uno dei sacrifici posizionali più istruttivi di tutta la teoria siciliana.',
        wrongFeedback: 'Colpisci la base difensiva del Re bianco in c3 sfruttando la tua Torre sulla colonna semiaperta c.',
      },
      {
        id: 'l3-03-s2',
        kind: 'practice',
        title: 'Sacrificio di pedone per linee aperte (Benko)',
        explanation:
          'Nel Gambetto Benko il Nero cede volontariamente un pedone sull’ala di Donna (...b5). Anche se il Bianco cattura in b5 e poi a6, il Nero ottiene due colonne completamente aperte (a e b) e un’iniziativa che dura fino al finale!',
        commentedSequence:
          '1...b5! 2. cxb5 a6! 3. bxa6 Axa6 — il Nero controlla le colonne a e b e impedisce al Bianco uno sviluppo tranquillo sull’ala di Re.',
        commonMistake:
          'Giocare passivamente 1...e6 o 1...d6 entrando in una difesa ristretta senza controgioco sull’ala di Donna.',
        prompt: 'Con il Nero, offri il sacrificio posizionale di pedone sul lato di Donna per aprire le colonne alle tue Torri!',
        fen: 'rnbqkb1r/pp1ppppp/5n2/2pP4/2P5/8/PP2PPPP/RNBQKBNR b KQkq - 0 3',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'b7', to: 'b5' }],
        highlights: [{ square: 'b5', color: 'orange' }],
        hintText: 'Spingi il pedone b7 in b5 (Gambetto Benko) per minare c4 e preparare ...a6.',
        hintArrow: { from: 'b7', to: 'b5', color: 'green' },
        solutionExplanation:
          '3...b5! attacca la base di c4 e apre la strada al futuro dominio delle colonne a e b.',
        successFeedback: 'Ottimo! Anche se il Bianco accetta il pedone, il Nero ottiene un’iniziativa duratura sulle colonne a e b.',
        wrongFeedback: 'Cerca il sacrificio posizionale d’ala che sfida il pedone bianco in c4.',
      },
      {
        id: 'l3-03-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Demolire lo scudo dell’arrocco (Txf6)',
        explanation:
          'Quando il Re nemico è arroccato corto e il Cavallo in f6 sostiene l’intera difesa, sacrificare una Torre per quel Cavallo spacca i pedoni davanti al Re e apre la diagonale dell’Alfiere verso h7.',
        commentedSequence:
          '1. Txf6! gxf6 (se 1...Axf6 2. Axh7+ e cadono gli altri pedoni) 2. Axh7+! Rg7 (o 2...Rh8) con attacco schiacciante della Regina su g6/h7!',
        commonMistake:
          'Cambiare prima l’Alfiere in f6 o ritirare la Torre, permettendo al Nero di consolidare la difesa.',
        prompt: 'Esercizio finale: calcola il sacrificio di qualità che sbreccia l’arrocco nero e inizia subito l’assalto su h7!',
        fen: '2r2rk1/pp1bqppp/2n1pn2/3p4/3P4/2PB1R2/PPQ2PPP/R1B3K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'f3', to: 'f6', reply: { from: 'g7', to: 'f6' } },
          { from: 'd3', to: 'h7' },
        ],
        highlights: [
          { square: 'f6', color: 'red' },
          { square: 'h7', color: 'orange' },
        ],
        hintText: 'Sacrifica la Torre per il Cavallo in f6 (1. Txf6!): dopo 1...gxf6 colpisci subito con 2. Axh7+!',
        hintArrow: { from: 'f3', to: 'f6', color: 'green' },
        solutionExplanation:
          '1. Txf6! distrugge i pedoni davanti al Re (1...gxf6) esponendo il Re nero a 2. Axh7+ seguito dall’entrata di Dc2.',
        successFeedback: 'Grande intuizione! Txf6! crea debolezze croniche sull’arrocco e un attacco vincente su tutte le case.',
        wrongFeedback: 'Sfrutta la posizione attiva della Torre in f3 per eliminare il guardiano chiave in f6.',
      },
    ],
  },
  {
    id: 'l3-04-sacrifici-tattici',
    levelId: 'avanzato',
    order: 4,
    title: 'Sacrifici tattici',
    objective: 'Calcolare sacrifici multipli ad alta precisione (Doppio Sacrificio d’Alfiere, Fegatello e batterie forzanti).',
    keyTakeaway: 'Nel sacrificio tattico ogni tempo è vitale: devi calcolare con esattezza le risposte difensive per verificare che il Re nemico non sfugga.',
    themeTag: 'Tattica avanzata',
    steps: [
      {
        id: 'l3-04-s1',
        kind: 'concept',
        title: 'Il Doppio Sacrificio d’Alfiere (Lasker–Bauer)',
        explanation:
          'Ideato dal campione del mondo Emanuel Lasker nel 1889: quando entrambi gli Alfieri puntano verso h7 e g7 senza difensori sull’ala di Re, sacrifichi PRIMA il primo Alfiere in h7 per attirare il Re, porti la Regina in h5+ per respingerlo e poi sacrifichi ANCHE il secondo Alfiere in g7!',
        commentedSequence:
          '1. Axh7+! Rxh7 2. Dh5+ Rg8 3. Axg7! Rxg7 4. Dg4+ Rh7 5. Tf3-h3 con matto inevitabile!',
        commonMistake:
          'Sacrificare subito in g7 prima di aver aperto h7 e portato la Regina in h5, oppure ritirarsi dopo il primo sacrificio.',
        prompt: 'Esegui le prime 3 mosse del leggendario doppio sacrificio d’Alfiere di Lasker–Bauer.',
        fen: '2r2rk1/pbqn1ppp/1p2p3/8/8/1P1B4/PB3PPP/2RQ1RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd3', to: 'h7', reply: { from: 'g8', to: 'h7' } },
          { from: 'd1', to: 'h5', reply: { from: 'h7', to: 'g8' } },
          { from: 'b2', to: 'g7' },
        ],
        arrows: [
          { from: 'd3', to: 'h7', color: 'green' },
          { from: 'b2', to: 'g7', color: 'red' },
        ],
        hintText: '1. Axh7+ Rxh7 2. Dh5+ Rg8 3. Axg7! Dopo 3...Rxg7 la Torre in f1 sale in f3-h3.',
        hintArrow: { from: 'd3', to: 'h7', color: 'green' },
        solutionExplanation:
          '1. Axh7+ Rxh7 2. Dh5+ Rg8 3. Axg7! spoglia completamente l’arrocco nero aprendo colonne alla Regina e alla Torre.',
        successFeedback: 'Storico! Il doppio sacrificio di Lasker–Bauer spoglia completamente il Re nero.',
        wrongFeedback: 'Inizia aprendo la casa h7 con scacco per attirare il Re sotto l’azione della Regina e dell’altro Alfiere.',
      },
      {
        id: 'l3-04-s2',
        kind: 'practice',
        title: 'Il sacrificio del Fegatello (Cxf7!)',
        explanation:
          'Nella Difesa dei Due Cavalli, se il Nero cattura imprudentemente in d5 con il Cavallo invece di giocare 5...Ca5, lascia esposto il punto f7 all’attacco congiunto di Cavallo e Alfiere. Il sacrificio 6. Cxf7! trascina il Re nero al centro sotto il fuoco di Donna e Cavallo!',
        commentedSequence:
          '6. Cxf7! Rxf7 (unica per non perdere la Regina in d8) 7. Df3+ Re6 8. Cc3 con attacco formidabile sul Re esposto al centro!',
        commonMistake:
          'Accontentarsi di 6. Axd5? Dxd5 perdendo tutta l’iniziativa dell’apertura.',
        prompt: 'Punizione teorica: il Nero ha appena sbagliato giocando ...Cxd5?. Sferra il sacrificio tematico del Fegatello!',
        fen: 'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'g5', to: 'f7' }],
        highlights: [{ square: 'f7', color: 'red' }],
        hintText: 'Sacrifica il Cavallo in f7 (6. Cxf7!) obbligando il Re a catturare per non perdere la Donna.',
        hintArrow: { from: 'g5', to: 'f7', color: 'green' },
        solutionExplanation:
          '6. Cxf7! attacca contemporaneamente Dd8 e Th8: dopo 6...Rxf7 segue 7. Df3+ Re6 8. Cc3 con pressione devastante su Cd5.',
        successFeedback: 'Ottimo! 6. Cxf7! costringe 6...Rxf7 7. Df3+ con attacco micidiale al centro.',
        wrongFeedback: 'Colpisci la casa più fragile dell’apertura nera forzando il Re a uscire in campo aperto.',
      },
      {
        id: 'l3-04-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Sfondamento tattico su f7',
        explanation:
          'Quando una batteria Donna + Alfiere punta f7 e hai una Torre pronta sulla colonna e, puoi sacrificare la Regina su f7 per attirare il difensore lontano dall’ottava traversa e concludere con lo scacco matto del corridoio!',
        commentedSequence:
          '1. Dxf7+! (sostenuta da Ac4): se 1...Txf7 segue 2. Te8# scacco matto; se invece 1...Rh8, allora 2. Dxf8# è ugualmente matto!',
        commonMistake:
          'Scambiare subito in e8 (1. Te8?? Txe8!) o sacrificare l’Alfiere (1. Axf7+?? Txf7!) perdendo tutto l’attacco.',
        prompt: 'Esercizio finale: calcola il sacrificio tattico su f7 che devia la Torre nera dall’ottava traversa e conclude con il matto forzato!',
        fen: '5rk1/2q2ppp/8/8/2B5/5Q2/8/4R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'f3', to: 'f7', reply: { from: 'f8', to: 'f7' } },
          { from: 'e1', to: 'e8' },
        ],
        highlights: [
          { square: 'f7', color: 'red' },
          { square: 'e8', color: 'orange' },
        ],
        hintText: '1. Dxf7+! (protetta da Ac4!) costringe 1...Txf7 (su 1...Rh8 segue 2. Dxf8#), poi 2. Te8# chiude la partita!',
        hintArrow: { from: 'f3', to: 'f7', color: 'green' },
        solutionExplanation:
          '1. Dxf7+! Txf7 distoglie Tf8 dalla prima traversa nera lasciando campo libero a 2. Te8# scacco matto.',
        successFeedback: 'Perfetto! Il sacrificio Dxf7+ devia Tf8 lasciando campo libero a Te8#.',
        wrongFeedback: 'Sfrutta la batteria Donna+Alfiere su f7 per attirare via il difensore dell’ottava traversa.',
        specificWrongFeedback: {
          'e1-e8': '1. Te8?? fallisce subito perché la Torre nera in f8 cattura direttamente 1...Txe8!',
          'c4-f7': '1. Axf7+? non basta: dopo 1...Txf7 2. Te8+ Tf8 il Nero blocca l’ottava traversa!',
        },
      },
    ],
  },
  {
    id: 'l3-05-strategia-posizionale',
    levelId: 'avanzato',
    order: 5,
    title: 'Strategia posizionale',
    objective: 'Applicare tre capisaldi posizionali: cambio dell’Alfiere cattivo, profilassi preventiva e attivazione del pezzo peggiore.',
    keyTakeaway: 'Quando non ci sono colpi tattici immediati, migliora la tua posizione con tre mosse chiave: cambia il pezzo peggiore, ferma il piano avversario (profilassi) e riposiziona i pezzi passivi.',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l3-05-s1',
        kind: 'concept',
        title: 'Cambiare l’Alfiere cattivo',
        explanation:
          'I tuoi pedoni centrali (c3, d4, e5) stanno tutti sulle case scure, bloccando l’Alfiere camposcuro in c1 ("Alfiere cattivo"). L’Alfiere nero in e7 invece è libero ("Alfiere buono"). In queste strutture la manovra strategica classica è portare il proprio Alfiere cattivo in a3 per scambiarlo con l’Alfiere buono dell’avversario!',
        commentedSequence:
          '1. Aa3! Axa3 2. Cxa3 (o prima 1...Te8 2. Axe7 Dxe7): scomparso l’Alfiere camposcuro nero, le case scure nel campo nero (d6, c5) diventano debolissime.',
        commonMistake:
          'Lasciare per tutta la partita l’Alfiere c1 chiuso in d2 o c1 dietro i propri pedoni scuri.',
        prompt: 'Riconosci il tuo pezzo peggiore e proponi subito lo scambio favorevole contro l’Alfiere buono dell’avversario!',
        fen: 'r2q1rk1/pp2bppp/2n1p3/3pP3/3P4/1PP2N2/P4PPP/R1BQ1RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c1', to: 'a3' }],
        arrows: [
          { from: 'c1', to: 'a3', color: 'green' },
          { from: 'a3', to: 'e7', color: 'orange' },
        ],
        hintText: 'Sposta Ac1 → a3 sulla diagonale aperta a3-f8 per cambiare l’Alfiere in e7.',
        hintArrow: { from: 'c1', to: 'a3', color: 'green' },
        solutionExplanation:
          '1. Aa3 scambia il tuo Alfiere cattivo (bloccato dai pedoni c3-d4-e5) per l’Alfiere buono nero in e7.',
        successFeedback: 'Strategia pura! Dopo Axa3 te ne liberi lasciando il Nero debole sulle case scure.',
        wrongFeedback: 'Individua l’Alfiere bianco bloccato dai pedoni e portalo sulla diagonale dove può scambiarsi con Ae7.',
      },
      {
        id: 'l3-05-s2',
        kind: 'practice',
        title: 'Profilassi contro l’espansione ...b5',
        explanation:
          'La "profilassi" (resa celebre da Nimzowitsch) consiste nel chiedersi sempre prima di attuare il proprio piano: "Qual è l’idea migliore del mio avversario?". Qui il Nero prepara chiaramente ...b7-b5-b4 per guadagnare spazio sull’ala di Donna e cacciare Cc3. Una sola mossa preventiva congela l’intero fianco!',
        commentedSequence:
          '1. a4! controlla b5 con pedone e Alfiere, impedendo ...b5 per tutto il mediogioco e fissando a6/b7.',
        commonMistake:
          'Concentrarsi solo sull’ala di Re lasciando che il Nero spinga ...b5 e ...b4 prendendo iniziativa.',
        prompt: 'Applica la profilassi: individua la spinta liberatrice che prepara il Nero e bloccala preventivamente!',
        fen: 'r1bq1rk1/1p1nbppp/p2pp3/8/4P3/2N1BN2/PPPQBPPP/R4RK1 w - - 0 10',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a2', to: 'a4' }],
        highlights: [{ square: 'b5', color: 'red' }],
        hintText: 'Spingi a2 → a4 per controllare b5 e bloccare per sempre ...b5!',
        hintArrow: { from: 'a2', to: 'a4', color: 'green' },
        solutionExplanation:
          '10. a4 ferma preventivamente ...b5 creando una morsa sull’ala di Donna nera prima di attaccare al centro.',
        successFeedback: 'Ottima profilassi! Con a4 hai tolto al Nero la spinta liberatrice ...b5.',
        wrongFeedback: 'Chiediti qual è la spinta di rottura del Nero sul lato di Donna e toglile la casa di spinta.',
      },
      {
        id: 'l3-05-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Migliorare il pezzo peggiore',
        explanation:
          'Regola pratica dei Grandi Maestri: individua qual è il pezzo meno attivo del tuo schieramento e trovagli una rotta verso case centrali attive. Qui il Cavallo in e1 non fa nulla, mentre le case c5 ed e5 chiamano un Cavallo!',
        commentedSequence:
          'Manovra classica: 1. Cd3! (riattiva il Cavallo verso c5 ed e5 e controlla f4) e poi 2. Cfe5 o 2. Cdc5.',
        commonMistake:
          'Spingere i pedoni attorno all’arrocco senza motivo quando hai un pezzo dormiente in prima traversa.',
        prompt: 'Esercizio finale: trova il pezzo bianco più passivo e avvialo sulla casa di transito che controlla sia c5 sia e5.',
        fen: '2r2rk1/pp2bppp/3qp3/3p4/3P4/4PN2/PP2BPPP/2R1NRK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e1', to: 'd3' }],
        highlights: [
          { square: 'c5', color: 'blue' },
          { square: 'e5', color: 'blue' },
        ],
        hintText: 'Riattiva il Cavallo fermo in e1 portandolo in d3, da cui vede sia c5 che e5!',
        hintArrow: { from: 'e1', to: 'd3', color: 'green' },
        solutionExplanation:
          '1. Cd3 libera la prima traversa per la Torre e proietta il Cavallo sugli avamposti chiave c5 ed e5.',
        successFeedback: 'Ottimo riposizionamento! Ora tutti i tuoi pezzi collaborano al massimo potenziale.',
        wrongFeedback: 'Individua il pezzo più inattivo sulla prima traversa e spostalo verso gli avamposti centrali.',
      },
    ],
  },
  {
    id: 'l3-06-case-forti-deboli',
    levelId: 'avanzato',
    order: 6,
    title: 'Case forti e case deboli',
    objective: 'Eliminare i difensori naturali di una casa debole per insediarvi un avamposto eterno.',
    keyTakeaway: 'Una casa debole diventa un vero avamposto solo quando elimini i pezzi avversari (soprattutto Cavalli e Alfieri dello stesso colore) che potrebbero scacciare il tuo occupante.',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l3-06-s1',
        kind: 'concept',
        title: 'Preparare la conquista dell’avamposto d5',
        explanation:
          'Nella struttura Boleslavsky (pedoni neri in c5, d6, e5) la casa d5 è debole per i pedoni, ma il Cavallo nero in f6 ancora la controlla: se saltassi subito in d5, il Nero cambierebbe ...Cxd5 exd5 perdendo il tuo prezioso Cavallo! Devi prima eliminare il difensore di d5!',
        commentedSequence:
          '1. Ag5! inchioda/minaccia Cf6; alla mossa dopo 2. Axf6 e solo allora 3. Cd5! occupa stabilmente la casa forte.',
        commonMistake:
          'Saltare subito in d5 prima di aver eliminato il Cavallo nero in f6: dopo ...Cxd5 exd5, la tua casa forte è chiusa da un tuo stesso pedone!',
        prompt: 'Prepara la conquista dell’avamposto d5 minacciando/inchiodando il suo difensore in f6!',
        fen: 'r2q1rk1/1p1b1ppp/p2p1n2/2p1p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 10',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c1', to: 'g5' }],
        arrows: [
          { from: 'c1', to: 'g5', color: 'green' },
          { from: 'g5', to: 'f6', color: 'red' },
        ],
        hintText: 'Gioca Ac1 → g5 per inchiodare o preparare il cambio del Cavallo in f6.',
        hintArrow: { from: 'c1', to: 'g5', color: 'green' },
        solutionExplanation:
          '10. Ag5 inchioda Cf6 alla Donna in d8 preparando Axf6 seguito dall’occupazione permanente di d5.',
        successFeedback: 'Perfetto! Con Ag5 prepari la conquista totale dell’avamposto d5.',
        wrongFeedback: 'Se salti subito in d5 permetti al Nero di cambiare in d5 chiudendo la colonna/avamposto: attacca prima Cf6!',
        specificWrongFeedback: {
          'c3-d5': 'Prematuro! Dopo 10. Cd5? Cxd5 11. exd5 i tuoi pezzi perdono il controllo dinamico di d5!',
        },
      },
      {
        id: 'l3-06-s2',
        kind: 'practice',
        title: 'Completare la sequenza dell’avamposto eterno',
        explanation:
          'Ora completa l’idea: elimina il Cavallo in f6 prima che il Nero giochi ...h6, poi piazza immediatamente il tuo Cavallo sulla casa forte d5 guadagnando anche un tempo sulla Regina!',
        commentedSequence:
          '1. Axf6! Dxf6 (se 1...gxf6 il Re nero resta aperto) 2. Cd5! guadagna un tempo sulla Regina e inchioda l’avamposto per sempre!',
        commonMistake:
          'Ritirare l’Alfiere g5 o aspettare lasciando che il Nero giochi ...Ae6 prendendo il controllo di d5.',
        prompt: 'Completa il piano in due mosse: rimuovi il difensore di d5 e insedia subito l’avamposto con guadagno di tempo!',
        fen: 'r2q1rk1/1p1b1ppp/p2p1n2/2p1p1B1/4P3/2NP1N2/PPP1BPPP/R2Q1RK1 w - - 0 11',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'g5', to: 'f6', reply: { from: 'd8', to: 'f6' } },
          { from: 'c3', to: 'd5' },
        ],
        highlights: [
          { square: 'f6', color: 'red' },
          { square: 'd5', color: 'green' },
        ],
        hintText: '1. Axf6 Dxf6 2. Cd5! — occupi l’avamposto attaccando la Regina nera!',
        hintArrow: { from: 'g5', to: 'f6', color: 'green' },
        solutionExplanation:
          '11. Axf6 Dxf6 12. Cd5! piazza un Cavallo eterno nel cuore della scacchiera attaccando subito la Regina nera.',
        successFeedback: 'Esecuzione da Gran Maestro! Il Cavallo in d5 non potrà più essere sloggiato da nessun pedone.',
        wrongFeedback: 'Elimina prima il difensore in f6 per poter insediare impunemente il Cavallo in d5.',
      },
      {
        id: 'l3-06-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · La "piovra" in sesta traversa',
        explanation:
          'Un Cavallo insediato stabilmente nella casa forte d6 (protetto da un pedone in d5) vale praticamente quanto una Torre perché taglia in due il campo avversario e toglie le case migliori ai pezzi difensivi.',
        commentedSequence:
          '1. Cd6! attacca b7, taglia la colonna d della Torre nera e costringe il Nero a subire passivamente o cedere la qualità.',
        commonMistake:
          'Scambiare troppo presto o giocare Td1-d2 senza sfruttare subito la casa forte d6 prima che il Nero la copra con ...Te7/...Rf8.',
        prompt: 'Esercizio finale: insedia il Cavallo nella casa forte più avanzata per paralizzare Torre e pedoni neri.',
        fen: '3r2k1/pp2pp1p/6p1/3P4/2N5/8/PP3PPP/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c4', to: 'd6' }],
        highlights: [{ square: 'd6', color: 'green' }],
        hintText: 'Salta in d6 sotto la protezione del tuo pedone d5: tagli Td8 e attacchi b7!',
        hintArrow: { from: 'c4', to: 'd6', color: 'green' },
        solutionExplanation:
          '1. Cd6 è protetto dal pedone d5, interrompe la colonna d della Torre nera e attacca b7.',
        successFeedback: 'Perfetto! Cd6 è una piovra nel campo nero che paralizza Torri e pedoni.',
        wrongFeedback: 'Piazza il Cavallo nella casa forte creata alle spalle dei pedoni neri davanti a Td8.',
      },
    ],
  },
  {
    id: 'l3-07-colonne-aperte-semiaperte',
    levelId: 'avanzato',
    order: 7,
    title: 'Colonne aperte e semiaperte',
    objective: 'Conquistare le colonne aperte, raddoppiare le Torri ("cannone di Alekhine") e invadere la settima traversa.',
    keyTakeaway: 'Una colonna aperta è utile solo se possiedi i punti d’ingresso (es. c7) per invadere la 7ª/8ª traversa o attaccare un bersaglio su colonna semiaperta.',
    themeTag: 'Torri e colonne',
    steps: [
      {
        id: 'l3-07-s1',
        kind: 'concept',
        title: 'Contendere la colonna aperta',
        explanation:
          'Una colonna è "aperta" quando è priva di pedoni (colonna c), ed è "semiaperta" quando contiene solo pedoni avversari. La regola d’oro delle Torri insegna: porta la Torre ancora inattiva sull’unica colonna aperta PRIMA che l’avversario ne prenda il possesso assoluto!',
        commentedSequence:
          '1. Tc1! attiva la Torre di a1 e lotta subito per il controllo della colonna c contro la possibile invasione nera.',
        commonMistake:
          'Muovere prima la Torre già ben piazzata (Te1) oppure spingere inutilmente h3 lasciando il dominio della colonna aperta al Nero.',
        prompt: 'Attiva la Torre più passiva portandola subito a dominare l’unica colonna aperta!',
        fen: 'r2q1rk1/pp1nbppp/4p3/3p4/3P4/3BPN2/PPQN1PPP/R3R1K1 w - - 0 11',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a1', to: 'c1' }],
        arrows: [{ from: 'a1', to: 'c1', color: 'green' }],
        hintText: 'Muovi Ta1 → c1 per prendere il controllo della colonna aperta c.',
        hintArrow: { from: 'a1', to: 'c1', color: 'green' },
        solutionExplanation:
          '11. Tc1 mette in gioco l’ultima Torre sull’unica colonna priva di pedoni e prepara l’invasione in c7.',
        successFeedback: 'Esatto! Tc1 attiva l’ultima Torre e minaccia invasioni su c7.',
        wrongFeedback: 'Porta la Torre ancora chiusa in a1 sulla colonna completamente priva di pedoni.',
      },
      {
        id: 'l3-07-s2',
        kind: 'practice',
        title: 'Invasione in settima traversa',
        explanation:
          'Controllare una colonna aperta serve a penetrare nella settima traversa nemica ("la traversa dei maiali"!), dove risiedono i pedoni di base (b7, f7, g7) e dove le Torri paralizzano il Re avversario.',
        commentedSequence:
          '1. Tc7! — sostenuta dalla Torre compagna in c1, la Torre invade la settima traversa attaccando contemporaneamente b7 e Ae7!',
        commonMistake:
          'Invadere con una Torre sola senza supporto (rischiando cambi o cacciate) anziché raddoppiare prima sulla colonna.',
        prompt: 'Le tue Torri sono già raddoppiate sulla colonna aperta c. Sfrutta il controllo per sferrare l’invasione decisiva!',
        fen: '5rk1/pp2bppp/4p3/3p4/3P4/4PN2/PPR1BPPP/2R3K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c2', to: 'c7' }],
        highlights: [
          { square: 'c7', color: 'green' },
          { square: 'b7', color: 'orange' },
          { square: 'e7', color: 'orange' },
        ],
        hintText: 'Spingi la Torre da c2 a c7: resta protetta da Tc1 e attacca insieme b7 ed e7!',
        hintArrow: { from: 'c2', to: 'c7', color: 'green' },
        solutionExplanation:
          '1. Tc7 invade la settima traversa protetta da Tc1, attaccando sia b7 sia l’Alfiere in e7.',
        successFeedback: 'Invasione letale! La Torre in settima traversa colpisce b7 ed e7 lasciando l’altra Torre a proteggerla.',
        wrongFeedback: 'Spingi la Torre di testa in settima traversa per colpire la base dei pedoni e i pezzi neri.',
      },
      {
        id: 'l3-07-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Cannone di Alekhine su colonna semiaperta',
        explanation:
          'Quando il tuo avversario ha un pedone arretrato su una colonna semiaperta (qui c6), accumula tutti i pezzi pesanti dietro l’altro su quella stessa colonna ("cannone di Alekhine") per rendere insostenibile la difesa!',
        commentedSequence:
          '1. Tfc1! raddoppia le Torri sulla colonna semiaperta c contro c6, minacciando Txc6 o l’ingresso di una Torre in c7.',
        commonMistake:
          'Accontentarsi di una sola Torre sulla colonna semiaperta lasciando all’avversario il tempo di cambiare le Torri.',
        prompt: 'Esercizio finale: raddoppia le forze sulla colonna semiaperta per rendere massima la pressione sul pedone arretrato c6.',
        fen: '3r2k1/pp3ppp/2p1p3/3p4/3P4/4PN2/PPR2PPP/5RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f1', to: 'c1' }],
        highlights: [{ square: 'c6', color: 'red' }],
        hintText: 'Porta la Torre di f1 in c1 formando il raddoppio contro c6!',
        hintArrow: { from: 'f1', to: 'c1', color: 'green' },
        solutionExplanation:
          '1. Tfc1 raddoppia sulla colonna semiaperta c moltiplicando la pressione sul pedone arretrato c6.',
        successFeedback: 'Perfetto! Le Torri raddoppiate su colonna semiaperta schiacciano la struttura nemica.',
        wrongFeedback: 'Porta anche la seconda Torre sulla colonna semiaperta c per creare una batteria contro c6.',
      },
    ],
  },
  {
    id: 'l3-08-pedoni-isolati-arretrati',
    levelId: 'avanzato',
    order: 8,
    title: 'Pedoni isolati e arretrati',
    objective: 'Bloccare e attaccare un pedone isolato avversario, oppure spingerlo dinamicamente quando appartiene al tuo schieramento.',
    keyTakeaway: 'Contro un pedone isolato: blocca la casa davanti con un Cavallo e cambia i pezzi per il finale. Con il pedone isolato: tieni i pezzi e cerca la spinta liberatrice d5!',
    themeTag: 'Strutture avanzate',
    steps: [
      {
        id: 'l3-08-s1',
        kind: 'concept',
        title: 'Bloccare il pedone isolato (Nimzowitsch)',
        explanation:
          'Contro un pedone di Donna isolato (qui d5), la regola strategica fondamentale è bloccare fisicamente la casa immediatamente davanti a esso (d4) piazzandovi un pezzo leggero — idealmente un Cavallo. Così impedisci all’avversario di spingere il pedone per liberarsi e controlli anche le case laterali!',
        commentedSequence:
          '1. Cd4! blocca per sempre il pedone d5 e non può essere scacciato da alcun pedone nero (e7/c7 mancano!).',
        commonMistake:
          'Catturare o cambiare in d5 o permettere al Nero di spingere ...d4 scambiando la sua debolezza.',
        prompt: 'Applica la prima regola contro il pedone isolato avversario bloccando la casa davanti a esso!',
        fen: '2rq1rk1/pp3ppp/2n2n2/3p4/8/2N1PN2/PP2BPPP/2RQ1RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f3', to: 'd4' }],
        arrows: [{ from: 'f3', to: 'd4', color: 'green' }],
        highlights: [{ square: 'd5', color: 'red' }],
        hintText: 'Salta con Cf3 → d4 per bloccare il pedone isolato d5.',
        hintArrow: { from: 'f3', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. Cd4 piazza un blocco ideale davanti al pedone isolato d5 impedendogli per sempre l’avanzata.',
        successFeedback: 'Manuale puro! Il Cavallo in d4 è intoccabile dai pedoni e paralizza d5.',
        wrongFeedback: 'Piazza un Cavallo esattamente nella casa davanti al pedone isolato d5.',
        specificWrongFeedback: {
          'c3-d5': '1. Cxd5?? regala un pezzo perché d5 è difeso da Cf6 e Dd8!',
        },
      },
      {
        id: 'l3-08-s2',
        kind: 'practice',
        title: 'Giocare con il pedone isolato: rottura dinamica d5!',
        explanation:
          'Quando invece sei TU a possedere il pedone di Donna isolato in d4, esso ti dà spazio e case d’avamposto (e5, c5), ma soffri nel finale. Quindi evita i cambi superflui e cerca la spinta dinamica d4-d5 appena la casa d5 non è controllata a sufficienza per liquidare la debolezza con vantaggio di attività!',
        commentedSequence:
          '1. d5! exd5 2. Cxd5 (o 1...Cb4 2. Ab1): la spinta d5 apre le linee ai due Alfieri e attiva tutti i pezzi bianchi!',
        commonMistake:
          'Giocare passivamente permettendo al Nero di piazzare un blocco in d5 e poi cambiare i pezzi uno a uno.',
        prompt: 'Questa volta il pedone isolato è tuo e il Nero non ha bloccato d5! Esegui la rottura dinamica per attivare tutti i tuoi pezzi.',
        fen: 'r2q1rk1/pp2bppp/2n1p3/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd4', to: 'd5' }],
        highlights: [{ square: 'd5', color: 'green' }],
        hintText: 'Spingi subito d4 → d5 prima che il Nero completi il blocco!',
        hintArrow: { from: 'd4', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. d5! rompe il centro al momento giusto: dopo ...exd5 Cxd5, il pedone isolato sparisce lasciando i pezzi bianchi attivi.',
        successFeedback: 'Eccellente! Quando la spinta d5 riesce, il pedone isolato si trasforma in energia pura.',
        wrongFeedback: 'Spingi il pedone isolato centrale al momento giusto prima che l’avversario blocchi d5.',
      },
      {
        id: 'l3-08-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Pressione sul pedone arretrato',
        explanation:
          'Un "pedone arretrato" (d6) è bloccato indietro rispetto ai compagni (e5) e non può avanzare senza cadere, lasciando inoltre un "buco" davanti a sé (d5). Qui l’unico pezzo che copre d5 ed e7/d6 è l’Alfiere nero in e7: eliminalo!',
        commentedSequence:
          '1. Ag5! attacca Ae7 (e minaccia Axf6 o Axe7 + Cd5) conquistando definitivamente il controllo della casa forte d5 e aumentando la pressione su d6.',
        commonMistake:
          'Spingere f4 o saltare subito con Cd5 perdendo il controllo posizionale dopo ...Axd5.',
        prompt: 'Esercizio finale: prepara la conquista di d5 e indebolisci la difesa di d6 attaccando il pezzo chiave in e7!',
        fen: '2r2rk1/pp1qbppp/3p4/4p3/4P3/2N1B3/PPPQ1PPP/2KR3R w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e3', to: 'g5' }],
        highlights: [
          { square: 'e7', color: 'orange' },
          { square: 'd5', color: 'green' },
        ],
        hintText: 'Porta l’Alfiere da e3 in g5 per cambiare o respingere Ae7.',
        hintArrow: { from: 'e3', to: 'g5', color: 'green' },
        solutionExplanation:
          '1. Ag5 forza lo scambio dell’Alfiere in e7 (che controlla d5 e difende d6), spianando la strada a Cd5.',
        successFeedback: 'Ottimo! Dopo Ag5 il Nero perde il controllo di d5 e fatica a difendere d6.',
        wrongFeedback: 'Cerca il modo più diretto per rimuovere o sfidare il difensore nero in e7.',
      },
    ],
  },
  {
    id: 'l3-09-finali-di-torre',
    levelId: 'avanzato',
    order: 9,
    title: 'Finali di torre',
    objective: 'Padroneggiare le posizioni teoriche fondamentali dei finali di Torre: Lucena, Philidor e Regola di Tarrasch.',
    keyTakeaway: 'Nei finali di Torre l’attività della Torre vale più di un pedone: tieni sempre la Torre dietro al pedone passato (Regola di Tarrasch) e memorizza Lucena e Philidor.',
    themeTag: 'Finali avanzati',
    steps: [
      {
        id: 'l3-09-s1',
        kind: 'concept',
        title: 'La Posizione di Lucena ("Costruire il Ponte")',
        explanation:
          'Quando il tuo pedone è in 7ª traversa con il tuo Re davanti e il Re nemico tagliato fuori, la Torre avversaria cerca di impedire al tuo Re di uscire dando scacchi verticali infiniti. La tecnica vincente (Lucena) consiste nel portare prima la tua Torre sulla 4ª traversa così da "costruire un ponte" per schermare gli scacchi quando il Re uscirà!',
        commentedSequence:
          '1. Td4! (qui 1...Txd4+ 2. Rxd4 promuove subito; se invece la Torre nera fosse in b1 e non potesse cambiare, dopo Rd7-c7-b6 gli scacchi da dietro si parano interponendo Td4 in d5!).',
        commonMistake:
          'Tentare di far uscire il Re subito senza aver prima portato la Torre sulla 4ª traversa: subisci scacchi perpetui.',
        prompt: 'Esegui l’idea chiave di Lucena costruendo il ponte sulla 4ª traversa protetto dal Re!',
        fen: '6k1/3P4/8/2K5/5R2/8/8/3r4 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'f4', to: 'd4', reply: { from: 'd1', to: 'd4' } },
          { from: 'c5', to: 'd4' },
        ],
        arrows: [{ from: 'f4', to: 'd4', color: 'green' }],
        hintText: 'Porta la Torre da f4 in d4 per bloccare la colonna d sotto la protezione di Rc5!',
        hintArrow: { from: 'f4', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. Td4! interrompe l’azione della Torre in d1: dopo 1...Txd4+ 2. Rxd4 il pedone d7 promuove indisturbato.',
        successFeedback: 'Perfetto! Hai costruito il ponte di Lucena: il pedone d7 promuove senza ostacoli.',
        wrongFeedback: 'Sposta la Torre sulla 4ª traversa per chiudere la colonna d con il supporto del tuo Re.',
      },
      {
        id: 'l3-09-s2',
        kind: 'practice',
        title: 'La Difesa di Philidor (3ª/6ª traversa)',
        explanation:
          'Quando difendi un finale di Torre con un pedone in meno e il tuo Re sta davanti al pedone, il metodo infallibile per pattare è la Difesa di Philidor: metti la Torre sulla TUA 3ª traversa (qui la 6ª traversa della scacchiera!) per impedire al Re bianco di avanzare oltre la 5ª. Appena il Bianco spinge il pedone in 6ª (togliendo il rifugio al proprio Re), la tua Torre va subito in fondo a dare scacchi infiniti da dietro!',
        commentedSequence:
          '1...Ta6! blocca Rd5 sulla 6ª traversa; quando il Bianco gioca 2. e6+, il Re nero aspetta passivo (2...Re7!) e poi Ta1-a2-a8 dà scacchi perpetui da dietro!',
        commonMistake:
          'Dare scacchi laterali o ritirarsi subito in ottava traversa permettendo al Re bianco di avanzare in e6 e creare minacce di matto!',
        prompt: 'Con il Nero, applica la Difesa di Philidor impedendo al Re bianco di passare e poi difenditi con precisione!',
        fen: '8/3k4/8/3KP3/8/8/8/r7 b - - 0 1',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [
          { from: 'a1', to: 'a6', reply: { from: 'e5', to: 'e6' } },
          { from: 'd7', to: 'e7' },
        ],
        highlights: [{ square: 'a6', color: 'green' }],
        hintText: '1...Ta6! sbarra la 6ª traversa; dopo 2. e6+ mantieni il controllo davanti al pedone con 2...Re7!',
        hintArrow: { from: 'a1', to: 'a6', color: 'green' },
        solutionExplanation:
          '1...Ta6! applica Philidor tenendo il Re bianco sotto la 6ª traversa; dopo 2. e6+ Re7 il Bianco non può progredire perché il Re non ha più riparo dagli scacchi da dietro.',
        successFeedback: 'Difesa perfetta! La sesta traversa di Philidor garantisce una patta teorica sicura.',
        wrongFeedback: 'Porta la Torre sulla 6ª traversa (3ª del Nero) per bloccare l’avanzata del Re bianco.',
        specificWrongFeedback: {
          'a1-d1': '1...Td1+? permette 2. Rc5 Re7 e poi il Re bianco sale ugualmente in c6/d6!',
        },
      },
      {
        id: 'l3-09-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · La Regola di Tarrasch',
        explanation:
          'Siegbert Tarrasch formulò una delle leggi più importanti degli scacchi: "La Torre appartiene DIETRO al pedone passato" (sia quando attacchi il tuo pedone sia quando fermi quello nemico). Perché? Perché man mano che il pedone avanza, il raggio della Torre dietro cresce, mentre una Torre davanti perde spazio fino a restare schiacciata!',
        commentedSequence:
          'Se giochi 1. a6? il Nero piazza 1...Ta4! dietro al tuo pedone congelandolo; invece 1. Ta2! occupa la colonna dietro al pedone e assicura la vittoria!',
        commonMistake:
          'Spingere subito 1. a6 senza mettere prima la Torre in a2, regalando la colonna "a" alla Torre nera!',
        prompt: 'Esercizio finale: applica la Regola di Tarrasch prima che la Torre nera si appropri della colonna a!',
        fen: '6k1/8/8/P7/4r3/8/3R2K1/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'a2' }],
        highlights: [{ square: 'a2', color: 'green' }],
        specificWrongFeedback: {
          'a5-a6': 'ERRORE CLASSICO! Se spingi subito 1. a6?, il Nero risponde 1...Ta4! piazzandosi dietro al tuo pedone passato e pattando facilmente!',
        },
        hintText: 'Porta la Torre in a2 alle spalle del tuo pedone passato (Td2 → a2) prima che lo faccia il Nero!',
        hintArrow: { from: 'd2', to: 'a2', color: 'green' },
        solutionExplanation:
          '1. Ta2! segue la Regola di Tarrasch mettendo la Torre dietro al pedone passato in a5 ed impedendo 1...Ta4.',
        successFeedback: 'Ottimo! Con Ta2 dietro al pedone passato la vittoria diventa tecnica e lineare.',
        wrongFeedback: 'Non spingere ancora il pedone: piazza prima la Torre dietro di esso!',
      },
    ],
  },
  {
    id: 'l3-10-finali-di-pedoni',
    levelId: 'avanzato',
    order: 10,
    title: 'Finali di pedoni',
    objective: 'Calcolare case chiave, spallata del Re e zugzwang nei finali puri di soli pedoni.',
    keyTakeaway: 'Nei finali di pedoni basta un singolo tempo per passare da vinto a patto: avanza col Re davanti al pedone, conquista le case chiave e sfrutta lo zugzwang.',
    themeTag: 'Finali avanzati',
    steps: [
      {
        id: 'l3-10-s1',
        kind: 'concept',
        title: 'Conquistare le case chiave davanti al pedone',
        explanation:
          'Per promuovere un pedone (es. d5) quando il Re nemico cerca di fermarlo, il tuo Re deve guidarlo conquistando una delle tre "case chiave" due traverse davanti al pedone (c7, d7, e7) oppure aggirando l’opposizione.',
        commentedSequence:
          '1. Re6! (aggira Rd8) Rd8 2. d6 Re8 3. d7+ Rd8 4. Rd6 e il Bianco vince facilmente!',
        commonMistake:
          'Spingere subito 1. d6+?? Re8 (o 1. d6? Re8!): perdi il controllo davanti al pedone e il finale diventa subito PATTA!',
        prompt: 'Calcola tutta la variante vincente di 3 mosse senza spingere troppo presto il pedone!',
        fen: '3k4/8/8/3PK3/8/8/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e5', to: 'e6', reply: { from: 'd8', to: 'e8' } },
          { from: 'd5', to: 'd6', reply: { from: 'e8', to: 'd8' } },
          { from: 'd6', to: 'd7' },
        ],
        arrows: [{ from: 'e5', to: 'e6', color: 'green' }],
        hintText: '1. Re6 Re8 2. d6 Rd8 3. d7! (così dopo Rc7 puoi giocare Re7!).',
        hintArrow: { from: 'e5', to: 'e6', color: 'green' },
        solutionExplanation:
          '1. Re6! aggira il Re nero per occupare la casa chiave davanti al pedone; dopo 1...Re8 2. d6 Rd8 3. d7! la promozione è forzata.',
        successFeedback: 'Preciso al millimetro! Hai garantito la promozione passando davanti al pedone.',
        wrongFeedback: 'Avanza prima con il Re per prendere controllo davanti al pedone, non spingere prematuramente.',
        specificWrongFeedback: {
          'd5-d6': 'PATTA! Spingere 1. d6? permette 1...Re8! (o 1...Rd7!) e con Re6 Rd8 il Nero tiene l’opposizione pattando.',
        },
      },
      {
        id: 'l3-10-s2',
        kind: 'practice',
        title: 'La spallata del Re sul bordo',
        explanation:
          'Quando il Re nemico sbarra la strada frontale, il tuo Re può "prendere a spallate" l’avversario spostandosi di lato davanti al pedone per forzare l’ingresso in 7ª traversa.',
        commentedSequence:
          '1. Rb6! Rd8 2. Rb7! (conquista una casa chiave di 7ª traversa) Re7 3. c6 e il pedone corre indisturbato in c8!',
        commonMistake:
          'Giocare subito 1. c6+? Rc8 (o Rd8) lasciando che il Re nero rimanga davanti al pedone c.',
        prompt: 'Aggira il Re nero con una manovra precisa del tuo Re prima di spingere il pedone in c6!',
        fen: '2k5/8/2K5/2P5/8/8/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'c6', to: 'b6', reply: { from: 'c8', to: 'd8' } },
          { from: 'b6', to: 'b7', reply: { from: 'd8', to: 'e7' } },
          { from: 'c5', to: 'c6' },
        ],
        highlights: [{ square: 'b7', color: 'green' }],
        hintText: '1. Rb6! Rd8 2. Rb7 Re7 3. c6! — hai spalancato la colonna c.',
        hintArrow: { from: 'c6', to: 'b6', color: 'green' },
        solutionExplanation:
          '1. Rb6! aggira il Re nero conquistando b7 (2. Rb7), togliendo c8 al difensore e lasciando strada libera a 3. c6.',
        successFeedback: 'Ottima tecnica! Non spingere mai il pedone troppo presto quando il Re può prima aprire la strada.',
        wrongFeedback: 'Fatti spazio lateralmente con il Re invece di spingere subito il pedone con scacco.',
        specificWrongFeedback: {
          'c6-b5': '1. Rb5? permette al Re nero di bloccare la strada con 1...Rb7! portando alla patta.',
        },
      },
      {
        id: 'l3-10-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Zugzwang e controllo di b8',
        explanation:
          'Quando il tuo Re è già in c6 davanti a b5, puoi calcolare l’esatta sequenza di spinte che mette il Re avversario in "zugzwang" (qualsiasi mossa faccia perde, o è costretto a cedere la casa di promozione).',
        commentedSequence:
          '1. b6 Rb8 2. b7 Ra7 3. Rc7! — il Re controlla b8 e il pedone promuove senza opposizione!',
        commonMistake:
          'Arretrare il Re o muovere in b6 col Re invece di calcolare concretamente l’avanzata 1. b6 Rb8 2. b7 Ra7 3. Rc7!',
        prompt: 'Esercizio finale: calcola l’esatta variante di 3 mosse che garantisce la promozione senza lasciare difesa.',
        fen: '2k5/8/2K5/1P6/8/8/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b5', to: 'b6', reply: { from: 'c8', to: 'b8' } },
          { from: 'b6', to: 'b7', reply: { from: 'b8', to: 'a7' } },
          { from: 'c6', to: 'c7' },
        ],
        highlights: [{ square: 'c7', color: 'green' }],
        hintText: '1. b6 Rb8 2. b7 Ra7 3. Rc7! Controlli b8 e promuovi subito dopo!',
        hintArrow: { from: 'b5', to: 'b6', color: 'green' },
        solutionExplanation:
          '1. b6 Rb8 2. b7 Ra7 3. Rc7! controlla direttamente la casa di promozione b8 e forza la vittoria.',
        successFeedback: 'Calcolo esatto! Il tuo Re in c7 chiude ogni speranza al Nero.',
        wrongFeedback: 'Verifica 1. b6 Rb8 2. b7 Ra7 3. Rc7: qui spingere subito il pedone vince forzatamente!',
      },
    ],
  },
  {
    id: 'l3-11-finali-pezzi-minori',
    levelId: 'avanzato',
    order: 11,
    title: 'Finali con pezzi minori',
    objective: 'Sfruttare il colore giusto dell’Alfiere con pedone di Torre, dominare l’Alfiere cattivo e sfondare con Alfieri contrari.',
    keyTakeaway: 'Con pedone di Torre e Alfiere: vinci solo se l’Alfiere controlla l’angolo di promozione! Con Alfieri di colore contrario: crea due pedoni passati distanti o una rottura forzata.',
    themeTag: 'Finali avanzati',
    steps: [
      {
        id: 'l3-11-s1',
        kind: 'concept',
        title: 'L’Alfiere del colore giusto con pedone di Torre',
        explanation:
          'Il pedone di Torre (colonna a o h) è un’eccezione celebre nei finali: se il Re nemico arriva davanti ad esso nell’angolo (h8), vinci SOLO se il tuo Alfiere controlla la casa d’angolo! Qui h8 è SCURA e il tuo Alfiere in e3 è camposcuro: puoi cacciarlo con scacco!',
        commentedSequence:
          '1. Ad4+! Rg8 (forzata perché h8 è controllata e g7 è controllata da Rg6) 2. h6! e il pedone promuove senza ostacoli!',
        commonMistake:
          'Spingere subito 1. h6?? — lascia il Re nero fermo in h8 e porta spesso allo stallo o alla perdita di tempi.',
        prompt: 'Il tuo Alfiere controlla il colore della casa di promozione h8! Caccia subito il Re dall’angolo e poi avanza il pedone.',
        fen: '7k/8/6K1/7P/8/4B3/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e3', to: 'd4', reply: { from: 'h8', to: 'g8' } },
          { from: 'h5', to: 'h6' },
        ],
        arrows: [
          { from: 'e3', to: 'd4', color: 'green' },
          { from: 'd4', to: 'h8', color: 'blue' },
        ],
        hintText: 'Gioca 1. Ad4+! Dopo 1...Rg8 spingi 2. h6 mantenendo il controllo su h8!',
        hintArrow: { from: 'e3', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. Ad4+ caccia il Re da h8 grazie alla grande diagonale scura a1-h8; dopo 1...Rg8 2. h6 il Bianco vince facilmente.',
        successFeedback: 'Perfetto! Perché Ad4 controlla h8, il Re nero non può rimanere nell’angolo.',
        wrongFeedback: 'Usa l’Alfiere per dare scacco sulla grande diagonale scura e togliere h8 al Re nero!',
      },
      {
        id: 'l3-11-s2',
        kind: 'practice',
        title: 'Cavallo buono contro Alfiere cattivo',
        explanation:
          'Quando i pedoni centrali dell’avversario sono fissati sul colore del suo stesso Alfiere (qui c5, d6 ed e5 su case scure bloccano l’Alfiere camposcuro f6!), quell’Alfiere diventa quasi un grosso pedone. Il tuo Cavallo invece può saltare sulle case del colore controllato dal tuo avversario con forza devastante!',
        commentedSequence:
          '1. Cd5! — attacca l’Alfiere in f6, domina l’avamposto centrale su casa scura e non può essere scacciato da alcun pedone!',
        commonMistake:
          'Scambiare pedoni aprendo il gioco (es. a4/b4? o d4?) permettendo all’Alfiere cattivo di attivarsi.',
        prompt: 'Sfrutta il contrasto strategico tra il tuo Cavallo e l’Alfiere nero chiuso dai suoi stessi pedoni!',
        fen: '6k1/pp3ppp/3p1b2/2p1p3/4P3/2NP4/PP3PPP/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c3', to: 'd5' }],
        highlights: [{ square: 'd5', color: 'green' }],
        hintText: 'Salta in d5 con il Cavallo: attacchi Af6 e occupi la casa forte eterna!',
        hintArrow: { from: 'c3', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Cd5 installa il Cavallo nell’avamposto permanente d5 dove l’Alfiere nero in f6 è costretto a scambiare o ritirarsi passivamente.',
        successFeedback: 'Dominio totale! Il Cavallo in d5 vale molto più dell’Alfiere chiuso dai suoi stessi pedoni.',
        wrongFeedback: 'Piazza il Cavallo nell’avamposto centrale da cui domina tutte le case scure e attacca Af6.',
      },
      {
        id: 'l3-11-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Sfondare con Alfieri contrari',
        explanation:
          'I finali con Alfieri di colore opposto sono famosi per la tendenza alla patta anche con due pedoni in meno. Per vincere devi creare una minaccia concreta di promozione imparabile tramite una rottura pedonale precisa!',
        commentedSequence:
          '1. b6! axb6 (se 1...a6 2. b7! e poi Aa6/Ac4, oppure se 1...axb6 2. a6!) e il pedone a corre fino ad a8 sotto la protezione dell’Alfiere campochiaro in d3!',
        commonMistake:
          'Spingere prima 1. a6??: il Nero blocca le case chiare con 1...Rf7 e l’Alfiere su case scure ferma entrambi i pedoni su a7/b6!',
        prompt: 'Esercizio finale: trova la rottura esatta che rende imparabile la promozione anche contro l’Alfiere di colore contrario!',
        fen: '6k1/p4p2/5bp1/PP6/8/3B4/6K1/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b5', to: 'b6', reply: { from: 'a7', to: 'b6' } },
          { from: 'a5', to: 'a6' },
        ],
        highlights: [
          { square: 'b6', color: 'orange' },
          { square: 'a8', color: 'green' },
        ],
        specificWrongFeedback: {
          'a5-a6': 'ERRORE STRATEGICO! Con 1. a6?? il Nero gioca 1...Ad4 e controlla in modo inattaccabile b6 e a7!',
        },
        hintText: '1. b6! Dopo 1...axb6, spingi 2. a6! e il pedone corre dritto in a8 protetto in a8 da Ad3!',
        hintArrow: { from: 'b5', to: 'b6', color: 'green' },
        solutionExplanation:
          '1. b6! sacrifica un pedone per aprire la colonna "a": dopo 1...axb6 2. a6!, a8 è una casa chiara controllata proprio dal tuo Ad3!',
        successFeedback: 'Splendida rottura! Nemmeno l’Alfiere di colore opposto può fermare a6-a7-a8.',
        wrongFeedback: 'Spingi prima il pedone che apre la strada all’altro verso una casa di promozione controllata dal tuo Alfiere!',
      },
    ],
  },
  {
    id: 'l3-12-pianificazione-lungo-termine',
    levelId: 'avanzato',
    order: 12,
    title: 'Pianificazione a lungo termine',
    objective: 'Scegliere il piano di mediogioco coerente con la direzione delle catene pedonali (ala di Donna vs ala di Re).',
    keyTakeaway: 'Regola delle catene di pedoni: attacca sul lato verso cui PUNTANO i tuoi pedoni (sul lato di Donna nella struttura Carlsbad; sul lato di Re quando hai e5-d4).',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l3-12-s1',
        kind: 'concept',
        title: 'Struttura Carlsbad: pianificare sul lato di Donna',
        explanation:
          'Nella celebre struttura di pedoni "Carlsbad" (Bianco c3-d4 vs Nero c6-d5), la tua maggioranza sull’ala di Re è bloccata al centro, mentre sull’ala di Donna hai 2 pedoni contro 3 (a2-b2 contro a7-b7-c6). Il piano strategico corretto a lungo termine è lanciare l’attacco di minoranza spingendo b4 → b5!',
        commentedSequence:
          '1. b4! prepara a4 e b5 per colpire c6 creando un pedone debole su colonna semiaperta o un pedone isolato in d5.',
        commonMistake:
          'Restare passivi sull’ala di Donna mentre il Nero costruisce un attacco sull’ala di Re con ...Ce4 e ...f5.',
        prompt: 'Leggi la struttura Carlsbad e avvia il piano strategico a lungo termine sul settore corretto!',
        fen: 'r2q1rk1/pp1nbppp/2p1p3/3p4/3P4/2PB1N2/PP1N1PPP/R2QR1K1 w - - 0 11',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b2', to: 'b4' }],
        arrows: [
          { from: 'b2', to: 'b4', color: 'green' },
          { from: 'b4', to: 'b5', color: 'blue' },
        ],
        hintText: 'Inizia l’espansione sull’ala di Donna spingendo b2 → b4 per preparare a4 e b5.',
        hintArrow: { from: 'b2', to: 'b4', color: 'green' },
        solutionExplanation:
          '11. b4 avvia il classico attacco di minoranza della struttura Carlsbad puntando poi a b5 per indebolire c6.',
        successFeedback: 'Ottimo inizio di piano! Seguiranno a4 e b5 per creare debolezze croniche su c6 e d5.',
        wrongFeedback: 'Sulla struttura Carlsbad i pedoni neri sull’ala di Donna sono 3 contro 2: avvia l’attacco di minoranza!',
      },
      {
        id: 'l3-12-s2',
        kind: 'practice',
        title: 'Catena puntata sull’ala di Re: costruire la batteria',
        explanation:
          'Quando il tuo centro ha la catena d4-e5 puntata verso l’ala di Re, il tuo vantaggio di spazio è tutto sul lato del Re nero e manca il Cavallo difensore in f6! Il piano a lungo termine è schierare la batteria Donna + Alfiere sulla diagonale b1-h7 per forzare ...g6 e poi attaccare le case scure.',
        commentedSequence:
          '1. Dd3! crea subito la minaccia Dxh7#: costretto a rispondere ...g6, il Nero indebolisce per sempre le case scure f6 e h6!',
        commonMistake:
          'Spostare la Regina su d2 o c2 dove non collabora con l’Alfiere c2 verso h7.',
        prompt: 'La tua catena di pedoni punta all’ala di Re. Costruisci subito la batteria d’attacco con l’Alfiere in c2!',
        fen: '2r2rk1/pp2bppp/2n1p3/3pP3/3P4/2P2N2/PPB2PPP/R2QR1K1 w - - 0 13',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd1', to: 'd3' }],
        highlights: [{ square: 'h7', color: 'red' }],
        hintText: 'Allinea la Regina dietro l’Alfiere c2 portandola in d3 per minacciare Dxh7#!',
        hintArrow: { from: 'd1', to: 'd3', color: 'green' },
        solutionExplanation:
          '13. Dd3 forma la batteria b1-h7 con Ac2, costringendo il Nero a indebolirsi con 13...g6.',
        successFeedback: 'Piano impeccabile! Dd3 costringe ...g6 indebolendo per sempre f6 e h6.',
        wrongFeedback: 'Piazza la Regina in linea con Ac2 sulla diagonale verso h7.',
      },
      {
        id: 'l3-12-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Valanga coordinata sull’ala di Re',
        explanation:
          'Con il centro chiuso e f4-e5 già piazzati, il Nero non può creare controgioco rapido sul lato opposto. Il piano vincente è sostenere la futura rottura f4-f5 aprendo colonne con la spinta di tutti i pedoni dell’ala di Re!',
        commentedSequence:
          '1. g4! controlla f5, prepara f4-f5 o g4-g5 e lancia l’assalto di massa sull’arrocco nero.',
        commonMistake:
          'Giocare subito 1. f5? senza sostegno (permettendo ...exf5 e lasciando e5 debole) invece di preparare con g4.',
        prompt: 'Esercizio finale: sostieni la futura rottura f5 e lancia la valanga di pedoni sull’ala di Re!',
        fen: 'r2q1rk1/pp1nbppp/2p1p3/3pP3/3P1P2/2N1BN2/PPPQ2PP/R4RK1 w - - 0 12',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'g2', to: 'g4' }],
        highlights: [{ square: 'f5', color: 'orange' }],
        specificWrongFeedback: {
          'f4-f5': 'Prematuro! Dopo 12. f5? exf5 il Nero blocca le case nere e indebolisce il tuo pedone e5.',
        },
        hintText: 'Spingi prima g2 → g4 per sostenere f5 e preparare l’apertura delle linee sul Re nero!',
        hintArrow: { from: 'g2', to: 'g4', color: 'green' },
        solutionExplanation:
          '12. g4 consolida f5 e prepara l’apertura della colonna f/g con f5 oppure g5.',
        successFeedback: 'Ottima pianificazione a lungo termine! Con g4 e f5 l’iniziativa sull’ala di Re diventa travolgente.',
        wrongFeedback: 'Sostieni prima la spinta f5 avanzando il pedone vicino sull’ala di Re.',
      },
    ],
  },
];
