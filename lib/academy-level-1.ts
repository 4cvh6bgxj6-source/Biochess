import type { AcademyLesson } from './academy-types';

export const ACADEMY_LEVEL_1_LESSONS: AcademyLesson[] = [
  {
    id: 'l1-01-introduzione',
    levelId: 'principiante',
    order: 1,
    title: 'Introduzione agli scacchi',
    objective: 'Comprendere lo scopo del gioco, il valore dei pezzi, l’alternanza dei turni e le prime mosse legali.',
    keyTakeaway: 'Gli scacchi si vincono dando scacco matto al Re avversario, sviluppando rapidamente i pezzi verso il centro (Pedone=1, Cavallo=3, Alfiere=3, Torre=5, Regina=9).',
    themeTag: 'Fondamenti',
    steps: [
      {
        id: 'l1-01-s1',
        kind: 'concept',
        title: 'La posizione di partenza e l’obiettivo',
        explanation:
          'All’inizio della partita ogni giocatore dispone di 16 pezzi: 8 pedoni (valore 1 punto), 2 cavalli (3), 2 alfieri (3), 2 torri (5), 1 regina (9) e 1 re (inestimabile). Il Bianco muove sempre per primo e i due giocatori si alternano una mossa a testa. L’obiettivo non è catturare tutti i pezzi, ma dare scacco matto al Re nemico controllando fin da subito le quattro case centrali (d4, e4, d5, e5).',
        commentedSequence:
          'Schema d’inizio classico: 1. e4 (conquista il centro e apre le linee a Regina e Alfiere) e5 (il Nero contesta il centro) 2. Cf3 (sviluppo con minaccia su e5) Cc6 (difesa naturale).',
        commonMistake:
          'Spingere subito i pedoni laterali (a3, h3, a4) per paura: non aiutano lo sviluppo e cedono il centro all’avversario.',
        prompt: 'Inizia la partita occupando il centro e aprendo le strade a Regina e Alfiere: gioca 1. e4.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'e4' }],
        arrows: [{ from: 'e2', to: 'e4', color: 'green' }],
        highlights: [
          { square: 'e4', color: 'green' },
          { square: 'd4', color: 'blue' },
          { square: 'd5', color: 'blue' },
          { square: 'e5', color: 'blue' },
        ],
        hintText: 'Seleziona il pedone davanti al Re bianco in e2 e portalo avanti di due case in e4.',
        hintArrow: { from: 'e2', to: 'e4', color: 'orange' },
        solutionExplanation:
          '1. e4 occupa una casa centrale, controlla d5 e f5 e libera immediatamente la diagonale f1-a6 per l’Alfiere e d1-h5 per la Regina.',
        successFeedback: 'Ottima apertura! Con 1. e4 occupi il centro e apri la strada a Regina e Alfiere.',
        wrongFeedback: 'Questa mossa non occupa il centro in modo efficace: all’inizio conviene spingere il pedone di Re in e4.',
        specificWrongFeedback: {
          'a2-a3': 'a3 è una mossa di bordo passiva: non controlla il centro e non libera alcun pezzo.',
          'h2-h3': 'h3 spreca un tempo prezioso all’apertura senza influenzare d4, e4, d5 ed e5.',
        },
      },
      {
        id: 'l1-01-s2',
        kind: 'practice',
        title: 'Sviluppare con una minaccia',
        explanation:
          'Dopo 1. e4 e5 i pedoni si fronteggiano al centro. Una delle regole pratiche più utili è sviluppare i pezzi leggeri (prima i Cavalli, poi gli Alfieri) verso il centro creando allo stesso tempo una minaccia utile.',
        commentedSequence:
          '1. e4 e5 2. Cf3! — il Cavallo entra in gioco verso il centro (controllando d4 ed e5) e attacca subito il pedone indifeso in e5.',
        commonMistake:
          'Portare fuori subito la Regina (2. Dh5?): dopo 2...Cc6 3. Ac4 g6!, la Regina viene cacciata perdendo tempi preziosi.',
        prompt: 'Sviluppa il Cavallo di Re verso il centro creando una minaccia diretta sul pedone nero in e5.',
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'g1', to: 'f3' }],
        arrows: [
          { from: 'g1', to: 'f3', color: 'green' },
          { from: 'f3', to: 'e5', color: 'orange' },
        ],
        hintText: 'Muovi il Cavallo da g1 alla casa centrale naturale f3.',
        hintArrow: { from: 'g1', to: 'f3', color: 'green' },
        solutionExplanation:
          '2. Cf3 sviluppa un pezzo leggero verso il centro, protegge il tuo arrocco e obbliga il Nero a difendere il pedone e5.',
        successFeedback: 'Perfetto! Cf3 sviluppa un pezzo e mette subito pressione sul pedone in e5.',
        wrongFeedback: 'Cerca lo sviluppo naturale di un pezzo leggero che attacchi subito il pedone e5.',
        specificWrongFeedback: {
          'd1-h5': 'Dh5 attacca e5 ma espone troppo presto la Regina: dopo 2...Cc6 3. Ac4 g6! dovrai ritirarla perdendo tempo.',
          'g1-h3': 'Ch3 mette il Cavallo sul bordo dove controlla pochissime case e non attacca il centro.',
        },
      },
      {
        id: 'l1-01-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Apertura armoniosa',
        explanation:
          'Il Nero ha difeso e5 con 2...Cc6. Ora conviene attivare un secondo pezzo leggero verso una diagonale aperta, puntando al punto più debole dello schieramento nero (f7, difeso solo dal Re) e liberando lo spazio per arroccare.',
        commentedSequence:
          'Sequenza completa: 1. e4 e5 2. Cf3 Cc6 3. Ac4! (sviluppo attivo + preparazione dell’arrocco corto O-O).',
        commonMistake:
          'Sviluppare l’Alfiere in d3: bloccherebbe il pedone d2, impedendo all’altro Alfiere in c1 di uscire.',
        prompt: 'Esercizio finale: sviluppa l’Alfiere di Re sulla sua diagonale più attiva puntando verso il punto debole f7.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKBNR w KQkq - 2 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f1', to: 'c4' }],
        highlights: [{ square: 'f7', color: 'red' }],
        hintText: 'Sposta l’Alfiere chiaro da f1 sulla diagonale a2-g8 fino alla casa c4.',
        hintArrow: { from: 'f1', to: 'c4', color: 'green' },
        solutionExplanation:
          '3. Ac4 sviluppa l’Alfiere verso il centro, punta direttamente a f7 (difeso solo dal Re) e libera f1 per arroccare subito.',
        successFeedback: 'Lezione completata! Ac4 sviluppa un nuovo pezzo e prepara anche l’arrocco.',
        wrongFeedback: 'Cerca una casa per l’Alfiere di Re che non blocchi il pedone d2 e punti verso f7.',
        specificWrongFeedback: {
          'f1-d3': 'Ad3 blocca il pedone d2, intrappolando l’Alfiere in c1 dietro i propri pedoni.',
        },
      },
    ],
  },
  {
    id: 'l1-02-scacchiera-coordinate',
    levelId: 'principiante',
    order: 2,
    title: 'La scacchiera e le coordinate',
    objective: 'Leggere colonne (a–h), traverse (1–8), orientamento della scacchiera e notazione algebrica italiana.',
    keyTakeaway: 'Ogni casa ha un indirizzo unico (colonna a-h + traversa 1-8). Regola di posizionamento: casa chiara in basso a destra (h1) e Donna sul proprio colore (Dd1 chiara, Dd8 scura).',
    themeTag: 'Coordinate',
    steps: [
      {
        id: 'l1-02-s1',
        kind: 'concept',
        title: 'Colonne, traverse e orientamento corretto',
        explanation:
          'La scacchiera è una griglia 8×8 di 64 case alternate chiare e scure. Dalla prospettiva del Bianco, le 8 colonne verticali vanno da sinistra a destra con le lettere a, b, c, d, e, f, g, h; le 8 traverse orizzontali vanno dal basso verso l’alto con i numeri 1–8. Ricorda le due regole d’oro per orientarla bene: la casa in basso a destra (h1) è sempre CHIARA, e la Donna inizia sempre sulla casa del proprio colore (d1 chiara, d8 scura).',
        commentedSequence:
          'Per trovare qualsiasi casa (es. e4): individua prima la lettera sulla riga inferiore (colonna e) e poi sali verticalmente fino al numero sulla sinistra (traversa 4).',
        commonMistake:
          'Leggere prima il numero e poi la lettera o scambiare l’angolo chiaro in basso a destra (a1 è scura, h1 è chiara).',
        prompt: 'Tocca direttamente la casa centrale e4 (colonna e, traversa 4).',
        fen: '7k/8/8/8/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'select_square',
        expectedSquares: ['e4'],
        highlights: [
          { square: 'e1', color: 'blue' },
          { square: 'a4', color: 'blue' },
        ],
        hintText: 'Segui la colonna "e" dal basso (dove c’è il Re bianco in e1) fino alla quarta riga.',
        solutionExplanation:
          'La casa e4 si trova all’incrocio tra la quinta colonna da sinistra (e) e la quarta traversa dal basso (4).',
        successFeedback: 'Esatto! Quella è la casa e4, una delle quattro case centrali della scacchiera.',
        wrongFeedback: 'Non è quella casa: incrocia la lettera "e" in basso con il numero "4" sul bordo sinistro.',
      },
      {
        id: 'l1-02-s2',
        kind: 'practice',
        title: 'Il centro sul lato di Donna e notazione',
        explanation:
          'In notazione algebrica italiana ogni pezzo ha un’iniziale maiuscola: R (Re), D (Donna/Regina), T (Torre), A (Alfiere), C (Cavallo). I pedoni NON hanno maiuscola: quando leggi "d5" si intende la casa d5 oppure il movimento di un pedone verso d5; "x" indica cattura, "+" scacco e "#" scacco matto.',
        commentedSequence:
          'Esempio pratico: "1. d4 d5 2. c4" significa pedone bianco in d4, pedone nero in d5, pedone bianco in c4 (Gambetto di Donna).',
        commonMistake:
          'Confondere d5 (nel campo del Nero, metà superiore) con d4 (nel campo del Bianco, metà inferiore).',
        prompt: 'Individua e tocca la casa centrale d5 (colonna d, traversa 5).',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        orientation: 'w',
        interaction: 'select_square',
        expectedSquares: ['d5'],
        highlights: [{ square: 'd4', color: 'blue' }],
        hintText: 'Trova la colonna "d" (quella della Donna bianca) e sali fino alla traversa 5.',
        solutionExplanation:
          'd5 si trova subito sopra d4 lungo la colonna d, nella metà superiore della scacchiera.',
        successFeedback: 'Ottimo! d5 è la casa centrale di fronte al pedone di Donna bianco.',
        wrongFeedback: 'Controlla la colonna "d" e conta cinque righe dal basso verso l’alto.',
      },
      {
        id: 'l1-02-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Tradurre la notazione sulla scacchiera',
        explanation:
          'Ora applica subito la notazione leggendo una mossa di pedone: quando vedi scritto semplicemente "d4" (senza R, D, T, A o C), significa che devi portare un pedone nella casa d4.',
        commentedSequence:
          '1. d4! — il pedone in d2 avanza di due case su d4 controllando c5 ed e5 e aprendo la diagonale dell’Alfiere c1.',
        commonMistake:
          'Confondere la colonna "d" (Donna) con la colonna "e" (Re).',
        prompt: 'Esercizio finale: esegui sulla scacchiera la mossa scritta in notazione come "1. d4".',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        hintText: 'Muovi il pedone davanti alla Donna bianca da d2 a d4.',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          'La notazione "d4" indica la spinta del pedone sulla colonna d fino alla quarta traversa (d2 → d4).',
        successFeedback: 'Perfetto! Hai collegato subito la notazione al movimento sulla scacchiera.',
        wrongFeedback: 'La notazione "d4" senza lettera maiuscola richiede di muovere il pedone sulla colonna d fino alla traversa 4.',
      },
    ],
  },
  {
    id: 'l1-03-movimento-pedone',
    levelId: 'principiante',
    order: 3,
    title: 'Come si muove il pedone',
    objective: 'Padroneggiare avanzata di 1 o 2 case alla prima mossa, blocco frontale e cattura diagonale.',
    keyTakeaway: 'Il pedone avanza solo in avanti (mai indietro), può fare 2 case solo dalla casa iniziale, ma cattura esclusivamente in diagonale di una casa in avanti.',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-03-s1',
        kind: 'concept',
        title: 'Avanzata normale e doppio passo iniziale',
        explanation:
          'Il pedone è l’unico pezzo che non può mai tornare indietro. Di norma avanza di 1 casa dritta davanti a sé (purché la casa sia vuota). Tuttavia, esclusivamente dalla sua casa di partenza (2ª traversa per il Bianco, 7ª traversa per il Nero), può scegliere se avanzare di 1 oppure di 2 case, a condizione che entrambe le case davanti siano libere.',
        commentedSequence:
          'Esempio pratico: da e2 il pedone può andare in e3 (1 casa) oppure subito in e4 (2 case). Una volta arrivato in e4 potrà poi avanzare solo di 1 casa alla volta (e5, e6...).',
        commonMistake:
          'Tentare il salto di 2 case con un pedone che si è già mosso dalla traversa iniziale, oppure provare a saltare sopra un pezzo in e3.',
        prompt: 'Sfrutta il doppio passo iniziale del pedone in e2 per portarlo subito al centro in e4.',
        fen: '7k/8/8/8/8/8/4P3/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'e4' }],
        arrows: [{ from: 'e2', to: 'e4', color: 'green' }],
        hintText: 'Seleziona il pedone in e2 e clicca su e4 (due case avanti).',
        hintArrow: { from: 'e2', to: 'e4', color: 'orange' },
        solutionExplanation:
          'Trovandosi ancora nella casa iniziale e2 con e3 ed e4 libere, il pedone può avanzare direttamente di 2 case in e4.',
        successFeedback: 'Corretto! Solo dalla casa di partenza il pedone può compiere il doppio passo.',
        wrongFeedback: 'In questo passaggio devi sfruttare il doppio passo iniziale fino a e4, non avanzare di una sola casa.',
        specificWrongFeedback: {
          'e2-e3': 'e3 è legale ma troppo prudente: dalla traversa iniziale il pedone può conquistare subito due case fino a e4.',
        },
      },
      {
        id: 'l1-03-s2',
        kind: 'practice',
        title: 'La cattura in diagonale',
        explanation:
          'Il pedone è l’unico pezzo degli scacchi che cattura in modo diverso da come cammina: avanza dritto ma NON può catturare il pezzo che sta dritto davanti a lui; cattura invece esclusivamente in diagonale in avanti di una sola casa.',
        commentedSequence:
          'Posizione: pedone bianco in e4, pedone nero in d5. Il Bianco gioca 1. exd5 (si legge: il pedone sulla colonna "e" cattura in d5).',
        commonMistake:
          'Provare a catturare dritto davanti a sé oppure all’indietro in diagonale.',
        prompt: 'Cattura il pedone nero in d5 utilizzando la regola della cattura diagonale del pedone.',
        fen: '7k/8/8/3p4/4P3/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e4', to: 'd5' }],
        arrows: [{ from: 'e4', to: 'd5', color: 'green' }],
        hintText: 'Muovi il pedone in e4 di una casa in diagonale avanti fino a d5.',
        hintArrow: { from: 'e4', to: 'd5', color: 'green' },
        solutionExplanation:
          'e4 → d5 (exd5) cattura in diagonale avanti di una casa e guadagna il pedone passato.',
        successFeedback: 'Bravo! Il pedone cattura in diagonale: exd5.',
        wrongFeedback: 'Ricorda: il pedone cattura solo in diagonale in avanti di una casa (e4 → d5).',
        specificWrongFeedback: {
          'e4-e5': 'Se spingi dritto in e5 lasci vivo il pedone nero in d5, che potrà correre verso la promozione!',
        },
      },
      {
        id: 'l1-03-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Superare il blocco frontale',
        explanation:
          'Due pedoni che si affrontano sulla stessa colonna (e5 contro e6) si bloccano a vicenda: nessuno dei due può avanzare né catturare l’altro frontalmente. L’unico modo per sbloccare il proprio pedone è catturare lateralmente in diagonale se c’è un bersaglio.',
        commentedSequence:
          'e5 non può andare in e6 (bloccato frontalmente), ma 1. exd6! cattura il pedone sulla colonna "d" e libera la corsa verso d8.',
        commonMistake:
          'Pensare che un pedone bloccato frontalmente sia paralizzato per sempre, dimenticando le sue due case diagonali davanti.',
        prompt: 'Esercizio finale: il tuo pedone in e5 è bloccato davanti da e6. Sbloccalo catturando il bersaglio vulnerabile!',
        fen: '7k/8/3pp3/4P3/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e5', to: 'd6' }],
        highlights: [{ square: 'e6', color: 'red' }],
        hintText: 'Il pedone in e6 ti blocca davanti, ma quello in d6 è sulla tua diagonale di cattura.',
        hintArrow: { from: 'e5', to: 'd6', color: 'green' },
        solutionExplanation:
          '1. exd6 cattura lateralmente il pedone nero in d6, superando il blocco di e6 e aprendo la via fino a d8.',
        successFeedback: 'Ottimo lavoro! Catturando in d6 hai superato il blocco frontale.',
        wrongFeedback: 'Controlla le case diagonali davanti al pedone in e5 invece di muovere il Re.',
      },
    ],
  },
  {
    id: 'l1-04-movimento-torre',
    levelId: 'principiante',
    order: 4,
    title: 'Come si muove la torre',
    objective: 'Usare la Torre su colonne e traverse libere e chiudere la partita sull’ultima traversa.',
    keyTakeaway: 'La Torre si muove in linea retta (colonne e traverse) di quante case vuole, non salta altri pezzi e vale 5 punti.',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-04-s1',
        kind: 'concept',
        title: 'Lungo colonne e traverse libere',
        explanation:
          'La Torre si muove in verticale (lungo le colonne) e in orizzontale (lungo le traverse) di qualsiasi numero di case libere, avanti, indietro, a destra o a sinistra. Non può mai saltare sopra un pezzo (proprio o avversario) e cattura fermandosi sulla casa del pezzo nemico incontrato sul percorso.',
        commentedSequence:
          'La colonna "a" da a2 ad a7 è completamente sgombra: 1. Txa7 attraversa 5 case in un solo tratto eliminando il pedone passato.',
        commonMistake:
          'Lasciare le Torri chiuse negli angoli (a1/h1) dietro i propri pedoni senza arroccare né aprire colonne.',
        prompt: 'Percorri l’intera colonna "a" per catturare il pedone nero pericoloso in a7.',
        fen: '7k/p7/8/8/8/8/R7/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a2', to: 'a7' }],
        arrows: [{ from: 'a2', to: 'a7', color: 'green' }],
        hintText: 'Sposta la Torre da a2 fino a a7 in un solo tratto rettilineo.',
        hintArrow: { from: 'a2', to: 'a7', color: 'green' },
        solutionExplanation:
          '1. Txa7 sfrutta l’azione a lungo raggio della Torre sulla colonna aperta eliminando subito il pedone nemico.',
        successFeedback: 'Esatto! La Torre colpisce a lunga distanza lungo le linee rette.',
        wrongFeedback: 'Muovi la Torre dritta lungo la colonna "a" fino a catturare direttamente il pedone in a7.',
      },
      {
        id: 'l1-04-s2',
        kind: 'practice',
        title: 'Cattura lungo la colonna aperta',
        explanation:
          'Una colonna si dice "aperta" quando non contiene alcun pedone, né bianco né nero. Le Torri raggiungono la massima potenza proprio sulle colonne aperte, da cui attaccano pezzi e invadono il campo nemico.',
        commentedSequence:
          'Colonna "d" completamente libera: 1. Txd5 elimina un Cavallo indifeso prima che possa fuggire.',
        commonMistake:
          'Attaccare da lontano senza verificare se il bersaglio possa scappare alla mossa dopo.',
        prompt: 'Cattura il Cavallo nero indifeso lungo la colonna aperta d.',
        fen: '7k/8/8/3n4/8/8/8/3RK3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd1', to: 'd5' }],
        arrows: [{ from: 'd1', to: 'd5', color: 'green' }],
        hintText: 'La Torre in d1 può risalire la colonna d fino a d5.',
        hintArrow: { from: 'd1', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Txd5 cattura subito il Cavallo indifeso sfruttando la colonna d completamente aperta.',
        successFeedback: 'Perfetto! Txd5 elimina un pezzo leggero avversario.',
        wrongFeedback: 'Sfrutta la colonna aperta d per catturare direttamente il Cavallo in d5.',
      },
      {
        id: 'l1-04-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Matto del corridoio',
        explanation:
          'I tre pedoni neri (f7, g7, h7) proteggono l’arrocco ma tolgono al proprio Re ogni casa di fuga in avanti. Se l’ottava traversa non è difesa da Torri o Regina avversarie, una sola mossa di Torre chiude immediatamente la partita.',
        commentedSequence:
          '1. Ta8# — la Torre controlla tutta l’ottava traversa e i pedoni in f7, g7 e h7 intrappolano il Re: è il celebre "matto del corridoio".',
        commonMistake:
          'Dimenticarsi di creare una casa d’aria ("luft", come h3 o g3) per il proprio Re quando le Torri si affrontano nel finale.',
        prompt: 'Esercizio finale: sfrutta i pedoni che chiudono il Re nero per dare scacco matto sull’ottava traversa.',
        fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a1', to: 'a8' }],
        highlights: [
          { square: 'f7', color: 'red' },
          { square: 'g7', color: 'red' },
          { square: 'h7', color: 'red' },
        ],
        hintText: 'Porta la Torre sulla casa a8 per controllare l’intera ottava traversa.',
        hintArrow: { from: 'a1', to: 'a8', color: 'green' },
        solutionExplanation:
          '1. Ta8# dà scacco lungo l’8ª traversa e il Re nero non può né coprire né catturare né salire sulla 7ª traversa bloccata dai suoi pedoni.',
        successFeedback: 'Scacco matto! Ta8# è il classico "matto del corridoio" con la Torre.',
        wrongFeedback: 'Cerca la mossa di Torre che raggiunge l’ottava traversa dando scacco al Re nero.',
      },
    ],
  },
  {
    id: 'l1-05-movimento-alfiere',
    levelId: 'principiante',
    order: 5,
    title: 'Come si muove l’alfiere',
    objective: 'Sfruttare le diagonali aperte e comprendere Alfiere campochiaro, camposcuro e coppia degli alfieri.',
    keyTakeaway: 'Ogni Alfiere si muove solo in diagonale senza saltare, resta per tutta la partita sul colore di partenza e vale circa 3 punti.',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-05-s1',
        kind: 'concept',
        title: 'L’Alfiere camposcuro e le diagonali',
        explanation:
          'L’Alfiere si sposta in diagonale, avanti o indietro, di quante case libere vuole, senza poter saltare alcun pezzo. Per la geometria della diagonale, un Alfiere che parte su una casa scura rimarrà per sempre sulle case scure, mentre l’altro rimarrà sempre sulle case chiare.',
        commentedSequence:
          'L’Alfiere in d2 controlla la diagonale scura d2-e3-f4-g5-h6: con 1. Axg5 cattura a distanza il pedone nero.',
        commonMistake:
          'Piazzare i propri pedoni sulle case dello stesso colore dell’Alfiere rimasto ("Alfiere cattivo"), trasformandolo in un pedone gigante bloccato.',
        prompt: 'Cattura il pedone nero in g5 muovendo l’Alfiere lungo la diagonale scura.',
        fen: '7k/8/8/6p1/8/8/3B4/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'g5' }],
        arrows: [{ from: 'd2', to: 'g5', color: 'green' }],
        hintText: 'Segui la diagonale da d2 passando per e3 e f4 fino a g5.',
        hintArrow: { from: 'd2', to: 'g5', color: 'green' },
        solutionExplanation:
          '1. Axg5 percorre tre case in diagonale sulle case scure eliminando il pedone avanzato.',
        successFeedback: 'Esatto! Axg5 cattura lungo la diagonale senza ostacoli.',
        wrongFeedback: 'Sposta l’Alfiere da d2 a g5 sulla diagonale delle case scure.',
      },
      {
        id: 'l1-05-s2',
        kind: 'practice',
        title: 'L’Alfiere campochiaro e la coppia',
        explanation:
          'Poiché ogni Alfiere controlla al massimo 32 case su 64 (un solo colore), possedere entrambi gli Alfieri ("coppia degli alfieri") è un enorme vantaggio strategico nelle posizioni aperte perché i due colori si completano a vicenda.',
        commentedSequence:
          'Da f3 l’Alfiere campochiaro taglia la diagonale h1-a8: 1. Axc6 cattura il Cavallo che siede su una casa chiara.',
        commonMistake:
          'Dimenticare che un pezzo avversario su casa scura è totalmente immune agli attacchi del tuo Alfiere campochiaro.',
        prompt: 'Cattura il Cavallo nero sulle case chiare lungo la diagonale libera.',
        fen: '4k3/8/2n5/8/8/5B2/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f3', to: 'c6' }],
        arrows: [{ from: 'f3', to: 'c6', color: 'green' }],
        hintText: 'Da f3 la diagonale chiara porta direttamente a c6.',
        hintArrow: { from: 'f3', to: 'c6', color: 'green' },
        solutionExplanation:
          '1. Axc6 attraversa le case chiare e3-d4-c5-c6 conquistando gratuitamente il Cavallo.',
        successFeedback: 'Ottimo! Axc6 elimina il Cavallo attraversando la diagonale chiara.',
        wrongFeedback: 'Controlla la diagonale verso sinistra in alto partendo da f3.',
      },
      {
        id: 'l1-05-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Cecchino sulla grande diagonale',
        explanation:
          'Un Alfiere piazzato in b2 o g2 controlla la "grande diagonale" di 8 case da un angolo all’altro della scacchiera: è una delle posizioni più letali (chiamata fianchetto) perché colpisce fin nell’arrocco opposto.',
        commentedSequence:
          '1. Axh8! — l’Alfiere attraversa tutta la scacchiera (b2-c3-d4-e5-f6-g7-h8) e cattura la Torre nell’angolo!',
        commonMistake:
          'Trascurare un Alfiere avversario in b2/g2 e lasciare scoperta la diagonale verso la propria Torre nell’angolo.',
        prompt: 'Esercizio finale: guarda tutta la grande diagonale da b2 e colpisci il bersaglio di maggior valore.',
        fen: '3qk2r/8/8/8/8/8/1B6/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b2', to: 'h8' }],
        hintText: 'Guarda tutta la diagonale scura da b2 fino all’angolo h8.',
        hintArrow: { from: 'b2', to: 'h8', color: 'green' },
        solutionExplanation:
          '1. Axh8 attraversa l’intera grande diagonale scura conquistando una Torre intera (5 punti).',
        successFeedback: 'Grande colpo! Axh8 vince una Torre intera lungo la diagonale.',
        wrongFeedback: 'Cerca la cattura più redditizia lungo la grande diagonale scura.',
      },
    ],
  },
  {
    id: 'l1-06-movimento-cavallo',
    levelId: 'principiante',
    order: 6,
    title: 'Come si muove il cavallo',
    objective: 'Padroneggiare il salto a "L", la capacità di scavalcare pezzi e il concetto di centralizzazione.',
    keyTakeaway: 'Il Cavallo salta a "L" (2+1), cambia colore di casa ad ogni mossa, può scavalcare qualsiasi pezzo ed è molto più forte al centro (8 case) che sul bordo (2–4 case).',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-06-s1',
        kind: 'concept',
        title: 'Il salto a "L" e il cambio di colore',
        explanation:
          'Il Cavallo si muove disegnando una "L": due case in orizzontale o verticale seguite da una casa perpendicolare (o viceversa). Una proprietà geometrica utilissima è che ogni salto porta il Cavallo su una casa di COLORE OPPOSTO rispetto a quella di partenza. Vale circa 3 punti.',
        commentedSequence:
          'Da d2 (casa chiara), il Cavallo salta due traverse avanti fino a d4 e una di lato fino a e4 (casa scura): 1. Cxe4.',
        commonMistake:
          'Mettere il Cavallo sul bordo (colonna a o h): controlla solo metà delle case ("Cavallo al bordo, cavallo balordo").',
        prompt: 'Cattura il Cavallo nero al centro in e4 con il tuo Cavallo in d2.',
        fen: '7k/8/8/8/4n3/8/3N4/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'e4' }],
        arrows: [{ from: 'd2', to: 'e4', color: 'green' }],
        hintText: 'Da d2 sali due traverse fino a d4 e spostati di una colonna a e4.',
        hintArrow: { from: 'd2', to: 'e4', color: 'green' },
        solutionExplanation:
          '1. Cxe4 esegue il salto a "L" dalla casa chiara d2 alla casa scura e4 catturando il Cavallo nemico.',
        successFeedback: 'Perfetto! Da casa chiara (d2) il Cavallo è atterrato su casa scura (e4).',
        wrongFeedback: 'Muovi il Cavallo da d2 a e4 seguendo il percorso a "L".',
      },
      {
        id: 'l1-06-s2',
        kind: 'practice',
        title: 'Scavalcare gli ostacoli',
        explanation:
          'Il Cavallo è l’UNICO pezzo della scacchiera capace di saltare sopra gli altri pezzi (sia propri che avversari). Cattura soltanto il pezzo sulla casa di atterraggio, ignorando tutto ciò che si trova sulle case intermedie.',
        commentedSequence:
          'I tre pedoni in c3, d3 ed e3 bloccherebbero Torri, Alfieri o Regine, ma non il Cavallo in d2 che salta direttamente in e4 catturando la Regina (1. Cxe4)!',
        commonMistake:
          'Dimenticare che un Cavallo può attaccare attraverso una muraglia chiusa di pedoni.',
        prompt: 'I tuoi pedoni sembrano bloccare il Cavallo, ma tu puoi scavalcarli per catturare la Donna nera!',
        fen: '7k/8/8/8/4q3/2PPP3/3N4/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'e4' }],
        arrows: [{ from: 'd2', to: 'e4', color: 'green' }],
        hintText: 'Il Cavallo in d2 scavalca d3 ed e3 e atterra direttamente sulla Regina in e4.',
        hintArrow: { from: 'd2', to: 'e4', color: 'green' },
        solutionExplanation:
          '1. Cxe4 scavalca i pedoni alleati senza ostacoli e conquista la Regina avversaria (9 punti).',
        successFeedback: 'Brillante! Cxe4 scavalca la muraglia di pedoni e vince la Donna.',
        wrongFeedback: 'Usa la capacità unica di salto del Cavallo da d2 per catturare la Regina in e4.',
      },
      {
        id: 'l1-06-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Forchetta reale di Cavallo',
        explanation:
          'Proprio perché i pezzi avversari non possono schermarsi dietro un altro pezzo contro un salto di Cavallo, il Cavallo è letale negli attacchi doppi simultanei ("forchette"), specialmente su Re e Regina.',
        commentedSequence:
          '1. Cd6+! attacca contemporaneamente il Re in e8 (scacco) e la Donna in c8: il Nero è costretto a spostare il Re e perde la Donna alla mossa seguente!',
        commonMistake:
          'Dimenticare che uno scacco di Cavallo NON si può parare interponendo un pezzo: o si cattura il Cavallo o si sposta il Re.',
        prompt: 'Esercizio finale: trova la casa da cui il Cavallo dà scacco al Re e attacca contemporaneamente la Donna.',
        fen: '2q1k3/8/8/5N2/8/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f5', to: 'd6' }],
        highlights: [
          { square: 'e8', color: 'red' },
          { square: 'c8', color: 'orange' },
        ],
        hintText: 'Salta verso la sesta traversa: dalla casa d6 raggiungi a "L" sia e8 che c8!',
        hintArrow: { from: 'f5', to: 'd6', color: 'green' },
        solutionExplanation:
          '1. Cd6+ dà scacco al Re in e8 e attacca la Regina in c8 nello stesso istante, vincendo la Donna alla mossa dopo.',
        successFeedback: 'Fantastico! Cd6+ è una forchetta reale imparabile: catturerai la Donna!',
        wrongFeedback: 'Cerca il salto di Cavallo da f5 che attacca nello stesso istante Ke8 e Dc8.',
        specificWrongFeedback: {
          'f5-g7': 'Cg7+ dà scacco al Re in e8, ma da g7 non attacca la Regina in c8.',
        },
      },
    ],
  },
  {
    id: 'l1-07-movimento-regina',
    levelId: 'principiante',
    order: 7,
    title: 'Come si muove la regina',
    objective: 'Combinare linee rette e diagonali con la Regina senza esporla agli attacchi prematuri.',
    keyTakeaway: 'La Regina unisce i movimenti di Torre e Alfiere, vale 9 punti e va sviluppata dopo i pezzi leggeri per non perdere tempi.',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-07-s1',
        kind: 'concept',
        title: 'Linee rette e diagonali combinate',
        explanation:
          'La Regina (o Donna) è il pezzo più potente della scacchiera: può muoversi sia come una Torre (colonne e traverse) sia come un Alfiere (diagonali), di quante case libere desidera, senza però poter saltare altri pezzi né muoversi a "L" come il Cavallo.',
        commentedSequence:
          'Da e2 la Regina può agire sulla diagonale e2-d3-c4-b5: 1. Dxb5 cattura immediatamente la Torre indifesa.',
        commonMistake:
          'Scambiare la propria Regina (9 punti) contro una sola Torre (5) o un pezzo minore (3), oppure dimenticare gli attacchi a "L" dei Cavalli nemici.',
        prompt: 'Colpisci in diagonale con la Regina catturando la Torre nera indifesa.',
        fen: '6k1/8/8/1r6/8/8/4Q3/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'b5' }],
        arrows: [{ from: 'e2', to: 'b5', color: 'green' }],
        hintText: 'La Regina in e2 vede direttamente b5 lungo la diagonale scura.',
        hintArrow: { from: 'e2', to: 'b5', color: 'green' },
        solutionExplanation:
          '1. Dxb5 sfrutta la mobilità diagonale della Regina per catturare una Torre indifesa.',
        successFeedback: 'Ottimo! Dxb5 sfrutta la precisione diagonale della Regina.',
        wrongFeedback: 'Cattura la Torre in b5 spostando la Regina in diagonale da e2.',
      },
      {
        id: 'l1-07-s2',
        kind: 'practice',
        title: 'Agire come Torre sulla colonna aperta',
        explanation:
          'La forza della Regina sta nella capacità di passare all’istante dal gioco diagonale a quello rettilineo. Quando l’ottava traversa non è difesa e i pedoni bloccano il Re avversario, la Regina chiude la partita esattamente come una Torre.',
        commentedSequence:
          '1. De8# — la Regina risale tutta la colonna "e" e dà scacco matto sull’ottava traversa.',
        commonMistake:
          'Dare scacchi laterali senza supporto (es. Da6+ o Db5+) che permettono al Re o alle difese di riorganizzarsi.',
        prompt: 'Sfrutta la colonna aperta "e" per dare scacco matto in una mossa con la Regina.',
        fen: '6k1/5ppp/8/8/8/8/4Q3/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'e8' }],
        arrows: [{ from: 'e2', to: 'e8', color: 'green' }],
        hintText: 'Sali con la Regina fino a e8 lungo la colonna aperta.',
        hintArrow: { from: 'e2', to: 'e8', color: 'green' },
        solutionExplanation:
          '1. De8# toglie f8 e d8 al Re nero mentre i pedoni in f7, g7, h7 bloccano la settima traversa.',
        successFeedback: 'Scacco matto! De8# chiude tutte le vie di fuga del Re nero.',
        wrongFeedback: 'Cerca la casa dell’ottava traversa raggiungibile lungo la colonna aperta e.',
      },
      {
        id: 'l1-07-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Il bacio della morte',
        explanation:
          'Da sola la Regina non può dare matto facilmente al centro, ma quando un altro pezzo (come l’Alfiere in c4) difende una casa attaccata al Re nemico, la Regina può avvicinarsi fino a toccarlo senza poter essere catturata!',
        commentedSequence:
          'Batteria Alfiere + Regina su f7: Ac4 controlla f7, quindi 1. Dxf7# (o Df7#) è scacco matto protetto ("bacio della morte").',
        commonMistake:
          'Avvicinare la Regina davanti al Re nemico SENZA verificare che la casa sia davvero difesa da un altro pezzo!',
        prompt: 'Esercizio finale: l’Alfiere in c4 protegge la casa f7. Concludi subito con lo scacco matto di Regina!',
        fen: '5k2/5ppp/8/8/2B5/5Q2/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f3', to: 'f7' }],
        arrows: [{ from: 'c4', to: 'f7', color: 'blue' }],
        highlights: [{ square: 'f7', color: 'green' }],
        hintText: 'La Regina in f7 è protetta dall’Alfiere in c4: il Re non può catturarla!',
        hintArrow: { from: 'f3', to: 'f7', color: 'green' },
        solutionExplanation:
          '1. Dxf7# (qui Df7#) dà scacco a contatto diretto: il Re non può catturare per la difesa di Ac4 e non ha case libere.',
        successFeedback: 'Matto perfetto! Df7# sfrutta la batteria tra Regina e Alfiere.',
        wrongFeedback: 'Guarda la casa f7 davanti al Re nero e l’Alfiere in c4 che la difende.',
        specificWrongFeedback: {
          'f3-a8': 'Da8+ dà scacco ma il Re può scappare in e7.',
        },
      },
    ],
  },
  {
    id: 'l1-08-movimento-re',
    levelId: 'principiante',
    order: 8,
    title: 'Come si muove il re',
    objective: 'Muovere il Re di una casa in sicurezza evitando le case controllate e imparando ad attivarlo nel finale.',
    keyTakeaway: 'Il Re muove di 1 casa in ogni direzione, non può mai andare in una casa attaccata (né toccare il Re nemico) e nel finale diventa un pezzo attivo fondamentale.',
    themeTag: 'Pezzi base',
    steps: [
      {
        id: 'l1-08-s1',
        kind: 'concept',
        title: 'Case legali e sicurezza dallo scacco',
        explanation:
          'Il Re si sposta di 1 sola casa in qualsiasi direzione (orizzontale, verticale o diagonale). Esiste un divieto assoluto: il Re non può MAI entrare o restare su una casa controllata da un pezzo avversario, e i due Re non possono mai trovarsi su case adiacenti (devono sempre mantenere almeno una casa tra loro).',
        commentedSequence:
          'L’Alfiere nero in f1 controlla la diagonale f1-e2-d3: muovere in d3 sarebbe illegale! Le case legali sicure sono d2, e3, f3 ed e1.',
        commonMistake:
          'Tentare di muovere il Re lungo la stessa linea d’attacco del pezzo che sta dando scacco (qui d3 rimane sulla diagonale di Af1).',
        prompt: 'L’Alfiere nero in f1 dà scacco al tuo Re in e2. Sposta il Re su una casa legale lontana dalla diagonale d’attacco (es. d2).',
        fen: '7k/8/8/8/8/8/4K3/5b2 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e2', to: 'd2' }],
        alternativeFirstMoves: [
          { from: 'e2', to: 'e3' },
          { from: 'e2', to: 'f3' },
          { from: 'e2', to: 'e1' },
        ],
        highlights: [
          { square: 'e2', color: 'red' },
          { square: 'd2', color: 'green' },
        ],
        hintText: 'La diagonale f1-e2-d3 è sotto tiro dell’Alfiere: sposta il Re in d2, e3 oppure f3.',
        hintArrow: { from: 'e2', to: 'd2', color: 'green' },
        solutionExplanation:
          'Rd2 (o Re3/Rf3/Re1) toglie il Re dalla diagonale scura f1-d3 controllata dall’Alfiere nero.',
        successFeedback: 'Ottimo riflesso! Hai tolto il Re dalla diagonale controllata dall’Alfiere.',
        wrongFeedback: 'Sposta il Re su una casa adiacente sicura fuori dalla diagonale f1-d3.',
      },
      {
        id: 'l1-08-s2',
        kind: 'practice',
        title: 'Il Re combattivo nel finale',
        explanation:
          'In apertura e mediogioco il Re va protetto dietro l’arrocco; ma nel finale di partita, quando le Regine sono sparite, il Re si trasforma in un pezzo d’attacco da portare verso il centro per catturare i pedoni deboli.',
        commentedSequence:
          '1. Rxd4! — invece di arretrare passivamente, il Re cattura il pedone avanzato avversario.',
        commonMistake:
          'Tenere il Re nascosto sull’ultima traversa durante il finale, lasciando che il Re nemico invada il centro.',
        prompt: 'Attiva il Re nel finale catturando il pedone nero indifeso adiacente.',
        fen: '7k/8/8/8/3p4/4K3/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e3', to: 'd4' }],
        arrows: [{ from: 'e3', to: 'd4', color: 'green' }],
        hintText: 'Il Re in e3 può catturare in diagonale il pedone in d4.',
        hintArrow: { from: 'e3', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. Rxd4 elimina subito il pedone passato nemico prima che possa correre verso d1.',
        successFeedback: 'Esatto! Rxd4 dimostra come il Re sia prezioso per fermare i pedoni nemici.',
        wrongFeedback: 'Muovi il Re di una casa in diagonale per catturare il pedone in d4.',
      },
      {
        id: 'l1-08-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Riconoscere le case proibite',
        explanation:
          'Qui due regole si combinano: la Torre nera in a2 taglia tutta la 2ª traversa (d2, e2, f2), mentre il Re nero in e6 controlla d5, e5 ed f5 impedendo al tuo Re di avvicinarsi a meno di una casa di distanza.',
        commentedSequence:
          'Le case d2, e2, f2 sono vietate per Ta2 e d4? No: e6 controlla d5, e5, f5, quindi d4, f4, d3, f3 sono tutte legali e sicure!',
        commonMistake:
          'Dimenticare che un Re avversario forma sempre attorno a sé un "muro" di 8 case proibite.',
        prompt: 'Esercizio finale: trova una casa avanzata e legale dove il Re è fuori sia dalla Torre in a2 sia dal Re in e6.',
        fen: '8/8/4k3/8/8/4K3/r7/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e3', to: 'd4' }],
        alternativeFirstMoves: [
          { from: 'e3', to: 'f4' },
          { from: 'e3', to: 'f3' },
          { from: 'e3', to: 'd3' },
        ],
        highlights: [
          { square: 'd2', color: 'red' },
          { square: 'e2', color: 'red' },
          { square: 'f2', color: 'red' },
        ],
        hintText: 'La 2ª traversa è tagliata da Ta2, ma in avanti d4 (e f4) sono perfettamente sicure.',
        hintArrow: { from: 'e3', to: 'd4', color: 'green' },
        solutionExplanation:
          'Rd4 (o Rf4) avanza senza entrare né sulla 2ª traversa (Ta2) né nelle case adiacenti a Re6.',
        successFeedback: 'Perfetto! Hai individuato subito le case sicure rispetto a Re e Torre.',
        wrongFeedback: 'Scegli una casa adiacente ad e3 che non sia sulla 2ª traversa e resti lontana da Re6.',
      },
    ],
  },
  {
    id: 'l1-09-scacco-e-matto',
    levelId: 'principiante',
    order: 9,
    title: 'Scacco e scacco matto',
    objective: 'Applicare le 3 difese allo scacco e riconoscere quando nessuna difesa legale esiste (scacco matto).',
    keyTakeaway: 'Sotto scacco esistono solo 3 risposte legali (Spostare il Re, Coprire la linea, Catturare l’attaccante); se tutte sono impossibili, la partita termina con lo Scacco Matto.',
    themeTag: 'Matto',
    steps: [
      {
        id: 'l1-09-s1',
        kind: 'concept',
        title: 'Le tre vie di salvezza dallo scacco',
        explanation:
          'Quando il Re è sotto scacco non puoi fare nessuna mossa che lasci il Re attaccato. Hai solo tre opzioni: 1) CATTURARE il pezzo che dà scacco; 2) COPRIRE (interporre) un pezzo sulla linea di tiro (non possibile contro Cavallo o scacco a contatto); 3) SPOSTARE il Re su una casa non attaccata.',
        commentedSequence:
          'La Torre nera in e2 è senza protezione! Invece di scappare con il Re, 1. Rxe2! elimina subito l’attaccante vincendo la Torre.',
        commonMistake:
          'Fuggire automaticamente con il Re ogni volta che si è sotto scacco, senza controllare se il pezzo attaccante possa essere catturato gratis!',
        prompt: 'La Torre nera ti dà scacco in e2, ma nessuno la protegge. Applica la prima regola di difesa dallo scacco!',
        fen: '6k1/8/8/8/8/8/4r3/4K2R w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e1', to: 'e2' }],
        highlights: [{ square: 'e2', color: 'red' }],
        hintText: 'Controlla se il pezzo che dà scacco in e2 è difeso: il tuo Re stesso può catturarlo!',
        hintArrow: { from: 'e1', to: 'e2', color: 'green' },
        solutionExplanation:
          '1. Rxe2 cattura il pezzo attaccante e trasforma una situazione di scacco in una vittoria immediata.',
        successFeedback: 'Ottimo! Rxe2 cattura il pezzo attaccante e risolve lo scacco vincendo la Torre.',
        wrongFeedback: 'Spostando il Re altrove lasceresti viva la Torre nera: verifica se puoi catturarla.',
        specificWrongFeedback: {
          'e1-d1': 'Rd1 esce dallo scacco ma lascia fuggire la Torre nera che invece era gratis in e2!',
          'e1-f1': 'Rf1 esce dallo scacco ma lascia viva la Torre avversaria senza motivo.',
        },
      },
      {
        id: 'l1-09-s2',
        kind: 'practice',
        title: 'Matto con due Torri (la scaletta)',
        explanation:
          'Il metodo più semplice per dare scacco matto con due Torri è "la scaletta": una Torre taglia la traversa davanti al Re nemico impedendogli di scendere, e l’altra Torre sferra lo scacco sulla traversa successiva respingendolo fino al bordo.',
        commentedSequence:
          'Tb7 toglie tutta la 7ª traversa al Re in e8; 1. Ta8# controlla l’8ª traversa chiudendo tutte e 5 le case di fuga.',
        commonMistake:
          'Mettere le due Torri sulla stessa traversa o lasciare che una ostruisca l’azione dell’altra.',
        prompt: 'La Torre in b7 taglia la settima traversa. Completa la scaletta con l’altra Torre dando matto in una mossa!',
        fen: '4k3/1R6/8/8/8/8/8/R5K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'a1', to: 'a8' }],
        arrows: [
          { from: 'b7', to: 'h7', color: 'blue' },
          { from: 'a1', to: 'a8', color: 'green' },
        ],
        hintText: 'La Torre in a1 può risalire direttamente fino a a8.',
        hintArrow: { from: 'a1', to: 'a8', color: 'green' },
        solutionExplanation:
          '1. Ta8# colpisce il Re sull’ottava traversa mentre Tb7 blocca d7, e7 ed f7.',
        successFeedback: 'Scacco matto! Le due Torri chiudono sia la 7ª che l’8ª traversa.',
        wrongFeedback: 'Sposta la Torre in a1 sull’ottava traversa per completare la scaletta.',
      },
      {
        id: 'l1-09-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Scegliere lo scacco matto definitivo',
        explanation:
          'Dare scacco NON basta per vincere: devi verificare tutte e 3 le possibili risposte del difensore. Qui i pedoni neri bloccano f7, g7 e h7, ma se lasci una casa di fuga il Nero continua a giocare.',
        commentedSequence:
          '1. Da8# toglie f8 ed e8 al Re nero senza lasciare alcuna fuga; invece 1. Dxf7+?? permetterebbe 1...Rh8 o 1...Rxf7.',
        commonMistake:
          'Giocare uno scacco vistoso (come Dxf7+) senza protezione, regalando la Regina!',
        prompt: 'Esercizio finale: trova l’unica mossa che dà scacco matto immediato al Re nero.',
        fen: '6k1/5ppp/8/8/8/5Q2/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        allowAnyCheckmate: true,
        expectedMoves: [{ from: 'f3', to: 'a8' }],
        specificWrongFeedback: {
          'f3-f7': 'Errore grave! 1. Dxf7+?? non è difesa e permette al Re nero di catturare la Regina (1...Rxf7) o fuggire in h8!',
          'f3-a3': 'Da3 non dà scacco e lascia al Nero il tempo di aprire una fuga con h6.',
        },
        hintText: 'La diagonale f3-a8 porta la Regina sull’ottava traversa, proprio come una Torre!',
        hintArrow: { from: 'f3', to: 'a8', color: 'green' },
        solutionExplanation:
          '1. Da8# controlla l’ottava traversa (f8 e g8) mentre i tre pedoni neri impediscono la salita in settima.',
        successFeedback: 'Scacco matto! Da8# colpisce il Re sull’ottava traversa senza vie di fuga.',
        wrongFeedback: 'Controlla se il Re nero può catturare la Regina o scappare in un’altra casa dopo il tuo scacco.',
      },
    ],
  },
  {
    id: 'l1-10-stallo',
    levelId: 'principiante',
    order: 10,
    title: 'Stallo',
    objective: 'Distinguere lo stallo (patta 0.5–0.5) dallo scacco matto ed evitarlo in vantaggio o cercarlo in svantaggio.',
    keyTakeaway: 'Lo stallo si verifica quando chi deve muovere NON è sotto scacco e non ha alcuna mossa legale disponibile: la partita finisce subito in patta!',
    themeTag: 'Regole speciali',
    steps: [
      {
        id: 'l1-10-s1',
        kind: 'concept',
        title: 'Evitare lo stallo quando si domina',
        explanation:
          'Attenzione alla differenza vitale: nello Scacco Matto il Re è sotto scacco e non può muoversi; nello STALLO il Re NON è sotto scacco ma né il Re né alcun altro suo pezzo ha una mossa legale. Il risultato dello stallo è sempre PATTA (mezzo punto ciascuno), anche se hai una Regina in più!',
        commentedSequence:
          'Con 1. Dc7? il Re in a8 non è sotto scacco, ma Rb6 toglie a7 e Dc7 toglie b7 e b8: è STALLO! Invece 1. Dc8# (o 1. Da1#) dà SCACCO MATTO immediato.',
        commonMistake:
          'Avvicinare la Regina a distanza di "salto di Cavallo" dal Re avversario all’angolo (Dc7 contro Ra8), togliendogli tutte le case senza dargli scacco!',
        prompt: 'Attenzione: se chiudi il Re senza dargli scacco regali la patta per stallo! Trova invece lo scacco matto.',
        fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        allowAnyCheckmate: true,
        expectedMoves: [{ from: 'c1', to: 'c8' }],
        specificWrongFeedback: {
          'c1-c7': 'STALLO! Con Dc7 il Re in a8 non è sotto scacco, ma b8, b7 e a7 sono tutte controllate: butti via una vittoria certa!',
          'c1-b2': 'STALLO! Con Db2 il Re in a8 resta privo di mosse legali senza essere sotto scacco.',
        },
        highlights: [
          { square: 'c7', color: 'red' },
          { square: 'a8', color: 'orange' },
        ],
        hintText: 'Lascia che la tua mossa dia scacco diretto al Re in a8 senza via d’uscita (es. Dc8#).',
        hintArrow: { from: 'c1', to: 'c8', color: 'green' },
        solutionExplanation:
          '1. Dc8# attacca direttamente a8 e controlla b8, mentre Rb6 controlla a7 e b7: è scacco matto.',
        successFeedback: 'Perfetto! Hai evitato la trappola dello stallo dando subito scacco matto.',
        wrongFeedback: 'Verifica prima se il Re avversario sarà sotto scacco o se gli togli solo le case di fuga.',
      },
      {
        id: 'l1-10-s2',
        kind: 'practice',
        title: 'Risorsa difensiva: forzare lo stallo',
        explanation:
          'Lo stallo può diventare la tua ancora di salvezza quando sei molto sotto di materiale: se riesci a sacrificare tutti i pezzi mobili costringendo l’avversario a catturarli e lasciando il tuo Re senza mosse legali (e non sotto scacco), salvi la patta!',
        commentedSequence:
          'Il tuo Re in a1 è già bloccato (Tb2 taglia a2/b1/b2) e il pedone a2 è bloccato. Con 1. Dxg7+! forzi 1...Rxg7: ora tocca al Bianco che non ha mosse legali → STALLO!',
        commonMistake:
          'Arrendersi troppo presto in finale senza controllare se esistono sacrifici forzanti da "disperato" verso lo stallo.',
        prompt: 'Sei sotto di Donna e due Torri! Trova lo scacco sacrificale che costringe il Nero a mettere in stallo il tuo Re.',
        fen: '5rk1/5pp1/8/2q5/8/p5Q1/Pr6/K7 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'g3', to: 'g7', reply: { from: 'g8', to: 'g7' } }],
        arrows: [{ from: 'g3', to: 'g7', color: 'green' }],
        hintText: 'Cattura in g7 con la Regina dando scacco: il Re nero è costretto a catturarla!',
        hintArrow: { from: 'g3', to: 'g7', color: 'green' },
        solutionExplanation:
          '1. Dxg7+! obbliga 1...Rxg7; a quel punto il Bianco deve muovere ma il pedone a2 è bloccato e il Re in a1 non ha case legali senza entrare sotto scacco.',
        successFeedback: 'Geniale! Dopo 1. Dxg7+! Rxg7 il tuo Re in a1 è completamente bloccato senza essere sotto scacco: è stallo e salvi mezza posta!',
        wrongFeedback: 'Cerca uno scacco con sacrificio di Regina che obblighi l’avversario a catturarla lasciandoti senza mosse.',
      },
      {
        id: 'l1-10-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Mai regalare la patta',
        explanation:
          'Nelle partite rapide accade spessissimo di commettere stallo proprio a un passo dal matto. Prima di muovere chiediti sempre: "Se non do scacco, l’avversario ha almeno una mossa legale?"',
        commentedSequence:
          '1. Df6?? toglierebbe g7 e g8 al Re in h8 causando stallo; 1. Dg7# (o Df8#) chiude la partita.',
        commonMistake:
          'Giocare Df6 credendo sia una mossa preparatoria innocua quando il Nero non ha altri pedoni da muovere.',
        prompt: 'Esercizio finale: trova lo scacco matto immediato facendo attenzione a non commettere stallo!',
        fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        allowAnyCheckmate: true,
        expectedMoves: [{ from: 'f7', to: 'g7' }],
        specificWrongFeedback: {
          'f7-f6': 'STALLO! Dopo Df6 il Re in h8 non è sotto scacco ma g8 e g7 sono bloccate e h7 è controllata dal Re in g6.',
          'f7-e7': 'De7 controlla g7 e g8 lasciando quasi in stallo il Nero (gli resterebbe solo Rh8? No, nemmeno quella! È STALLO su h8!).',
        },
        highlights: [{ square: 'f6', color: 'red' }],
        hintText: 'La Regina protetta dal tuo Re in g6 può dare matto in g7 o sull’ottava traversa!',
        hintArrow: { from: 'f7', to: 'g7', color: 'green' },
        solutionExplanation:
          '1. Dg7# è protetta da Rg6 e dà scacco matto diretto; Df6 o De7 invece avrebbero causato stallo.',
        successFeedback: 'Eccellente! Dg7# (o Df8#) chiude la partita evitando lo stallo in f6.',
        wrongFeedback: 'Verifica che la mossa dia scacco diretto invece di limitarsi a togliere le case di fuga.',
      },
    ],
  },
  {
    id: 'l1-11-arrocco',
    levelId: 'principiante',
    order: 11,
    title: 'Arrocco',
    objective: 'Conoscere tutte le 5 condizioni ufficiali dell’arrocco corto (O-O) e lungo (O-O-O).',
    keyTakeaway: 'Puoi arroccare solo se: 1) Re e quella Torre non si sono mai mossi; 2) lo spazio tra loro è vuoto; 3) il Re non è sotto scacco; 4) il Re non attraversa né 5) atterra su case attaccate.',
    themeTag: 'Regole speciali',
    steps: [
      {
        id: 'l1-11-s1',
        kind: 'concept',
        title: 'L’arrocco corto (O-O) e le sue regole',
        explanation:
          'L’arrocco è l’unica mossa in cui sposti due pezzi nello stesso turno: il Re avanza di 2 case verso una Torre (e1 → g1 nell’arrocco corto) e la Torre salta dall’altra parte (h1 → f1). È sempre considerato una mossa di Re: tocca prima il Re e portalo in g1. Le 5 condizioni di validità sono: né Re né Torre si sono mai mossi; le case tra loro sono vuote; il Re non è sotto scacco; il Re non attraversa una casa attaccata; il Re non arriva su una casa attaccata.',
        commentedSequence:
          'Dopo 1. e4 e5 2. Cf3 Cc6 3. Ac4 Cf6, le case f1 e g1 sono vuote e non attaccate: 4. O-O mette il Re al sicuro e porta la Torre in f1.',
        commonMistake:
          'Pensare di poter arroccare "per uscire dallo scacco" oppure spostare prima la Torre in f1 e perdere per sempre il diritto d’arrocco.',
        prompt: 'Metti al sicuro il Re eseguendo l’arrocco corto (O-O): sposta il Re di due case verso la Torre di Re.',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e1', to: 'g1' }],
        arrows: [
          { from: 'e1', to: 'g1', color: 'green' },
          { from: 'h1', to: 'f1', color: 'blue' },
        ],
        hintText: 'Seleziona il Re in e1 e portalo sulla casa g1 (la Torre in h1 salterà automaticamente in f1).',
        hintArrow: { from: 'e1', to: 'g1', color: 'green' },
        solutionExplanation:
          'O-O sposta Re1 → g1 e Th1 → f1 in un’unica mossa, proteggendo il Re dietro i pedoni f2-g2-h2.',
        successFeedback: 'Perfetto! O-O mette il Re al riparo dietro i pedoni e attiva la Torre in f1.',
        wrongFeedback: 'Per eseguire l’arrocco corto devi selezionare il Re in e1 e muoverlo di due case in g1.',
        specificWrongFeedback: {
          'h1-f1': 'Muovendo solo la Torre in f1 perdi per sempre il diritto di arroccare corto! Devi invece muovere il Re in g1.',
        },
      },
      {
        id: 'l1-11-s2',
        kind: 'practice',
        title: 'L’arrocco lungo (O-O-O) e il transito della Torre',
        explanation:
          'Nell’arrocco lungo (O-O-O) il Re si sposta sempre di 2 case verso sinistra (e1 → c1) mentre la Torre di a1 si colloca in d1. Dettaglio importante delle regole ufficiali: le case di transito vietate agli attacchi nemici valgono SOLO per il Re (d1 e c1), mentre la Torre in a1 o la casa b1 possono anche essere sotto attacco!',
        commentedSequence:
          'Con b1, c1 e d1 libere e né d1 né c1 attaccate, 5. O-O-O porta la Torre direttamente sulla colonna centrale d1.',
        commonMistake:
          'Rinunciare all’arrocco lungo credendo che sia vietato quando b1 (attraversata solo dalla Torre) è controllata da un Alfiere nemico.',
        prompt: 'Esegui l’arrocco lungo (O-O-O) per mettere al sicuro il Re e attivare la Torre in d1.',
        fen: 'r3kbnr/pppqpppp/2n5/3p4/3P1B2/2N5/PPPQPPPP/R3KBNR w KQkq - 4 5',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e1', to: 'c1' }],
        arrows: [
          { from: 'e1', to: 'c1', color: 'green' },
          { from: 'a1', to: 'd1', color: 'blue' },
        ],
        hintText: 'Muovi il Re di due case verso sinistra, da e1 a c1.',
        hintArrow: { from: 'e1', to: 'c1', color: 'green' },
        solutionExplanation:
          'O-O-O sposta Re1 → c1 e Ta1 → d1, mettendo subito la Torre sulla colonna centrale d.',
        successFeedback: 'Ottimo! O-O-O mette subito la Torre sulla colonna centrale d1.',
        wrongFeedback: 'Per fare arrocco lungo muovi il Re in e1 di due case fino a c1.',
      },
      {
        id: 'l1-11-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Sbloccare un arrocco impedito',
        explanation:
          'In questa posizione NON puoi arroccare corto perché l’Alfiere nero in a6 taglia la diagonale a6-f1 controllando la casa di transito f1 (il Re non può attraversare una casa attaccata). Prima di arroccare devi chiudere quella diagonale!',
        commentedSequence:
          'Poiché f1 è attaccata da Aa6, O-O è illegale. Spingendo 1. d3 (protetto da c2), il Bianco chiude la diagonale a6-f1 e sblocca l’arrocco per il turno successivo.',
        commonMistake:
          'Spostare il Re manualmente in f1 o e2 rinunciando definitivamente al diritto di arroccare, quando bastava interporre un pedone.',
        prompt: 'Esercizio finale: non puoi arroccare perché f1 è controllata da Aa6. Chiudi quella diagonale per rendere legale O-O!',
        fen: 'r2qk2r/ppp2ppp/b1n2n2/3pp3/4P3/1BN2N2/PPPP1PPP/R1BQK2R w KQkq - 2 7',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd3' }],
        alternativeFirstMoves: [
          { from: 'e4', to: 'd5' },
          { from: 'd1', to: 'e2' },
          { from: 'd2', to: 'd4' },
        ],
        highlights: [
          { square: 'a6', color: 'red' },
          { square: 'f1', color: 'red' },
        ],
        hintText: 'Chiudi la diagonale a6-f1 spingendo il pedone d2 in d3 (oppure porta De2).',
        hintArrow: { from: 'd2', to: 'd3', color: 'green' },
        solutionExplanation:
          '1. d3 sbarra la diagonale dell’Alfiere in a6 verso f1, permettendo al Bianco di eseguire O-O alla mossa seguente.',
        successFeedback: 'Giusto! Chiudendo la diagonale a6-f1 con d3 o De2 rendi di nuovo legale l’arrocco corto.',
        wrongFeedback: 'Nota che l’Alfiere nero in a6 attraversa la diagonale fino a f1 bloccando O-O: trova come sbarrarla senza muovere Re o Torre.',
      },
    ],
  },
  {
    id: 'l1-12-promozione-pedone',
    levelId: 'principiante',
    order: 12,
    title: 'Promozione del pedone',
    objective: 'Conoscere tutte le regole della promozione e riconoscere quando serve la sottopromozione a Cavallo.',
    keyTakeaway: 'Ogni pedone che raggiunge l’ultima traversa DEVE trasformarsi immediatamente in Regina, Torre, Alfiere o Cavallo (anche se hai già una Regina in gioco).',
    themeTag: 'Regole speciali',
    steps: [
      {
        id: 'l1-12-s1',
        kind: 'concept',
        title: 'Trasformazione obbligatoria in Regina',
        explanation:
          'Appena un pedone raggiunge la sua traversa finale (8ª per il Bianco, 1ª per il Nero), si trasforma obbligatoriamente nella stessa mossa in un pezzo dello stesso colore a scelta tra Regina, Torre, Alfiere o Cavallo (NON può restare pedone né diventare un secondo Re). È perfettamente legale avere 2 o più Regine contemporaneamente!',
        commentedSequence:
          '1. e8=D+ — il pedone in e7 raggiunge l’ottava traversa e diventa subito una seconda Regina (9 punti).',
        commonMistake:
          'Credere erroneamente che si possa promuovere solo scegliendo un pezzo già catturato in precedenza.',
        prompt: 'Spingi il pedone sull’ultima traversa in e8 e promuovilo a Regina.',
        fen: '6k1/4P3/8/8/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e7', to: 'e8', promotion: 'q' }],
        arrows: [{ from: 'e7', to: 'e8', color: 'green' }],
        hintText: 'Muovi il pedone da e7 a e8 e scegli la Regina nella finestra di promozione.',
        hintArrow: { from: 'e7', to: 'e8', color: 'green' },
        solutionExplanation:
          '1. e8=D trasforma il pedone nel pezzo più forte della scacchiera garantendo una vittoria elementare.',
        successFeedback: 'Eccellente! Ora hai una potentissima Regina in più per vincere facilmente.',
        wrongFeedback: 'Spingi il pedone in e8 e scegli la Regina come pezzo di promozione.',
      },
      {
        id: 'l1-12-s2',
        kind: 'practice',
        title: 'Promozione con cattura sull’ultima traversa',
        explanation:
          'Anche una cattura diagonale sull’ottava traversa fa scattare la promozione immediata nella stessa mossa! In questo modo puoi eliminare un difensore e far nascere una Regina in un colpo solo.',
        commentedSequence:
          'b8 è bloccata? Nessun problema: 1. bxc8=D! cattura la Torre nera e trasforma subito il pedone in Regina.',
        commonMistake:
          'Promuovere automaticamente a Regina senza controllare se l’ottava traversa è difesa oppure se si rischia di causare stallo.',
        prompt: 'La casa davanti è controllata, ma puoi promuovere catturando la Torre nera in c8!',
        fen: '2r1n1k1/1P6/8/8/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b7', to: 'c8', promotion: 'q' }],
        arrows: [{ from: 'b7', to: 'c8', color: 'green' }],
        hintText: 'Cattura in diagonale da b7 a c8 e scegli la Regina.',
        hintArrow: { from: 'b7', to: 'c8', color: 'green' },
        solutionExplanation:
          '1. bxc8=D guadagna 5 punti catturando la Torre e crea subito una Regina da 9 punti.',
        successFeedback: 'Ottimo! bxc8=D cattura una Torre e crea una Regina nella stessa mossa.',
        wrongFeedback: 'Cattura la Torre in c8 con il pedone in b7 e promuovi a Regina.',
      },
      {
        id: 'l1-12-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Sottopromozione tattica',
        explanation:
          'Promuovere a pezzo diverso dalla Regina si chiama "sottopromozione": si usa in due casi concreti — evitare uno stallo promovendo a Torre/Alfiere, oppure promuovere a Cavallo quando il salto a "L" dà scacco immediato o forchetta!',
        commentedSequence:
          'Qui se giochi 1. e8=D? non dai scacco e il Nero ha 1...Dc1+! o fugge; invece 1. e8=C+! attacca nello stesso istante Re (g7) e Donna (c7)!',
        commonMistake:
          'Scegliere sempre "Regina" meccanicamente senza guardare la posizione di Re e Donna avversari.',
        prompt: 'Esercizio finale: promuovi il pedone in e8 scegliendo il pezzo giusto per dare forchetta reale a Re e Regina!',
        fen: '8/2q1P1k1/8/8/8/8/8/7K w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e7', to: 'e8', promotion: 'n' }],
        highlights: [
          { square: 'g7', color: 'red' },
          { square: 'c7', color: 'orange' },
        ],
        specificWrongFeedback: {
          'e7-e8': 'Errore tattico! Con 1. e8=D? non dai scacco al Re in g7, permettendo al Nero di rispondere 1...Dc1+ o mettere in salvo la Regina!',
        },
        hintText: 'Muovi e7 → e8 e nella finestra di promozione clicca sul Cavallo: da e8 forchetta Rg7 e Dc7!',
        hintArrow: { from: 'e7', to: 'e8', color: 'green' },
        solutionExplanation:
          '1. e8=C+ dà scacco immediato al Re in g7 e attacca a "L" la Regina in c7, conquistandola alla mossa successiva.',
        successFeedback: 'Geniale! e8=C+ è una forchetta reale imparabile che vince la Regina nera!',
        wrongFeedback: 'Spingi in e8 ma scegli la sottopromozione che attacca simultaneamente Rg7 e Dc7.',
      },
    ],
  },
  {
    id: 'l1-13-en-passant',
    levelId: 'principiante',
    order: 13,
    title: 'En passant',
    objective: 'Conoscere tutte le condizioni dell’en passant: quando è legale, come si esegue e quando il diritto decade.',
    keyTakeaway: 'L’en passant è valido SOLO con un pedone sulla 5ª traversa (4ª per il Nero), SOLO dopo un doppio passo avversario su colonna adiacente e SOLO nella mossa immediatamente successiva.',
    themeTag: 'Regole speciali',
    steps: [
      {
        id: 'l1-13-s1',
        kind: 'concept',
        title: 'Quando si può fare e come funziona',
        explanation:
          'La regola dell’"en passant" (cattura al varco) impedisce che un pedone eviti il confronto sfruttando il doppio passo iniziale. Ecco le 3 condizioni necessarie: 1) Il tuo pedone deve trovarsi sulla 5ª traversa se giochi col Bianco (oppure sulla 4ª traversa se giochi col Nero); 2) Un pedone avversario su una colonna adiacente esegue il doppio passo iniziale (es. d7 → d5) affiancandosi esattamente al tuo pedone; 3) Come funziona: sposti il tuo pedone in diagonale nella casa SALTATA dal pedone nemico (d6), come se fosse avanzato di una sola casa, e il pedone nemico in d5 viene rimosso dalla scacchiera.',
        commentedSequence:
          'Il pedone bianco aspetta in e5. Il Nero gioca d7 → d5. Immediatamente il Bianco può rispondere 1. exd6 e.p. (sposta da e5 a d6 e rimuove il pedone nero in d5).',
        commonMistake:
          'Spostare il proprio pedone su d5 sopra il pedone nemico invece che nella casa vuota d6 alle sue spalle!',
        prompt: 'Il Nero ha appena giocato d7 → d5 accanto al tuo pedone in e5. Esegui la cattura en passant!',
        fen: '7k/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e5', to: 'd6' }],
        arrows: [{ from: 'e5', to: 'd6', color: 'green' }],
        highlights: [
          { square: 'd5', color: 'red' },
          { square: 'd6', color: 'green' },
        ],
        hintText: 'Muovi il pedone da e5 nella casa vuota d6 alle spalle del pedone nero in d5.',
        hintArrow: { from: 'e5', to: 'd6', color: 'green' },
        solutionExplanation:
          '1. exd6 (en passant) porta il pedone bianco nella casa saltata d6 e rimuove il pedone nero in d5.',
        successFeedback: 'Perfetto! exd6 e.p. rimuove il pedone in d5: il pedone bianco avanza libero verso la promozione!',
        wrongFeedback: 'Sposta il pedone bianco in e5 nella casa diagonale vuota d6 dove il pedone nero è appena passato.',
        specificWrongFeedback: {
          'e5-e6': 'Se avanzi dritto in e6 perdi per sempre l’occasione di catturare en passant il pedone in d5!',
        },
      },
      {
        id: 'l1-13-s2',
        kind: 'practice',
        title: 'Quando NON è più possibile effettuarlo',
        explanation:
          'È fondamentale sapere quando l’en passant è VIETATO o scade: 1) Finestra temporale unica: puoi farlo SOLO nella mossa immediatamente successiva al doppio passo nemico; se giochi qualsiasi altra mossa di mezzo (es. muovi il Re), perdi per sempre il diritto di catturare quel pedone al varco. 2) Se il pedone nemico era avanzato di 1 casa alla volta (es. g7→g6 e poi g6→g5) l’en passant non è mai valido. 3) Solo i pedoni catturano en passant (mai Torri, Alfieri o Cavalli) ed è vietato se lasci il tuo Re sotto scacco.',
        commentedSequence:
          'Il Nero ha appena giocato g7 → g5 cercando di passare oltre il tuo pedone in f5. Se non catturi ADESSO con 1. fxg6 e.p., alla mossa dopo il diritto scade per sempre!',
        commonMistake:
          'Pensare di poter "tenere da parte" la cattura en passant e farla dopo un paio di mosse: se non la esegui subito, il diritto svanisce per sempre!',
        prompt: 'Il Nero ha appena spinto g7 → g5 in questo turno. Cogli l’attimo prima che il diritto scada!',
        fen: '6k1/5p2/8/5Pp1/8/8/8/4K3 w - g6 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f5', to: 'g6' }],
        arrows: [{ from: 'f5', to: 'g6', color: 'green' }],
        hintText: 'Cattura subito en passant portando il pedone da f5 a g6 prima di giocare qualsiasi altra mossa!',
        hintArrow: { from: 'f5', to: 'g6', color: 'green' },
        solutionExplanation:
          '1. fxg6 esegue subito la cattura en passant nella finestra legale di questo turno, prima che il diritto decada.',
        successFeedback: 'Esatto! fxg6 cattura il pedone di g5 nell’unico turno consentito e apre la strada verso g8.',
        wrongFeedback: 'Qualsiasi altra mossa fa decadere per sempre il diritto di en passant sul pedone g5! Cattura subito in g6.',
        specificWrongFeedback: {
          'f5-f6': 'Avanzando in f6 lasci vivo il pedone g5 e perdi per sempre il diritto di catturarlo en passant.',
        },
      },
      {
        id: 'l1-13-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · En passant tattico con scacco',
        explanation:
          'Nelle partite reali l’en passant può diventare una potentissima arma tattica: catturando al varco puoi aprire improvvisamente una colonna per la tua Torre o liberare una diagonale dando scacco al Re avversario.',
        commentedSequence:
          'Il Nero ha giocato f7 → f5 cercando di tenere chiusa la colonna f davanti alla tua Torre in f1: 1. exf6+! cattura il pedone e apre un micidiale scacco di Torre!',
        commonMistake:
          'Dimenticarsi dell’en passant proprio quando il difensore spinge un pedone di due case per "chiudere" una colonna aperta.',
        prompt: 'Esercizio finale: il Nero ha appena giocato f7 → f5 per chiudere la colonna f. Sfrutta la regola al varco per aprire l’attacco!',
        fen: '6k1/8/5K2/4Pp2/8/8/8/5R2 w - f6 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e5', to: 'f6' }],
        highlights: [{ square: 'f6', color: 'green' }],
        hintText: 'Gioca e5xf6 en passant: catturi il pedone in f5 e scopri la colonna f della tua Torre con scacco!',
        hintArrow: { from: 'e5', to: 'f6', color: 'green' },
        solutionExplanation:
          '1. exf6+ rimuove il pedone nero in f5 e apre istantaneamente la colonna f alla Torre in f1, forzando il Re in h7 o h8.',
        successFeedback: 'Colpo spettacolare! exf6+ apre la colonna f della Torre con vantaggio decisivo.',
        wrongFeedback: 'Se non catturi en passant in questo turno, perdi lo scacco e il Nero chiude la colonna!',
        specificWrongFeedback: {
          'e5-e6': 'e6 non apre la colonna f e lascia al Nero la mossa ...f4 oppure ...Rh7.',
          'f1-f5': 'Txf5 è un errore che lascia vivo il pedone sulla colonna e perde l’en passant.',
        },
      },
    ],
  },
  {
    id: 'l1-14-come-iniziare-partita',
    levelId: 'principiante',
    order: 14,
    title: 'Come iniziare una partita',
    objective: 'Applicare l’ordine corretto delle prime mosse: pedoni centrali, sviluppo dei pezzi leggeri e arrocco.',
    keyTakeaway: 'Le 4 regole pratiche d’inizio partita: 1) Conquista il centro con e4 o d4; 2) Sviluppa Cavalli e Alfieri; 3) Arrocca presto; 4) Non esporre subito la Regina.',
    themeTag: 'Aperture',
    steps: [
      {
        id: 'l1-14-s1',
        kind: 'concept',
        title: 'Conquistare le case centrali',
        explanation:
          'Le quattro case centrali (d4, e4, d5, e5) sono il crocevia della scacchiera: un pezzo posizionato al centro controlla fino al doppio delle case rispetto a un pezzo ai margini e può spostarsi rapidamente su entrambi i lati.',
        commentedSequence:
          'Le due spinte d’apertura migliori sono 1. d4 (controlla c5 ed e5) e 1. e4 (controlla d5 ed f5), aprendo subito le linee ai propri pezzi.',
        commonMistake:
          'Iniziare con pedoni laterali (a4, h4, b3 senza piano) regalando al Nero tutto il centro.',
        prompt: 'Apri la partita conquistando il centro con il pedone di Donna (1. d4) o di Re (1. e4).',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        alternativeFirstMoves: [{ from: 'e2', to: 'e4' }],
        highlights: [
          { square: 'd4', color: 'green' },
          { square: 'e4', color: 'green' },
        ],
        hintText: 'Spingi il pedone d2 in d4 (o e2 in e4) per controllare subito il centro.',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. d4 (come 1. e4) occupa una casa centrale e apre subito la diagonale all’Alfiere in c1.',
        successFeedback: 'Ottimo inizio! Hai piazzato subito un pedone forte al centro.',
        wrongFeedback: 'Scegli una spinta di pedone centrale (d4 o e4) invece dei pedoni laterali.',
      },
      {
        id: 'l1-14-s2',
        kind: 'practice',
        title: 'Sviluppare i Cavalli prima della Donna',
        explanation:
          'In apertura sviluppa prima i Cavalli verso il centro (c3 ed f3 per il Bianco) perché hanno poche case ottimali fisse e aiutano a combattere per d4, d5, e4, e5 senza ostruire i propri Alfieri.',
        commentedSequence:
          'Dopo 1. d4 d5 2. c4 e6, il Bianco prosegue con 3. Cc3! — aumenta la pressione su d5 e controlla e4 senza muovere la Regina.',
        commonMistake:
          'Spingere un altro pedone inutile o uscire con Da4+? troppo presto permettendo al Nero di difendersi guadagnando sviluppo con ...Cc6.',
        prompt: 'Dopo 1. d4 d5 2. c4 e6, sviluppa il pezzo che controlla e4 e aumenta subito la pressione su d5.',
        fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b1', to: 'c3' }],
        arrows: [
          { from: 'b1', to: 'c3', color: 'green' },
          { from: 'c3', to: 'd5', color: 'blue' },
        ],
        hintText: 'Porta il Cavallo di Donna da b1 a c3 verso il centro.',
        hintArrow: { from: 'b1', to: 'c3', color: 'green' },
        solutionExplanation:
          '3. Cc3 sviluppa il Cavallo di Donna dietro al pedone c, aggiungendo pressione su d5 e controllando e4.',
        successFeedback: 'Perfetto! Cc3 sviluppa un pezzo e aumenta la pressione sulla casa d5.',
        wrongFeedback: 'Sviluppa il Cavallo verso il centro sulla casa c3.',
        specificWrongFeedback: {
          'd1-a4': 'Da4+ sembra fastidiosa ma dopo 3...Cc6 o 3...Ad7 la Regina viene subito attaccata e perdi tempo.',
        },
      },
      {
        id: 'l1-14-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Completare con la sicurezza del Re',
        explanation:
          'Appena Cavallo e Alfiere sul lato di Re sono usciti dalla prima traversa, arroccare subito è quasi sempre la priorità assoluta: proteggi il Re prima che il centro si apra e colleghi la Torre all’azione.',
        commentedSequence:
          '1. e4 e5 2. Cf3 Cc6 3. Ac4 Ac5 4. O-O! — sicurezza del Re e attivazione della Torre in f1 in una sola mossa.',
        commonMistake:
          'Lanciare subito un attacco prematuro lasciando il proprio Re in e1 esposto sulla colonna centrale.',
        prompt: 'Esercizio finale: hai sviluppato Cf3 e Ac4. Qual è la mossa più importante per completare la prima fase dell’apertura?',
        fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e1', to: 'g1' }],
        hintText: 'Metti subito il Re al sicuro eseguendo l’arrocco corto (Re1 → g1).',
        hintArrow: { from: 'e1', to: 'g1', color: 'green' },
        solutionExplanation:
          '4. O-O mette il Re al sicuro dietro i pedoni e porta la Torre in f1 pronta per entrare in partita.',
        successFeedback: 'Ben fatto! Re al sicuro, Torre pronta a entrare in partita.',
        wrongFeedback: 'Ricorda i tre pilastri dell’apertura: centro, sviluppo e sicurezza del Re.',
      },
    ],
  },
  {
    id: 'l1-15-principi-aperture',
    levelId: 'principiante',
    order: 15,
    title: 'Principi fondamentali delle aperture',
    objective: 'Punire chi perde tempo con la Donna in apertura e difendersi dal Matto del Barbiere.',
    keyTakeaway: 'Non muovere lo stesso pezzo due volte in apertura senza motivo: ogni mossa deve attivare un nuovo pezzo, difendere o colpire una debolezza concreta.',
    themeTag: 'Aperture',
    steps: [
      {
        id: 'l1-15-s1',
        kind: 'concept',
        title: 'Difendersi sviluppando (contro 2...Dh4?)',
        explanation:
          'Quando un principiante esce presto con la Donna (2...Dh4?) attaccando contemporaneamente e4 e puntando verso f2, NON devi farti prendere dal panico né indebolire subito l’arrocco: difendi il bersaglio sviluppando un pezzo nuovo, così poi potrai cacciare la Donna guadagnando tempo!',
        commentedSequence:
          '1. e4 e5 2. Dh4?! — se giochi subito 2. g3?? perdi 2...Dxe4+! perdendo la Torre in h1! Con 2. Cc3! difendi e4, sviluppi un pezzo e minacci 3. Cf3 cacciando la Donna.',
        commonMistake:
          'Giocare subito g3 contro Dh4, dimenticando che il pedone in e4 è indifeso con scacco su e1!',
        prompt: 'Il Nero ha giocato l’aggressiva 2...Dh4 attaccando e4. Difendilo nel modo più sano sviluppando un pezzo!',
        fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/8/PPPP1PPP/RNBQKBNR w KQkq - 2 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b1', to: 'c3' }],
        arrows: [
          { from: 'b1', to: 'c3', color: 'green' },
          { from: 'c3', to: 'e4', color: 'blue' },
        ],
        specificWrongFeedback: {
          'g2-g3': 'Trappola classica! 2. g3?? attacca la Donna ma lascia cadere e4 con scacco (2...Dxe4+) vincendo poi la Torre in h1!',
        },
        hintText: 'Difendi e4 sviluppando il Cavallo da b1 a c3 (alla mossa dopo potrai giocare Cf3).',
        hintArrow: { from: 'b1', to: 'c3', color: 'green' },
        solutionExplanation:
          '3. Cc3 protegge il pedone e4 e sviluppa un pezzo; ora Cf3 guadagnerà un tempo decisivo sulla Donna nera.',
        successFeedback: 'Ottima difesa attiva! Cc3 protegge e4 e sviluppa un pezzo; ora Cf3 minaccerà la Donna.',
        wrongFeedback: 'Attento a non lasciare indifeso e4 con scacco su e1: sviluppa un pezzo che lo protegga!',
      },
      {
        id: 'l1-15-s2',
        kind: 'practice',
        title: 'Guadagnare tempo sulla Donna prematura',
        explanation:
          'Una volta protetto e4, puoi finalmente cacciare la Regina esposta sviluppando il secondo Cavallo. In questo modo ottieni due pezzi già sviluppati mentre l’avversario è costretto a spostare sempre la stessa Regina.',
        commentedSequence:
          '3. Cc3 Ac5 4. Cf3! — attacca la Donna in h4 costringendola a ritirarsi, sviluppando il Cavallo sulla sua casa migliore.',
        commonMistake:
          'Muovere la propria Regina per scambiare o spingere pedoni a vuoto invece di sviluppare i Cavalli attaccando.',
        prompt: 'Ora che e4 è difeso e il Nero ha giocato Ac5, sviluppa un nuovo pezzo attaccando la Regina in h4!',
        fen: 'rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/2N5/PPPP1PPP/R1BQKBNR w KQkq - 4 4',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'g1', to: 'f3' }],
        arrows: [
          { from: 'g1', to: 'f3', color: 'green' },
          { from: 'f3', to: 'h4', color: 'red' },
        ],
        hintText: 'Sviluppa il Cavallo di Re in f3 per cacciare la Donna da h4.',
        hintArrow: { from: 'g1', to: 'f3', color: 'green' },
        solutionExplanation:
          '4. Cf3 para la minaccia su f2 (Dxf2#), sviluppa un pezzo e costringe la Regina nera a ritirarsi.',
        successFeedback: 'Perfetto! Cf3 sviluppa un pezzo e costringe il Nero a perdere tempo con la Donna.',
        wrongFeedback: 'Attacca la Donna in h4 sviluppando il Cavallo di Re in f3.',
        specificWrongFeedback: {
          'g2-g3': 'g3 caccia la Donna ma indebolisce le case chiare intorno al tuo arrocco; Cf3 è molto più forte!',
        },
      },
      {
        id: 'l1-15-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Difesa esatta dal Matto del Barbiere',
        explanation:
          'Nel "Matto del Barbiere" (1. e4 e5 2. Ac4 Cc6 3. Dh5) il Bianco punta con due pezzi al punto più fragile dell’apertura: f7. L’errore mortale è cercare di cacciare la Donna con 3...Cf6?? perché il Cavallo non copre la casa f7!',
        commentedSequence:
          'Contro 3. Dh5, la difesa corretta è 3...g6! (copre f7, attacca Dh5 e prepara ...Ag7). Dopo 4. Df3 (minacciando di nuovo Dxf7#), allora sì segue 4...Cf6!',
        commonMistake:
          'Giocare subito 3...Cf6?? pensando di attaccare la Donna: il Bianco chiude immediatamente con 4. Dxf7# scacco matto!',
        prompt: 'Esercizio finale (col Nero): il Bianco minaccia Dxf7#. Trova la mossa precisa che para il matto e respinge la Regina!',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'g7', to: 'g6' }],
        specificWrongFeedback: {
          'g8-f6': 'ERRORE FATALE! Dopo 3...Cf6?? il Bianco gioca immediatamente 4. Dxf7# scacco matto perché il Cavallo in f6 non protegge f7!',
          'd8-e7': 'De7 difende f7 ma blocca il tuo Alfiere in f8; g6 invece respinge la Donna con guadagno di tempo.',
        },
        highlights: [
          { square: 'f7', color: 'red' },
          { square: 'g6', color: 'green' },
        ],
        hintText: 'Cf6 lascia aperto f7 al matto! Spingi g7 → g6 per proteggere f7 e respingere la Donna.',
        hintArrow: { from: 'g7', to: 'g6', color: 'green' },
        solutionExplanation:
          '3...g6 interrompe l’attacco di Dh5 su f7 e costringe la Regina bianca a muoversi di nuovo.',
        successFeedback: 'Bravissimo! g6 para il matto, attacca la Donna e prepara il fianchetto dell’Alfiere in g7!',
        wrongFeedback: 'Ricorda che f7 è sotto attacco doppio di Ac4 e Dh5: scegli la mossa che blocca la diagonale della Donna verso f7.',
      },
    ],
  },
];
