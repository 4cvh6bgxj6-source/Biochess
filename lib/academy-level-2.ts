import type { AcademyLesson } from './academy-types';

export const ACADEMY_LEVEL_2_LESSONS: AcademyLesson[] = [
  {
    id: 'l2-01-doppio-attacco',
    levelId: 'intermedio',
    order: 1,
    title: 'Doppio attacco',
    objective: 'Creare due minacce simultanee contro il Re e un pezzo indifeso o tra due pezzi di valore.',
    keyTakeaway: 'Il doppio attacco colpisce due bersagli insieme nella stessa mossa: l’avversario può salvarne al massimo uno e perde materiale.',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-01-s1',
        kind: 'concept',
        title: 'Doppio attacco diagonale con la Regina',
        explanation:
          'Quando un pezzo avversario è indifeso e il Re nemico si trova su una casa allineata lungo la stessa diagonale o traversa, la Regina può colpirli entrambi in un solo colpo. Poiché lo scacco obbliga l’avversario a difendere il Re, il secondo bersaglio cade senza scampo.',
        commentedSequence:
          '1. Dd4+ (attacca sia Rg7 in diagonale sia Ta7 sulla 4ª traversa-colonna a) 1...Rg8 (obbligato a spostare il Re) 2. Dxa7 (+5 punti netti!).',
        commonMistake:
          'Attaccare prima la Torre direttamente (es. 1. Dd7): lasci il tempo all’avversario di spostare o difendere la Torre.',
        prompt: 'Muovi la Regina al centro per dare scacco al Re nero e attaccare nello stesso istante la Torre indifesa in a7.',
        fen: '8/r5kp/6p1/8/8/8/3Q4/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd2', to: 'd4', reply: { from: 'g7', to: 'g8' } },
          { from: 'd4', to: 'a7' },
        ],
        arrows: [
          { from: 'd2', to: 'd4', color: 'green' },
          { from: 'd4', to: 'g7', color: 'red' },
          { from: 'd4', to: 'a7', color: 'orange' },
        ],
        hintText: 'Sposta la Regina in d4: da lì dai scacco in g7 e punti alla Torre in a7.',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. Dd4+ è un doppio attacco su Rg7 e Ta7: dopo 1...Rg8 la Regina cattura impunemente 2. Dxa7.',
        successFeedback: 'Perfetto! Dopo Dd4+ il Nero deve salvare il Re e perde la Torre in a7.',
        wrongFeedback: 'Cerca la casa lungo la colonna d da cui la Regina dà scacco al Re e vede anche la Torre in a7.',
        specificWrongFeedback: {
          'd2-a5': 'Da5 attacca Ta7 ma senza scacco: il Nero gioca semplicemente 1...Tb7 o 1...Tf7 salvando la Torre!',
        },
      },
      {
        id: 'l2-01-s2',
        kind: 'practice',
        title: 'Forchetta di pedone',
        explanation:
          'Non serve una Regina per eseguire un doppio attacco: anche un umile pedone (valore 1) che avanza attaccando simultaneamente due pezzi maggiori o leggeri (valore 3+3) garantisce un guadagno netto di materiale.',
        commentedSequence:
          '1. d4! — il pedone è protetto da e3 e attacca in diagonale sia Cc5 che Ce5. Qualsiasi Cavallo fugga, l’altro viene catturato!',
        commonMistake:
          'Spingere il pedone di una sola casa (d3): dai modo ai Cavalli di spostarsi insieme o di attaccare il pedone.',
        prompt: 'Sfrutta il doppio passo del pedone in d2 per eseguire una forchetta sui due Cavalli neri!',
        fen: '7k/6pp/8/2n1n3/8/4P3/3P4/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        arrows: [
          { from: 'd2', to: 'd4', color: 'green' },
          { from: 'd4', to: 'c5', color: 'red' },
          { from: 'd4', to: 'e5', color: 'red' },
        ],
        hintText: 'Spingi il pedone da d2 a d4: è protetto da e3 e attacca c5 ed e5!',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '1. d4 colpisce entrambi i Cavalli (c5 ed e5) restando difeso da e3: vinci un pezzo leggero intero.',
        successFeedback: 'Ottimo! Uno dei due Cavalli neri non può salvarsi.',
        wrongFeedback: 'Usa il doppio passo del pedone in d2 per colpire c5 ed e5 nella stessa mossa.',
        specificWrongFeedback: {
          'd2-d3': 'd3 è troppo lenta: il Nero sposta un Cavallo o gioca ...Cd3 guadagnando iniziativa.',
        },
      },
      {
        id: 'l2-01-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Costruire il doppio attacco',
        explanation:
          'Spesso il doppio attacco non è subito pronto sulla scacchiera: devi crearlo prima con uno scacco forzante che attiri il Re nemico proprio sulla casa giusta!',
        commentedSequence:
          '1. Dd8+! costringe 1...Rg7 (f8 e h7 sono controllate o occupate); solo ora la casa g7 è allineata sulla diagonale di d4 → 2. Dd4+ Rg8 3. Dxa7!',
        commonMistake:
          'Giocare subito 1. Dd4?? quando il Re è ancora in g8: non è scacco e il Nero difende la Torre con 1...Tc7 o 1...Ta5!',
        prompt: 'Esercizio finale: qui 1. Dd4 non dà ancora scacco. Attira prima il Re nero sulla casa giusta e poi esegui il doppio attacco!',
        fen: '6k1/r4p1p/6p1/8/8/8/3Q4/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd2', to: 'd8', reply: { from: 'g8', to: 'g7' } },
          { from: 'd8', to: 'd4', reply: { from: 'g7', to: 'g8' } },
          { from: 'd4', to: 'a7' },
        ],
        hintText: '1. Dd8+ costringe Rg7; poi 2. Dd4+ colpisce insieme Rg7 e Ta7!',
        hintArrow: { from: 'd2', to: 'd8', color: 'green' },
        solutionExplanation:
          '1. Dd8+ Rg7 (forzata) prepara la geometria diagonale per 2. Dd4+ Rg8 3. Dxa7.',
        successFeedback: 'Combinazione impeccabile! Hai costruito il doppio attacco con uno scacco preparatorio.',
        wrongFeedback: 'Inizia con uno scacco sull’ottava traversa che costringa il Re nero a salire in g7.',
        specificWrongFeedback: {
          'd2-d4': '1. Dd4 non dà scacco perché il Re è in g8: il Nero salva la Torre con 1...Ta2 o 1...Te7!',
        },
      },
    ],
  },
  {
    id: 'l2-02-inchiodatura',
    levelId: 'intermedio',
    order: 2,
    title: 'Inchiodatura',
    objective: 'Distinguere inchiodatura assoluta e relativa e applicare il principio di pressione sul pezzo inchiodato.',
    keyTakeaway: 'Un pezzo inchiodato davanti al proprio Re non può muoversi legalmente (inchiodatura assoluta): non scambiarlo subito, ma accumula più attaccanti su di lui!',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-02-s1',
        kind: 'concept',
        title: 'Inchiodatura assoluta contro il Re',
        explanation:
          'Si ha un’inchiodatura quando un pezzo a lungo raggio (Alfiere, Torre o Regina) attacca un pezzo avversario dietro il quale si trova un bersaglio più prezioso. Se dietro c’è il Re, l’inchiodatura è ASSOLUTA: il pezzo davanti non può muoversi legalmente perché lascerebbe il proprio Re sotto scacco.',
        commentedSequence:
          '1. Ab3! inchioda la Torre nera in e6 contro il Re in g8 lungo b3-g8: il Nero non può salvare la Torre (1...Rf7 2. Axe6+).',
        commonMistake:
          'Usare la Regina per inchiodare una Torre protetta o perdere tempo quando il pezzo dietro può semplicemente spostarsi liberandosi.',
        prompt: 'Inchioda la Torre nera contro il suo Re sulla diagonale b3-g8, poi catturala!',
        fen: '6k1/6pp/4r3/8/8/8/8/3B2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd1', to: 'b3', reply: { from: 'g8', to: 'f7' } },
          { from: 'b3', to: 'e6' },
        ],
        arrows: [
          { from: 'd1', to: 'b3', color: 'green' },
          { from: 'b3', to: 'g8', color: 'red' },
        ],
        hintText: 'Sposta l’Alfiere da d1 a b3 sulla diagonale b3-e6-g8.',
        hintArrow: { from: 'd1', to: 'b3', color: 'green' },
        solutionExplanation:
          '1. Ab3 inchioda Te6 al Re in g8: non potendo fuggire dalla diagonale, la Torre viene catturata con 2. Axe6+.',
        successFeedback: 'Ottimo! La Torre in e6 non ha potuto muoversi ed è caduta nella mossa successiva.',
        wrongFeedback: 'Cerca la diagonale che attraversa sia la Torre in e6 sia il Re nero in g8.',
      },
      {
        id: 'l2-02-s2',
        kind: 'practice',
        title: 'PP su PI (Pressione sul Pezzo Inchiodato)',
        explanation:
          'Quando hai già inchiodato un pezzo ma questo è difeso una volta (o non puoi prenderlo con guadagno diretto), non affrettarti a scambiarlo! Applica la regola "PP su PI": Pressione sul Pezzo Inchiodato, attaccandolo con un pedone o un pezzo di minor valore.',
        commentedSequence:
          'Ce6? No, Cd6 è inchiodato da Ab4 contro Rf8: con 1. e5! il pedone attacca il Cavallo paralizzato lasciando libera la diagonale b4-f8!',
        commonMistake:
          'Catturare subito con 1. Axd6?? quando basta un pedone per vincere il pezzo senza cedere l’Alfiere.',
        prompt: 'Il Cavallo in d6 è inchiodato da Ab4 a Rf8. Aggiungi pressione con un pedone senza bloccare la diagonale dell’Alfiere!',
        fen: '5k2/5ppp/3n4/8/1B2P3/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e4', to: 'e5' }],
        arrows: [
          { from: 'b4', to: 'f8', color: 'blue' },
          { from: 'e4', to: 'e5', color: 'green' },
        ],
        hintText: 'Spingi il pedone da e4 a e5: attacca d6 lasciando intatta la diagonale b4-f8!',
        hintArrow: { from: 'e4', to: 'e5', color: 'green' },
        solutionExplanation:
          '1. e5 attacca con un pedone (valore 1) il Cavallo inchiodato in d6 (valore 3), vincendo materiale netto.',
        successFeedback: 'Perfetto! e5 attacca il Cavallo inchiodato che non può fuggire.',
        wrongFeedback: 'Spingi il pedone per attaccare direttamente d6 mantenendo intatta l’inchiodatura sulla diagonale b4-f8.',
        specificWrongFeedback: {
          'b4-d6': '1. Axd6+ scambia il tuo Alfiere per il Cavallo invece di vincerlo gratis con la spinta di pedone e5!',
        },
      },
      {
        id: 'l2-02-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Inchiodare e vincere la Regina',
        explanation:
          'Quando la Regina avversaria si trova davanti al proprio Re lungo una colonna aperta, puoi inchiodarla con una Torre purché la casa d’inchiodatura sia protetta da un altro pezzo.',
        commentedSequence:
          '1. Te1! (difesa dalla Regina in d2) inchioda De6 contro Re8: il Nero non può spostare la Regina né difenderla a sufficienza (1...Dxe1+ 2. Dxe1+).',
        commonMistake:
          'Inchiodare con 1. De2? o senza difesa, subendo lo scambio sfavorevole o la fuga.',
        prompt: 'Esercizio finale: inchioda la Regina nera al suo Re usando un pezzo pesante ben protetto.',
        fen: '4k3/5ppp/4q3/8/8/8/3Q4/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd1', to: 'e1' }],
        hintText: 'Porta la Torre in e1: è difesa da Dd2 e inchioda De6 contro Re8!',
        hintArrow: { from: 'd1', to: 'e1', color: 'green' },
        solutionExplanation:
          '1. Te1 (protetta da Dd2) crea un’inchiodatura assoluta sulla colonna e, conquistando la Regina nera (9 punti per 5).',
        successFeedback: 'Grande mossa! Te1 vince la Regina nera grazie alla difesa di Dd2.',
        wrongFeedback: 'Allinea la Torre sulla colonna "e" in una casa protetta dalla tua Regina.',
      },
    ],
  },
  {
    id: 'l2-03-attacco-scoperto',
    levelId: 'intermedio',
    order: 3,
    title: 'Attacco scoperto',
    objective: 'Spostare un pezzo schermante per liberare il raggio di un altro pezzo (scacco scoperto e doppio scacco).',
    keyTakeaway: 'Nello scacco scoperto il pezzo dietro dà scacco mentre il pezzo davanti si sposta libero di catturare o creare un’altra minaccia; nel doppio scacco l’avversario può solo muovere il Re.',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-03-s1',
        kind: 'concept',
        title: 'Scacco scoperto con attacco di pezzo',
        explanation:
          'Quando un tuo pezzo si trova sulla stessa colonna/diagonale tra una tua Torre/Alfiere/Regina e il Re nemico, spostando il pezzo davanti liberi lo scacco di quello dietro ("scacco scoperto"). Il pezzo che muove può quindi attaccare liberamente un bersaglio prezioso!',
        commentedSequence:
          '1. Cc3+! scopre lo scacco della Torre in e1 su Re8 e intanto attacca Ta4. Il Re deve fuggire (1...Rd7) e 2. Cxa4 vince la Torre!',
        commonMistake:
          'Spostare il pezzo schermante su una casa inutile senza minacciare nulla, sprecando l’effetto sorpresa dello scacco scoperto.',
        prompt: 'Scopri lo scacco di Te1 con il Cavallo scegliendo la casa che attacca anche la Torre nera in a4!',
        fen: '4k3/8/8/8/r7/8/4N3/4R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'e2', to: 'c3', reply: { from: 'e8', to: 'd7' } },
          { from: 'c3', to: 'a4' },
        ],
        arrows: [
          { from: 'e2', to: 'c3', color: 'green' },
          { from: 'e1', to: 'e8', color: 'red' },
          { from: 'c3', to: 'a4', color: 'orange' },
        ],
        hintText: 'Salta con il Cavallo da e2 a c3: scopri Te1+ e attacchi contemporaneamente Ta4.',
        hintArrow: { from: 'e2', to: 'c3', color: 'green' },
        solutionExplanation:
          '1. Cc3+ scopre lo scacco di Te1 e attacca Ta4: dopo 1...Rd7 il Cavallo cattura 2. Cxa4.',
        successFeedback: 'Eccellente! Cc3+ forza il Re a muoversi e vince la Torre in a4.',
        wrongFeedback: 'Cerca la casa di salto del Cavallo che attacca Ta4 liberando la colonna e alla Torre.',
      },
      {
        id: 'l2-03-s2',
        kind: 'practice',
        title: 'Scacco scoperto che conquista la Regina',
        explanation:
          'Quando la tua Torre o Regina punta già alla Donna avversaria attraverso un pezzo alleato, basta spostare quel pezzo dando scacco al Re nemico per vincere la Donna avversaria senza che possa spostarsi!',
        commentedSequence:
          '1. Ag6+! (protetto dal pedone h5!) costringe 1...Rg8; ora la colonna d è aperta e 2. Txd5 vince l’intera Regina nera!',
        commonMistake:
          'Dare lo scacco scoperto su una casa indifesa dove il Re o un altro pezzo possono catturare il tuo Alfiere.',
        prompt: 'Dai scacco protetto con l’Alfiere per scoprire la colonna d della tua Torre sulla Regina nera!',
        fen: '8/7k/8/3q3P/8/3B4/8/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd3', to: 'g6', reply: { from: 'h7', to: 'g8' } },
          { from: 'd1', to: 'd5' },
        ],
        arrows: [
          { from: 'd3', to: 'g6', color: 'green' },
          { from: 'd1', to: 'd5', color: 'orange' },
        ],
        hintText: 'Gioca Ag6+ (difesa da h5): dopo Rh7-g8 cattura la Regina con Txd5!',
        hintArrow: { from: 'd3', to: 'g6', color: 'green' },
        solutionExplanation:
          '1. Ag6+ (difesa da h5) libera la colonna d costringendo 1...Rg8, quindi 2. Txd5 vince la Donna.',
        successFeedback: 'Fantastico! Ag6+ vince l’intera Regina nera con uno scacco scoperto pulito.',
        wrongFeedback: 'Dai scacco con l’Alfiere su una casa sicura e protetta per aprire la colonna d alla Torre.',
        specificWrongFeedback: {
          'd3-h7': '1. Axh7?? lascia che il Re nero catturi gratis l’Alfiere in h7! In g6 invece è difeso da h5!',
        },
      },
      {
        id: 'l2-03-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Doppio scacco e matto',
        explanation:
          'Il "Doppio Scacco" accade quando SIA il pezzo che si muove SIA il pezzo dietro danno scacco contemporaneamente. È l’arma tattica più potente perché non si può né catturare due attaccanti insieme né coprire due linee: l’unica risposta legale è spostare il Re!',
        commentedSequence:
          '1. Cc7# — il Cavallo in c7 dà scacco, la Torre in e1 dà scacco (togliendo e7), mentre Dd8, Af8, d7 ed f7 chiudono ogni altra casa intorno al Re: doppio scacco e matto immediato!',
        commonMistake:
          'Dimenticare che nel doppio scacco eventuali difensori che catturerebbero uno solo dei due attaccanti sono inutili.',
        prompt: 'Esercizio finale: trova il salto di Cavallo che sferra doppio scacco (Cavallo + Torre) e dà matto immediato!',
        fen: '3qkb2/3p1p2/4N3/8/8/8/8/4R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        allowAnyCheckmate: true,
        expectedMoves: [{ from: 'e6', to: 'c7' }],
        hintText: 'Salta con il Cavallo da e6 a c7: dai scacco di Cavallo e scopri Te1+ insieme!',
        hintArrow: { from: 'e6', to: 'c7', color: 'green' },
        solutionExplanation:
          '1. Cc7# è doppio scacco matto: né ...dxe6 né ...Dxc7 sono legali perché resterebbe lo scacco della Torre in e1, e il Re non ha case.',
        successFeedback: 'Capolavoro! Cc7# è doppio scacco matto: né catture né coperture sono possibili!',
        wrongFeedback: 'Cerca la casa da cui il Cavallo dà scacco a Re8 scoprendo anche la colonna e per Te1.',
        specificWrongFeedback: {
          'e6-g7': '1. Cg7+ è anch’esso doppio scacco, ma qui 1. Cc7# chiude la partita in modo pulito (e qualsiasi scacco matto legale viene accettato)!',
        },
      },
    ],
  },
  {
    id: 'l2-04-attacco-doppio-cavallo',
    levelId: 'intermedio',
    order: 4,
    title: 'Attacco doppio di cavallo',
    objective: 'Calcolare velocemente le forchette di Cavallo su Re, Regina e Torri sfruttando la geometria dei colori.',
    keyTakeaway: 'I due bersagli di una forchetta di Cavallo stanno sempre su case dello STESSO colore (opposto al colore della casa da cui il Cavallo salta per colpirli).',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-04-s1',
        kind: 'concept',
        title: 'La forchetta reale di Cavallo',
        explanation:
          'Proprio perché ogni mossa di Cavallo cambia colore di casa, per poter attaccare due pezzi insieme è necessario che entrambi i bersagli si trovino sullo STESSO colore di casa (qui a8 ed e8 sono entrambi chiare, quindi il Cavallo dovrà atterrare su una casa scura come c7).',
        commentedSequence:
          '1. Cc7+! (casa scura) colpisce Re8 e Da8 (entrambe case chiare) 1...Rd8 (costretto a spostare il Re) 2. Cxa8 (+9 punti!).',
        commonMistake:
          'Cercare forchette quando i due bersagli avversari si trovano su case di colore diverso: è geometricamente impossibile!',
        prompt: 'Esegui la forchetta reale sul Re in e8 e sulla Regina in a8, poi conquista la Regina!',
        fen: 'q3k2r/5ppp/8/3N4/8/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd5', to: 'c7', reply: { from: 'e8', to: 'd8' } },
          { from: 'c7', to: 'a8' },
        ],
        arrows: [
          { from: 'd5', to: 'c7', color: 'green' },
          { from: 'c7', to: 'e8', color: 'red' },
          { from: 'c7', to: 'a8', color: 'orange' },
        ],
        hintText: 'Salta in c7: attacchi contemporaneamente Re8 e Da8!',
        hintArrow: { from: 'd5', to: 'c7', color: 'green' },
        solutionExplanation:
          '1. Cc7+ forza 1...Rd8 lasciando cadere la Regina in a8 con 2. Cxa8.',
        successFeedback: 'Perfetto! Cc7+ vince la Regina nera.',
        wrongFeedback: 'Trova la casa della settima traversa che tocca a "L" sia a8 che e8.',
      },
      {
        id: 'l2-04-s2',
        kind: 'practice',
        title: 'Forchetta su Regina e Torre',
        explanation:
          'Non serve sempre coinvolgere il Re: forchettare la Regina e una Torre (o due Torri) assicura un guadagno materiale decisivo perché solo il pezzo più importante può fuggire.',
        commentedSequence:
          '1. Ce6! attacca contemporaneamente Dd8 e Tf8: la Regina dovrà spostarsi lasciando cadere la Torre in f8.',
        commonMistake:
          'Saltare su una casa controllata da un pedone nemico: qui nessun pedone nero difende e6 (i pedoni sono in g7 e h7).',
        prompt: 'Trova la casa sicura da cui il Cavallo colpisce simultaneamente Regina e Torre nera.',
        fen: '3q1r1k/6pp/8/8/3N4/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd4', to: 'e6' }],
        arrows: [
          { from: 'd4', to: 'e6', color: 'green' },
          { from: 'e6', to: 'd8', color: 'red' },
          { from: 'e6', to: 'f8', color: 'orange' },
        ],
        hintText: 'La casa e6 sta esattamente a "L" sia da d8 che da f8 ed è priva di difensori!',
        hintArrow: { from: 'd4', to: 'e6', color: 'green' },
        solutionExplanation:
          '1. Ce6 attacca sia Dd8 che Tf8: il Nero perde almeno la qualità (Torre per Cavallo).',
        successFeedback: 'Ottimo! Ce6 attacca sia Dd8 che Tf8: vincerai almeno la qualità.',
        wrongFeedback: 'Cerca la casa sulla sesta traversa che colpisce Dd8 e Tf8.',
      },
      {
        id: 'l2-04-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · La forchetta di famiglia',
        explanation:
          'Quando il Re, la Regina e una Torre avversari si ritrovano tutti sulle case dello stesso colore a distanza di Cavallo da un punto chiave, nasce la spettacolare "forchetta reale di famiglia".',
        commentedSequence:
          '1. Cd6+! attacca in un colpo solo Re8, Db7 e Tc8 — tre pezzi pesanti con un unico salto!',
        commonMistake:
          'Farsi distrarre dalla forchetta senza controllare che la casa d’atterraggio sia sicura (qui nessun pedone può prendere in d6).',
        prompt: 'Esercizio finale: trova l’unica casa da cui il Cavallo colpisce Re, Regina e Torre nello stesso istante.',
        fen: '2r1k3/1q3ppp/8/8/4N3/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e4', to: 'd6' }],
        highlights: [
          { square: 'e8', color: 'red' },
          { square: 'b7', color: 'orange' },
          { square: 'c8', color: 'blue' },
        ],
        hintText: 'Salta in d6: da d6 dai scacco a Re8 e attacchi insieme Db7 e Tc8!',
        hintArrow: { from: 'e4', to: 'd6', color: 'green' },
        solutionExplanation:
          '1. Cd6+ è la celebre "forchetta di famiglia" su Re8, Db7 e Tc8: vinci subito la Regina nera.',
        successFeedback: 'Tripletta perfetta! Cd6+ conquista subito la Regina.',
        wrongFeedback: 'Cerca il salto in avanti sulla sesta traversa che dà scacco al Re in e8.',
      },
    ],
  },
  {
    id: 'l2-05-deviazione',
    levelId: 'intermedio',
    order: 5,
    title: 'Deviazione',
    objective: 'Costringere un difensore sovraccarico ad abbandonare la difesa di un punto vitale o della casa di matto.',
    keyTakeaway: 'Quando un pezzo avversario difende contemporaneamente due compiti (o è l’unico guardiano di una casa di matto), attaccalo o offrigli un sacrificio per deviarlo!',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-05-s1',
        kind: 'concept',
        title: 'Deviare il difensore del matto',
        explanation:
          'La Regina nera in b6 sta tenendo sotto controllo l’ottava traversa impedendo alla tua Torre in e1 di dare matto in e8. Non può però restare sia a difendere e8 sia a parare un attacco diretto su una casa protetta!',
        commentedSequence:
          '1. Db5! (protetta dal pedone a4) attacca la Regina in b6: se 1...Dxb5 abbandona la difesa dell’ottava traversa e 2. Txe8# è matto!',
        commonMistake:
          'Giocare subito 1. Txe8+?? sperando nel matto: la Regina in b6 cattura la Torre in e8 lasciandoti senza attacco.',
        prompt: 'Costringi la Regina nera ad abbandonare la difesa della casa e8 usando la tua Regina difesa da a4, poi dai matto!',
        fen: '4r1k1/5ppp/1q6/8/P7/8/1Q5K/4R3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b2', to: 'b5', reply: { from: 'b6', to: 'b5' } },
          { from: 'e1', to: 'e8' },
        ],
        arrows: [
          { from: 'b2', to: 'b5', color: 'green' },
          { from: 'a4', to: 'b5', color: 'blue' },
        ],
        hintText: 'Porta la Regina in b5 (difesa dal pedone a4): se Dxb5 segue Txe8#!',
        hintArrow: { from: 'b2', to: 'b5', color: 'green' },
        solutionExplanation:
          '1. Db5 attacca Db6; dopo la cattura 1...Dxb5 l’ottava traversa resta sguarnita e 2. Txe8# è scacco matto.',
        successFeedback: 'Splendida deviazione! Dxb5 ha tolto la difesa su e8 permettendo Txe8#.',
        wrongFeedback: 'Attacca la Regina in b6 su una casa protetta dal tuo pedone a4, senza cedere prima la Torre in e8.',
        specificWrongFeedback: {
          'e1-e8': '1. Txe8+?? fallisce subito perché la Regina nera in b6 controlla e8 e cattura la tua Torre!',
        },
      },
      {
        id: 'l2-05-s2',
        kind: 'practice',
        title: 'Deviare il Re difensore',
        explanation:
          'Anche il Re avversario può essere il pezzo sovraccarico che difende una Torre o una casa chiave: uno scacco forzante può obbligarlo ad allontanarsi da ciò che stava proteggendo.',
        commentedSequence:
          'Rf8 protegge Te8. 1. Db4+! costringe il Re a muoversi (1...Rg8) lasciando Te8 senza alcuna difesa: 2. Txe8#!',
        commonMistake:
          'Scambiare subito in e8 perdendo il vantaggio tattico.',
        prompt: 'Il Re in f8 difende la Torre in e8. Devialo con uno scacco di Regina e poi concludi con il matto!',
        fen: '4rk2/5ppp/8/8/8/8/1Q6/4R1K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b2', to: 'b4', reply: { from: 'f8', to: 'g8' } },
          { from: 'e1', to: 'e8' },
        ],
        arrows: [
          { from: 'b2', to: 'b4', color: 'green' },
          { from: 'b4', to: 'f8', color: 'red' },
        ],
        hintText: 'Gioca Db4+! Costringi Rg8 (o Te7) e subito dopo entra sull’ottava traversa.',
        hintArrow: { from: 'b2', to: 'b4', color: 'green' },
        solutionExplanation:
          '1. Db4+ devia il Re da f8; dopo 1...Rg8 la Torre nera in e8 resta indifesa e 2. Txe8# dà scacco matto.',
        successFeedback: 'Perfetto! Db4+ ha deviato Rf8 lasciando la Torre e8 indifesa al matto.',
        wrongFeedback: 'Cerca lo scacco di Regina sulla diagonale verso f8 che costringe il Re a lasciare Te8.',
        specificWrongFeedback: {
          'e1-e8': '1. Txe8+?? permette 1...Rxe8 e il Nero si salva senza problemi.',
        },
      },
      {
        id: 'l2-05-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Il sacrificio deviante',
        explanation:
          'Quando il pezzo forte nemico protegge l’ottava traversa ed è a sua volta difeso solo da un pedone, puoi offrire la tua Regina in cambio della sua proprio per attirare il difensore via e liberare il matto (o vincere una Torre)!',
        commentedSequence:
          '1. Dxb5! (sembra solo uno scambio di Regine): se 1...axb5, 2. Txe8# è scacco matto! Se invece 1...Txe1 2. Txe1 axb5, il Bianco resta con una Torre netta di vantaggio!',
        commonMistake:
          'Giocare prima 1. Txe8+? Dxe8: lasci alla Regina nera il controllo della diagonale b5-e8.',
        prompt: 'Esercizio finale: la Regina in b5 difende l’ottava traversa ma è protetta da a6. Trova il colpo di deviazione vincente!',
        fen: '4r1k1/5ppp/p7/1q6/8/1Q5P/5PP1/4RRK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b3', to: 'b5', reply: { from: 'a6', to: 'b5' } },
          { from: 'e1', to: 'e8' },
        ],
        highlights: [
          { square: 'b5', color: 'orange' },
          { square: 'e8', color: 'red' },
        ],
        hintText: 'Cattura la Regina in b5 (1. Dxb5!): dopo ...axb5 la casa e8 resta scoperta per il matto!',
        hintArrow: { from: 'b3', to: 'b5', color: 'green' },
        solutionExplanation:
          '1. Dxb5! devia Db5 dal controllo di e8: se 1...axb5 segue 2. Txe8#, mentre dopo 1...Txe1 2. Txe1 axb5 il Bianco vince una Torre netta.',
        successFeedback: 'Ottimo calcolo! 1. Dxb5! devia il difensore di e8 e forza 2. Txe8#.',
        wrongFeedback: 'Sfrutta il fatto che Db5 è l’unico pezzo a difendere Te8: se giochi prima in e8 ricattura la Regina!',
        specificWrongFeedback: {
          'e1-e8': '1. Txe8+?? subito permette 1...Dxe8 e dopo 2. Txe8+ il Nero resta con il vantaggio dell’errore bianco: è 1. Dxb5! a forzare 1...axb5 2. Txe8#!',
        },
      },
    ],
  },
  {
    id: 'l2-06-eliminazione-difensore',
    levelId: 'intermedio',
    order: 6,
    title: 'Eliminazione del difensore',
    objective: 'Rimuovere direttamente il pezzo che protegge una casa di matto o un bersaglio di maggior valore.',
    keyTakeaway: 'Prima di rinunciare a un attacco perché una casa è protetta, chiediti sempre: "Posso catturare o eliminare il difensore?"',
    themeTag: 'Tattica',
    steps: [
      {
        id: 'l2-06-s1',
        kind: 'concept',
        title: 'Eliminare la guardia di h7',
        explanation:
          'Nell’arrocco corto il Cavallo in f6 è il difensore per eccellenza perché controlla h7 ed e4. Se il tuo Alfiere vede f6 e la tua batteria Donna+Alfiere punta a h7, basta eliminare il Cavallo prima di sferrare il matto!',
        commentedSequence:
          '1. Axf6! (elimina il guardiano di h7) 1...gxf6 (o ...Te8) 2. Dxh7# scacco matto!',
        commonMistake:
          'Giocare subito 1. Dxh7+?? dimenticando che il Cavallo in f6 controlla h7 e catturerebbe gratis la Regina!',
        prompt: 'Prima di poter dare matto in h7 devi rimuovere il suo unico guardiano in f6. Esegui la combinazione!',
        fen: '5rk1/5ppp/5n2/6B1/8/3Q4/2B5/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'g5', to: 'f6', reply: { from: 'g7', to: 'f6' } },
          { from: 'd3', to: 'h7' },
        ],
        arrows: [
          { from: 'g5', to: 'f6', color: 'green' },
          { from: 'd3', to: 'h7', color: 'red' },
        ],
        hintText: 'Cattura prima il Cavallo in f6 con l’Alfiere (Axf6), poi entra in h7 con Dxh7#!',
        hintArrow: { from: 'g5', to: 'f6', color: 'green' },
        solutionExplanation:
          '1. Axf6 elimina il difensore di h7; dopo 1...gxf6 il Bianco chiude immediatamente con 2. Dxh7# (sostenuta da Ac2).',
        successFeedback: 'Esecuzione perfetta! Rimosso Cf6, Dxh7# è scacco matto.',
        wrongFeedback: 'Non giocare subito in h7 mentre il Cavallo in f6 la controlla: elimina prima il difensore!',
        specificWrongFeedback: {
          'd3-h7': 'ERRORE GRAVE! 1. Dxh7+?? regala la Regina al Cavallo in f6 (1...Cxh7)!',
        },
      },
      {
        id: 'l2-06-s2',
        kind: 'practice',
        title: 'Rimuovere il difensore della colonna aperta',
        explanation:
          'Quando due tuoi pezzi pesanti (Donna + Torre) puntano a una casa chiave d8, se il difensore in f6 protegge quella casa in eccesso, eliminarlo rompe gli equilibri sulla colonna.',
        commentedSequence:
          '1. Axf6! Dxf6 2. Dxd8+ Txd8 3. Txd8+ — oppure se 1...gxf6 segue subito 2. Dxd8+!',
        commonMistake:
          'Catturare subito in d8 permettendo al Cavallo in f6 o alla Torre di ricatturare senza vantaggio.',
        prompt: 'Elimina il Cavallo difensore in f6 e poi sfonda lungo la colonna d fino al guadagno decisivo!',
        fen: '3qr1k1/5ppp/5n2/6B1/8/8/3Q4/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'g5', to: 'f6', reply: { from: 'd8', to: 'f6' } },
          { from: 'd2', to: 'd8', reply: { from: 'e8', to: 'd8' } },
          { from: 'd1', to: 'd8' },
        ],
        hintText: 'Gioca Axf6! Dopo Dxf6 la colonna d resta indifesa per 2. Dxd8+ Txd8 3. Txd8+.',
        hintArrow: { from: 'g5', to: 'f6', color: 'green' },
        solutionExplanation:
          '1. Axf6 obbliga 1...Dxf6 (altrimenti Dxd8+); poi 2. Dxd8+ Txd8 3. Txd8+ vince una Torre netta sull’ottava traversa!',
        successFeedback: 'Combinazione micidiale! Eliminato Cf6, la difesa su d8 crolla completamente.',
        wrongFeedback: 'Elimina il Cavallo in f6 che protegge sia d8 sia la stabilità della posizione.',
        specificWrongFeedback: {
          'd2-d8': '1. Dxd8+? Txd8 lascia sfuggire il vantaggio completo! Con 1. Axf6 Dxf6 2. Dxd8+ Txd8 3. Txd8+ vinci una Torre netta in più!',
        },
      },
      {
        id: 'l2-06-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Torre indifesa dopo la rimozione',
        explanation:
          'Qui le due batterie sulla colonna c si bilanciano solo perché il Cavallo in e6 protegge la Torre in c8. Se elimini prima il Cavallo difensore, c8 resta senza protezione!',
        commentedSequence:
          '1. Axe6! (rimuove il guardiano di c8) 1...fxe6 2. Dxc8+! (con scacco e guadagno di Torre netta).',
        commonMistake:
          'Scambiare subito le Torri con 1. Dxc8? o 1. Txc8? lasciando che il Cavallo ricatturi in c8.',
        prompt: 'Esercizio finale: rimuovi il difensore della Torre in c8 e poi conquista l’ottava traversa!',
        fen: '2r3k1/5ppp/4n3/8/8/1B6/2Q5/2R3K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'b3', to: 'e6', reply: { from: 'f7', to: 'e6' } },
          { from: 'c2', to: 'c8' },
        ],
        hintText: 'Cattura Ce6 con l’Alfiere (1. Axe6): dopo 1...fxe6 prendi Tc8 con la Regina!',
        hintArrow: { from: 'b3', to: 'e6', color: 'green' },
        solutionExplanation:
          '1. Axe6 elimina l’unico difensore di Tc8: dopo 1...fxe6, 2. Dxc8+ vince la Torre intera.',
        successFeedback: 'Ottimo colpo! Hai eliminato il difensore e guadagnato una Torre netta.',
        wrongFeedback: 'Se attacchi subito c8 il Cavallo in e6 ricattura: elimina prima il Cavallo!',
        specificWrongFeedback: {
          'c2-c8': '1. Dxc8?? regala la Regina al Cavallo in e6 (1...Cxc8)!',
        },
      },
    ],
  },
  {
    id: 'l2-07-attacco-al-re',
    levelId: 'intermedio',
    order: 7,
    title: 'Attacco al re',
    objective: 'Condurre un attacco tematico contro l’arrocco (Dono Greco, inseguimento del Re e case scure).',
    keyTakeaway: 'Per lanciare un attacco vincente al Re serve superiorità locale di pezzi sull’ala di Re e linee aperte: il classico sacrificio Axh7+ funziona quando manca Cf6!',
    themeTag: 'Attacco',
    steps: [
      {
        id: 'l2-07-s1',
        kind: 'concept',
        title: 'Il Dono Greco (Axh7+)',
        explanation:
          'Il "Dono Greco" (1. Axh7+!) è il sacrificio più classico contro l’arrocco corto. Condizioni essenziali: 1) Il Nero non ha un Cavallo in f6 o un Alfiere in f5 a difendere h7/g5; 2) Il tuo Cavallo può saltare subito in g5 con scacco; 3) La tua Regina può entrare in h5/g4 e il tuo Alfiere c1 controlla già o presto g5.',
        commentedSequence:
          '1. Axh7+! Rxh7 (se 1...Rh8 2. Cg5 e il Bianco vince comunque) 2. Cg5+ Rg8 (oppure 2...Rg6 3. Dd3+) 3. Dh5 con attacco decisivo su h7 e f7!',
        commonMistake:
          'Sacrificare in h7 senza avere Cavallo pronto in g5 o con un Cavallo nero in f6 capace di difendere h7.',
        prompt: 'Verifica che manchi Cf6 e lancia l’attacco classico del Dono Greco su h7 seguito dallo scacco di Cavallo!',
        fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/R1BQK2R w KQ - 0 8',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd3', to: 'h7', reply: { from: 'g8', to: 'h7' } },
          { from: 'f3', to: 'g5' },
        ],
        arrows: [
          { from: 'd3', to: 'h7', color: 'green' },
          { from: 'f3', to: 'g5', color: 'orange' },
        ],
        hintText: 'Prima sacrifica l’Alfiere in h7 (Axh7+); dopo Rxh7 salta con il Cavallo in g5+!',
        hintArrow: { from: 'd3', to: 'h7', color: 'green' },
        solutionExplanation:
          '1. Axh7+ Rxh7 2. Cg5+ apre l’arrocco nero: dopo 2...Rg8 segue 3. Dh5 con minaccia imparabile di matto su h7.',
        successFeedback: 'Classico Dono Greco! Ora dopo Rg8 segue Dh5 con attacco vincente.',
        wrongFeedback: 'Sfrutta l’assenza di difensori in f6 per spogliare subito la casa h7 con l’Alfiere.',
      },
      {
        id: 'l2-07-s2',
        kind: 'practice',
        title: 'Inseguire il Re uscito allo scoperto',
        explanation:
          'Spesso nel Dono Greco il difensore cerca di fuggire in avanti con il Re (...Rh7-g6-h5) sperando di evitare il matto in h7. Devi rispondere mantenendo scacchi forzanti e aprendo linee sul Re nudo al centro!',
        commentedSequence:
          'Il Re nero è uscito fino a h5! Con 1. Dg4+! lo costringi in h6 (1...Rxg4 sarebbe illegale per h2/Ac1!), e poi 2. Cxe6+ è scacco scoperto di Ac1 che vince la Regina nera!',
        commonMistake:
          'Ritirarsi o perdere un tempo permettendo al Re di rifugiarsi in g6/h7 o di cambiare le Regine.',
        prompt: 'Il Re nero è esposto in h5! Dai scacco con la Regina per spingerlo in h6 e poi colpisci con uno scacco scoperto decisivo.',
        fen: 'r1bq1r2/pppn1pp1/4p3/3pP1Nk/3P4/8/PPP2PPP/R1BQ1RK1 w - - 0 10',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd1', to: 'g4', reply: { from: 'h5', to: 'h6' } },
          { from: 'g5', to: 'e6' },
        ],
        arrows: [
          { from: 'd1', to: 'g4', color: 'green' },
          { from: 'g5', to: 'e6', color: 'orange' },
        ],
        hintText: '1. Dg4+! (difesa dall’Alfiere in c1!) costringe 1...Rh6; poi 2. Cxe6+ scopre Ac1 e vince Dd8!',
        hintArrow: { from: 'd1', to: 'g4', color: 'green' },
        solutionExplanation:
          '1. Dg4+ Rh6 (unico scampo) 2. Cxe6+ è doppio attacco con scacco scoperto di Ac1 e attacco di Cavallo sulla Regina d8!',
        successFeedback: 'Attacco devastante! Cxe6+ è scacco scoperto, vince la Donna e prepara il matto.',
        wrongFeedback: 'Mantieni l’iniziativa con uno scacco di Regina protetto dall’Alfiere c1.',
      },
      {
        id: 'l2-07-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Punire le case scure deboli',
        explanation:
          'Quando il difensore spinge ...g6 per respingere un attacco, crea buchi permanenti sulle case scure (f6 e h6). Se hai già scambiato il suo Alfiere camposcuro e piazzato il tuo Alfiere in h6, i due pezzi puntano dritti al matto!',
        commentedSequence:
          'Ah6 controlla g7 e f8; 1. Dg7# (o Dxh8? no, Ah6 blocca g7) entra direttamente a contatto del Re protetta dall’Alfiere!',
        commonMistake:
          'Cambiare le Regine o dimenticare che senza Alfiere in g7 le case scure dell’arrocco crollano.',
        prompt: 'Esercizio finale: l’Alfiere in h6 immobilizza le case scure. Chiudi la partita con lo scacco matto!',
        fen: '5rk1/5p1p/6pB/8/3Q4/8/8/6K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        allowAnyCheckmate: true,
        expectedMoves: [{ from: 'd4', to: 'g7' }],
        highlights: [{ square: 'g7', color: 'green' }],
        hintText: 'La casa g7 è protetta dal tuo Alfiere in h6: entra con la Regina in g7!',
        hintArrow: { from: 'd4', to: 'g7', color: 'green' },
        solutionExplanation:
          '1. Dg7# è protetta da Ah6 e toglie ogni via di fuga al Re nero in g8.',
        successFeedback: 'Scacco matto! Dg7# punisce definitivamente la debolezza delle case scure.',
        wrongFeedback: 'Sfrutta il controllo dell’Alfiere in h6 sulla casa scura g7 davanti al Re nero.',
      },
    ],
  },
  {
    id: 'l2-08-case-deboli',
    levelId: 'intermedio',
    order: 8,
    title: 'Case deboli',
    objective: 'Individuare le case "buco" nella struttura pedonale avversaria e insediarvi avamposti dominanti.',
    keyTakeaway: 'Una casa è davvero debole ("buco") quando nessun pedone nemico può più controllarla: piazzaci un Cavallo protetto e dominerai la scacchiera.',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l2-08-s1',
        kind: 'concept',
        title: 'Riconoscere un "buco" nella struttura',
        explanation:
          'Poiché i pedoni non possono mai tornare indietro, ogni spinta crea inevitabilmente delle case alle sue spalle che non potrà mai più difendere. Quando il Nero spinge sia c5 sia e5 lasciando il pedone d indietro in d6, crea un buco permanente al centro proprio davanti al pedone arretrato.',
        commentedSequence:
          'I pedoni neri in c5 ed e5 controllano d4, ma NESSUN pedone nero potrà mai più controllare d5!',
        commonMistake:
          'Spingere i pedoni centrali e laterali senza guardare quali case rimangono scoperte alle spalle per i Cavalli avversari.',
        prompt: 'Tocca la casa centrale debole ("buco") che nessun pedone nero potrà mai più attaccare.',
        fen: 'r1bqkb1r/pp3ppp/2np1n2/2p1p3/4P3/2N2N2/PPPPBPPP/R1BQK2R w KQkq - 0 6',
        orientation: 'w',
        interaction: 'select_square',
        expectedSquares: ['d5'],
        highlights: [
          { square: 'c5', color: 'red' },
          { square: 'e5', color: 'red' },
          { square: 'd6', color: 'orange' },
        ],
        hintText: 'I pedoni neri delle colonne c ed e hanno già superato la quinta traversa: guarda la casa tra loro in d5!',
        solutionExplanation:
          'La casa d5 è un buco strutturale permanente perché i pedoni delle colonne adiacenti (c e) sono già avanzati in c5 ed e5.',
        successFeedback: 'Esatto! La casa d5 non può più essere difesa da alcun pedone nero ed è un avamposto perfetto.',
        wrongFeedback: 'Guarda la casa centrale tra i pedoni c5 ed e5 davanti al pedone arretrato d6.',
      },
      {
        id: 'l2-08-s2',
        kind: 'practice',
        title: 'Occupare l’avamposto con un Cavallo',
        explanation:
          'Una volta individuata la casa debole, devi usarla! Piazzando un Cavallo su un avamposto centrale come d5, questo controlla case chiave fin dentro il campo avversario (b6, c7, e7, f6) senza poter essere scacciato da pedoni.',
        commentedSequence:
          '1. Cd5! — il Cavallo si insedia al centro paralizzando i pezzi neri (minaccia perfino Cxf6+ indebolendo i pedoni).',
        commonMistake:
          'Occupare l’avamposto con un pezzo che può essere facilmente cambiato o ignorare la casa forte giocando mosse passive.',
        prompt: 'Piazza stabilmente un pezzo nell’avamposto centrale debole della struttura nera!',
        fen: 'r2q1rk1/pp1b1ppp/2np1n2/2p1p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 9',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c3', to: 'd5' }],
        arrows: [{ from: 'c3', to: 'd5', color: 'green' }],
        hintText: 'Salta con il Cavallo da c3 alla casa forte d5.',
        hintArrow: { from: 'c3', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Cd5 piazza il Cavallo nell’avamposto permanente d5 dove nessun pedone nero può attaccarlo.',
        successFeedback: 'Ottimo! Cd5 paralizza il gioco nero dal cuore della scacchiera.',
        wrongFeedback: 'Sposta il Cavallo da c3 nella casa forte d5 appena creata dai pedoni neri.',
      },
      {
        id: 'l2-08-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Creare debolezza di colore',
        explanation:
          'Quando il Re arrocca in fianchetto (pedoni f7, g6, h7 con Alfiere in g7), tutta la sicurezza delle case scure f6 e h6 dipende esclusivamente dall’Alfiere in g7. Se riesci a forzare il cambio di quell’Alfiere, le case scure intorno al Re diventano mortalmente deboli!',
        commentedSequence:
          '1. Ah6! offre il cambio inevitabile dell’Alfiere in g7: dopo 1...Axh6 2. Dxh6, la Regina entra indisturbata nelle case scure dell’arrocco!',
        commonMistake:
          'Lasciare intatto l’Alfiere del fianchetto nemico permettendogli di difendere tutto l’arrocco e attaccare al centro.',
        prompt: 'Esercizio finale: elimina il difensore naturale delle case scure del fianchetto nero portando l’Alfiere a scambiare!',
        fen: '2r2rk1/pp2ppbp/3p2p1/8/4P3/2N1B3/PPPQ1PPP/2R2RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'e3', to: 'h6' }],
        highlights: [
          { square: 'g7', color: 'orange' },
          { square: 'f6', color: 'red' },
        ],
        hintText: 'Porta l’Alfiere in h6 (sostenuto da Dd2) per forzare il cambio di Ag7!',
        hintArrow: { from: 'e3', to: 'h6', color: 'green' },
        solutionExplanation:
          '1. Ah6 (difesa da Dd2) forza il cambio dell’Alfiere in g7 lasciando f6, g7 e h6 prive di difensori sulle case scure.',
        successFeedback: 'Ottimo piano strategico! Dopo Axg7 Rxg7 la tua Regina entrerà facilmente in h6.',
        wrongFeedback: 'Sposta l’Alfiere da e3 in una casa che attacchi e costringa il cambio dell’Alfiere nero in g7.',
      },
    ],
  },
  {
    id: 'l2-09-strutture-pedonali',
    levelId: 'intermedio',
    order: 9,
    title: 'Strutture pedonali',
    objective: 'Saper creare un pedone passato con rotture di pedoni, attaccare pedoni isolati e usare l’attacco di minoranza.',
    keyTakeaway: 'I pedoni disegnano lo scheletro della partita: rotture, isole pedonali, pedoni isolati e maggioranze decidono dove attaccare.',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l2-09-s1',
        kind: 'concept',
        title: 'La rottura 3 contro 3',
        explanation:
          'Anche a parità numerica di pedoni (3 contro 3), se i tuoi sono già avanzati sulla 5ª traversa puoi eseguire una "rottura pedonale" sacrificando un pedone al centro dello schieramento per far passare un compagno a promozione!',
        commentedSequence:
          '1. g6! hxg6 (se 1...fxg6 2. h6! e il pedone f corre!) 2. f6! gxf6 3. h6 — il pedone è inarrestabile!',
        commonMistake:
          'Spingere un pedone laterale (1. f6? o 1. h6?): il Nero si limita a bloccare con ...g6 oppure ...f6 e ferma tutto!',
        prompt: 'Esegui la classica rottura 3 contro 3 per creare un pedone passato vincente!',
        fen: '1k6/5ppp/8/5PPP/8/8/8/4K3 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'g5', to: 'g6', reply: { from: 'h7', to: 'g6' } },
          { from: 'f5', to: 'f6' },
        ],
        arrows: [
          { from: 'g5', to: 'g6', color: 'green' },
          { from: 'f5', to: 'f6', color: 'blue' },
        ],
        hintText: 'Gioca prima 1. g6! (al centro dei tre pedoni) e dopo 1...hxg6 spingi 2. f6!',
        hintArrow: { from: 'g5', to: 'g6', color: 'green' },
        solutionExplanation:
          '1. g6! spezza la catena: dopo 1...hxg6 2. f6! gxf6, il pedone h diventa passato e corre a promozione.',
        successFeedback: 'Rottura da maestro! Dopo gxf6 h6 il pedone corre dritto a promozione.',
        wrongFeedback: 'Inizia sacrificando il pedone centrale della batteria (g5 → g6) per spaccare i tre pedoni neri.',
        specificWrongFeedback: {
          'h5-h6': '1. h6? permette 1...g6! lasciando tutto bloccato!',
          'f5-f6': '1. f6? permette 1...g6! congelando la struttura senza pedone passato.',
        },
      },
      {
        id: 'l2-09-s2',
        kind: 'practice',
        title: 'Sfruttare il pedone isolato avversario',
        explanation:
          'Un "pedone isolato" è un pedone senza colleghi sulle colonne adiacenti: non può essere difeso da altri pedoni e richiede la protezione continua dei pezzi. Accumulando più attaccanti che difensori, cade!',
        commentedSequence:
          'Il pedone isolato nero in d5 è attaccato da Cc3 e Td1 (2 attaccanti) ma difeso solo da Td8 (1 difensore): 1. Cxd5! lo cattura nettamente.',
        commonMistake:
          'Scambiare i pezzi leggeri prima di catturare o lasciare che l’avversario spinga il pedone isolato per liberarsi.',
        prompt: 'Il pedone nero in d5 è isolato: verifica il conto tra attaccanti e difensori e catturalo con guadagno netto!',
        fen: '3r2k1/pp3ppp/8/3p4/8/2N5/PP3PPP/3R2K1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c3', to: 'd5' }],
        arrows: [
          { from: 'c3', to: 'd5', color: 'green' },
          { from: 'd1', to: 'd5', color: 'blue' },
        ],
        hintText: 'Cattura in d5 con il Cavallo: hai due attaccanti (Cc3 e Td1) contro un solo difensore (Td8)!',
        hintArrow: { from: 'c3', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Cxd5 vince il pedone isolato in d5 perché 1...Txd5 2. Txd5 perderebbe subito una Torre.',
        successFeedback: 'Ottimo! Cxd5 vince il pedone isolato perché Txd5 perderebbe contro Txd5.',
        wrongFeedback: 'Sfrutta la doppia pressione di Cc3 e Td1 prendendo prima con il pezzo di minor valore (Cavallo).',
        specificWrongFeedback: {
          'd1-d5': '1. Txd5? perde materiale se prendi con la Torre prima del Cavallo (1...Txd5 2. Cxd5 va solo pari invece di vincere gratis con 1. Cxd5)!',
        },
      },
      {
        id: 'l2-09-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · L’attacco di minoranza',
        explanation:
          'Quando sull’ala di Donna hai 2 pedoni (a, b) contro 3 avversari (a, b, c), sembra che tu sia in svantaggio lì. Al contrario! Spingendoli fino a b5 ("attacco di minoranza") forzi il cambio in c6 o c5 lasciando l’avversario con un pedone isolato o arretrato su colonna semiaperta!',
        commentedSequence:
          '1. b5! attacca c6: se 1...cxb5 2. axb5, sia b7 che d5 diventano bersagli deboli; se non prende, 2. bxc6 bxc6 crea un debole pedone arretrato in c6!',
        commonMistake:
          'Rimanere fermi sul lato dove si è in minoranza anziché spingere per creare debolezze strutturali nel campo avversario.',
        prompt: 'Esercizio finale: hai 2 pedoni contro 3 sul lato di Donna. Lancia l’attacco di minoranza per incrinare c6!',
        fen: '2r2rk1/pp3ppp/2p1p3/3p4/PP1P4/2P1P3/5PPP/2R2RK1 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b4', to: 'b5' }],
        highlights: [{ square: 'c6', color: 'red' }],
        hintText: 'Spingi il pedone b4 fino a b5 attaccando la base della catena c6!',
        hintArrow: { from: 'b4', to: 'b5', color: 'green' },
        solutionExplanation:
          '1. b5 colpisce c6: dopo ...cxb5 axb5 oppure bxc6, il Nero resta con debolezze croniche su colonne aperte.',
        successFeedback: 'Ottima tecnica strategica! Qualsiasi risposta lasci un bersaglio debole su c6 o sulla colonna b.',
        wrongFeedback: 'Esegui l’attacco di minoranza avanzando il pedone b4 in b5 contro c6.',
      },
    ],
  },
  {
    id: 'l2-10-controllo-centro',
    levelId: 'intermedio',
    order: 10,
    title: 'Controllo del centro',
    objective: 'Contestare il centro con d4/e4, costruire il duo pedonale ideale e punire gli attacchi sulle ali.',
    keyTakeaway: 'Chi controlla il centro sposta rapidamente i pezzi da un fianco all’altro: a un attacco laterale prematuro si risponde sempre aprendo il centro!',
    themeTag: 'Strategia',
    steps: [
      {
        id: 'l2-10-s1',
        kind: 'concept',
        title: 'Sfida immediata al centro (Partita Scozzese)',
        explanation:
          'Dopo 1. e4 e5 2. Cf3 Cc6 il Bianco ha un secondo pedone centrale pronto in d2. Invece di aspettare passivamente, puoi rompere subito il centro con 3. d4! costringendo il cambio 3...exd4 e aprendo le linee ai tuoi pezzi.',
        commentedSequence:
          '1. e4 e5 2. Cf3 Cc6 3. d4! exd4 4. Cxd4 — il Bianco conquista più spazio al centro e prepara uno sviluppo veloce.',
        commonMistake:
          'Riempire il centro solo di pezzi senza mai usare il secondo pedone centrale per contestare d5/e5.',
        prompt: 'Sfida subito il centro nero in e5 portando il secondo pedone centrale nella lotta!',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        arrows: [{ from: 'd2', to: 'd4', color: 'green' }],
        hintText: 'Spingi il pedone di Donna da d2 a d4 per attaccare e5.',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '3. d4 (Partita Scozzese) contesta subito il controllo centrale di e5 e apre la diagonale dell’Alfiere c1.',
        successFeedback: 'Perfetto! 3. d4 apre subito la partita e attiva i tuoi Alfieri.',
        wrongFeedback: 'Spingi il pedone di Donna in d4 per sfidare e5.',
      },
      {
        id: 'l2-10-s2',
        kind: 'practice',
        title: 'Il duo centrale ideale (e4 + d4)',
        explanation:
          'Nella Partita Italiana il Bianco prepara la spinta d4 con c3: dopo 5. d4 exd4 6. cxd4 costruisci due pedoni centrali affiancati (e4 + d4) che controllano insieme c5, d5, e5 ed f5, togliendo ossigeno ai pezzi nemici.',
        commentedSequence:
          '5. d4! attacca immediatamente l’Alfiere nero in c5 e il pedone e5: se 5...exd4 6. cxd4 Ab4+ 7. Ad2, il centro bianco è imponente!',
        commonMistake:
          'Accontentarsi di d3 lasciando passivamente l’Alfiere c5 libero di premere su d4 e f2.',
        prompt: 'Hai già preparato la spinta con c3. Costruisci il duo centrale d’attacco con guadagno di tempo sull’Alfiere in c5!',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        arrows: [{ from: 'd2', to: 'd4', color: 'green' }],
        highlights: [
          { square: 'd4', color: 'green' },
          { square: 'e4', color: 'blue' },
        ],
        hintText: 'Spingi d4! Dopo ...exd4 cxd4 controllerai tutto il centro con due pedoni affiancati.',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '5. d4 sfrutta il sostegno di c3 per occupare d4 e attaccare subito Ac5 e e5.',
        successFeedback: 'Ottimo! 5. d4 guadagna spazio vitale e attacca l’Alfiere nero in c5.',
        wrongFeedback: 'Spingi d2 → d4 sfruttando la preparazione del pedone c3.',
      },
      {
        id: 'l2-10-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Punire il gioco sulle ali',
        explanation:
          'Uno dei principi strategici più celebri di Steinitz e Tarrasch: "A un attacco prematuro sul fianco (come ...h6 e ...g5 con il Re ancora al centro) si risponde sfondando al centro!". Aprire colonne centrali espone il Re rimasto in e8.',
        commentedSequence:
          'Il Nero ha sprecato due tempi con ...h6 e ...g5: 1. d4! apre le linee centrali contro il Re in e8 prima che possa arroccare.',
        commonMistake:
          'Rispondere spingendo a propria volta sul fianco (es. h4?) anziché colpire il centro vulnerabile.',
        prompt: 'Esercizio finale: il Nero ha spinto i pedoni del fianco lasciando il Re in e8. Applica il principio classico aprendo il centro!',
        fen: 'rnbqkbnr/pppp1p2/7p/4p1p1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq g6 0 4',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        hintText: 'Contrasta le spinte laterali con la rottura centrale d2 → d4!',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '4. d4 apre immediatamente le colonne centrali verso il Re nero fermo in e8, punendo i tempi persi con ...h6 e ...g5.',
        successFeedback: 'Esatto! Con il Re nero ancora in e8, aprire il centro con d4 mette in crisi l’avversario.',
        wrongFeedback: 'Rispondi all’attacco prematuro sul fianco aprendo subito il centro con d4.',
      },
    ],
  },
  {
    id: 'l2-11-sviluppo-pezzi',
    levelId: 'intermedio',
    order: 11,
    title: 'Sviluppo dei pezzi',
    objective: 'Sviluppare con guadagno di tempo, completare l’uscita dei pezzi leggeri e aprire il gioco contro un avversario indietro nello sviluppo.',
    keyTakeaway: 'Lo sviluppo è un vantaggio temporaneo: se sei avanti nello sviluppo devi aprire subito le colonne prima che l’avversario riesca ad arroccare!',
    themeTag: 'Sviluppo',
    steps: [
      {
        id: 'l2-11-s1',
        kind: 'concept',
        title: 'Sviluppo con guadagno di tempo',
        explanation:
          'Ogni volta che puoi sviluppare un pezzo nuovo attaccando un pezzo avversario esposto (soprattutto la Regina), ottieni uno sviluppo "gratuito": l’avversario è costretto a perdere il turno per fuggire mentre tu conquisti spazio.',
        commentedSequence:
          'Dopo 1. e4 d5 2. exd5 Dxd5 (Difesa Scandinava), 3. Cc3! sviluppa il Cavallo di Donna cacciando la Regina e guadagnando un tempo.',
        commonMistake:
          'Spingere un pedone per attaccare o sviluppare in modo passivo senza approfittare del bersaglio centrale.',
        prompt: 'Sviluppa un pezzo leggero guadagnando subito un tempo sulla Regina nera al centro!',
        fen: 'rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'b1', to: 'c3' }],
        arrows: [
          { from: 'b1', to: 'c3', color: 'green' },
          { from: 'c3', to: 'd5', color: 'red' },
        ],
        hintText: 'Muovi Cb1 → c3 attaccando subito la Donna nera in d5.',
        hintArrow: { from: 'b1', to: 'c3', color: 'green' },
        solutionExplanation:
          '3. Cc3 entra in gioco su una casa ideale costringendo Dd5 a ritirarsi (spesso in a5 o d8) e regalando al Bianco un tempo di sviluppo.',
        successFeedback: 'Perfetto! Cc3 sviluppa un pezzo gratuito perché la Donna nera deve fuggire.',
        wrongFeedback: 'Sviluppa il Cavallo di Donna sulla casa naturale c3 attaccando Dd5.',
      },
      {
        id: 'l2-11-s2',
        kind: 'practice',
        title: 'Completare l’armonia di sviluppo',
        explanation:
          'L’apertura è completa soltanto quando tutti e quattro i pezzi minori (2 Cavalli + 2 Alfieri) sono usciti dalle loro case iniziali e la Regina può liberare la prima traversa collegando le due Torri tra loro.',
        commentedSequence:
          'Tutti i pezzi sono sviluppati tranne Ac1: 1. Ae3! contesta la diagonale a7-g1 all’Alfiere nero c5 e libera la comunicazione delle Torri dopo Dd2.',
        commonMistake:
          'Lasciare l’Alfiere campochiaro fermo in c1 dimenticato e muovere invece Torri o pedoni senza necessità.',
        prompt: 'Attiva l’ultimo pezzo minore ancora fermo in prima traversa verso una diagonale attiva!',
        fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N1P/PPP2PP1/R1BQ1RK1 w - - 0 7',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c1', to: 'e3' }],
        alternativeFirstMoves: [{ from: 'c1', to: 'g5' }],
        arrows: [{ from: 'c1', to: 'e3', color: 'green' }],
        hintText: 'Sviluppa Ac1 → e3 (oppure g5) per completare lo sviluppo dei pezzi leggeri.',
        hintArrow: { from: 'c1', to: 'e3', color: 'green' },
        solutionExplanation:
          '7. Ae3 neutralizza l’Alfiere in c5, controlla d4 ed f4 e completa lo sviluppo di tutti i pezzi minori.',
        successFeedback: 'Ottimo! Con Ae3 i tuoi pezzi comunicano armoniosamente e prepari il controllo della colonna f o d.',
        wrongFeedback: 'Attiva l’ultimo pezzo minore rimasto in prima traversa: l’Alfiere in c1.',
      },
      {
        id: 'l2-11-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Sfruttare il vantaggio di sviluppo',
        explanation:
          'Regola fondamentale di Morphy: un vantaggio di sviluppo svanisce se giochi lento! Quando il tuo Re è già arroccato e quello avversario è ancora fermo al centro (e8), devi aprire subito le colonne centrali per trasformare i tempi in attacco!',
        commentedSequence:
          'Hai già arroccato (Re1-g1) mentre il Nero deve ancora sviluppare Bf8/Ng8 e arroccare: 1. d4! apre le colonne d ed e prima che il Re nero scappi!',
        commonMistake:
          'Giocare mosse tranquille come h3 o a3 lasciando all’avversario il tempo di sviluppare ...Cf6 e arroccare O-O.',
        prompt: 'Esercizio finale: sei avanti nello sviluppo e hai già arroccato mentre il Re nero è ancora al centro. Apri subito le linee!',
        fen: 'rnbqkb1r/ppp2ppp/3p4/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'd2', to: 'd4' }],
        hintText: 'Spingi subito il pedone d2 in d4 per aprire il centro contro il Re in e8!',
        hintArrow: { from: 'd2', to: 'd4', color: 'green' },
        solutionExplanation:
          '5. d4 rompe immediatamente il centro e prepara Te1 su una colonna aperta contro il Re nero ancora al centro.',
        successFeedback: 'Eccellente! Con la Torre pronta per e1, aprire il centro trasforma lo sviluppo in attacco reale.',
        wrongFeedback: 'Non dare tempo al Nero di arroccare: apri la posizione centrale con d4!',
      },
    ],
  },
  {
    id: 'l2-12-aperture-fondamentali',
    levelId: 'intermedio',
    order: 12,
    title: 'Aperture fondamentali',
    objective: 'Capire le idee strategiche delle grandi aperture classiche: Partita Spagnola, Gambetto di Donna e Difesa Siciliana.',
    keyTakeaway: 'Le aperture storiche non si imparano a memoria: ciascuna racchiude una precisa idea di pressione sul centro (b5 su c6 nella Spagnola, c4 su d5 nel Gambetto, ...c5 su d4 nella Siciliana).',
    themeTag: 'Aperture',
    steps: [
      {
        id: 'l2-12-s1',
        kind: 'concept',
        title: 'La Partita Spagnola (Ruy Lopez)',
        explanation:
          'Dopo 1. e4 e5 2. Cf3 Cc6, l’Alfiere in b5 caratterizza la Partita Spagnola: invece di catturare subito (3...a6 4. Axc6 non vince e5 perché 4...dxc6 5. Cxe5? Dd4! lo recupera), il Bianco esercita una pressione duratura sul difensore di e5 (Cc6) e prepara O-O e c3-d4.',
        commentedSequence:
          '1. e4 e5 2. Cf3 Cc6 3. Ab5! — attacca indirettamente il centro nero mettendo sotto pressione Cc6.',
        commonMistake:
          'Credere che dopo 3. Ab5 a6 4. Axc6 dxc6 5. Cxe5 il Bianco vinca un pedone: dopo 5...Dd4! il Nero recupera subito il pedone con gioco ottimo.',
        prompt: 'Imposta la celebre Partita Spagnola mettendo pressione sul difensore di e5!',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'f1', to: 'b5' }],
        arrows: [
          { from: 'f1', to: 'b5', color: 'green' },
          { from: 'b5', to: 'c6', color: 'orange' },
        ],
        hintText: 'Porta l’Alfiere da f1 a b5 per attaccare il Cavallo c6.',
        hintArrow: { from: 'f1', to: 'b5', color: 'green' },
        solutionExplanation:
          '3. Ab5 (Partita Spagnola) crea una tensione a lungo termine sul centro nero attraverso la pressione su Cc6.',
        successFeedback: 'Perfetto! La Ruy Lopez è una delle aperture più solide e ricche della storia degli scacchi.',
        wrongFeedback: 'Sposta l’Alfiere chiaro da f1 a b5 per impostare la Partita Spagnola.',
      },
      {
        id: 'l2-12-s2',
        kind: 'practice',
        title: 'Il Gambetto di Donna',
        explanation:
          'Dopo 1. d4 d5 il Bianco gioca 2. c4! Non è un vero sacrificio permanente: se il Nero accetta con 2...dxc4, il Bianco domina il centro con e4 (o e3) e recupera facilmente il pedone in c4 con l’Alfiere, perché difenderlo con ...b5 permette a4 e Df3!',
        commentedSequence:
          '1. d4 d5 2. c4! attacca subito la base d5 con un pedone laterale per scambiare un pedone d’ala contro un pedone centrale nemico.',
        commonMistake:
          'Con il Nero, ostinarsi a difendere il pedone preso in c4 con 2...dxc4 3. e3 b5?? 4. a4 c6? 5. axb5 cxb5?? 6. Df3! perdendo la Torre in a8!',
        prompt: 'Gioca la mossa caratteristica del Gambetto di Donna per mettere subito in crisi il centro nero in d5!',
        fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [{ from: 'c2', to: 'c4' }],
        arrows: [
          { from: 'c2', to: 'c4', color: 'green' },
          { from: 'c4', to: 'd5', color: 'orange' },
        ],
        hintText: 'Spingi il pedone c2 in c4 per attaccare il pedone centrale d5.',
        hintArrow: { from: 'c2', to: 'c4', color: 'green' },
        solutionExplanation:
          '2. c4 attacca d5 con un pedone d’ala: se ...dxc4 il Bianco ottiene il centro completo; se ...e6 o ...c6 si entra nei sistemi classici del Gambetto di Donna.',
        successFeedback: 'Ottimo! Con 2. c4 metti subito alla prova la stabilità del pedone nero d5.',
        wrongFeedback: 'Esegui la spinta laterale tipica del Gambetto di Donna: c2 → c4.',
      },
      {
        id: 'l2-12-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · La Difesa Siciliana',
        explanation:
          'Contro 1. e4, se rispondi 1...e5 ottieni partite simmetriche. Con 1...c5 (Difesa Siciliana) rompi subito la simmetria: lotti per la casa centrale d4 con un pedone laterale (così quando il Bianco gioca d4 e scambi ...cxd4, ti restano due pedoni centrali e una colonna semiaperta c!).',
        commentedSequence:
          '1. e4 c5 2. Cf3 d6 3. d4 cxd4 4. Cxd4 — il Nero ottiene la colonna c aperta per la Torre e la maggioranza di pedoni centrali.',
        commonMistake:
          'Giocare la Siciliana senza contrastare al momento giusto d4 o trascurando lo sviluppo dell’ala di Re.',
        prompt: 'Esercizio finale (col Nero): imposta la Difesa Siciliana rispondendo a 1. e4 in modo combattivo e asimmetrico!',
        fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
        orientation: 'b',
        interaction: 'move',
        expectedMoves: [{ from: 'c7', to: 'c5' }],
        hintText: 'Spingi il pedone c7 in c5 per controllare d4 con un pedone laterale.',
        hintArrow: { from: 'c7', to: 'c5', color: 'green' },
        solutionExplanation:
          '1...c5 combatte per la casa d4 senza cedere simmetria ed è la risposta più ambiziosa contro 1. e4.',
        successFeedback: 'Perfetto! La Difesa Siciliana è l’arma più ambiziosa contro 1. e4.',
        wrongFeedback: 'Gioca la mossa caratteristica della Difesa Siciliana: c7 → c5.',
      },
    ],
  },
  {
    id: 'l2-13-introduzione-finali',
    levelId: 'intermedio',
    order: 13,
    title: 'Introduzione ai finali',
    objective: 'Applicare la Regola del Quadrato, l’opposizione di Re e la tecnica precisa del matto con Re e Torre.',
    keyTakeaway: 'Nel finale il Re vale come un pezzo attivo: impara la Regola del Quadrato, conquista l’opposizione davanti ai pedoni e usa il Re per togliere case nel matto con Torre.',
    themeTag: 'Finali',
    steps: [
      {
        id: 'l2-13-s1',
        kind: 'concept',
        title: 'La Regola del Quadrato',
        explanation:
          'Per sapere all’istante se il tuo Re può fermare un pedone avversario in corsa senza calcolare ogni singola mossa, traccia mentalmente un quadrato dalla casa del pedone fino alla casa di promozione (qui d4–d1–g1–g4). Se il tuo Re riesce a ENTRARE dentro (o sul bordo) del quadrato al suo turno, raggiunge il pedone prima che promuova!',
        commentedSequence:
          '1. Rg4! (entra nel quadrato d4-g4-g1-d1!) 1...d3 2. Rf3! d2 3. Re2! e il pedone in d2 viene catturato subito prima di d1!',
        commonMistake:
          'Inseguire il pedone sul bordo sbagliato o spingere inutilmente senza controllare se il Re entra nel quadrato.',
        prompt: 'Il pedone nero corre verso d1. Entra subito nel quadrato con il tuo Re e catturalo lungo l’inseguimento!',
        fen: '8/8/8/8/3p3K/8/8/7k w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'h4', to: 'g4', reply: { from: 'd4', to: 'd3' } },
          { from: 'g4', to: 'f3', reply: { from: 'd3', to: 'd2' } },
          { from: 'f3', to: 'e2' },
        ],
        arrows: [{ from: 'h4', to: 'g4', color: 'green' }],
        highlights: [
          { square: 'g4', color: 'green' },
          { square: 'd4', color: 'orange' },
          { square: 'd1', color: 'red' },
        ],
        hintText: '1. Rg4! (dentro il quadrato), poi 2. Rf3! ed infine 3. Re2 per bloccare d1!',
        hintArrow: { from: 'h4', to: 'g4', color: 'green' },
        solutionExplanation:
          '1. Rg4 entra nel quadrato del pedone d4; con 2. Rf3 e 3. Re2 il Re blocca e cattura il pedone prima della promozione.',
        successFeedback: 'Preso! Entrando nel quadrato con Rg4 hai raggiunto il pedone proprio davanti a d1.',
        wrongFeedback: 'Avvicinati subito verso il quadrato d4-g4-g1-d1 muovendo il Re verso sinistra/diagonale.',
      },
      {
        id: 'l2-13-s2',
        kind: 'practice',
        title: 'Conquistare l’opposizione',
        explanation:
          'Quando due Re si trovano sulla stessa colonna o traversa con una sola casa vuota tra loro, il giocatore che ha APPENA MOSSO possiede "l’opposizione": obbliga il Re avversario a cedere spazio di lato lasciando passare il proprio Re!',
        commentedSequence:
          '1. Rd5! mette i Re faccia a faccia (d5 contro d7, una casa in mezzo) lasciando la mossa al Nero. Dopo 1...Re7, il Bianco aggira dall’altro lato con 2. Re5!',
        commonMistake:
          'Spingere subito il pedone 1. e4? invece di avanzare prima con il Re: il Re deve guidare il pedone, non viceversa!',
        prompt: 'Prendi l’opposizione diretta davanti al Re nero e poi conquista la traversa successiva appena cede la colonna!',
        fen: '8/3k4/8/8/3K4/4P3/8/8 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'd4', to: 'd5', reply: { from: 'd7', to: 'e7' } },
          { from: 'd5', to: 'e5' },
        ],
        arrows: [{ from: 'd4', to: 'd5', color: 'green' }],
        hintText: 'Gioca 1. Rd5! di fronte a Rd7; quando risponde 1...Re7 avanza con 2. Re5!',
        hintArrow: { from: 'd4', to: 'd5', color: 'green' },
        solutionExplanation:
          '1. Rd5 prende l’opposizione diretta; costringendo 1...Re7 il Bianco penetra con 2. Re5 davanti al proprio pedone.',
        successFeedback: 'Ottima tecnica! Con l’opposizione hai conquistato la quinta traversa davanti al tuo pedone.',
        wrongFeedback: 'Porta il tuo Re esattamente di fronte al Re nero su d5 per prendere l’opposizione.',
        specificWrongFeedback: {
          'e3-e4': 'Spingere il pedone subito (1. e4? Re6!) fa prendere l’opposizione al Nero e porta alla patta!',
        },
      },
      {
        id: 'l2-13-s3',
        kind: 'final_exam',
        title: 'Esercizio finale · Matto preciso con Re e Torre',
        explanation:
          'Nel finale elementare Re + Torre contro Re, la Torre NON può dare matto da sola: serve che i due Re si fronteggino ("opposizione") così il tuo Re toglie al Re nemico tutte le case di fuga della 7ª traversa mentre la Torre colpisce sull’8ª!',
        commentedSequence:
          'Se dai scacco subito con 1. Ta8+? il Re scappa in h7. Invece con la mossa d’attesa 1. Rg6! costringi 1...Rf8 (h7 è tolta!) e poi 2. Ta8#!',
        commonMistake:
          'Inseguire il Re con continui scacchi di Torre a vuoto invece di usare il proprio Re per tagliare le vie di fuga.',
        prompt: 'Esercizio finale: uno scacco immediato sull’ottava farebbe scappare il Re in h7! Esegui la mossa d’attesa esatta per chiudere in 2 mosse!',
        fen: '6k1/8/5K2/8/8/8/8/R7 w - - 0 1',
        orientation: 'w',
        interaction: 'move',
        expectedMoves: [
          { from: 'f6', to: 'g6', reply: { from: 'g8', to: 'f8' } },
          { from: 'a1', to: 'a8' },
        ],
        specificWrongFeedback: {
          'a1-a8': 'Errore di tecnica! 1. Ta8+? permette subito 1...Rh7! allungando il finale perché g6 non toglieva ancora h7!',
        },
        hintText: 'Sposta il Re in g6 per togliere h7 e mantenere il Re nero sul bordo; poi 2. Ta8# è matto!',
        hintArrow: { from: 'f6', to: 'g6', color: 'green' },
        solutionExplanation:
          '1. Rg6 toglie h7 al Re nero e lo obbliga a spostarsi davanti al Re bianco o verso il bordo (1...Rf8 2. Ta8#).',
        successFeedback: 'Tecnica impeccabile! Rg6 ha chiuso ogni fuga e Ta8# ha completato il matto.',
        wrongFeedback: 'Togli prima la casa di fuga h7 avvicinando il Re in opposizione con il Re nero.',
      },
    ],
  },
];
