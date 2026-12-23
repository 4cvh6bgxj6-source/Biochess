import { Chess } from 'chess.js';
import type { Move, PieceSymbol, Square } from 'chess.js';
import type { SavedGameReview } from './types';
import {
  translateOpeningName,
  type AnalyzedMove,
  type CoachMoveClass,
  type FullGameAnalysis,
  type StudentAttemptEvaluation,
} from './game-analyzer';
import { normalizeUiLang, type SupportedUiLang } from './i18n';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const PIECE_NAMES_BY_LANG: Record<SupportedUiLang, Record<PieceSymbol, string>> = {
  it: { p: 'pedone', n: 'Cavallo', b: 'Alfiere', r: 'Torre', q: 'Donna', k: 'Re' },
  en: { p: 'pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' },
  es: { p: 'peón', n: 'Caballo', b: 'Alfil', r: 'Torre', q: 'Dama', k: 'Rey' },
  fr: { p: 'pion', n: 'Cavalier', b: 'Fou', r: 'Tour', q: 'Dame', k: 'Roi' },
  de: { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' },
  pt: { p: 'peão', n: 'Cavalo', b: 'Bispo', r: 'Torre', q: 'Dama', k: 'Rei' },
  ru: { p: 'пешка', n: 'Конь', b: 'Слон', r: 'Ладья', q: 'Ферзь', k: 'Король' },
  zh: { p: '兵', n: '马', b: '象', r: '车', q: '后', k: '王' },
  ja: { p: 'ポーン', n: 'ナイト', b: 'ビショップ', r: 'ルーク', q: 'クイーン', k: 'キング' },
  ko: { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' },
  ar: { p: 'بيدق', n: 'حصان', b: 'فيل', r: 'رخ', q: 'وزير', k: 'ملك' },
};

interface CoachLangPack {
  mateWhite: (n: number) => string;
  mateBlack: (n: number) => string;
  whyExposeMate: (n: number) => string;
  whyMissedMate: (n: number) => string;
  whyHangingEasy: (piece: string, sq: string) => string;
  whyHangingPro: (piece: string, sq: string) => string;
  whyBestMate: (san: string) => string;
  whyBestForkEasy: (san: string) => string;
  whyBestForkPro: (san: string, targets: string) => string;
  whyBestAttack: (san: string, piece: string, sq: string, undef: boolean) => string;
  whyBestCapture: (san: string, piece: string) => string;
  whyBestCastle: (san: string) => string;
  whyInitiativeEasy: (pv: string) => string;
  whyInitiativePro: (pv: string) => string;
  whyCpLoss: (loss: string) => string;
  andJoin: string;
  bestPlan: (san: string, line: string, evalStr: string) => string;
  openGood: (op: string, acc: number) => string;
  openWeak: (op: string, acc: number) => string;
  winSolid: (opp: string, acc: number) => string;
  winShaky: (opp: string, myAcc: number, oppAcc: number) => string;
  lossSummary: (opp: string, acc: number, blunders: number, mistakes: number) => string;
  drawSummary: (opp: string, acc: number) => string;
  errSevere: string;
  errMissedWin: string;
  errInaccuracy: string;
  firstQuizPrompt: (verdict: string, openComment: string, moveLabel: string, errWord: string) => string;
  cleanBeginner: string;
  cleanPro: string;
  cleanNoQuiz: (verdict: string, openComment: string, cleanNote: string) => string;
  chips: {
    showSolution: string;
    whyWrong: string;
    nextDecisive: string;
    analyzeWeaknesses: string;
    bestMoveQuery: string;
    phaseSummary: string;
    nextMove: string;
    showBestVar: string;
    whyOtherWrong: string;
    strengthsWeaknesses: string;
    finalSummary: string;
    retryPos: string;
    showVarMove: (san: string) => string;
    explainThis: string;
  };
  studentExactBest: (moveLabel: string, attemptSan: string, playedSan: string, why: string, plan: string) => string;
  studentStrongAlt: (moveLabel: string, attemptSan: string, loss: string, bestSan: string, plan: string) => string;
  studentWrong: (moveLabel: string, attemptSan: string, loss: string, refSan: string, plan: string) => string;
  clsMap: Record<CoachMoveClass, string>;
  goodMoveExplain: (moveLabel: string, cls: string, note: string, evalStr: string) => string;
  solutionExplain: (moveNumColor: string, bestSan: string, playedSan: string, clsLower: string, why: string, plan: string) => string;
  mistakeExplain: (moveLabel: string, cls: string, why: string, plan: string) => string;
  retryMsg: (moveLabel: string) => string;
  bestHighlightMsg: (label: string, note: string, evalStr: string) => string;
  nextQuizMsg: (label: string) => string;
  phases: { opening: string; middlegame: string; endgame: string };
  tipBlunders: (n: number) => string;
  tipMissed: (n: number) => string;
  tipClean: (weakPhase: string) => string;
  phaseSummaryMsg: (
    totalAcc: number,
    opName: string,
    opAcc: number,
    midName: string,
    midAcc: number,
    endName: string,
    endAcc: number,
    bestName: string,
    bestVal: number,
    weakName: string,
    weakVal: number,
    tip: string
  ) => string;
}

const PACKS: Record<SupportedUiLang, CoachLangPack> = {
  it: {
    mateWhite: (n) => `Matto in ${n} per il Bianco`,
    mateBlack: (n) => `Matto in ${n} per il Nero`,
    whyExposeMate: (n) => `questa mossa espone il tuo Re e permette uno scacco matto forzato in ${n} mosse`,
    whyMissedMate: (n) => `qui avevi uno scacco matto forzato in ${n} mosse che è sfuggito`,
    whyHangingEasy: (p, sq) => {
      const art = p === 'Donna' || p === 'Torre' ? 'la tua' : p === 'Alfiere' ? 'il tuo' : 'il tuo';
      return `lasci ${art} ${p} in ${sq} completamente ${p === 'Donna' || p === 'Torre' ? 'indifesa' : 'indifeso'}`;
    },
    whyHangingPro: (p, sq) => {
      const art = p === 'Donna' || p === 'Torre' ? 'la ' : p === 'Alfiere' ? "l'" : 'il ';
      return `lasci ${art}${p} su ${sq} in presa senza difesa`;
    },
    whyBestMate: (san) => `la mossa ${san} dava direttamente scacco matto`,
    whyBestForkEasy: (san) => `con ${san} potevi attaccare due pezzi avversari contemporaneamente`,
    whyBestForkPro: (san, t) => `${san} creava un attacco doppio decisivo (${t})`,
    whyBestAttack: (san, p, sq, u) => {
      const art = p === 'Donna' || p === 'Torre' ? 'la ' : p === 'Alfiere' ? "l'" : 'il ';
      const avv = p === 'Donna' || p === 'Torre' ? 'avversaria' : 'avversario';
      return `${san} attaccava ${u ? 'gratuitamente' : 'con tempo'} ${art}${p} ${avv} in ${sq}`;
    },
    whyBestCapture: (san, p) => {
      const art = p === 'Donna' || p === 'Torre' ? 'una' : p === 'Alfiere' ? 'un' : 'un';
      const avv = p === 'Donna' || p === 'Torre' ? 'avversaria' : 'avversario';
      return `potevi catturare ${art} ${p} ${avv} con ${san}`;
    },
    whyBestCastle: (san) => `l'arrocco (${san}) metteva subito al sicuro il Re attivando la Torre`,
    whyInitiativeEasy: (pv) => `permette all'avversario di rispondere con ${pv} prendendo l'iniziativa`,
    whyInitiativePro: (pv) => `concede controgioco immediato tramite ${pv}`,
    whyCpLoss: (loss) => `fa perdere ${loss} pedoni di valutazione rispetto alla continuazione migliore`,
    andJoin: ' e ',
    bestPlan: (san, line, ev) =>
      `La scelta migliore era **${san}** (variante: ${line}), portando la posizione a ${ev}.`,
    openGood: (op, acc) => `Hai gestito molto bene l'apertura (${op}, ${acc}% di precisione).`,
    openWeak: (op, acc) => `Nell'apertura (${op}, ${acc}%) hai già concesso qualche piccola imprecisione.`,
    winSolid: (opp, acc) =>
      `Complimenti per la vittoria contro ${opp}! Partita molto solida con il ${acc}% di precisione.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `Hai vinto contro ${opp} (${myAcc}% vs ${oppAcc}%), ma ci sono comunque un paio di momenti chiave su cui possiamo lavorare per evitare rischi inutili.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Contro ${opp} hai chiuso al ${acc}% di precisione (${blunders} blunder, ${mistakes} errori). Vediamo subito cosa ha deciso la partita in modo sincero e pratico.`,
    drawSummary: (opp, acc) =>
      `Patta equilibrata contro ${opp} (${acc}% di precisione). Guardiamo i momenti in cui la partita poteva sbloccarsi.`,
    errSevere: 'un errore grave',
    errMissedWin: 'un’occasione vincente mancata',
    errInaccuracy: 'un momento impreciso',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} Ho fermato la scacchiera prima della tua mossa **${ml}**, che è stata ${ew}.\n\n**Secondo te, quale sarebbe stata la mossa migliore in questa posizione?** Prova a muovere il pezzo direttamente sulla scacchiera!`,
    cleanBeginner: 'Hai protetto bene i tuoi pezzi senza commettere errori gravi!',
    cleanPro: 'Partita giocata con ottimo controllo posizionale e senza errori gravi.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Puoi cliccare su qualsiasi mossa o sui momenti decisivi per esplorare le varianti del motore.`,
    chips: {
      showSolution: 'Mostrami la soluzione',
      whyWrong: 'Perché era sbagliata?',
      nextDecisive: 'Prossimo momento decisivo',
      analyzeWeaknesses: 'Analizza i miei punti deboli',
      bestMoveQuery: 'Qual è stata la mia mossa migliore?',
      phaseSummary: 'Mostra il riepilogo per fase',
      nextMove: 'Passa al prossimo momento',
      showBestVar: 'Mostra variante migliore',
      whyOtherWrong: 'Perché l’altra era sbagliata?',
      strengthsWeaknesses: 'Punti di forza e debolezza',
      finalSummary: 'Riepilogo finale',
      retryPos: 'Fammi riprovare su questa posizione',
      showVarMove: (san) => `Mostra variante ${san}`,
      explainThis: 'Spiegami questa mossa',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Ottimo colpo! **${ml} ${aSan}** è esattamente la mossa migliore del motore.\n\nIn partita invece avevi giocato ${pSan}, che ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Buona intuizione con **${ml} ${aSan}**! È una continuazione molto solida (solo -${loss} rispetto alla prima scelta del motore).\n\nLa scelta assoluta del motore era comunque **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Attenzione: **${ml} ${aSan}** non risolve il problema della posizione (-${loss} pedoni).${
        ref ? ` L'avversario potrebbe punirla subito con **${ref}**.` : ''
      }\n\n${plan} Guarda la freccia verde sulla scacchiera e premi **"Mostra variante"** per vederne l'effetto.`,
    clsMap: {
      book: 'Mossa teorica di apertura',
      brilliant: 'Mossa Brillante (!!)',
      great: 'Grande Mossa (!)',
      best: 'Mossa Migliore (★)',
      excellent: 'Mossa Ottima (✓✓)',
      good: 'Buona mossa (✓)',
      tricky: 'Mossa Tricky (!?)',
      forced: 'Mossa Forzata (→)',
      inaccuracy: 'Imprecisione (?!) ',
      mistake: 'Errore (?)',
      blunder: 'Blunder (??)',
      missed_win: 'Occasione mancata (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}): ${note} La valutazione della posizione dopo questa mossa è ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `La soluzione qui era **${mnc} ${bSan}**!\n\nIn partita **${pSan}** è stata valutata come ${clsL} perché ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Perché crea problemi:** ${why}.\n\n**Cosa giocare invece:** ${plan}`,
    retryMsg: (ml) =>
      `Perfetto! Ho rimesso la posizione prima di **${ml}**.\n\nTrova la mossa migliore giocandola direttamente sulla scacchiera!`,
    bestHighlightMsg: (label, note, ev) =>
      `La tua mossa migliore è stata **${label}**!\n\n${note} La valutazione della posizione dopo questa giocata era **${ev}**.`,
    nextQuizMsg: (label) =>
      `Passiamo alla mossa **${label}**.\n\nQui hai perso terreno: **secondo te qual era la mossa migliore in questa posizione?** Muovila sulla scacchiera!`,
    phases: { opening: 'Apertura', middlegame: 'Mediogioco', endgame: 'Finale' },
    tipBlunders: (n) =>
      `Hai commesso ${n} blunder: prima di confermare una mossa, controlla sempre gli scacchi e le catture avversarie disponibili.`,
    tipMissed: (n) =>
      `Hai mancato ${n} occasioni chiare: quando sei in vantaggio cerca prima le mosse forzanti.`,
    tipClean: (wp) =>
      `Ottima disciplina tattica con 0 blunder! Lavora sui dettagli posizionali nel ${wp.toLowerCase()}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Analisi delle tue fasi (${tot}% totale):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Punto di forza:** ${bestN} (${bestV}%).\n**Area da allenare:** ${weakN} (${weakV}%). ${tip}`,
  },

  en: {
    mateWhite: (n) => `Mate in ${n} for White`,
    mateBlack: (n) => `Mate in ${n} for Black`,
    whyExposeMate: (n) => `this move exposes your King and allows forced checkmate in ${n} moves`,
    whyMissedMate: (n) => `you had a forced checkmate in ${n} moves here that slipped away`,
    whyHangingEasy: (p, sq) => `you leave your ${p} on ${sq} completely undefended`,
    whyHangingPro: (p, sq) => `you leave the ${p} on ${sq} hanging without defense`,
    whyBestMate: (san) => `${san} delivered immediate checkmate`,
    whyBestForkEasy: (san) => `with ${san} you could attack two enemy pieces at once`,
    whyBestForkPro: (san, t) => `${san} created a decisive double attack (${t})`,
    whyBestAttack: (san, p, sq, u) =>
      `${san} attacked the opponent's ${p} on ${sq} ${u ? 'for free' : 'with tempo'}`,
    whyBestCapture: (san, p) => `you could capture an opponent's ${p} with ${san}`,
    whyBestCastle: (san) => `castling (${san}) immediately secured your King and activated the Rook`,
    whyInitiativeEasy: (pv) => `it lets your opponent answer with ${pv} and seize the initiative`,
    whyInitiativePro: (pv) => `it concedes immediate counterplay via ${pv}`,
    whyCpLoss: (loss) => `it loses ${loss} pawns of evaluation compared to the best continuation`,
    andJoin: ' and ',
    bestPlan: (san, line, ev) =>
      `The best choice was **${san}** (line: ${line}), bringing the evaluation to ${ev}.`,
    openGood: (op, acc) => `You handled the opening very well (${op}, ${acc}% accuracy).`,
    openWeak: (op, acc) => `In the opening (${op}, ${acc}%), you already conceded some small inaccuracies.`,
    winSolid: (opp, acc) =>
      `Congrats on beating ${opp}! A very solid game with ${acc}% accuracy.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `You beat ${opp} (${myAcc}% vs ${oppAcc}%), though there are a couple of key moments we can polish to avoid unnecessary risks.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Against ${opp}, you finished at ${acc}% accuracy (${blunders} blunders, ${mistakes} mistakes). Let's look straight at what decided the game.`,
    drawSummary: (opp, acc) =>
      `A balanced draw against ${opp} (${acc}% accuracy). Let's check the moments where the game could have swung.`,
    errSevere: 'a critical blunder',
    errMissedWin: 'a missed winning chance',
    errInaccuracy: 'an inaccurate moment',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} I paused the board before your move **${ml}**, which was ${ew}.\n\n**What do you think was the best move in this position?** Try playing it directly on the board!`,
    cleanBeginner: 'You protected your pieces well with zero major blunders!',
    cleanPro: 'Played with strong positional control and no major mistakes.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Click any move or decisive moment to explore the engine lines.`,
    chips: {
      showSolution: 'Show me the solution',
      whyWrong: 'Why was it wrong?',
      nextDecisive: 'Next decisive moment',
      analyzeWeaknesses: 'Analyze my weaknesses',
      bestMoveQuery: 'What was my best move?',
      phaseSummary: 'Show phase breakdown',
      nextMove: 'Go to next moment',
      showBestVar: 'Show best line',
      whyOtherWrong: 'Why was the game move wrong?',
      strengthsWeaknesses: 'Strengths and weaknesses',
      finalSummary: 'Final summary',
      retryPos: 'Let me retry this position',
      showVarMove: (san) => `Show line ${san}`,
      explainThis: 'Explain this move',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Great find! **${ml} ${aSan}** is the engine's exact top move.\n\nIn the game you played ${pSan}, which ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Nice intuition with **${ml} ${aSan}**! It's a very solid continuation (only -${loss} vs the top engine line).\n\nThe engine's #1 choice was **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Watch out: **${ml} ${aSan}** doesn't solve the position's issue (-${loss} pawns).${
        ref ? ` Your opponent can punish it right away with **${ref}**.` : ''
      }\n\n${plan} Check the green arrow on the board and click **"Show line"** to see it play out.`,
    clsMap: {
      book: 'Opening theory move',
      brilliant: 'Brilliant Move (!!)',
      great: 'Great Move (!)',
      best: 'Best Move (★)',
      excellent: 'Excellent Move (✓✓)',
      good: 'Good move (✓)',
      tricky: 'Tricky move (!?)',
      forced: 'Forced Move (→)',
      inaccuracy: 'Inaccuracy (?!) ',
      mistake: 'Mistake (?)',
      blunder: 'Blunder (??)',
      missed_win: 'Missed Win (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}): ${note} The evaluation after this move is ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `The solution here was **${mnc} ${bSan}**!\n\nIn the game **${pSan}** was rated as ${clsL} because ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Why it causes trouble:** ${why}.\n\n**What to play instead:** ${plan}`,
    retryMsg: (ml) =>
      `Got it! I reset the board right before **${ml}**.\n\nFind the best move by playing it directly on the board!`,
    bestHighlightMsg: (label, note, ev) =>
      `Your best move was **${label}**!\n\n${note} The position evaluation after this move was **${ev}**.`,
    nextQuizMsg: (label) =>
      `Let's jump to **${label}**.\n\nYou lost ground here: **what do you think was the best move?** Play it on the board!`,
    phases: { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' },
    tipBlunders: (n) =>
      `You made ${n} blunder(s): before confirming a move, always check your opponent's checks and captures.`,
    tipMissed: (n) =>
      `You missed ${n} clear winning chances: when ahead, look for forcing moves first.`,
    tipClean: (wp) =>
      `Great tactical discipline with 0 blunders! Focus on positional details in the ${wp.toLowerCase()}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Your Phase Breakdown (${tot}% overall):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Strength:** ${bestN} (${bestV}%).\n**Area to train:** ${weakN} (${weakV}%). ${tip}`,
  },

  es: {
    mateWhite: (n) => `Mate en ${n} para Blancas`,
    mateBlack: (n) => `Mate en ${n} para Negras`,
    whyExposeMate: (n) => `esta jugada expone a tu Rey y permite mate forzado en ${n} jugadas`,
    whyMissedMate: (n) => `tenías mate forzado en ${n} jugadas y se escapó`,
    whyHangingEasy: (p, sq) => `dejas tu ${p} en ${sq} sin defensa`,
    whyHangingPro: (p, sq) => `dejas el ${p} en ${sq} colgado sin protección`,
    whyBestMate: (san) => `la jugada ${san} daba jaque mate directo`,
    whyBestForkEasy: (san) => `con ${san} atacabas dos piezas rivales a la vez`,
    whyBestForkPro: (san, t) => `${san} creaba un ataque doble decisivo (${t})`,
    whyBestAttack: (san, p, sq, u) =>
      `${san} atacaba ${u ? 'gratis' : 'con tiempo'} al ${p} rival en ${sq}`,
    whyBestCapture: (san, p) => `podías capturar un ${p} rival con ${san}`,
    whyBestCastle: (san) => `el enroque (${san}) ponía al Rey a salvo y activaba la Torre`,
    whyInitiativeEasy: (pv) => `permite al rival responder con ${pv} y tomar la iniciativa`,
    whyInitiativePro: (pv) => `concede contrajuego inmediato con ${pv}`,
    whyCpLoss: (loss) => `pierde ${loss} peones de valoración respecto a la mejor línea`,
    andJoin: ' y ',
    bestPlan: (san, line, ev) =>
      `La mejor elección era **${san}** (variante: ${line}), dejando la valoración en ${ev}.`,
    openGood: (op, acc) => `Manejaste muy bien la apertura (${op}, ${acc}% de precisión).`,
    openWeak: (op, acc) => `En la apertura (${op}, ${acc}%) cediste algunas imprecisiones.`,
    winSolid: (opp, acc) => `¡Felicidades por ganar a ${opp}! Partida muy sólida con ${acc}% de precisión.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `Ganaste contra ${opp} (${myAcc}% vs ${oppAcc}%), pero hay un par de momentos clave que podemos pulir.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Contra ${opp} cerraste con ${acc}% de precisión (${blunders} errores graves, ${mistakes} errores). Veamos qué decidió la partida.`,
    drawSummary: (opp, acc) =>
      `Tablas equilibradas contra ${opp} (${acc}% de precisión). Revisemos los momentos decisivos.`,
    errSevere: 'un error grave',
    errMissedWin: 'una ocasión ganadora perdida',
    errInaccuracy: 'un momento impreciso',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} Detuve el tablero antes de tu jugada **${ml}**, que fue ${ew}.\n\n**¿Cuál crees que era la mejor jugada aquí?** ¡Juega directamente en el tablero!`,
    cleanBeginner: '¡Protegiste bien tus piezas sin errores graves!',
    cleanPro: 'Partida con gran control posicional y sin errores graves.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Haz clic en cualquier jugada o momento clave para ver las líneas del motor.`,
    chips: {
      showSolution: 'Muéstrame la solución',
      whyWrong: '¿Por qué estaba mal?',
      nextDecisive: 'Siguiente momento decisivo',
      analyzeWeaknesses: 'Analiza mis puntos débiles',
      bestMoveQuery: '¿Cuál fue mi mejor jugada?',
      phaseSummary: 'Resumen por fases',
      nextMove: 'Ir al siguiente momento',
      showBestVar: 'Mostrar mejor variante',
      whyOtherWrong: '¿Por qué la otra estaba mal?',
      strengthsWeaknesses: 'Puntos fuertes y débiles',
      finalSummary: 'Resumen final',
      retryPos: 'Reintentar esta posición',
      showVarMove: (san) => `Mostrar variante ${san}`,
      explainThis: 'Explícame esta jugada',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `¡Excelente jugada! **${ml} ${aSan}** es exactamente la mejor jugada del motor.\n\nEn la partida jugaste ${pSan}, que ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `¡Buena idea con **${ml} ${aSan}**! Es una continuación sólida (solo -${loss} respecto al motor).\n\nLa primera opción del motor era **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Cuidado: **${ml} ${aSan}** no resuelve el problema (-${loss} peones).${
        ref ? ` El rival puede castigarla con **${ref}**.` : ''
      }\n\n${plan} Mira la flecha verde y pulsa **"Mostrar variante"** para verlo.`,
    clsMap: {
      book: 'Jugada teórica de apertura',
      brilliant: 'Jugada Brillante (!!)',
      great: 'Gran Jugada (!)',
      best: 'Mejor Jugada (★)',
      excellent: 'Jugada Excelente (✓✓)',
      good: 'Buena jugada (✓)',
      tricky: 'Jugada Tricky (!?)',
      forced: 'Jugada Forzada (→)',
      inaccuracy: 'Imprecisión (?!) ',
      mistake: 'Error (?)',
      blunder: 'Error grave (??)',
      missed_win: 'Victoria perdida (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}): ${note} La valoración tras esta jugada es ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `¡La solución era **${mnc} ${bSan}**!\n\nEn la partida **${pSan}** fue ${clsL} porque ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Por qué da problemas:** ${why}.\n\n**Qué jugar en su lugar:** ${plan}`,
    retryMsg: (ml) =>
      `¡Listo! Reinicié el tablero justo antes de **${ml}**.\n\n¡Encuentra la mejor jugada moviendo en el tablero!`,
    bestHighlightMsg: (label, note, ev) =>
      `¡Tu mejor jugada fue **${label}**!\n\n${note} La valoración tras esta jugada fue **${ev}**.`,
    nextQuizMsg: (label) =>
      `Pasemos a **${label}**.\n\nAquí perdiste ventaja: **¿cuál era la mejor jugada?** ¡Muévela en el tablero!`,
    phases: { opening: 'Apertura', middlegame: 'Medio juego', endgame: 'Final' },
    tipBlunders: (n) =>
      `Cometiste ${n} errores graves: revisa siempre jaques y capturas del rival antes de jugar.`,
    tipMissed: (n) =>
      `Dejaste pasar ${n} ocasiones claras: busca primero jugadas forzadas cuando tengas ventaja.`,
    tipClean: (wp) =>
      `¡Gran disciplina táctica con 0 errores graves! Trabaja los detalles del ${wp.toLowerCase()}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Análisis por fases (${tot}% total):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Punto fuerte:** ${bestN} (${bestV}%).\n**Área a mejorar:** ${weakN} (${weakV}%). ${tip}`,
  },

  fr: {
    mateWhite: (n) => `Mat en ${n} pour les Blancs`,
    mateBlack: (n) => `Mat en ${n} pour les Noirs`,
    whyExposeMate: (n) => `ce coup expose votre Roi et permet un mat forcé en ${n} coups`,
    whyMissedMate: (n) => `vous aviez un mat forcé en ${n} coups qui vous a échappé`,
    whyHangingEasy: (p, sq) => `vous laissez votre ${p} en ${sq} sans défense`,
    whyHangingPro: (p, sq) => `vous laissez le ${p} en ${sq} en prise sans protection`,
    whyBestMate: (san) => `le coup ${san} donnait échec et mat directement`,
    whyBestForkEasy: (san) => `avec ${san}, vous attaquiez deux pièces adverses à la fois`,
    whyBestForkPro: (san, t) => `${san} créait une fourchette décisive (${t})`,
    whyBestAttack: (san, p, sq, u) =>
      `${san} attaquait ${u ? 'gratuitement' : 'avec gain de temps'} le ${p} adverse en ${sq}`,
    whyBestCapture: (san, p) => `vous pouviez capturer un ${p} adverse avec ${san}`,
    whyBestCastle: (san) => `le roque (${san}) sécurisait le Roi et activait la Tour`,
    whyInitiativeEasy: (pv) => `laisse l'adversaire répondre par ${pv} et prendre l'initiative`,
    whyInitiativePro: (pv) => `concède un contre-jeu immédiat via ${pv}`,
    whyCpLoss: (loss) => `fait perdre ${loss} pions d'évaluation par rapport au meilleur coup`,
    andJoin: ' et ',
    bestPlan: (san, line, ev) =>
      `Le meilleur choix était **${san}** (variante : ${line}), portant l'évaluation à ${ev}.`,
    openGood: (op, acc) => `Vous avez très bien géré l'ouverture (${op}, ${acc}% de précision).`,
    openWeak: (op, acc) => `Dans l'ouverture (${op}, ${acc}%), quelques imprécisions ont été commises.`,
    winSolid: (opp, acc) => `Bravo pour votre victoire contre ${opp} ! Partie solide à ${acc}% de précision.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `Victoire contre ${opp} (${myAcc}% vs ${oppAcc}%), avec quelques moments clés à peaufiner.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Face à ${opp}, vous terminez à ${acc}% (${blunders} gaffes, ${mistakes} erreurs). Voyons ce qui a fait basculer la partie.`,
    drawSummary: (opp, acc) =>
      `Nulle équilibrée contre ${opp} (${acc}% de précision). Regardons les moments décisifs.`,
    errSevere: 'une gaffe grave',
    errMissedWin: 'une occasion de gain manquée',
    errInaccuracy: 'un coup imprécis',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} J'ai arrêté l'échiquier avant votre coup **${ml}**, qui était ${ew}.\n\n**Quel était le meilleur coup ici selon vous ?** Jouez-le directement sur l'échiquier !`,
    cleanBeginner: 'Vous avez bien protégé vos pièces sans gaffe majeure !',
    cleanPro: 'Partie jouée avec un excellent contrôle positionnel et sans gaffe.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Cliquez sur n'importe quel coup ou moment clé pour explorer les variantes.`,
    chips: {
      showSolution: 'Montre-moi la solution',
      whyWrong: 'Pourquoi était-ce mauvais ?',
      nextDecisive: 'Moment décisif suivant',
      analyzeWeaknesses: 'Analyser mes points faibles',
      bestMoveQuery: 'Quel a été mon meilleur coup ?',
      phaseSummary: 'Résumé par phase',
      nextMove: 'Passer au moment suivant',
      showBestVar: 'Voir la meilleure variante',
      whyOtherWrong: 'Pourquoi l’autre coup était mauvais ?',
      strengthsWeaknesses: 'Points forts et faibles',
      finalSummary: 'Résumé final',
      retryPos: 'Réessayer cette position',
      showVarMove: (san) => `Voir variante ${san}`,
      explainThis: 'Explique ce coup',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Super coup ! **${ml} ${aSan}** est exactement le meilleur coup du moteur.\n\nDans la partie vous avez joué ${pSan}, qui ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Bonne intuition avec **${ml} ${aSan}** ! Coup très solide (seulement -${loss} par rapport au moteur).\n\nLe choix #1 du moteur était **${bSan}** : ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Attention : **${ml} ${aSan}** ne résout pas le problème (-${loss} pions).${
        ref ? ` L'adversaire peut punir avec **${ref}**.` : ''
      }\n\n${plan} Regardez la flèche verte et cliquez sur **"Voir variante"**.`,
    clsMap: {
      book: 'Coup théorique',
      brilliant: 'Coup Brillant (!!)',
      great: 'Très Bon Coup (!)',
      best: 'Meilleur Coup (★)',
      excellent: 'Coup Excellent (✓✓)',
      good: 'Bon coup (✓)',
      tricky: 'Coup Piégeux (!?)',
      forced: 'Coup Forcé (→)',
      inaccuracy: 'Imprécision (?!) ',
      mistake: 'Erreur (?)',
      blunder: 'Gaffe (??)',
      missed_win: 'Gain manqué (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}) : ${note} Évaluation après ce coup : ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `La solution était **${mnc} ${bSan}** !\n\nDans la partie, **${pSan}** a été classé ${clsL} car ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Pourquoi c'est risqué :** ${why}.\n\n**Quoi jouer à la place :** ${plan}`,
    retryMsg: (ml) =>
      `Parfait ! Position replacée juste avant **${ml}**.\n\nTrouvez le meilleur coup directement sur l'échiquier !`,
    bestHighlightMsg: (label, note, ev) =>
      `Votre meilleur coup était **${label}** !\n\n${note} L'évaluation après ce coup était **${ev}**.`,
    nextQuizMsg: (label) =>
      `Passons au coup **${label}**.\n\nVous avez cédé du terrain ici : **quel était le meilleur coup ?** Jouez-le sur l'échiquier !`,
    phases: { opening: 'Ouverture', middlegame: 'Milieu de jeu', endgame: 'Finale' },
    tipBlunders: (n) =>
      `Vous avez commis ${n} gaffe(s) : vérifiez toujours les échecs et prises adverses avant de jouer.`,
    tipMissed: (n) =>
      `Vous avez manqué ${n} occasions nettes : cherchez d'abord les coups forcés quand vous menez.`,
    tipClean: (wp) =>
      `Excellente discipline tactique avec 0 gaffe ! Travaillez les détails en ${wp.toLowerCase()}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Analyse par phase (${tot}% global) :**\n• ${opN} : **${opA}%**\n• ${midN} : **${midA}%**\n• ${endN} : **${endA}%**\n\n**Point fort :** ${bestN} (${bestV}%).\n**À travailler :** ${weakN} (${weakV}%). ${tip}`,
  },

  de: {
    mateWhite: (n) => `Matt in ${n} für Weiß`,
    mateBlack: (n) => `Matt in ${n} für Schwarz`,
    whyExposeMate: (n) => `dieser Zug entblößt deinen König und erlaubt ein erzwungenes Matt in ${n} Zügen`,
    whyMissedMate: (n) => `hier hattest du ein erzwungenes Matt in ${n} Zügen`,
    whyHangingEasy: (p, sq) => `dein ${p} auf ${sq} steht völlig ungedeckt`,
    whyHangingPro: (p, sq) => `dein ${p} auf ${sq} hängt ohne Verteidigung`,
    whyBestMate: (san) => `der Zug ${san} setzte direkt Schachmatt`,
    whyBestForkEasy: (san) => `mit ${san} konntest du zwei gegnerische Figuren gleichzeitig angreifen`,
    whyBestForkPro: (san, t) => `${san} schuf einen entscheidenden Doppelangriff (${t})`,
    whyBestAttack: (san, p, sq, u) =>
      `${san} griff den gegnerischen ${p} auf ${sq} ${u ? 'kostenlos' : 'mit Tempo'} an`,
    whyBestCapture: (san, p) => `du konntest mit ${san} einen gegnerischen ${p} schlagen`,
    whyBestCastle: (san) => `die Rochade (${san}) brachte den König in Sicherheit und aktivierte den Turm`,
    whyInitiativeEasy: (pv) => `erlaubt dem Gegner mit ${pv} die Initiative zu übernehmen`,
    whyInitiativePro: (pv) => `gewährt sofortiges Gegenspiel durch ${pv}`,
    whyCpLoss: (loss) => `verliert ${loss} Bauern Bewertung gegenüber dem besten Zug`,
    andJoin: ' und ',
    bestPlan: (san, line, ev) =>
      `Die beste Wahl war **${san}** (Variante: ${line}), mit Bewertung ${ev}.`,
    openGood: (op, acc) => `Du hast die Eröffnung sehr gut gespielt (${op}, ${acc}% Genauigkeit).`,
    openWeak: (op, acc) => `In der Eröffnung (${op}, ${acc}%) gab es schon kleine Ungenauigkeiten.`,
    winSolid: (opp, acc) => `Glückwunsch zum Sieg gegen ${opp}! Sehr solide Partie mit ${acc}% Genauigkeit.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `Du hast gegen ${opp} gewonnen (${myAcc}% vs ${oppAcc}%), aber es gab ein paar kritische Momente.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Gegen ${opp} lagst du bei ${acc}% Genauigkeit (${blunders} Patzer, ${mistakes} Fehler). Schauen wir auf die entscheidenden Momente.`,
    drawSummary: (opp, acc) =>
      `Ausgeglichenes Remis gegen ${opp} (${acc}% Genauigkeit). Sehen wir uns die Schlüsselmomente an.`,
    errSevere: 'ein schwerer Patzer',
    errMissedWin: 'eine verpasste Gewinnchance',
    errInaccuracy: 'eine Ungenauigkeit',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} Ich habe vor deinem Zug **${ml}** gestoppt, der ${ew} war.\n\n**Was war hier deiner Meinung nach der beste Zug?** Ziehe direkt auf dem Brett!`,
    cleanBeginner: 'Du hast deine Figuren gut geschützt und keine groben Patzer gemacht!',
    cleanPro: 'Sehr solide positionelle Partie ohne grobe Fehler.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Klicke auf einen beliebigen Zug oder Moment für Engine-Varianten.`,
    chips: {
      showSolution: 'Lösung zeigen',
      whyWrong: 'Warum war das falsch?',
      nextDecisive: 'Nächster Schlüsselmoment',
      analyzeWeaknesses: 'Meine Schwächen analysieren',
      bestMoveQuery: 'Was war mein bester Zug?',
      phaseSummary: 'Phasenübersicht zeigen',
      nextMove: 'Zum nächsten Moment',
      showBestVar: 'Beste Variante zeigen',
      whyOtherWrong: 'Warum war mein Zug falsch?',
      strengthsWeaknesses: 'Stärken und Schwächen',
      finalSummary: 'Zusammenfassung',
      retryPos: 'Position erneut versuchen',
      showVarMove: (san) => `Variante ${san} zeigen`,
      explainThis: 'Zug erklären',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Stark gefunden! **${ml} ${aSan}** ist exakt der beste Zug der Engine.\n\nIn der Partie spieltest du ${pSan}, was ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Gute Idee mit **${ml} ${aSan}**! Eine sehr solide Fortsetzung (nur -${loss} hinter der Engine-Wahl).\n\nTop-Zug der Engine war **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Achtung: **${ml} ${aSan}** löst das Problem nicht (-${loss} Bauern).${
        ref ? ` Der Gegner kann dies mit **${ref}** bestrafen.` : ''
      }\n\n${plan} Sieh dir den grünen Pfeil an und klicke auf **"Variante zeigen"**.`,
    clsMap: {
      book: 'Theoriezug',
      brilliant: 'Brillanter Zug (!!)',
      great: 'Starker Zug (!)',
      best: 'Bester Zug (★)',
      excellent: 'Exzellenter Zug (✓✓)',
      good: 'Guter Zug (✓)',
      tricky: 'Kniffliger Zug (!?)',
      forced: 'Erzwungener Zug (→)',
      inaccuracy: 'Ungenauigkeit (?!) ',
      mistake: 'Fehler (?)',
      blunder: 'Patzer (??)',
      missed_win: 'Verpasster Gewinn (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}): ${note} Bewertung nach diesem Zug: ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `Die Lösung war **${mnc} ${bSan}**!\n\nIn der Partie wurde **${pSan}** als ${clsL} bewertet, weil ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Warum problematisch:** ${why}.\n\n**Besser stattdessen:** ${plan}`,
    retryMsg: (ml) =>
      `Alles klar! Stellung vor **${ml}** wiederhergestellt.\n\nFinde den besten Zug direkt auf dem Brett!`,
    bestHighlightMsg: (label, note, ev) =>
      `Dein bester Zug war **${label}**!\n\n${note} Stellung danach: **${ev}**.`,
    nextQuizMsg: (label) =>
      `Weiter zu **${label}**.\n\nHier ging Vorteil verloren: **Was war der beste Zug?** Spiele ihn auf dem Brett!`,
    phases: { opening: 'Eröffnung', middlegame: 'Mittelspiel', endgame: 'Endspiel' },
    tipBlunders: (n) =>
      `Du hattest ${n} Patzer: prüfe vor jedem Zug Schachs und Schlagzüge des Gegners.`,
    tipMissed: (n) =>
      `Du hast ${n} klare Gewinnchancen ausgelassen: suche bei Vorteil zuerst nach forcierten Zügen.`,
    tipClean: (wp) =>
      `Starke Disziplin mit 0 Patzern! Feile noch an Details im ${wp}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Phasenanalyse (${tot}% gesamt):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Stärke:** ${bestN} (${bestV}%).\n**Trainingsfokus:** ${weakN} (${weakV}%). ${tip}`,
  },

  pt: {
    mateWhite: (n) => `Mate em ${n} para Brancas`,
    mateBlack: (n) => `Mate em ${n} para Pretas`,
    whyExposeMate: (n) => `este lance expõe seu Rei e permite xeque-mate forçado em ${n} lances`,
    whyMissedMate: (n) => `havia xeque-mate forçado em ${n} lances aqui que escapou`,
    whyHangingEasy: (p, sq) => `você deixa seu ${p} em ${sq} sem defesa`,
    whyHangingPro: (p, sq) => `você deixa o ${p} em ${sq} solto sem proteção`,
    whyBestMate: (san) => `o lance ${san} dava xeque-mate direto`,
    whyBestForkEasy: (san) => `com ${san} você atacava duas peças adversárias ao mesmo tempo`,
    whyBestForkPro: (san, t) => `${san} criava um ataque duplo decisivo (${t})`,
    whyBestAttack: (san, p, sq, u) =>
      `${san} atacava ${u ? 'de graça' : 'com tempo'} o ${p} adversário em ${sq}`,
    whyBestCapture: (san, p) => `você podia capturar um ${p} adversário com ${san}`,
    whyBestCastle: (san) => `o roque (${san}) protegia o Rei e ativava a Torre`,
    whyInitiativeEasy: (pv) => `permite ao oponente responder com ${pv} e tomar a iniciativa`,
    whyInitiativePro: (pv) => `concede contrajogo imediato com ${pv}`,
    whyCpLoss: (loss) => `perde ${loss} peões de avaliação em relação à melhor linha`,
    andJoin: ' e ',
    bestPlan: (san, line, ev) =>
      `A melhor escolha era **${san}** (variante: ${line}), levando a avaliação para ${ev}.`,
    openGood: (op, acc) => `Você jogou muito bem a abertura (${op}, ${acc}% de precisão).`,
    openWeak: (op, acc) => `Na abertura (${op}, ${acc}%), você cedeu algumas imprecisões.`,
    winSolid: (opp, acc) => `Parabéns pela vitória contra ${opp}! Partida sólida com ${acc}% de precisão.`,
    winShaky: (opp, myAcc, oppAcc) =>
      `Você venceu ${opp} (${myAcc}% vs ${oppAcc}%), mas há momentos-chave que podemos melhorar.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Contra ${opp}, você terminou com ${acc}% de precisão (${blunders} erros graves, ${mistakes} erros). Veja o que decidiu a partida.`,
    drawSummary: (opp, acc) =>
      `Empate equilibrado contra ${opp} (${acc}% de precisão). Vamos ver os momentos decisivos.`,
    errSevere: 'um erro grave',
    errMissedWin: 'uma chance clara de vitória perdida',
    errInaccuracy: 'uma imprecisão',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} Parei o tabuleiro antes do seu lance **${ml}**, que foi ${ew}.\n\n**Qual seria o melhor lance nesta posição?** Jogue diretamente no tabuleiro!`,
    cleanBeginner: 'Você protegeu bem suas peças sem erros graves!',
    cleanPro: 'Partida com ótimo controle posicional e sem erros graves.',
    cleanNoQuiz: (v, o, cn) =>
      `${v}\n\n${o} ${cn} Clique em qualquer lance ou momento para explorar as variantes.`,
    chips: {
      showSolution: 'Mostrar solução',
      whyWrong: 'Por que estava errado?',
      nextDecisive: 'Próximo momento decisivo',
      analyzeWeaknesses: 'Analisar pontos fracos',
      bestMoveQuery: 'Qual foi meu melhor lance?',
      phaseSummary: 'Resumo por fase',
      nextMove: 'Próximo momento',
      showBestVar: 'Ver melhor variante',
      whyOtherWrong: 'Por que o outro estava errado?',
      strengthsWeaknesses: 'Pontos fortes e fracos',
      finalSummary: 'Resumo final',
      retryPos: 'Tentar esta posição novamente',
      showVarMove: (san) => `Ver variante ${san}`,
      explainThis: 'Explicar este lance',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Belo lance! **${ml} ${aSan}** é exatamente o melhor lance do motor.\n\nNa partida você jogou ${pSan}, que ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Boa intuição com **${ml} ${aSan}**! Continuação sólida (apenas -${loss} em relação ao motor).\n\nA escolha #1 era **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Cuidado: **${ml} ${aSan}** não resolve o problema (-${loss} peões).${
        ref ? ` O adversário pode punir com **${ref}**.` : ''
      }\n\n${plan} Veja a seta verde e clique em **"Ver variante"**.`,
    clsMap: {
      book: 'Lance teórico',
      brilliant: 'Lance Brilhante (!!)',
      great: 'Ótimo Lance (!)',
      best: 'Melhor Lance (★)',
      excellent: 'Lance Excelente (✓✓)',
      good: 'Bom lance (✓)',
      tricky: 'Lance Tricky (!?)',
      forced: 'Lance Forçado (→)',
      inaccuracy: 'Imprecisão (?!) ',
      mistake: 'Erro (?)',
      blunder: 'Erro grave (??)',
      missed_win: 'Vitória perdida (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) =>
      `**${ml}** (${cls}): ${note} Avaliação após este lance: ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `A solução era **${mnc} ${bSan}**!\n\nNa partida **${pSan}** foi ${clsL} porque ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) =>
      `**${ml}** — ${cls}.\n\n**Por que cria problemas:** ${why}.\n\n**O que jogar:** ${plan}`,
    retryMsg: (ml) =>
      `Perfeito! Reposicionei antes de **${ml}**.\n\nEncontre o melhor lance no tabuleiro!`,
    bestHighlightMsg: (label, note, ev) =>
      `Seu melhor lance foi **${label}**!\n\n${note} Avaliação após o lance: **${ev}**.`,
    nextQuizMsg: (label) =>
      `Vamos para **${label}**.\n\nAqui você perdeu vantagem: **qual era o melhor lance?** Mova no tabuleiro!`,
    phases: { opening: 'Abertura', middlegame: 'Meio-jogo', endgame: 'Final' },
    tipBlunders: (n) =>
      `Você cometeu ${n} erro(s) grave(s): verifique sempre xeques e capturas adversárias.`,
    tipMissed: (n) =>
      `Você perdeu ${n} chances claras: procure lances forçados quando estiver em vantagem.`,
    tipClean: (wp) =>
      `Ótima disciplina tática com 0 erros graves! Refine os detalhes no ${wp.toLowerCase()}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Análise por fase (${tot}% total):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Ponto forte:** ${bestN} (${bestV}%).\n**Área a treinar:** ${weakN} (${weakV}%). ${tip}`,
  },

  ru: {
    mateWhite: (n) => `Мат в ${n} (белые)`,
    mateBlack: (n) => `Мат в ${n} (чёрные)`,
    whyExposeMate: (n) => `ход ослабляет короля и допускает мат в ${n} ходов`,
    whyMissedMate: (n) => `здесь был форсированный мат в ${n} ходов`,
    whyHangingEasy: (p, sq) => `фигура (${p}) на ${sq} остаётся без защиты`,
    whyHangingPro: (p, sq) => `${p} на ${sq} остаётся под боем без защиты`,
    whyBestMate: (san) => `ход ${san} сразу ставил мат`,
    whyBestForkEasy: (san) => `ход ${san} создавал двойной удар`,
    whyBestForkPro: (san, t) => `${san} создавал решающую вилку (${t})`,
    whyBestAttack: (san, p, sq, u) => `${san} атаковал ${p} на ${sq} ${u ? 'бесплатно' : 'с темпом'}`,
    whyBestCapture: (san, p) => `можно было забрать ${p} ходом ${san}`,
    whyBestCastle: (san) => `рокировка (${san}) укрывала короля и вводила ладью`,
    whyInitiativeEasy: (pv) => `позволяет сопернику ответить ${pv} и перехватить инициативу`,
    whyInitiativePro: (pv) => `даёт контригру после ${pv}`,
    whyCpLoss: (loss) => `теряет ${loss} пешки по оценке движка`,
    andJoin: ' и ',
    bestPlan: (san, line, ev) => `Лучшим ходом было **${san}** (${line}), оценка ${ev}.`,
    openGood: (op, acc) => `Отличный дебют (${op}, точность ${acc}%).`,
    openWeak: (op, acc) => `В дебюте (${op}, ${acc}%) были небольшие неточности.`,
    winSolid: (opp, acc) => `Поздравляем с победой над ${opp}! Уверенная партия (${acc}%).`,
    winShaky: (opp, myAcc, oppAcc) => `Победа над ${opp} (${myAcc}% против ${oppAcc}%), но есть важные моменты.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `Против ${opp}: точность ${acc}% (зевков: ${blunders}, ошибок: ${mistakes}). Разберём ключевые моменты.`,
    drawSummary: (opp, acc) => `Ничья с ${opp} (точность ${acc}%). Посмотрим решающие позиции.`,
    errSevere: 'грубый зевок',
    errMissedWin: 'упущенный выигрыш',
    errInaccuracy: 'неточность',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} Я остановил партию перед вашим ходом **${ml}** (${ew}).\n\n**Какой ход был лучшим в этой позиции?** Сделайте его на доске!`,
    cleanBeginner: 'Вы надёжно защищали фигуры и избежали грубых зевков!',
    cleanPro: 'Сильная позиционная партия без грубых ошибок.',
    cleanNoQuiz: (v, o, cn) => `${v}\n\n${o} ${cn} Нажмите на любой ход, чтобы изучить варианты движка.`,
    chips: {
      showSolution: 'Показать решение',
      whyWrong: 'Почему это ошибка?',
      nextDecisive: 'Следующий ключевой момент',
      analyzeWeaknesses: 'Разобрать слабые стороны',
      bestMoveQuery: 'Какой ход был лучшим в партии?',
      phaseSummary: 'Сводка по фазам',
      nextMove: 'К следующему моменту',
      showBestVar: 'Показать лучший вариант',
      whyOtherWrong: 'Почему прошлый ход был плохим?',
      strengthsWeaknesses: 'Сильные и слабые стороны',
      finalSummary: 'Итоги',
      retryPos: 'Попробовать снова',
      showVarMove: (san) => `Вариант ${san}`,
      explainThis: 'Объяснить этот ход',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `Отлично! **${ml} ${aSan}** — лучший ход движка.\n\nВ партии было сыграно ${pSan}, что ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `Хороший выбор: **${ml} ${aSan}** (всего -${loss}).\n\nГлавный ход движка — **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `Осторожно: **${ml} ${aSan}** не решает задачу (-${loss} пеш.).${
        ref ? ` Соперник отвечает **${ref}**.` : ''
      }\n\n${plan}`,
    clsMap: {
      book: 'Дебютная теория',
      brilliant: 'Блестящий ход (!!)',
      great: 'Отличный ход (!)',
      best: 'Лучший ход (★)',
      excellent: 'Превосходный ход (✓✓)',
      good: 'Хороший ход (✓)',
      tricky: 'Коварный ход (!?)',
      forced: 'Вынужденный ход (→)',
      inaccuracy: 'Неточность (?!) ',
      mistake: 'Ошибка (?)',
      blunder: 'Зевок (??)',
      missed_win: 'Упущенный выигрыш (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) => `**${ml}** (${cls}): ${note} Оценка: ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `Решение — **${mnc} ${bSan}**!\n\nВ партии **${pSan}** (${clsL}): ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) => `**${ml}** — ${cls}.\n\n**Проблема:** ${why}.\n\n**Лучше:** ${plan}`,
    retryMsg: (ml) => `Позиция перед **${ml}** восстановлена. Найдите лучший ход на доске!`,
    bestHighlightMsg: (label, note, ev) => `Ваш лучший ход: **${label}**! ${note} Оценка: **${ev}**.`,
    nextQuizMsg: (label) => `Переходим к **${label}**. Найдите сильнейший ход на доске!`,
    phases: { opening: 'Дебют', middlegame: 'Миттельшпиль', endgame: 'Эндшпиль' },
    tipBlunders: (n) => `Зевков: ${n}. Перед ходом проверяйте шахи и взятия соперника.`,
    tipMissed: (n) => `Упущено шансов: ${n}. При перевесе ищите форсированные ходы.`,
    tipClean: (wp) => `Отличная тактическая дисциплина (0 зевков)! Поработайте над фазой: ${wp}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**Точность по фазам (${tot}%):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**Сильная фаза:** ${bestN} (${bestV}%).\n**Зона роста:** ${weakN} (${weakV}%). ${tip}`,
  },

  zh: {
    mateWhite: (n) => `白棋 ${n} 步杀`,
    mateBlack: (n) => `黑棋 ${n} 步杀`,
    whyExposeMate: (n) => `此着暴露己方王，允许对手 ${n} 步强制将杀`,
    whyMissedMate: (n) => `此处有 ${n} 步强制将杀机会被错过了`,
    whyHangingEasy: (p, sq) => `${sq} 格的${p}处于无保护状态`,
    whyHangingPro: (p, sq) => `${sq} 格的${p}悬空无援`,
    whyBestMate: (san) => `${san} 可直接将杀`,
    whyBestForkEasy: (san) => `${san} 可同时攻击对方两个棋子`,
    whyBestForkPro: (san, t) => `${san} 制造决定性双重攻击（${t}）`,
    whyBestAttack: (san, p, sq, u) => `${san} 攻击了 ${sq} 格的对方${p}`,
    whyBestCapture: (san, p) => `可以用 ${san} 吃掉对方${p}`,
    whyBestCastle: (san) => `易位（${san}）可立即保护王并出车`,
    whyInitiativeEasy: (pv) => `允许对手走出 ${pv} 夺取主动权`,
    whyInitiativePro: (pv) => `让对手通过 ${pv} 获得反击`,
    whyCpLoss: (loss) => `相比最佳着法损失 ${loss} 兵评估`,
    andJoin: '，且',
    bestPlan: (san, line, ev) => `最佳选择是 **${san}**（变化：${line}），评估为 ${ev}。`,
    openGood: (op, acc) => `开局处理非常稳健（${op}，精准度 ${acc}%）。`,
    openWeak: (op, acc) => `开局阶段（${op}，${acc}%）出现了一些小失误。`,
    winSolid: (opp, acc) => `恭喜战胜 ${opp}！对局非常稳健，精准度 ${acc}%。`,
    winShaky: (opp, myAcc, oppAcc) => `你战胜了 ${opp}（${myAcc}% 对 ${oppAcc}%），但仍有几个关键回合可以改进。`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `对阵 ${opp} 的精准度为 ${acc}%（${blunders} 个漏着，${mistakes} 个失误）。让我们看看胜负关键。`,
    drawSummary: (opp, acc) => `与 ${opp} 战成和棋（精准度 ${acc}%）。一起来看看关键时刻。`,
    errSevere: '严重漏着',
    errMissedWin: '错失胜机',
    errInaccuracy: '不够精确的着法',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} 我将棋盘停在你的 **${ml}** 之前（这是一步${ew}）。\n\n**你认为这里最好的着法是什么？** 直接在棋盘上走出来吧！`,
    cleanBeginner: '你很好地保护了棋子，没有严重漏着！',
    cleanPro: '整局掌控力出色，没有严重失误。',
    cleanNoQuiz: (v, o, cn) => `${v}\n\n${o} ${cn} 点击任意着法或关键时刻查看引擎变化。`,
    chips: {
      showSolution: '显示正解',
      whyWrong: '为什么不好？',
      nextDecisive: '下一个关键时刻',
      analyzeWeaknesses: '分析我的弱点',
      bestMoveQuery: '我最好的一步是哪步？',
      phaseSummary: '显示各阶段总结',
      nextMove: '前往下一关键时刻',
      showBestVar: '查看最佳变例',
      whyOtherWrong: '原着法为什么不好？',
      strengthsWeaknesses: '优势与弱点',
      finalSummary: '最终总结',
      retryPos: '再试一次这步',
      showVarMove: (san) => `查看变例 ${san}`,
      explainThis: '解释这一步',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `太棒了！**${ml} ${aSan}** 正是引擎的最佳着法。\n\n实战中你走了 ${pSan}，${why}。${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `不错的直觉！**${ml} ${aSan}** 非常稳健（仅比首选少 -${loss}）。\n\n引擎第一选择是 **${bSan}**：${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `注意：**${ml} ${aSan}** 没能解决局面问题（-${loss} 兵）。${
        ref ? ` 对手可用 **${ref}** 惩罚。` : ''
      }\n\n${plan}`,
    clsMap: {
      book: '开局定式',
      brilliant: '妙手 (!!)',
      great: '佳着 (!)',
      best: '最佳着法 (★)',
      excellent: '极佳 (✓✓)',
      good: '好棋 (✓)',
      tricky: '棘手着法 (!?)',
      forced: '唯一着法 (→)',
      inaccuracy: '不精确 (?!) ',
      mistake: '失误 (?)',
      blunder: '漏着 (??)',
      missed_win: '错失胜机 (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) => `**${ml}**（${cls}）：${note} 评估：${ev}。`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `正解是 **${mnc} ${bSan}**！\n\n实战 **${pSan}** 为${clsL}，因为${why}。\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) => `**${ml}** — ${cls}。\n\n**问题所在：** ${why}。\n\n**更好选择：** ${plan}`,
    retryMsg: (ml) => `已重置到 **${ml}** 之前的局面。请在棋盘上走出最佳着法！`,
    bestHighlightMsg: (label, note, ev) => `你最佳的一步是 **${label}**！${note} 局面评估：**${ev}**。`,
    nextQuizMsg: (label) => `来到 **${label}**。这里最好的着法是什么？请在棋盘上尝试！`,
    phases: { opening: '开局', middlegame: '中局', endgame: '残局' },
    tipBlunders: (n) => `共有 ${n} 次漏着：落子前先检查对方的将军与吃子手段。`,
    tipMissed: (n) => `错过了 ${n} 次清晰胜机：占优时优先寻找强制着法。`,
    tipClean: (wp) => `战术纪律极佳，0 漏着！可重点打磨${wp}细节。`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**阶段精准度分析（总计 ${tot}%）：**\n• ${opN}：**${opA}%**\n• ${midN}：**${midA}%**\n• ${endN}：**${endA}%**\n\n**优势阶段：** ${bestN}（${bestV}%）。\n**待加强：** ${weakN}（${weakV}%）。${tip}`,
  },

  ja: {
    mateWhite: (n) => `白の${n}手詰め`,
    mateBlack: (n) => `黒の${n}手詰め`,
    whyExposeMate: (n) => `キングが危険になり、${n}手詰めを許してしまいます`,
    whyMissedMate: (n) => `ここに${n}手詰めの勝ち筋がありました`,
    whyHangingEasy: (p, sq) => `${sq}の${p}が守られていません`,
    whyHangingPro: (p, sq) => `${sq}の${p}がタダ取りになります`,
    whyBestMate: (san) => `${san}で即座にチェックメイトでした`,
    whyBestForkEasy: (san) => `${san}で相手の2つの駒を同時に攻撃できました`,
    whyBestForkPro: (san, t) => `${san}が決定的な両取り（${t}）を作りました`,
    whyBestAttack: (san, p, sq) => `${san}で${sq}の相手の${p}を攻撃できました`,
    whyBestCapture: (san, p) => `${san}で相手の${p}を取れました`,
    whyBestCastle: (san) => `キャスリング（${san}）で玉を安全にしつつルークを活用できました`,
    whyInitiativeEasy: (pv) => `相手に${pv}で主導権を渡してしまいます`,
    whyInitiativePro: (pv) => `${pv}で反撃を許します`,
    whyCpLoss: (loss) => `最善手に比べて評価値を${loss}ポーン失います`,
    andJoin: '、さらに',
    bestPlan: (san, line, ev) => `最善は **${san}**（手順: ${line}）、評価値は ${ev} でした。`,
    openGood: (op, acc) => `序盤を非常に上手く指しました（${op}、正確度 ${acc}%）。`,
    openWeak: (op, acc) => `序盤（${op}、${acc}%）で小さな疑問手がありました。`,
    winSolid: (opp, acc) => `${opp} への勝利おめでとうございます！正確度 ${acc}% の堅実な内容です。`,
    winShaky: (opp, myAcc, oppAcc) => `${opp} に勝ちました（${myAcc}% 対 ${oppAcc}%）が、見直せる重要局面があります。`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `${opp} 戦は正確度 ${acc}%（大悪手 ${blunders}、悪手 ${mistakes}）。勝敗を分けた手を見てみましょう。`,
    drawSummary: (opp, acc) => `${opp} と引き分けました（正確度 ${acc}%）。重要局面を確認しましょう。`,
    errSevere: '大悪手',
    errMissedWin: '勝ち逃し',
    errInaccuracy: '疑問手',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} あなたの **${ml}**（${ew}）の直前で盤面を止めました。\n\n**この局面の最善手はどれでしょう？** 盤上で指してみてください！`,
    cleanBeginner: '大悪手を出さず、駒をしっかり守れました！',
    cleanPro: '大悪手のない高い位置感覚での対局でした。',
    cleanNoQuiz: (v, o, cn) => `${v}\n\n${o} ${cn} 棋譜の手をクリックして変化を確認できます。`,
    chips: {
      showSolution: '正解を見る',
      whyWrong: 'なぜ悪かったのですか？',
      nextDecisive: '次の重要局面',
      analyzeWeaknesses: '弱点を分析する',
      bestMoveQuery: '一番良かった手は？',
      phaseSummary: 'フェーズ別要約',
      nextMove: '次の局面へ',
      showBestVar: '最善変化を見る',
      whyOtherWrong: 'なぜその手は悪かった？',
      strengthsWeaknesses: '強みと弱点',
      finalSummary: '最終まとめ',
      retryPos: 'この局面をやり直す',
      showVarMove: (san) => `変化 ${san} を見る`,
      explainThis: 'この手を解説',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `素晴らしい！ **${ml} ${aSan}** がエンジンの最善手です。\n\n実戦の ${pSan} は${why}。${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `良い読みです！ **${ml} ${aSan}** は堅実な手です（最善と -${loss} 差）。\n\nエンジンの第1候補は **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `注意：**${ml} ${aSan}** では解決しません（-${loss} ポーン）。${
        ref ? ` 相手は **${ref}** と反撃できます。` : ''
      }\n\n${plan}`,
    clsMap: {
      book: '定跡手',
      brilliant: '妙手 (!!)',
      great: '好手 (!)',
      best: '最善手 (★)',
      excellent: '優秀手 (✓✓)',
      good: '良手 (✓)',
      tricky: 'トリッキー手 (!?)',
      forced: '絶対手 (→)',
      inaccuracy: '疑問手 (?!) ',
      mistake: '悪手 (?)',
      blunder: '大悪手 (??)',
      missed_win: '勝ち逃し (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) => `**${ml}**（${cls}）: ${note} 評価値: ${ev}。`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `正解は **${mnc} ${bSan}** でした！\n\n実戦の **${pSan}**（${clsL}）は${why}。\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) => `**${ml}** — ${cls}。\n\n**問題点:** ${why}。\n\n**代案:** ${plan}`,
    retryMsg: (ml) => `**${ml}** の直前に戻しました。盤上で最善手を見つけてください！`,
    bestHighlightMsg: (label, note, ev) => `最善手は **${label}** でした！ ${note} 評価値: **${ev}**。`,
    nextQuizMsg: (label) => `**${label}** の局面です。最善手を盤上で指してください！`,
    phases: { opening: '序盤', middlegame: '中盤', endgame: '終盤' },
    tipBlunders: (n) => `大悪手 ${n} 回：指す前に相手の王手と駒取りを確認しましょう。`,
    tipMissed: (n) => `勝ち逃し ${n} 回：優位なときは強制手から探しましょう。`,
    tipClean: (wp) => `大悪手ゼロの素晴らしい規律です！${wp}の精度をさらに磨きましょう。`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**フェーズ別正確度（全体 ${tot}%）:**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**強み:** ${bestN}（${bestV}%）\n**改善点:** ${weakN}（${weakV}%）。${tip}`,
  },

  ko: {
    mateWhite: (n) => `백 ${n}수 메이트`,
    mateBlack: (n) => `흑 ${n}수 메이트`,
    whyExposeMate: (n) => `킹이 노출되어 ${n}수 만에 강제 체크메이트를 허용합니다`,
    whyMissedMate: (n) => `여기에 ${n}수 강제 체크메이트 기회가 있었습니다`,
    whyHangingEasy: (p, sq) => `${sq}의 ${p}이 방어 없이 놓여 있습니다`,
    whyHangingPro: (p, sq) => `${sq}의 ${p}이 무방비로 공격받습니다`,
    whyBestMate: (san) => `${san} 수로 즉시 체크메이트였습니다`,
    whyBestForkEasy: (san) => `${san} 수로 두 기물을 동시에 공격할 수 있었습니다`,
    whyBestForkPro: (san, t) => `${san} 수로 결정적인 양수걸이(${t})를 만들 수 있었습니다`,
    whyBestAttack: (san, p, sq) => `${san} 수로 ${sq}의 상대 ${p}을 공격했습니다`,
    whyBestCapture: (san, p) => `${san} 수로 상대 ${p}을 잡을 수 있었습니다`,
    whyBestCastle: (san) => `캐슬링(${san})으로 킹을 보호하고 룩을 활성화할 수 있었습니다`,
    whyInitiativeEasy: (pv) => `상대에게 ${pv} 응수로 주도권을 내줍니다`,
    whyInitiativePro: (pv) => `${pv} 수순으로 즉시 반격을 허용합니다`,
    whyCpLoss: (loss) => `최선 수 대비 ${loss}폰 평가 손실이 발생합니다`,
    andJoin: ' 또한 ',
    bestPlan: (san, line, ev) => `최선 수는 **${san}** (수순: ${line}), 평가 **${ev}**입니다.`,
    openGood: (op, acc) => `오프닝을 아주 잘 운영했습니다 (${op}, 정확도 ${acc}%).`,
    openWeak: (op, acc) => `오프닝(${op}, ${acc}%)에서 작은 부정확한 수가 있었습니다.`,
    winSolid: (opp, acc) => `${opp} 상대로 승리를 축하합니다! 정확도 ${acc}%의 탄탄한 대국입니다.`,
    winShaky: (opp, myAcc, oppAcc) => `${opp}에게 이겼지만(${myAcc}% vs ${oppAcc}%), 다듬을 핵심 장면이 있습니다.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `${opp}전에서 정확도 ${acc}%(대실수 ${blunders}, 실수 ${mistakes})를 기록했습니다. 결정적 순간을 살펴봅시다.`,
    drawSummary: (opp, acc) => `${opp}와의 균형 잡힌 무승부(정확도 ${acc}%)입니다. 주요 국면을 확인하세요.`,
    errSevere: '치명적 대실수',
    errMissedWin: '승리 기회 놓침',
    errInaccuracy: '부정확한 수',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} **${ml}** (${ew}) 직전에 보드를 멈췄습니다.\n\n**이 국면의 최선 수는 무엇일까요?** 보드에서 직접 두어 보세요!`,
    cleanBeginner: '큰 실수 없이 기물을 잘 지켜냈습니다!',
    cleanPro: '큰 실수 없는 훌륭한 포지션 운영이었습니다.',
    cleanNoQuiz: (v, o, cn) => `${v}\n\n${o} ${cn} 원하는 수나 중요 국면을 클릭해 변화도를 확인하세요.`,
    chips: {
      showSolution: '정답 보기',
      whyWrong: '왜 잘못된 수인가요?',
      nextDecisive: '다음 중요 국면',
      analyzeWeaknesses: '약점 분석하기',
      bestMoveQuery: '내 최고의 수는 무엇이었나요?',
      phaseSummary: '단계별 요약 보기',
      nextMove: '다음 국면으로',
      showBestVar: '최선 수순 보기',
      whyOtherWrong: '원래 수가 왜 나빴나요?',
      strengthsWeaknesses: '강점과 약점',
      finalSummary: '최종 요약',
      retryPos: '이 위치 다시 풀기',
      showVarMove: (san) => `변화도 ${san} 보기`,
      explainThis: '이 수 설명하기',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `정확합니다! **${ml} ${aSan}**가 엔진의 최선 수입니다.\n\n실전의 ${pSan}는 ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `좋은 감각입니다! **${ml} ${aSan}**도 탄탄합니다(최선 대비 -${loss}).\n\n엔진 1순위는 **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `주의: **${ml} ${aSan}**로는 해결되지 않습니다(-${loss}폰).${
        ref ? ` 상대가 **${ref}**로 응징할 수 있습니다.` : ''
      }\n\n${plan}`,
    clsMap: {
      book: '이론 수',
      brilliant: '명수 (!!)',
      great: '호수 (!)',
      best: '최선의 수 (★)',
      excellent: '매우 좋은 수 (✓✓)',
      good: '좋은 수 (✓)',
      tricky: '까다로운 수 (!?)',
      forced: '강제 수 (→)',
      inaccuracy: '부정확 (?!) ',
      mistake: '실수 (?)',
      blunder: '대실수 (??)',
      missed_win: '승리 놓침 (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) => `**${ml}** (${cls}): ${note} 평가: ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `정답은 **${mnc} ${bSan}**였습니다!\n\n실전 **${pSan}** (${clsL}): ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) => `**${ml}** — ${cls}.\n\n**문제점:** ${why}.\n\n**대안:** ${plan}`,
    retryMsg: (ml) => `**${ml}** 직전으로 되돌렸습니다. 보드에서 최선 수를 찾아보세요!`,
    bestHighlightMsg: (label, note, ev) => `최고의 수는 **${label}**였습니다! ${note} 평가: **${ev}**.`,
    nextQuizMsg: (label) => `**${label}** 국면입니다. 보드에서 최선 수를 두어 보세요!`,
    phases: { opening: '오프닝', middlegame: '미들게임', endgame: '엔드게임' },
    tipBlunders: (n) => `대실수 ${n}회: 수를 두기 전 체크와 기물 잡기 가능성을 항상 확인하세요.`,
    tipMissed: (n) => `놓친 기회 ${n}회: 유리할 때는 강제 수부터 찾아보세요.`,
    tipClean: (wp) => `대실수 0회로 훌륭합니다! ${wp} 단계의 세밀함을 보강해 보세요.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**단계별 정확도 (전체 ${tot}%):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**강점:** ${bestN} (${bestV}%).\n**보완점:** ${weakN} (${weakV}%). ${tip}`,
  },

  ar: {
    mateWhite: (n) => `كش مات في ${n} للأبيض`,
    mateBlack: (n) => `كش مات في ${n} للأسود`,
    whyExposeMate: (n) => `هذه النقلة تكشف الملك وتسمح بكش مات إجباري في ${n} نقلات`,
    whyMissedMate: (n) => `كان لديك كش مات إجباري في ${n} نقلات وضاع هنا`,
    whyHangingEasy: (p, sq) => `تترك ${p} في ${sq} بدون حماية`,
    whyHangingPro: (p, sq) => `تترك ${p} على ${sq} معرّضاً للأسر بدون دفاع`,
    whyBestMate: (san) => `النقلة ${san} كانت تعطي كش مات مباشرة`,
    whyBestForkEasy: (san) => `مع ${san} كان يمكنك مهاجمة قطعتين معاً`,
    whyBestForkPro: (san, t) => `${san} كانت تخلق شوكة حاسمة (${t})`,
    whyBestAttack: (san, p, sq) => `${san} كانت تهاجم ${p} الخصم في ${sq}`,
    whyBestCapture: (san, p) => `كان يمكنك أسر ${p} الخصم بالنقلة ${san}`,
    whyBestCastle: (san) => `التبييت (${san}) كان يؤمّن الملك ويفعّل الرخ`,
    whyInitiativeEasy: (pv) => `يسمح للخصم بالرد بـ ${pv} وأخذ المبادرة`,
    whyInitiativePro: (pv) => `يمنح الخصم لعباً مضاداً عبر ${pv}`,
    whyCpLoss: (loss) => `تفقد ${loss} بيادق في التقييم مقارنة بأفضل خط`,
    andJoin: ' و',
    bestPlan: (san, line, ev) => `أفضل خيار كان **${san}** (التفريع: ${line}) بتقييم ${ev}.`,
    openGood: (op, acc) => `أدرت الافتتاح بشكل ممتاز (${op}، دقة ${acc}%).`,
    openWeak: (op, acc) => `في الافتتاح (${op}، ${acc}%) ظهرت بعض الهفوات البسيطة.`,
    winSolid: (opp, acc) => `مبروك الفوز على ${opp}! مباراة متماسكة بدقة ${acc}%.`,
    winShaky: (opp, myAcc, oppAcc) => `فزت على ${opp} (${myAcc}% مقابل ${oppAcc}%) لكن هناك لحظات مهمة يمكن تحسينها.`,
    lossSummary: (opp, acc, blunders, mistakes) =>
      `أمام ${opp} كانت دقتك ${acc}% (${blunders} أخطاء فادحة، ${mistakes} أخطاء). لنراجع اللحظات الحاسمة.`,
    drawSummary: (opp, acc) => `تعادل متوازن أمام ${opp} (دقة ${acc}%). لنشاهد اللحظات الفاصلة.`,
    errSevere: 'خطأ فادح',
    errMissedWin: 'فرصة فوز ضائعة',
    errInaccuracy: 'عدم دقة',
    firstQuizPrompt: (v, o, ml, ew) =>
      `${v}\n\n${o} أوقفت الرقعة قبل نقلتك **${ml}** (${ew}).\n\n**ما هي أفضل نقلة هنا برأيك؟** حرّك القطعة مباشرة على الرقعة!`,
    cleanBeginner: 'حميت قطعك جيداً دون أخطاء فادحة!',
    cleanPro: 'مباراة بتحكم موضعي ممتاز وبلا أخطاء فادحة.',
    cleanNoQuiz: (v, o, cn) => `${v}\n\n${o} ${cn} انقر على أي نقلة لاستكشاف تفريعات المحرك.`,
    chips: {
      showSolution: 'أظهر الحل',
      whyWrong: 'لماذا كانت خاطئة؟',
      nextDecisive: 'اللحظة الحاسمة التالية',
      analyzeWeaknesses: 'حلّل نقاط ضعفي',
      bestMoveQuery: 'ما كانت أفضل نقلة لي؟',
      phaseSummary: 'ملخص المراحل',
      nextMove: 'الانتقال للحظة التالية',
      showBestVar: 'عرض أفضل تفريع',
      whyOtherWrong: 'لماذا كانت نقلة المباراة خاطئة؟',
      strengthsWeaknesses: 'نقاط القوة والضعف',
      finalSummary: 'الملخص النهائي',
      retryPos: 'أعد محاولة هذا الموقف',
      showVarMove: (san) => `عرض تفريع ${san}`,
      explainThis: 'اشرح هذه النقلة',
    },
    studentExactBest: (ml, aSan, pSan, why, plan) =>
      `إصابة رائعة! **${ml} ${aSan}** هي أفضل نقلة للمحرك تماماً.\n\nفي المباراة لعبت ${pSan} التي ${why}. ${plan}`,
    studentStrongAlt: (ml, aSan, loss, bSan, plan) =>
      `فكرة جميلة مع **${ml} ${aSan}**! استمرار متماسك (فارق -${loss}).\n\nالخيار الأول كان **${bSan}**: ${plan}`,
    studentWrong: (ml, aSan, loss, ref, plan) =>
      `انتبه: **${ml} ${aSan}** لا تحل المشكلة (-${loss} بيادق).${
        ref ? ` قد يعاقبها الخصم بـ **${ref}**.` : ''
      }\n\n${plan}`,
    clsMap: {
      book: 'نقلة نظرية',
      brilliant: 'نقلة بارعة (!!)',
      great: 'نقلة عظيمة (!)',
      best: 'أفضل نقلة (★)',
      excellent: 'نقلة ممتازة (✓✓)',
      good: 'نقلة جيدة (✓)',
      tricky: 'نقلة مخادعة (!?)',
      forced: 'نقلة إجبارية (→)',
      inaccuracy: 'عدم دقة (?!) ',
      mistake: 'خطأ (?)',
      blunder: 'خطأ فادح (??)',
      missed_win: 'فوز ضائع (✕)',
    },
    goodMoveExplain: (ml, cls, note, ev) => `**${ml}** (${cls}): ${note} التقييم: ${ev}.`,
    solutionExplain: (mnc, bSan, pSan, clsL, why, plan) =>
      `الحل كان **${mnc} ${bSan}**!\n\nفي المباراة كانت **${pSan}** (${clsL}) لأنها ${why}.\n\n${plan}`,
    mistakeExplain: (ml, cls, why, plan) => `**${ml}** — ${cls}.\n\n**السبب:** ${why}.\n\n**الأفضل:** ${plan}`,
    retryMsg: (ml) => `تمت إعادة الموقف قبل **${ml}**. جد أفضل نقلة على الرقعة!`,
    bestHighlightMsg: (label, note, ev) => `أفضل نقلة لك كانت **${label}**! ${note} التقييم: **${ev}**.`,
    nextQuizMsg: (label) => `ننتقل إلى **${label}**. ما هي أفضل نقلة هنا؟ جرّبها على الرقعة!`,
    phases: { opening: 'الافتتاح', middlegame: 'وسط اللعب', endgame: 'النهاية' },
    tipBlunders: (n) => `لديك ${n} أخطاء فادحة: تحقق دائماً من الكش والأسر المتاح للخصم قبل اللعب.`,
    tipMissed: (n) => `أضعت ${n} فرص فوز واضحة: ابحث أولاً عن النقلات القسرية عند التفوق.`,
    tipClean: (wp) => `انضباط تكتيكي ممتاز مع 0 أخطاء فادحة! طوّر تفاصيل ${wp}.`,
    phaseSummaryMsg: (tot, opN, opA, midN, midA, endN, endA, bestN, bestV, weakN, weakV, tip) =>
      `**تحليل المراحل (${tot}% إجمالاً):**\n• ${opN}: **${opA}%**\n• ${midN}: **${midA}%**\n• ${endN}: **${endA}%**\n\n**نقطة القوة:** ${bestN} (${bestV}%).\n**للتدريب:** ${weakN} (${weakV}%). ${tip}`,
  },
};

function getPack(lang?: string): { code: SupportedUiLang; pack: CoachLangPack; pieces: Record<PieceSymbol, string> } {
  const code = normalizeUiLang(lang);
  return {
    code,
    pack: PACKS[code] || PACKS.en,
    pieces: PIECE_NAMES_BY_LANG[code] || PIECE_NAMES_BY_LANG.en,
  };
}

function formatEvalText(cpWhite: number, mateIn?: number, lang?: string): string {
  const { pack } = getPack(lang);
  if (typeof mateIn === 'number' && mateIn !== 0) {
    return mateIn > 0 ? pack.mateWhite(mateIn) : pack.mateBlack(Math.abs(mateIn));
  }
  const pawns = cpWhite / 100;
  return pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

/**
 * Inspects a position after a move using chess.js to detect concrete tactical motifs.
 */
function detectPositionMotifs(
  fenBefore: string,
  from: string,
  to: string,
  promotion?: 'q' | 'r' | 'b' | 'n'
): {
  pieceMoved: PieceSymbol;
  captured?: PieceSymbol;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: boolean;
  isPromotion: boolean;
  attackedHighTargets: Array<{ piece: PieceSymbol; square: string; undefended: boolean }>;
  hangingFriendlyPieces: Array<{ piece: PieceSymbol; square: string }>;
} {
  const before = new Chess(fenBefore);
  let pieceMoved: PieceSymbol = 'p';
  let captured: PieceSymbol | undefined;
  let isCastle = false;
  let isPromotion = false;

  try {
    const mv = before.move({ from, to, promotion: promotion || 'q' });
    if (mv) {
      pieceMoved = mv.piece;
      captured = mv.captured;
      isCastle = mv.flags.includes('k') || mv.flags.includes('q');
      isPromotion = Boolean(mv.promotion);
    }
  } catch {
    return {
      pieceMoved: 'p',
      isCheck: false,
      isCheckmate: false,
      isCastle: false,
      isPromotion: false,
      attackedHighTargets: [],
      hangingFriendlyPieces: [],
    };
  }

  const moverColor = before.turn() === 'w' ? 'b' : 'w';
  const oppColor = before.turn();
  const isCheck = before.inCheck();
  const isCheckmate = before.isCheckmate();

  const attackedHighTargets: Array<{ piece: PieceSymbol; square: string; undefended: boolean }> = [];
  const board = before.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sqObj = board[r][c];
      if (!sqObj) continue;
      const sq = `${'abcdefgh'[c]}${8 - r}` as Square;

      if (sqObj.color === oppColor && sqObj.type !== 'k') {
        const attackers = before.attackers(sq, moverColor);
        if (attackers.includes(to as Square)) {
          const defenders = before.attackers(sq, oppColor);
          if (defenders.length === 0 || PIECE_VALUES[sqObj.type] > PIECE_VALUES[pieceMoved]) {
            attackedHighTargets.push({
              piece: sqObj.type,
              square: sq,
              undefended: defenders.length === 0,
            });
          }
        }
      }
    }
  }

  const hangingFriendlyPieces: Array<{ piece: PieceSymbol; square: string }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sqObj = board[r][c];
      if (!sqObj || sqObj.color !== moverColor || sqObj.type === 'k' || sqObj.type === 'p') continue;
      const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
      const oppAttackers = before.attackers(sq, oppColor);
      if (oppAttackers.length === 0) continue;
      const friendlyDefenders = before.attackers(sq, moverColor);
      if (friendlyDefenders.length === 0) {
        hangingFriendlyPieces.push({ piece: sqObj.type, square: sq });
      }
    }
  }

  return {
    pieceMoved,
    captured,
    isCheck,
    isCheckmate,
    isCastle,
    isPromotion,
    attackedHighTargets,
    hangingFriendlyPieces,
  };
}

export interface CoachNarrativeResponse {
  message: string;
  focusPly: number;
  boardState: 'before_move' | 'after_move';
  showBestArrow: boolean;
  quizTargetPly: number;
  suggestedReplies: string[];
}

function getTierTone(elo: number): 'beginner' | 'intermediate' | 'advanced' {
  if (elo < 900) return 'beginner';
  if (elo < 1600) return 'intermediate';
  return 'advanced';
}

function describeWhyMoveWasWrong(move: AnalyzedMove, elo: number, lang?: string): string {
  const { pack, pieces } = getPack(lang);
  const tier = getTierTone(elo);
  const playedMotifs = detectPositionMotifs(move.fenBefore, move.from, move.to, move.promotion);
  const bestMotifs = detectPositionMotifs(
    move.fenBefore,
    move.bestMoveFrom,
    move.bestMoveTo,
    move.bestMovePromo
  );

  const moverSign = move.color === 'w' ? 1 : -1;
  const mateAfterMover = move.mateAfter ? move.mateAfter * moverSign : undefined;
  const mateBeforeMover = move.mateBefore ? move.mateBefore * moverSign : undefined;

  const reasons: string[] = [];

  if (mateAfterMover !== undefined && mateAfterMover < 0) {
    reasons.push(pack.whyExposeMate(Math.abs(mateAfterMover)));
  } else if (mateBeforeMover !== undefined && mateBeforeMover > 0 && !mateAfterMover) {
    reasons.push(pack.whyMissedMate(mateBeforeMover));
  }

  if (playedMotifs.hangingFriendlyPieces.length > 0) {
    const h = playedMotifs.hangingFriendlyPieces[0];
    reasons.push(
      tier === 'beginner'
        ? pack.whyHangingEasy(pieces[h.piece], h.square)
        : pack.whyHangingPro(pieces[h.piece], h.square)
    );
  }

  if (bestMotifs.isCheckmate) {
    reasons.push(pack.whyBestMate(move.bestMoveSan));
  } else if (bestMotifs.attackedHighTargets.length >= 2) {
    reasons.push(
      tier === 'beginner'
        ? pack.whyBestForkEasy(move.bestMoveSan)
        : pack.whyBestForkPro(
            move.bestMoveSan,
            bestMotifs.attackedHighTargets.map((t) => `${pieces[t.piece]} ${t.square}`).join(', ')
          )
    );
  } else if (bestMotifs.attackedHighTargets.length === 1) {
    const t = bestMotifs.attackedHighTargets[0];
    reasons.push(pack.whyBestAttack(move.bestMoveSan, pieces[t.piece], t.square, t.undefended));
  } else if (bestMotifs.captured) {
    reasons.push(pack.whyBestCapture(move.bestMoveSan, pieces[bestMotifs.captured]));
  } else if (bestMotifs.isCastle) {
    reasons.push(pack.whyBestCastle(move.bestMoveSan));
  }

  if (reasons.length === 0) {
    if (move.playedPvSan.length > 0) {
      const pvShort = move.playedPvSan.slice(0, tier === 'beginner' ? 2 : 3).join(' ');
      reasons.push(
        tier === 'beginner' ? pack.whyInitiativeEasy(pvShort) : pack.whyInitiativePro(pvShort)
      );
    } else {
      reasons.push(pack.whyCpLoss((move.cpLoss / 100).toFixed(1)));
    }
  }

  return reasons.join(pack.andJoin);
}

function describeBestPlan(move: AnalyzedMove, lang?: string): string {
  const { pack } = getPack(lang);
  const bestLine = move.bestPvSan.length > 0 ? move.bestPvSan.slice(0, 4).join(' ') : move.bestMoveSan;
  return pack.bestPlan(
    move.bestMoveSan,
    bestLine,
    formatEvalText(move.evalBeforeWhiteCp, move.mateBefore, lang)
  );
}

export function generateOpeningDebrief(
  analysis: FullGameAnalysis,
  playerElo: number,
  lang?: string
): CoachNarrativeResponse {
  const { pack } = getPack(lang);
  const myStats = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const oppStats = analysis.playerColor === 'w' ? analysis.blackStats : analysis.whiteStats;
  const oppName =
    analysis.playerColor === 'w' ? analysis.blackUsername : analysis.whiteUsername;
  const localizedOpening = translateOpeningName(analysis.openingName, lang);

  const myMistakesOrBlunders = analysis.decisiveMoments.filter(
    (m) =>
      m.color === analysis.playerColor &&
      (m.classification === 'blunder' ||
        m.classification === 'mistake' ||
        m.classification === 'missed_win')
  );
  const firstQuiz = myMistakesOrBlunders[0] || null;
  const firstMoment = firstQuiz || analysis.decisiveMoments[0] || analysis.moves[0];

  const openingComment =
    myStats.openingAcc >= 85
      ? pack.openGood(localizedOpening, myStats.openingAcc)
      : pack.openWeak(localizedOpening, myStats.openingAcc);

  let verdictLine = '';
  if (analysis.result === 'win') {
    verdictLine =
      myStats.blunder === 0 && myStats.mistake <= 1
        ? pack.winSolid(oppName, myStats.accuracyPct)
        : pack.winShaky(oppName, myStats.accuracyPct, oppStats.accuracyPct);
  } else if (analysis.result === 'loss') {
    verdictLine = pack.lossSummary(oppName, myStats.accuracyPct, myStats.blunder, myStats.mistake);
  } else {
    verdictLine = pack.drawSummary(oppName, myStats.accuracyPct);
  }

  if (firstQuiz) {
    const moveLabel = `${firstQuiz.moveNumber}${firstQuiz.color === 'w' ? '.' : '...'} ${firstQuiz.san}`;
    const errWord =
      firstQuiz.classification === 'blunder'
        ? pack.errSevere
        : firstQuiz.classification === 'missed_win'
          ? pack.errMissedWin
          : pack.errInaccuracy;

    return {
      message: pack.firstQuizPrompt(verdictLine, openingComment, moveLabel, errWord),
      focusPly: firstQuiz.ply,
      boardState: 'before_move',
      showBestArrow: false,
      quizTargetPly: firstQuiz.ply,
      suggestedReplies: [
        pack.chips.showSolution,
        pack.chips.whyWrong,
        pack.chips.nextDecisive,
      ],
    };
  }

  const tier = getTierTone(playerElo);
  const cleanNote = tier === 'beginner' ? pack.cleanBeginner : pack.cleanPro;

  return {
    message: pack.cleanNoQuiz(verdictLine, openingComment, cleanNote),
    focusPly: firstMoment ? firstMoment.ply : 0,
    boardState: 'after_move',
    showBestArrow: true,
    quizTargetPly: -1,
    suggestedReplies: [
      pack.chips.analyzeWeaknesses,
      pack.chips.bestMoveQuery,
      pack.chips.phaseSummary,
    ],
  };
}

export function generateStudentMoveFeedback(
  move: AnalyzedMove,
  attempt: StudentAttemptEvaluation,
  analysis: FullGameAnalysis,
  playerElo: number,
  lang?: string
): CoachNarrativeResponse {
  const { pack } = getPack(lang);
  const moveLabel = `${move.moveNumber}${move.color === 'w' ? '.' : '...'}`;
  const remainingQuizzes = analysis.decisiveMoments.filter(
    (m) =>
      m.ply > move.ply &&
      m.color === analysis.playerColor &&
      (m.classification === 'blunder' ||
        m.classification === 'mistake' ||
        m.classification === 'missed_win')
  );
  const nextReplies =
    remainingQuizzes.length > 0
      ? [pack.chips.nextMove, pack.chips.showBestVar, pack.chips.whyOtherWrong]
      : [pack.chips.showBestVar, pack.chips.strengthsWeaknesses, pack.chips.finalSummary];

  if (attempt.verdict === 'exact_best') {
    return {
      message: pack.studentExactBest(
        moveLabel,
        attempt.san,
        move.san,
        describeWhyMoveWasWrong(move, playerElo, lang),
        describeBestPlan(move, lang)
      ),
      focusPly: move.ply,
      boardState: 'before_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: nextReplies,
    };
  }

  if (attempt.verdict === 'strong_alternative') {
    return {
      message: pack.studentStrongAlt(
        moveLabel,
        attempt.san,
        (attempt.cpLossVsBest / 100).toFixed(1),
        move.bestMoveSan,
        describeBestPlan(move, lang)
      ),
      focusPly: move.ply,
      boardState: 'before_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: nextReplies,
    };
  }

  const refSan =
    attempt.refutationLineSan.length > 0 ? attempt.refutationLineSan.slice(0, 3).join(' ') : '';
  const lossStr = (attempt.cpLossVsBest / 100).toFixed(1);

  return {
    message: pack.studentWrong(
      moveLabel,
      attempt.san,
      lossStr,
      refSan,
      describeBestPlan(move, lang)
    ),
    focusPly: move.ply,
    boardState: 'before_move',
    showBestArrow: true,
    quizTargetPly: -1,
    suggestedReplies: [pack.chips.retryPos, ...nextReplies.slice(0, 2)],
  };
}

export function generateMoveExplanation(
  move: AnalyzedMove,
  playerElo: number,
  analysis: FullGameAnalysis,
  mode: 'explain' | 'solution' = 'explain',
  lang?: string
): CoachNarrativeResponse {
  const { pack } = getPack(lang);
  const moveLabel = `${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}`;
  const moveNumColor = `${move.moveNumber}${move.color === 'w' ? '.' : '...'}`;
  const clsMap = pack.clsMap;

  let body = '';
  if (
    move.classification === 'brilliant' ||
    move.classification === 'great' ||
    move.classification === 'best' ||
    move.classification === 'excellent' ||
    move.classification === 'good' ||
    move.classification === 'forced' ||
    move.classification === 'book'
  ) {
    body = pack.goodMoveExplain(
      moveLabel,
      clsMap[move.classification],
      move.tacticalNote,
      formatEvalText(move.evalAfterWhiteCp, move.mateAfter, lang)
    );
  } else if (mode === 'solution') {
    body = pack.solutionExplain(
      moveNumColor,
      move.bestMoveSan,
      move.san,
      clsMap[move.classification].toLowerCase(),
      describeWhyMoveWasWrong(move, playerElo, lang),
      describeBestPlan(move, lang)
    );
  } else {
    body = pack.mistakeExplain(
      moveLabel,
      clsMap[move.classification],
      describeWhyMoveWasWrong(move, playerElo, lang),
      describeBestPlan(move, lang)
    );
  }

  const nextMoment = analysis.decisiveMoments.find((m) => m.ply > move.ply);
  const replies = [
    ...(move.bestPvSan.length > 0 ? [pack.chips.showVarMove(move.bestMoveSan)] : []),
    ...(nextMoment ? [pack.chips.nextDecisive] : []),
    pack.chips.strengthsWeaknesses,
  ];

  return {
    message: body,
    focusPly: move.ply,
    boardState: 'before_move',
    showBestArrow: true,
    quizTargetPly: -1,
    suggestedReplies: replies,
  };
}

export interface LivePositionEvalContext {
  fen: string;
  bestMoveSan: string;
  pvSan: string[];
  evalWhiteCp: number;
  mateIn?: number;
  engineSource?: 'stockfish' | 'fallback';
  reachedDepth?: number;
  alternatives?: Array<{
    san: string;
    evalWhiteCp: number;
    mateIn?: number;
    pvSan: string[];
  }>;
}

export interface CoachChatHistoryItem {
  role: 'coach' | 'student';
  text: string;
}

function extractSanTokensFromText(text: string): string[] {
  const rawMatches =
    text.match(
      /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g
    ) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of rawMatches) {
    if (!seen.has(m)) {
      seen.add(m);
      out.push(m);
    }
  }
  return out;
}

function resolveMoveOnFen(fen: string, token: string): Move | null {
  try {
    const ch = new Chess(fen);
    const cleanTok = token.replace(/[?!]+$/g, '');
    try {
      const m = ch.move(cleanTok);
      if (m) return m;
    } catch {
      // try stripped matching against legal moves
    }
    const base = cleanTok.replace(/[+#]+$/g, '').toLowerCase();
    const legal = ch.moves({ verbose: true });
    const found = legal.find(
      (m) => m.san.replace(/[+#]+$/g, '').toLowerCase() === base
    );
    return found || null;
  } catch {
    return null;
  }
}

function findDiscussedMove(
  fen: string,
  curMove: AnalyzedMove,
  question: string,
  chatHistory: CoachChatHistoryItem[]
):
  | { move: Move; sourceFen: string; fromQuestion: boolean }
  | { invalidToken: string }
  | null {
  const candidateFens = Array.from(
    new Set([fen, curMove.fenBefore, curMove.fenAfter].filter(Boolean))
  );

  // 1. Check tokens explicitly typed in the current question
  const qTokens = extractSanTokensFromText(question);
  for (const tok of qTokens) {
    for (const f of candidateFens) {
      const m = resolveMoveOnFen(f, tok);
      if (m) {
        return { move: m, sourceFen: f, fromQuestion: true };
      }
    }
  }
  // If user asked explicitly about a piece move like "Qa5+" or "Qh5+" that isn't legal
  const pieceOrCaptureInQ = qTokens.find(
    (t) => /^[KQRBNO]/.test(t) || t.includes('x') || t.includes('+') || t.includes('#')
  );
  if (pieceOrCaptureInQ) {
    return { invalidToken: pieceOrCaptureInQ };
  }

  // 2. Otherwise inspect the most recent Coach messages in chatHistory (e.g. "Scacchi disponibili: **Qa5+**")
  const recentCoachMsgs = chatHistory
    .filter((h) => h.role === 'coach')
    .slice(-2)
    .reverse();

  for (const entry of recentCoachMsgs) {
    const tokens = extractSanTokensFromText(entry.text);
    // Prioritize checks/captures/piece moves mentioned by the Coach over plain squares
    const ordered = [
      ...tokens.filter((t) => t.includes('+') || t.includes('#')),
      ...tokens.filter((t) => !t.includes('+') && !t.includes('#') && /^[KQRBNO]/.test(t)),
      ...tokens.filter((t) => !/^[KQRBNO]/.test(t) && !t.includes('+') && !t.includes('#')),
    ];
    for (const tok of ordered) {
      const m = resolveMoveOnFen(fen, tok);
      if (m) {
        return { move: m, sourceFen: fen, fromQuestion: false };
      }
    }
  }

  return null;
}

function describeRayBetween(
  fromSq: Square,
  toSq: Square,
  isIt: boolean
): { kind: string; between: string[] } {
  const f1 = fromSq.charCodeAt(0) - 97;
  const r1 = Number(fromSq[1]);
  const f2 = toSq.charCodeAt(0) - 97;
  const r2 = Number(toSq[1]);
  const df = f2 - f1;
  const dr = r2 - r1;
  const sf = Math.sign(df);
  const sr = Math.sign(dr);
  const steps = Math.max(Math.abs(df), Math.abs(dr));
  const between: string[] = [];
  for (let i = 1; i < steps; i++) {
    const sq = `${String.fromCharCode(97 + f1 + sf * i)}${r1 + sr * i}`;
    between.push(sq);
  }
  const kind =
    df === 0
      ? isIt
        ? `lungo la colonna **${fromSq[0]}**`
        : `along the **${fromSq[0]}-file**`
      : dr === 0
        ? isIt
          ? `lungo la **${r1}ª traversa**`
          : `along the **${r1}th rank**`
        : isIt
          ? `lungo la diagonale **${fromSq}–${toSq}**`
          : `along the **${fromSq}–${toSq}** diagonal`;
  return { kind, between };
}

function explainCheckDetails(
  sourceFen: string,
  move: Move,
  lang?: string
): {
  isCheck: boolean;
  isMate: boolean;
  explanation: string;
  afterFen: string;
} {
  const isIt = normalizeUiLang(lang) === 'it';
  const pieces = getPack(lang).pieces;
  const ch = new Chess(sourceFen);
  const played = ch.move({ from: move.from, to: move.to, promotion: move.promotion });
  const afterFen = ch.fen();
  const inCheck = ch.inCheck();
  const isMate = ch.isCheckmate();

  if (!inCheck) {
    return {
      isCheck: false,
      isMate: false,
      afterFen,
      explanation: isIt
        ? `In questa posizione **${played.san}** è legale ma **non dà scacco** al Re avversario.`
        : `In this position **${played.san}** is legal, but it does **not** put the enemy King in check.`,
    };
  }

  const oppColor = played.color === 'w' ? 'b' : 'w';
  const oppKingName = isIt
    ? oppColor === 'w'
      ? 'Re bianco'
      : 'Re nero'
    : oppColor === 'w'
      ? 'White King'
      : 'Black King';

  let kingSq: Square | null = null;
  const board = ch.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type === 'k' && sq.color === oppColor) {
        kingSq = `${'abcdefgh'[c]}${8 - r}` as Square;
      }
    }
  }

  if (!kingSq) {
    return {
      isCheck: true,
      isMate,
      afterFen,
      explanation: isIt
        ? `**${played.san}** mette sotto scacco il ${oppKingName}.`
        : `**${played.san}** puts the ${oppKingName} in check.`,
    };
  }

  const pieceName = pieces[played.piece];
  const directAttackers = ch.attackers(kingSq, played.color);
  const isDirect = directAttackers.includes(played.to as Square);

  let detail = '';
  if (isDirect) {
    if (played.piece === 'n') {
      detail = isIt
        ? `**${played.san}** è uno scacco perché il **${pieceName}** da **${played.to}** attacca direttamente il ${oppKingName} in **${kingSq}** con il salto a L (uno scacco di Cavallo non si può coprire: bisogna spostare il Re o catturare il Cavallo).`
        : `**${played.san}** gives check because the **${pieceName}** on **${played.to}** attacks the ${oppKingName} on **${kingSq}** directly (a Knight check cannot be blocked — the King must move or the Knight must be captured).`;
    } else if (played.piece === 'p') {
      detail = isIt
        ? `**${played.san}** è uno scacco perché il **${pieceName}** arrivato in **${played.to}** attacca in diagonale il ${oppKingName} in **${kingSq}**.`
        : `**${played.san}** gives check because the **${pieceName}** on **${played.to}** attacks the ${oppKingName} on **${kingSq}** diagonally.`;
    } else {
      const ray = describeRayBetween(played.to as Square, kingSq, isIt);
      const via =
        ray.between.length > 0
          ? isIt
            ? ` (con le case **${ray.between.join(', ')}** libere)`
            : ` (with **${ray.between.join(', ')}** open)`
          : isIt
            ? ' a contatto diretto'
            : ' directly adjacent';
      detail = isIt
        ? `**${played.san}** è uno scacco perché la/il **${pieceName}** si porta in **${played.to}** e colpisce direttamente il ${oppKingName} in **${kingSq}** ${ray.kind}${via}.`.replace('la/il **Torre**', 'la **Torre**').replace('la/il **Donna**', 'la **Donna**').replace('la/il **Alfiere**', "l'**Alfiere**")
        : `**${played.san}** gives check because the **${pieceName}** moves to **${played.to}** and attacks the ${oppKingName} on **${kingSq}** ${ray.kind}${via}.`;
    }
  } else {
    const discSq = directAttackers[0];
    const discPiece = discSq ? ch.get(discSq) : null;
    detail = isIt
      ? `**${played.san}** è uno **scacco di scoperta**: spostando il ${pieceName} da **${played.from}** a **${played.to}**, si apre la linea del tuo **${discPiece ? pieces[discPiece.type] : 'pezzo'}** in **${discSq || '?'}** contro il ${oppKingName} in **${kingSq}**.`
      : `**${played.san}** is a **discovered check**: moving the ${pieceName} from **${played.from}** to **${played.to}** opens a direct attack from **${discSq || '?'}** onto the ${oppKingName} on **${kingSq}**.`;
  }

  if (isMate) {
    detail += isIt
      ? ' È addirittura **scacco matto**: l’avversario non ha alcuna risposta legale.'
      : ' In fact, it is **checkmate** — the opponent has zero legal replies.';
  }

  return { isCheck: true, isMate, afterFen, explanation: detail };
}

function summarizeLegalReplies(afterFen: string, lang?: string) {
  const isIt = normalizeUiLang(lang) === 'it';
  const ch = new Chess(afterFen);
  const legal = ch.moves({ verbose: true });
  const captures = legal.filter((m) => Boolean(m.captured)).map((m) => m.san);
  const interpositions = legal
    .filter((m) => !m.captured && m.piece !== 'k')
    .map((m) => m.san);
  const kingMoves = legal.filter((m) => m.piece === 'k' && !m.captured).map((m) => m.san);
  const defenderSide =
    ch.turn() === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black';

  return {
    defenderSide,
    inCheck: ch.inCheck(),
    checkmate: ch.isCheckmate(),
    stalemate: ch.isStalemate(),
    total: legal.length,
    captures,
    interpositions,
    kingMoves,
    allSample: legal.map((m) => m.san),
  };
}

function formatLegalRepliesParagraph(
  afterFen: string,
  moveSanLabel: string | null,
  lang?: string
): string {
  const isIt = normalizeUiLang(lang) === 'it';
  const rep = summarizeLegalReplies(afterFen, lang);
  if (rep.checkmate) {
    return isIt
      ? `Il **${rep.defenderSide}** non ha alcuna risposta legale: è **scacco matto**.`
      : `**${rep.defenderSide}** has no legal replies — it is **checkmate**.`;
  }
  if (rep.total === 0) {
    return isIt
      ? `Il **${rep.defenderSide}** non ha mosse legali (stallo).`
      : `**${rep.defenderSide}** has no legal moves (stalemate).`;
  }

  const parts: string[] = [];
  if (rep.inCheck) {
    if (rep.captures.length > 0) {
      parts.push(
        isIt
          ? `• **Catturare:** **${rep.captures.slice(0, 6).join(', ')}**`
          : `• **Capture:** **${rep.captures.slice(0, 6).join(', ')}**`
      );
    }
    if (rep.interpositions.length > 0) {
      parts.push(
        isIt
          ? `• **Coprire lo scacco (interporre):** **${rep.interpositions.slice(0, 8).join(', ')}**`
          : `• **Block the check:** **${rep.interpositions.slice(0, 8).join(', ')}**`
      );
    }
    if (rep.kingMoves.length > 0) {
      parts.push(
        isIt
          ? `• **Spostare il Re:** **${rep.kingMoves.slice(0, 6).join(', ')}**`
          : `• **Move the King:** **${rep.kingMoves.slice(0, 6).join(', ')}**`
      );
    }
    const intro = moveSanLabel
      ? isIt
        ? `Dopo **${moveSanLabel}**, il **${rep.defenderSide}** ha **${rep.total}** risposte legali per uscire dallo scacco:`
        : `After **${moveSanLabel}**, **${rep.defenderSide}** has **${rep.total}** legal ways out of check:`
      : isIt
        ? `Il **${rep.defenderSide}** è sotto scacco e ha **${rep.total}** difese legali:`
        : `**${rep.defenderSide}** is in check and has **${rep.total}** legal defenses:`;
    return `${intro}\n${parts.join('\n')}`;
  }

  const sample = rep.allSample.slice(0, 12).join(', ');
  return moveSanLabel
    ? isIt
      ? `Dopo **${moveSanLabel}**, il **${rep.defenderSide}** dispone di **${rep.total}** risposte legali (tra cui: **${sample}**${rep.total > 12 ? '…' : ''}).`
      : `After **${moveSanLabel}**, **${rep.defenderSide}** has **${rep.total}** legal replies (including: **${sample}**${rep.total > 12 ? '…' : ''}).`
    : isIt
      ? `Il **${rep.defenderSide}** dispone di **${rep.total}** mosse legali nella posizione (es.: **${sample}**${rep.total > 12 ? '…' : ''}).`
      : `**${rep.defenderSide}** has **${rep.total}** legal moves here (e.g. **${sample}**${rep.total > 12 ? '…' : ''}).`;
}

function findHangingTargets(
  fen: string,
  color: 'w' | 'b',
  lang?: string
): Array<{ square: Square; pieceName: string; value: number }> {
  try {
    const ch = new Chess(fen);
    const pieces = getPack(lang).pieces;
    const opp = color === 'w' ? 'b' : 'w';
    const b = ch.board();
    const out: Array<{ square: Square; pieceName: string; value: number }> = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const obj = b[r][c];
        if (!obj || obj.color !== color || obj.type === 'k') continue;
        const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
        const atks = ch.attackers(sq, opp);
        if (atks.length > 0 && ch.attackers(sq, color).length === 0) {
          out.push({
            square: sq,
            pieceName: pieces[obj.type],
            value: PIECE_VALUES[obj.type],
          });
        }
      }
    }
    return out.sort((a, b) => b.value - a.value);
  } catch {
    return [];
  }
}

function buildQuickTacticalMoveAssessment(
  sourceFen: string,
  move: Move,
  lang?: string
): string {
  const isIt = normalizeUiLang(lang) === 'it';
  const pieces = getPack(lang).pieces;
  const ch = new Chess(sourceFen);
  const played = ch.move({ from: move.from, to: move.to, promotion: move.promotion });
  const notes: string[] = [];

  if (ch.isCheckmate()) {
    notes.push(isIt ? 'dà **scacco matto immediato**' : 'delivers **immediate checkmate**');
  } else if (ch.inCheck()) {
    notes.push(isIt ? 'dà **scacco** al Re avversario' : 'gives **check**');
  }
  if (played.captured) {
    notes.push(
      isIt
        ? `cattura un ${pieces[played.captured]} su **${played.to}**`
        : `captures a ${pieces[played.captured]} on **${played.to}**`
    );
  }

  // Check if the moved piece itself or another friendly piece is left undefended & attacked
  const opp = played.color === 'w' ? 'b' : 'w';
  const movedAttackers = ch.attackers(played.to as Square, opp);
  const movedDefenders = ch.attackers(played.to as Square, played.color);
  if (movedAttackers.length > 0 && movedDefenders.length === 0 && played.piece !== 'k') {
    notes.push(
      isIt
        ? `attenzione: lascia il ${pieces[played.piece]} su **${played.to}** indifeso e attaccabile`
        : `watch out: leaves the ${pieces[played.piece]} on **${played.to}** undefended`
    );
  } else {
    const hangingFriendly = findHangingTargets(ch.fen(), played.color, lang);
    if (hangingFriendly.length > 0) {
      notes.push(
        isIt
          ? `lascia scoperto ${hangingFriendly[0].pieceName} in **${hangingFriendly[0].square}**`
          : `leaves ${hangingFriendly[0].pieceName} on **${hangingFriendly[0].square}** undefended`
      );
    }
  }

  const legalReplies = ch.moves({ verbose: true });
  const forcingReplies = legalReplies
    .filter((r) => r.san.includes('+') || Boolean(r.captured))
    .slice(0, 4)
    .map((r) => r.san);

  if (notes.length === 0) {
    notes.push(
      isIt
        ? 'sviluppa/sposta il pezzo in modo regolare senza lasciare il Re esposto a scacchi immediati'
        : 'develops/repositions calmly without leaving immediate tactical targets'
    );
  }

  const replyNote =
    forcingReplies.length > 0
      ? isIt
        ? ` L’avversario può rispondere con mosse attive come **${forcingReplies.join(', ')}**.`
        : ` Opponent active replies include **${forcingReplies.join(', ')}**.`
      : '';

  return `${notes.join(', ')}.${replyNote}`;
}

function answerCoachQuestionLocally(params: {
  question: string;
  analysis: FullGameAnalysis;
  curMove: AnalyzedMove;
  boardState: 'before_move' | 'after_move';
  quizTargetPly: number;
  playerElo: number;
  lang?: string;
  savedReviews?: SavedGameReview[];
  currentFen?: string;
  chatHistory?: CoachChatHistoryItem[];
  livePositionEval?: LivePositionEvalContext | null;
  variationContext?: { label: string; sans: string[]; stepIndex: number } | null;
}): CoachNarrativeResponse {
  const {
    question,
    analysis,
    curMove,
    boardState,
    quizTargetPly,
    playerElo,
    lang,
    savedReviews = [],
    currentFen,
    chatHistory = [],
    livePositionEval = null,
    variationContext = null,
  } = params;
  const { pack, pieces } = getPack(lang);
  const normLang = normalizeUiLang(lang);
  const isIt = normLang === 'it';
  const q = question.toLowerCase().trim();
  const fen =
    currentFen ||
    (boardState === 'before_move' ? curMove.fenBefore : curMove.fenAfter);
  const moveLabel = `${curMove.moveNumber}${curMove.color === 'w' ? '.' : '...'} ${curMove.san}`;
  const isQuizLockedHere = quizTargetPly >= 0 && quizTargetPly === curMove.ply;
  const myStats = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const asksAboutCurrentPos =
    q.includes('questa posizione') ||
    q.includes('in questa') ||
    q.includes('this position') ||
    q.includes('questo finale') ||
    q.includes('qui ') ||
    q.endsWith('qui') ||
    q.endsWith('qui?');

  // 0. Simplification / Follow-up clarification ("Non ho capito, puoi spiegarmelo più semplicemente?")
  if (
    q.includes('non ho capito') ||
    q.includes('più semplic') ||
    q.includes('piu semplic') ||
    q.includes('parole semplic') ||
    q.includes('spiegamelo meglio') ||
    q.includes('spiega meglio') ||
    q.includes('non è chiaro') ||
    q.includes('non e chiaro') ||
    q.includes("didn't understand") ||
    q.includes('did not understand') ||
    q.includes('simpler') ||
    q.includes('plain english') ||
    q.includes('explain simply')
  ) {
    const prevCoach = [...chatHistory]
      .reverse()
      .find((h) => h.role === 'coach' && h.text.trim().length > 0);
    const discussed = findDiscussedMove(fen, curMove, prevCoach?.text || '', chatHistory);

    let simpleMsg = '';
    const prevLower = prevCoach?.text.toLowerCase() || '';
    if (
      prevCoach &&
      (prevLower.includes('imprecision') || prevLower.includes('errore')) &&
      prevLower.includes('differenza')
    ) {
      simpleMsg = isIt
        ? 'Detto in parole semplicissime:\n• Un’**imprecisione (?!)** è una mossa un po’ imprecisa che ti fa perdere poco vantaggio, ma la partita resta equilibrata.\n• Un **errore (?)** invece è una svista più grande che dà subito all’avversario un vantaggio chiaro o una minaccia concreta.\n• Il **blunder (??)** è l’errore più grave: regala un pezzo o porta verso lo scacco matto.'
        : 'In simple terms: an **inaccuracy (?!)** is a tiny slip that costs very little; a **mistake (?)** is a clear slip that hands your opponent a real advantage; and a **blunder (??)** loses a piece or allows checkmate.';
    } else if (
      prevCoach &&
      (prevLower.includes('opzione 1') || prevLower.includes('alternative legali') || prevLower.includes('mosse alternative'))
    ) {
      const topBest =
        livePositionEval && livePositionEval.fen === fen && livePositionEval.bestMoveSan
          ? livePositionEval.bestMoveSan
          : curMove.bestMoveSan;
      const altSecond =
        livePositionEval && livePositionEval.alternatives && livePositionEval.alternatives.length > 1
          ? livePositionEval.alternatives[1].san
          : '';
      simpleMsg = isIt
        ? `Detto in parole semplici: invece di forzare subito con la mossa precedente, qui hai opzioni più tranquille e solide. La scelta numero uno di **Stockfish** è **${topBest}**${altSecond ? ` (oppure **${altSecond}**)` : ''}, perché sviluppa i pezzi e tiene il Re al sicuro senza regalare controgioco.`
        : `Simply put: instead of forcing things immediately, you have calmer options. **Stockfish** prefers **${topBest}**${altSecond ? ` (or **${altSecond}**)` : ''} to develop smoothly and keep your King safe.`;
    } else if (
      prevCoach &&
      (prevLower.includes('migliore continuazione') || prevLower.includes('risposta migliore')) &&
      discussed &&
      'move' in discussed
    ) {
      simpleMsg = isIt
        ? `In parole semplici: dopo quello scacco, **${discussed.move.san}** è la mossa più furba perché chiude subito lo scacco sviluppando un pezzo verso il centro, invece di perdere tempo o spostare il Re rinunciando all’arrocco.`
        : `Simply put: against that check, **${discussed.move.san}** is the smartest defense because it blocks the check while developing a piece, instead of losing castling rights.`;
    } else if (discussed && 'move' in discussed) {
      const checkInfo = explainCheckDetails(discussed.sourceFen, discussed.move, lang);
      const rep = summarizeLegalReplies(checkInfo.afterFen, lang);
      const bestReply =
        livePositionEval && livePositionEval.fen === checkInfo.afterFen
          ? livePositionEval.bestMoveSan
          : '';
      if (checkInfo.isCheck) {
        simpleMsg = isIt
          ? `Te lo spiego in modo semplice: se giochi **${discussed.move.san}**, il tuo pezzo attacca direttamente il Re avversario, che quindi è obbligato a difendersi subito.${
              rep.total > 0
                ? ` L’avversario può solo rispondere scegliendo tra ${rep.allSample.slice(0, 5).join(', ')}${rep.total > 5 ? '…' : ''}.`
                : ''
            }${bestReply ? ` Secondo Stockfish, la difesa più solida per lui è **${bestReply}**.` : ''}`
          : `Simply put: playing **${discussed.move.san}** attacks the enemy King directly, forcing an immediate defense.${
              rep.total > 0
                ? ` Their only legal replies are ${rep.allSample.slice(0, 5).join(', ')}.`
                : ''
            }${bestReply ? ` Stockfish sees **${bestReply}** as their best defense.` : ''}`;
      } else {
        simpleMsg = isIt
          ? `In parole semplici, su **${discussed.move.san}**: ${buildQuickTacticalMoveAssessment(discussed.sourceFen, discussed.move, lang)}${bestReply ? ` La risposta migliore calcolata dal motore è **${bestReply}**.` : ''}`
          : `Simply put, with **${discussed.move.san}**: ${buildQuickTacticalMoveAssessment(discussed.sourceFen, discussed.move, lang)}`;
      }
    } else if (curMove.bestMoveSan !== curMove.san && !isQuizLockedHere) {
      simpleMsg = isIt
        ? `In parole semplici: la mossa **${moveLabel}** ti crea problemi perché ${describeWhyMoveWasWrong(curMove, 700, lang)}.\nAl suo posto conveniva giocare **${curMove.bestMoveSan}**, che tiene i pezzi protetti e non concede punti facili all’avversario.`
        : `In simple terms: **${moveLabel}** runs into trouble because ${describeWhyMoveWasWrong(curMove, 700, lang)}.\nPlaying **${curMove.bestMoveSan}** instead keeps your pieces safe and avoids giving away targets.`;
    } else {
      simpleMsg = isIt
        ? `In parole semplici, in questa posizione (**${moveLabel}**): controlla prima che nessun tuo pezzo sia indifeso, poi cerca di attivare i pezzi ancora fermi verso il centro.${curMove.bestMoveSan ? ` La mossa più solida qui è **${curMove.bestMoveSan}**.` : ''}`
        : `Simply put, at **${moveLabel}**: first make sure none of your pieces are undefended, then bring your inactive pieces toward the center.${curMove.bestMoveSan ? ` **${curMove.bestMoveSan}** is the cleanest move.` : ''}`;
    }

    return {
      message: simpleMsg,
      focusPly: curMove.ply,
      boardState,
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
      suggestedReplies: [pack.chips.showBestVar, pack.chips.nextDecisive],
    };
  }

  // 0T. Chess quality/theoretical differences ("Qual è la differenza tra un errore e un'imprecisione?")
  if (
    (q.includes('differenza') || q.includes('difference') || q.includes('che cos') || q.includes('cosa significa') || q.includes("cos'è")) &&
    (q.includes('imprecision') || q.includes('inaccurac') || q.includes('errore') || q.includes('mistake') || q.includes('blunder') || q.includes('brillant') || q.includes('ottima') || q.includes('mancata'))
  ) {
    const msg = isIt
      ? `Ecco la differenza nella valutazione scacchistica di BioChess (basata su Stockfish):\n• **Imprecisione (?!):** piccola sbavatura (in genere ~0.4–1.0 pedoni persi rispetto alla mossa migliore). Non compromette subito la partita, ma cede un po’ di iniziativa.\n• **Errore (?):** svista significativa (~1.0–2.4 pedoni persi) che concede un chiaro vantaggio posizionale o una combinazione tattica all’avversario.\n• **Blunder (??):** errore grave (spesso oltre 2.5 pedoni, perdita netta di un pezzo o scacco matto) che può ribaltare l’esito della partita.`
      : `Here is the difference in BioChess's Stockfish move evaluation:\n• **Inaccuracy (?!):** a minor slip (~0.4–1.0 pawn loss) that slightly weakens your position without losing control.\n• **Mistake (?):** a clear error (~1.0–2.4 pawn loss) that hands over a tangible advantage or tactical motif.\n• **Blunder (??):** a critical blunder (losing material cleanly, >2.5 pawns, or walking into mate) that turns the game around.`;
    return {
      message: msg,
      focusPly: curMove.ply,
      boardState,
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
      suggestedReplies: [pack.chips.nextDecisive, pack.chips.phaseSummary],
    };
  }

  // 0F1. Follow-up: "Perché <Mossa> è uno scacco?" + optional "Quali sono le possibili risposte?"
  const asksWhyCheck =
    (q.includes('scacco') && (q.includes('perché') || q.includes('perche') || q.includes('come mai') || q.includes('why'))) ||
    q.includes('è uno scacco') ||
    q.includes('e uno scacco') ||
    q.includes('dà scacco') ||
    q.includes('da scacco') ||
    q.includes('gives check') ||
    q.includes('is check');

  const asksLegalReplies =
    q.includes('rispost') ||
    q.includes('replic') ||
    q.includes('come può rispondere') ||
    q.includes('come puo rispondere') ||
    q.includes('possibili mosse') ||
    q.includes('possible repl') ||
    q.includes('legal repl') ||
    q.includes('legal moves') ||
    q.includes('defend against') ||
    q.includes('difese');

  const asksBestReplyOrWhy =
    q.includes('migliore risposta') ||
    q.includes('risposta migliore') ||
    q.includes('best response') ||
    q.includes('best reply') ||
    q.includes('migliore continuazione') ||
    q.includes('perché stockfish preferisce') ||
    q.includes('perche stockfish preferisce') ||
    q.includes('perché hai consigliato') ||
    q.includes('perche hai consigliato') ||
    q.includes('why does stockfish prefer') ||
    q.includes('why did you recommend');

  const asksAlternativeWhatIf =
    q.includes("un'altra mossa") ||
    q.includes('un’altra mossa') ||
    q.includes('altra mossa') ||
    q.includes('mossa diversa') ||
    q.includes('cosa succede se') ||
    q.includes('e se giocassi') ||
    q.includes('e se gioco') ||
    q.includes('se invece') ||
    q.includes('se catturo') ||
    q.includes('what if') ||
    q.includes('different move') ||
    q.includes('another move');

  if (asksWhyCheck || (asksLegalReplies && !asksBestReplyOrWhy)) {
    const discussed = findDiscussedMove(fen, curMove, question, chatHistory);
    if (discussed && 'invalidToken' in discussed) {
      return {
        message: isIt
          ? `Ho controllato la posizione corrente sulla scacchiera: la mossa **${discussed.invalidToken}** non risulta legale qui. Se stavi guardando un altro momento della partita, seleziona quella mossa nella lista o indicami la mossa esatta.`
          : `I checked the current board position: **${discussed.invalidToken}** is not a legal move here. Please click the target move in the move list or specify the exact SAN move.`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.explainThis, pack.chips.nextDecisive],
      };
    }

    if (discussed && 'move' in discussed) {
      const checkRes = explainCheckDetails(discussed.sourceFen, discussed.move, lang);
      const chunks: string[] = [];
      if (asksWhyCheck) {
        chunks.push(checkRes.explanation);
      }
      if (asksLegalReplies) {
        chunks.push(
          formatLegalRepliesParagraph(checkRes.afterFen, discussed.move.san, lang)
        );
      }
      if (
        livePositionEval &&
        livePositionEval.fen === checkRes.afterFen &&
        livePositionEval.bestMoveSan
      ) {
        const pv = livePositionEval.pvSan.slice(0, 4).join(' ');
        const ev = formatEvalText(livePositionEval.evalWhiteCp, livePositionEval.mateIn, lang);
        chunks.push(
          isIt
            ? `Secondo Stockfish (valutazione **${ev}**), la risposta migliore in questa linea è **${livePositionEval.bestMoveSan}**${pv ? ` (seguito: **${pv}**)` : ''}.`
            : `According to Stockfish (eval **${ev}**), the best reply here is **${livePositionEval.bestMoveSan}**${pv ? ` (line: **${pv}**)` : ''}.`
        );
      }

      return {
        message: chunks.join('\n\n'),
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: isIt
          ? ['Qual è la migliore risposta e perché?', 'E se invece giocassi un\'altra mossa?']
          : ['What is the best reply and why?', 'What if I play another move?'],
      };
    }

    // No candidate move found, inspect current FEN directly if already in check or asked about replies
    try {
      const chNow = new Chess(fen);
      if (chNow.inCheck() || asksLegalReplies) {
        return {
          message: formatLegalRepliesParagraph(fen, null, lang),
          focusPly: curMove.ply,
          boardState,
          showBestArrow: !isQuizLockedHere,
          quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
          suggestedReplies: isIt
            ? ['Qual è la migliore risposta e perché?', pack.chips.nextDecisive]
            : ['What is the best reply and why?', pack.chips.nextDecisive],
        };
      }
    } catch {
      // fall through
    }
  }

  // 0F2. Follow-up: "Qual è la migliore risposta e perché?" / "Perché Stockfish preferisce ...?"
  if (asksBestReplyOrWhy) {
    const discussed = findDiscussedMove(fen, curMove, question, chatHistory);
    let targetFen = fen;
    let contextPrefix = '';
    if (
      discussed &&
      'move' in discussed &&
      !q.includes('stockfish preferisce') &&
      !q.includes('hai consigliato')
    ) {
      const chTmp = new Chess(discussed.sourceFen);
      const played = chTmp.move({
        from: discussed.move.from,
        to: discussed.move.to,
        promotion: discussed.move.promotion,
      });
      if (
        livePositionEval &&
        livePositionEval.fen === chTmp.fen()
      ) {
        targetFen = chTmp.fen();
        contextPrefix = isIt
          ? `Dopo **${played.san}**, `
          : `After **${played.san}**, `;
      }
    }

    if (livePositionEval && livePositionEval.fen === targetFen && livePositionEval.bestMoveSan) {
      const bestMoveObj = resolveMoveOnFen(targetFen, livePositionEval.bestMoveSan);
      const ev = formatEvalText(livePositionEval.evalWhiteCp, livePositionEval.mateIn, lang);
      const pv = livePositionEval.pvSan.slice(0, 5).join(' ') || livePositionEval.bestMoveSan;
      const reason = bestMoveObj
        ? buildQuickTacticalMoveAssessment(targetFen, bestMoveObj, lang)
        : isIt
          ? 'mantiene il massimo equilibrio tattico e coordinazione.'
          : 'maintains the strongest tactical coordination.';
      const altLine =
        livePositionEval.alternatives && livePositionEval.alternatives.length > 1
          ? isIt
            ? `\n\nSeconda opzione del motore: **${livePositionEval.alternatives[1].san}** (${formatEvalText(livePositionEval.alternatives[1].evalWhiteCp, livePositionEval.alternatives[1].mateIn, lang)}).`
            : `\n\nSecond engine choice: **${livePositionEval.alternatives[1].san}** (${formatEvalText(livePositionEval.alternatives[1].evalWhiteCp, livePositionEval.alternatives[1].mateIn, lang)}).`
          : '';
      return {
        message: isIt
          ? `${contextPrefix}la migliore continuazione secondo **Stockfish 19** è **${livePositionEval.bestMoveSan}** (valutazione **${ev}**).\n\n**Perché funziona:** ${reason}\n**Variante principale:** **${pv}**${altLine}`
          : `${contextPrefix}the top move according to **Stockfish 19** is **${livePositionEval.bestMoveSan}** (eval **${ev}**).\n\n**Why it works:** ${reason}\n**Main line:** **${pv}**${altLine}`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: isIt
          ? ['E se invece giocassi un\'altra mossa?', 'Non ho capito, puoi spiegarmelo più semplicemente?']
          : ['What if I play another move?', "I didn't understand, explain simply"],
      };
    }

    // Use analyzed game move data when it matches the focused position
    const isBefore = boardState === 'before_move';
    const refSan = isBefore ? curMove.bestMoveSan : curMove.playedPvSan[0] || curMove.bestMoveSan;
    const refPv = (isBefore ? curMove.bestPvSan : curMove.playedPvSan).slice(0, 5).join(' ') || refSan;
    const refEv = formatEvalText(
      isBefore ? curMove.evalBeforeWhiteCp : curMove.evalAfterWhiteCp,
      isBefore ? curMove.mateBefore : curMove.mateAfter,
      lang
    );
    const refObj = resolveMoveOnFen(fen, refSan);
    const whyText = isBefore
      ? describeBestPlan(curMove, lang)
      : refObj
        ? isIt
          ? `**${refSan}** è la risposta migliore (valutazione **${refEv}**): ${buildQuickTacticalMoveAssessment(fen, refObj, lang)}`
          : `**${refSan}** is the strongest reply (eval **${refEv}**): ${buildQuickTacticalMoveAssessment(fen, refObj, lang)}`
        : describeBestPlan(curMove, lang);

    return {
      message: isIt
        ? `${whyText}${refPv ? `\n**Variante Stockfish:** **${refPv}**` : ''}`
        : `${whyText}${refPv ? `\n**Stockfish line:** **${refPv}**` : ''}`,
      focusPly: curMove.ply,
      boardState,
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
      suggestedReplies: isIt
        ? ['E se invece giocassi un\'altra mossa?', 'Non ho capito, puoi spiegarmelo più semplicemente?']
        : ['What if I play another move?', "I didn't understand, explain simply"],
    };
  }

  // 0F3. Follow-up: "E se invece giocassi un'altra mossa?" / "Cosa succede se gioco X?"
  if (asksAlternativeWhatIf) {
    const discussed = findDiscussedMove(fen, curMove, question, chatHistory);
    if (discussed && 'invalidToken' in discussed) {
      return {
        message: isIt
          ? `Nella posizione attuale sulla scacchiera, **${discussed.invalidToken}** non è una mossa legale: verifica che la casa sia libera o che il pezzo non sia inchiodato. Puoi chiedermi di un’altra mossa legale della posizione.`
          : `In the current board position, **${discussed.invalidToken}** is not a legal move. Check whether the path is blocked or the piece is pinned.`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.explainThis, pack.chips.nextDecisive],
      };
    }

    if (discussed && 'move' in discussed && discussed.fromQuestion) {
      const m = discussed.move;
      const assessment = buildQuickTacticalMoveAssessment(discussed.sourceFen, m, lang);
      const chAfter = new Chess(discussed.sourceFen);
      chAfter.move({ from: m.from, to: m.to, promotion: m.promotion });
      const sfAfter =
        livePositionEval && livePositionEval.fen === chAfter.fen()
          ? livePositionEval
          : null;
      const sfText = sfAfter
        ? isIt
          ? ` Stockfish valuta la posizione risultante **${formatEvalText(sfAfter.evalWhiteCp, sfAfter.mateIn, lang)}** e indica **${sfAfter.bestMoveSan}** come miglior risposta avversaria (${sfAfter.pvSan.slice(0, 4).join(' ')}).`
          : ` Stockfish evaluates the resulting position at **${formatEvalText(sfAfter.evalWhiteCp, sfAfter.mateIn, lang)}** with **${sfAfter.bestMoveSan}** as best reply (${sfAfter.pvSan.slice(0, 4).join(' ')}).`
        : '';
      return {
        message: isIt
          ? `Se giochi **${m.san}**: ${assessment}${sfText}${
              curMove.bestMoveSan && discussed.sourceFen === curMove.fenBefore && m.san !== curMove.bestMoveSan
                ? `\n\nConfronto con la scelta principale: Stockfish preferisce **${curMove.bestMoveSan}** (${curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan}).`
                : ''
            }`
          : `If you play **${m.san}**: ${assessment}${sfText}`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: isIt
          ? ['Qual è la migliore risposta e perché?', 'Non ho capito, puoi spiegarmelo più semplicemente?']
          : ['What is the best reply and why?', "I didn't understand, explain simply"],
      };
    }

    // Generic "another move" without a specific SAN typed -> show real Stockfish MultiPV alternatives / legal candidates
    if (livePositionEval && livePositionEval.fen === fen && livePositionEval.alternatives && livePositionEval.alternatives.length > 0) {
      const alts = livePositionEval.alternatives.slice(0, 2);
      const lines = alts.map((a, idx) => {
        const mObj = resolveMoveOnFen(fen, a.san);
        const ev = formatEvalText(a.evalWhiteCp, a.mateIn, lang);
        const note = mObj ? buildQuickTacticalMoveAssessment(fen, mObj, lang) : '';
        return isIt
          ? `• **Opzione ${idx + 1} (${a.san}, ${ev}):** ${note} Variante: **${a.pvSan.slice(0, 4).join(' ') || a.san}**`
          : `• **Option ${idx + 1} (${a.san}, ${ev}):** ${note} Line: **${a.pvSan.slice(0, 4).join(' ') || a.san}**`;
      });
      return {
        message: isIt
          ? `Ecco cosa succede provando mosse alternative in questa posizione (secondo Stockfish 19):\n${lines.join('\n')}`
          : `Here is what happens with alternative moves in this position (Stockfish 19):\n${lines.join('\n')}`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.showBestVar, pack.chips.nextDecisive],
      };
    }

    // Fallback using current move comparison or legal active alternatives on FEN
    try {
      const ch = new Chess(fen);
      const turnLabel = ch.turn() === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black';
      const discussedSan = discussed && 'move' in discussed ? discussed.move.san : null;
      const legal = ch.moves({ verbose: true });
      const candidates = legal
        .filter((m) => m.san !== discussedSan && m.san !== curMove.san)
        .sort((a, b) => Number(Boolean(b.captured || b.san.includes('+'))) - Number(Boolean(a.captured || a.san.includes('+'))))
        .slice(0, 3);
      const bullets = candidates.map(
        (m) => `• **${m.san}**: ${buildQuickTacticalMoveAssessment(fen, m, lang)}`
      );
      const bestComparison =
        boardState === 'before_move' && curMove.bestMoveSan !== curMove.san
          ? isIt
            ? `\n\nLa scelta migliore di Stockfish resta **${curMove.bestMoveSan}** (${curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan}).`
            : `\n\nStockfish's top choice remains **${curMove.bestMoveSan}** (${curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan}).`
          : '';
      return {
        message: isIt
          ? `Oltre a **${discussedSan || moveLabel}**, nella posizione attuale (muove il **${turnLabel}**) alcune alternative legali concrete sono:\n${bullets.join('\n')}${bestComparison}`
          : `Besides **${discussedSan || moveLabel}**, concrete legal alternatives for **${turnLabel}** are:\n${bullets.join('\n')}${bestComparison}`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: isIt
          ? ['Qual è la migliore risposta e perché?', pack.chips.nextDecisive]
          : ['What is the best reply and why?', pack.chips.nextDecisive],
      };
    } catch {
      // fall through
    }
  }

  // 0A. Opening recommendation questions (must precede general Elo tip)
  if (
    q.includes('quale apertura') ||
    q.includes('che apertura') ||
    (q.includes('consigli') && (q.includes('apertur') || q.includes('giocare'))) ||
    q.includes('what opening') ||
    q.includes('which opening') ||
    q.includes('recommend an opening')
  ) {
    const curOpening = translateOpeningName(analysis.openingName, lang);
    const msg =
      playerElo < 1000
        ? isIt
          ? `Con il tuo profilo (~${playerElo} Elo), ti consiglio aperture dai piani chiari e sviluppo naturale:\n• **Con il Bianco:** **Partita Italiana** (1.e4 e5 2.Cf3 Cc6 3.Ac4) oppure **Sistema Londra** (1.d4 d5 2.Af4) — zero trappole inutili, Re al sicuro.\n• **Con il Nero:** **1...e5** contro 1.e4 e **Difesa Slava / 1...d5** contro 1.d4.\nIn questa partita hai giocato **${curOpening}** con il **${myStats.openingAcc}%** di precisione in apertura.`
          : `At ~${playerElo} Elo, pick openings with clear piece development:\n• **As White:** **Italian Game** (1.e4 e5 2.Nf3 Nc6 3.Bc4) or **London System**.\n• **As Black:** **1...e5** vs 1.e4 and **1...d5 / Slav** vs 1.d4.\nIn this game you played **${curOpening}** at **${myStats.openingAcc}%** opening accuracy.`
        : isIt
          ? `Per il tuo livello (~${playerElo} Elo), ti suggerisco un repertorio coerente e attivo:\n• **Con il Bianco:** **Partita Spagnola (Ruy Lopez)** o **Gambetto di Donna** per mettere pressione sul centro.\n• **Con il Nero:** **Caro-Kann** o **Siciliana** contro 1.e4, e **Gambetto di Donna Rifiutato / Nimzo-Indiana** contro 1.d4.\nSu questa partita (**${curOpening}**), la tua precisione in apertura è stata del **${myStats.openingAcc}%**.`
          : `At ~${playerElo} Elo, build a structured repertoire:\n• **As White:** **Ruy Lopez** or **Queen's Gambit** for lasting central pressure.\n• **As Black:** **Caro-Kann** or **Sicilian** vs 1.e4, and **QGD / Nimzo-Indian** vs 1.d4.\nHere in **${curOpening}**, your opening accuracy was **${myStats.openingAcc}%**.`;

    return {
      message: msg,
      focusPly: Math.min(analysis.moves.length - 1, 7),
      boardState: 'after_move',
      showBestArrow: false,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.phaseSummary, pack.chips.nextDecisive],
    };
  }

  // 0B. Progress / Improvement / Elo improvement questions (skip when asking about the current board position!)
  if (
    !asksAboutCurrentPos &&
    (q.includes('sto migliorando') ||
      q.includes('migliorare') ||
      q.includes('miglioro') ||
      q.includes('mio elo') ||
      q.includes('salire di elo') ||
      q.includes('am i improving') ||
      q.includes('how to improve') ||
      q.includes('improve my elo') ||
      q.includes('increase my rating'))
  ) {
    const reviews = savedReviews.slice(0, 12);
    let trendLine = '';
    if (reviews.length >= 2) {
      const recent = reviews.slice(0, Math.min(3, reviews.length));
      const older = reviews.slice(Math.min(3, reviews.length));
      const avgRecent = Math.round(recent.reduce((s, r) => s + r.accuracyPct, 0) / recent.length);
      const avgAll = Math.round(reviews.reduce((s, r) => s + r.accuracyPct, 0) / reviews.length);
      if (older.length > 0) {
        const avgOlder = Math.round(older.reduce((s, r) => s + r.accuracyPct, 0) / older.length);
        const diff = avgRecent - avgOlder;
        trendLine = isIt
          ? diff >= 3
            ? `Sì, i dati mostrano un progresso chiaro: nelle ultime ${recent.length} partite hai una precisione media del **${avgRecent}%** contro il **${avgOlder}%** delle precedenti (+${diff}%). `
            : diff <= -3
              ? `Nelle ultime ${recent.length} partite sei sceso leggermente (**${avgRecent}%** vs **${avgOlder}%**): capita spesso quando si gioca più velocemente o si affrontano avversari più forti. `
              : `Il tuo rendimento è stabile intorno al **${avgAll}%** di precisione media su ${reviews.length} partite analizzate. `
          : diff >= 3
            ? `Yes, your trend is positive: you averaged **${avgRecent}%** accuracy in your last ${recent.length} games vs **${avgOlder}%** earlier (+${diff}%). `
            : `Your recent accuracy averages **${avgRecent}%** (overall **${avgAll}%** across ${reviews.length} analyzed games). `;
      } else {
        trendLine = isIt
          ? `Su ${reviews.length} partite analizzate hai una precisione media del **${avgAll}%** (in questa partita **${myStats.accuracyPct}%**). `
          : `Across ${reviews.length} analyzed games you average **${avgAll}%** accuracy (**${myStats.accuracyPct}%** in this game). `;
      }
    }

    const weakest = [
      { name: pack.phases.opening, val: myStats.openingAcc },
      { name: pack.phases.middlegame, val: myStats.middlegameAcc },
      { name: pack.phases.endgame, val: myStats.endgameAcc },
    ].sort((a, b) => a.val - b.val)[0];

    const eloTip =
      playerElo < 900
        ? isIt
          ? `Al tuo livello (~${playerElo} Elo), il salto più rapido arriva riducendo i pezzi lasciati in presa: prima di muovere fai sempre il check "scacchi, catture, minacce".`
          : `At ~${playerElo} Elo, the fastest rating gain comes from eliminating hanging pieces: always scan checks, captures, and threats before moving.`
        : playerElo < 1500
          ? isIt
            ? `Intorno a ${playerElo} Elo, concentrati su tattica di 2–3 mosse, piani tipici nella tua apertura e gestione del tempo nei momenti critici.`
            : `Around ${playerElo} Elo, focus on 2–3 move tactical motifs, standard plans from your opening, and time management on critical turns.`
          : isIt
            ? `A ${playerElo} Elo la differenza la fanno i finali di pedoni/torri e il calcolo preciso delle varianti forzanti nel mediogioco.`
            : `At ${playerElo} Elo, real gains come from precise calculation of forcing lines and rook/pawn endgame technique.`;

    return {
      message: isIt
        ? `${trendLine}In questa partita il reparto da rafforzare di più è **${weakest.name}** (**${weakest.val}%**, con ${myStats.blunder} blunder e ${myStats.mistake} errori).\n\n${eloTip}`
        : `${trendLine}In this game, your biggest room for growth is the **${weakest.name}** (**${weakest.val}%**, ${myStats.blunder} blunders, ${myStats.mistake} mistakes).\n\n${eloTip}`,
      focusPly: curMove.ply,
      boardState,
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
      suggestedReplies: [pack.chips.phaseSummary, pack.chips.nextDecisive],
    };
  }

  // 0C. "What would you play in my shoes?"
  if (
    q.includes('al mio posto') ||
    q.includes('cosa avresti giocato') ||
    q.includes('che mossa avresti') ||
    q.includes('would you play') ||
    q.includes('would you have played')
  ) {
    const pv = curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan;
    const ev = formatEvalText(curMove.evalBeforeWhiteCp, curMove.mateBefore, lang);
    if (isQuizLockedHere) {
      return {
        message: isIt
          ? `È il momento del quiz su **${moveLabel}**: prova prima tu a trovare la mossa! Un indizio: guarda quali pezzi sono poco protetti o quali scacchi/attacchi forzanti hai a disposizione.`
          : `We're in quiz mode at **${moveLabel}**: try finding the move yourself first! Hint: check undefended pieces and forcing checks or captures.`,
        focusPly: curMove.ply,
        boardState: 'before_move',
        showBestArrow: false,
        quizTargetPly: curMove.ply,
        suggestedReplies: [pack.chips.showSolution, pack.chips.whyWrong],
      };
    }
    return {
      message: isIt
        ? `Al tuo posto alla mossa **${moveLabel}** avrei giocato **${curMove.bestMoveSan}** (valutazione **${ev}**), con idea **${pv}**.\n\n${
            curMove.bestMoveSan === curMove.san
              ? `In realtà hai trovato esattamente la mossa migliore di Stockfish!`
              : `Rispetto a ${curMove.san} (-${(curMove.cpLoss / 100).toFixed(1)}), **${curMove.bestMoveSan}** conserva molta più coordinazione e controllo.`
          }`
        : `In your shoes at **${moveLabel}**, I would play **${curMove.bestMoveSan}** (eval **${ev}**), continuing **${pv}**.\n\n${
            curMove.bestMoveSan === curMove.san
              ? `You actually matched Stockfish's top choice!`
              : `Compared to ${curMove.san} (-${(curMove.cpLoss / 100).toFixed(1)}), **${curMove.bestMoveSan}** keeps far stronger coordination.`
          }`,
      focusPly: curMove.ply,
      boardState: 'before_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.showVarMove(curMove.bestMoveSan), pack.chips.nextDecisive],
    };
  }

  // 0D. Opponent sacrifice evaluation
  if (
    q.includes('sacrific') &&
    (q.includes('avversari') || q.includes('opponent') || q.includes('corretto') || q.includes('valido') || q.includes('sound'))
  ) {
    const oppColor = analysis.playerColor === 'w' ? 'b' : 'w';
    const sacCandidate =
      curMove.color === oppColor && (curMove.classification === 'brilliant' || curMove.classification === 'blunder' || curMove.classification === 'mistake')
        ? curMove
        : analysis.moves.find((m) => m.color === oppColor && m.classification === 'brilliant') ||
          analysis.moves.find((m) => m.color === oppColor && (m.classification === 'blunder' || m.classification === 'mistake')) ||
          curMove;
    const lbl = `${sacCandidate.moveNumber}${sacCandidate.color === 'w' ? '.' : '...'} ${sacCandidate.san}`;
    const evAfter = formatEvalText(sacCandidate.evalAfterWhiteCp, sacCandidate.mateAfter, lang);
    const isSound = sacCandidate.classification === 'brilliant' || sacCandidate.cpLoss <= 45;
    return {
      message: isIt
        ? `Su **${lbl}** (${pack.clsMap[sacCandidate.classification]}, eval **${evAfter}**): ${
            isSound
              ? `il sacrificio/attacco dell'avversario era **tatticamente valido** secondo Stockfish. ${sacCandidate.tacticalNote}`
              : `non era corretto: perdeva **${(sacCandidate.cpLoss / 100).toFixed(1)}** pedoni. La risposta migliore in realtà era **${sacCandidate.bestMoveSan}**.`
          }`
        : `On **${lbl}** (${pack.clsMap[sacCandidate.classification]}, eval **${evAfter}**): ${
            isSound
              ? `your opponent's sacrifice was **tactically sound** according to Stockfish. ${sacCandidate.tacticalNote}`
              : `it was unsound, losing **${(sacCandidate.cpLoss / 100).toFixed(1)}** pawns — **${sacCandidate.bestMoveSan}** was stronger.`
          }`,
      focusPly: sacCandidate.ply,
      boardState: 'after_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.showVarMove(sacCandidate.bestMoveSan), pack.chips.nextDecisive],
    };
  }

  // 0E. Why did I lose / turning point question
  if (
    q.includes('perché ho perso') ||
    q.includes('perche ho perso') ||
    q.includes('dove ho perso') ||
    q.includes('punto di svolta') ||
    q.includes('why did i lose') ||
    q.includes('turning point') ||
    q.includes('where did it go wrong')
  ) {
    const myErrors = analysis.moves
      .filter((m) => m.color === analysis.playerColor && m.cpLoss >= 80)
      .sort((a, b) => b.cpLoss - a.cpLoss);
    const turningPoint =
      myErrors.find((m) => m.classification === 'blunder' || m.classification === 'missed_win') ||
      myErrors[0];

    if (!turningPoint) {
      if (analysis.result === 'win') {
        return {
          message: isIt
            ? `In realtà questa partita l’hai **vinta** con il **${myStats.accuracyPct}%** di precisione e nessun errore grave!`
            : `You actually **won** this game with **${myStats.accuracyPct}%** accuracy and no major errors!`,
          focusPly: curMove.ply,
          boardState: 'after_move',
          showBestArrow: false,
          quizTargetPly: -1,
          suggestedReplies: [pack.chips.phaseSummary, pack.chips.bestMoveQuery],
        };
      }
      return {
        message: isIt
          ? `In questa partita non hai commesso un singolo errore grave isolato (precisione **${myStats.accuracyPct}%**), ma ${
              myStats.inaccuracy > 0
                ? `la somma di piccole imprecisioni (**${myStats.inaccuracy}**) ha dato iniziativa all’avversario.`
                : `l’avversario ha giocato con molta precisione conquistando gradualmente spazio e iniziativa.`
            }`
          : `There wasn't one single huge blunder here (**${myStats.accuracyPct}%** accuracy) — rather, ${
              myStats.inaccuracy > 0
                ? `small inaccuracies (**${myStats.inaccuracy}**) gradually gave your opponent the initiative.`
                : `your opponent converted a small positional edge cleanly.`
            }`,
        focusPly: curMove.ply,
        boardState: 'after_move',
        showBestArrow: false,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.phaseSummary, pack.chips.nextDecisive],
      };
    }

    const tpLabel = `${turningPoint.moveNumber}${turningPoint.color === 'w' ? '.' : '...'} ${turningPoint.san}`;
    const pv = turningPoint.bestPvSan.slice(0, 4).join(' ') || turningPoint.bestMoveSan;
    return {
      message: isIt
        ? `Il vero punto di svolta è stato **${tpLabel}** (${pack.clsMap[turningPoint.classification]}, -${(turningPoint.cpLoss / 100).toFixed(1)} pedoni): ${describeWhyMoveWasWrong(turningPoint, playerElo, lang)}.\n\nCon **${turningPoint.bestMoveSan}** (${pv}) restavi pienamente in partita.`
        : `The decisive turning point was **${tpLabel}** (${pack.clsMap[turningPoint.classification]}, -${(turningPoint.cpLoss / 100).toFixed(1)} pawns): ${describeWhyMoveWasWrong(turningPoint, playerElo, lang)}.\n\nPlaying **${turningPoint.bestMoveSan}** (${pv}) would have kept you right in the game.`,
      focusPly: turningPoint.ply,
      boardState: 'before_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.showVarMove(turningPoint.bestMoveSan), pack.chips.phaseSummary],
    };
  }

  // A. Explicit move+SAN or SAN token lookup in the game (e.g. "9... Qa3", "14. Qf3", "perché Nc6")
  const explicitMoveSanMatch = question.match(/\b(\d{1,3})\s*(\.{1,3})\s*([A-Za-z0-9+=#-]{2,8})\b/);
  if (explicitMoveSanMatch) {
    const reqNum = Number(explicitMoveSanMatch[1]);
    const reqColor = explicitMoveSanMatch[2] === '...' ? 'b' : 'w';
    const reqSanClean = explicitMoveSanMatch[3].replace(/[+#?!]+$/g, '').toLowerCase();
    const exactMatch =
      analysis.moves.find(
        (m) =>
          m.moveNumber === reqNum &&
          m.color === reqColor &&
          m.san.replace(/[+#]/g, '').toLowerCase() === reqSanClean
      ) ||
      analysis.moves.find(
        (m) => m.moveNumber === reqNum && m.color === reqColor
      );
    if (exactMatch) {
      return {
        ...generateMoveExplanation(exactMatch, playerElo, analysis, 'explain', lang),
        showBestArrow: true,
      };
    }
  }

  const tokens = question.trim().split(/[\s,?!.;:()]+/).filter(Boolean);
  for (const tok of tokens) {
    if (
      tok.length >= 2 &&
      tok.length <= 8 &&
      /^(?:O-O(?:-O)?|[KQRBN][a-h1-8]?[a-h1-8]?x?[a-h][1-8]|(?:[a-h]x)?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(tok)
    ) {
      const found = analysis.moves.find(
        (m) =>
          m.san.replace(/[+#]/g, '').toLowerCase() === tok.replace(/[+#]/g, '').toLowerCase()
      );
      if (found) {
        return {
          ...generateMoveExplanation(found, playerElo, analysis, 'explain', lang),
          showBestArrow: true,
        };
      }
    }
  }

  // B. Specific move number mentioned without explicit SAN (e.g. "mossa 12", "move 7", "9...")
  const moveNumMatch = q.match(/\b(?:mossa|move|jugada|coup|zug|lance|ход|手|수)\s*#?\s*(\d{1,3})\b|\b(\d{1,3})\s*(\.{1,3})/i);
  if (moveNumMatch) {
    const reqNum = Number(moveNumMatch[1] || moveNumMatch[2]);
    const dots = moveNumMatch[3];
    const matching = analysis.moves.filter((m) => m.moveNumber === reqNum);
    if (matching.length > 0) {
      const target =
        (dots === '...'
          ? matching.find((m) => m.color === 'b')
          : dots === '.'
            ? matching.find((m) => m.color === 'w')
            : undefined) ||
        matching.find((m) => m.color === analysis.playerColor) ||
        matching[0];
      return {
        ...generateMoveExplanation(target, playerElo, analysis, 'explain', lang),
        showBestArrow: true,
      };
    }
  }

  // C. Specific square inspection (e.g. "cosa succede in e4", "casa d5", "piece on c7")
  const sqMatches = Array.from(q.matchAll(/\b([a-h][1-8])\b/g)).map((m) => m[1] as Square);
  if (
    sqMatches.length > 0 &&
    (q.includes('casa') ||
      q.includes('casella') ||
      q.includes('square') ||
      q.includes('su ') ||
      q.includes('in ') ||
      q.includes('on ') ||
      q.includes('attacc') ||
      q.includes('difes') ||
      q.includes('defend') ||
      q.includes('attack') ||
      q.includes('pezzo') ||
      q.includes('piece') ||
      q.includes('controll'))
  ) {
    try {
      const ch = new Chess(fen);
      const sq = sqMatches[0];
      const occ = ch.get(sq);
      const wAtk = ch.attackers(sq, 'w');
      const bAtk = ch.attackers(sq, 'b');
      const occDesc = occ
        ? `${occ.color === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black'} (${pieces[occ.type]})`
        : isIt
          ? 'vuota'
          : 'empty';
      const msg = isIt
        ? `Sulla casa **${sq}** (posizione dopo ${moveLabel}): c'è ${occDesc}. È controllata/attaccata da **${wAtk.length}** pezzi bianchi${wAtk.length ? ` (${wAtk.join(', ')})` : ''} e da **${bAtk.length}** pezzi neri${bAtk.length ? ` (${bAtk.join(', ')})` : ''}.`
        : `On square **${sq}** (at ${moveLabel}): ${occDesc}. It is targeted/defended by **${wAtk.length}** White piece(s)${wAtk.length ? ` (${wAtk.join(', ')})` : ''} and **${bAtk.length}** Black piece(s)${bAtk.length ? ` (${bAtk.join(', ')})` : ''}.`;
      return {
        message: msg,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.explainThis, pack.chips.nextDecisive],
      };
    } catch {
      // fall through
    }
  }

  // D. Opponent mistakes / opponent play query
  if (
    q.includes('avversari') ||
    q.includes('opponent') ||
    q.includes('rival') ||
    q.includes('adversaire') ||
    q.includes('gegner')
  ) {
    const oppColor = analysis.playerColor === 'w' ? 'b' : 'w';
    const oppErrors = analysis.moves
      .filter((m) => m.color === oppColor && (m.classification === 'blunder' || m.classification === 'mistake' || m.classification === 'missed_win'))
      .sort((a, b) => b.cpLoss - a.cpLoss);
    if (oppErrors.length > 0) {
      const top = oppErrors[0];
      const lbl = `${top.moveNumber}${top.color === 'w' ? '.' : '...'} ${top.san}`;
      const oppStats = oppColor === 'w' ? analysis.whiteStats : analysis.blackStats;
      const msg = isIt
        ? `Il tuo avversario ha chiuso con il **${oppStats.accuracyPct}%** di precisione (${oppStats.blunder} blunder, ${oppStats.mistake} errori). L'imprecisione più pesante è stata **${lbl}** (-${(top.cpLoss / 100).toFixed(1)}), dove la migliore era **${top.bestMoveSan}**.`
        : `Your opponent finished with **${oppStats.accuracyPct}%** accuracy (${oppStats.blunder} blunders, ${oppStats.mistake} mistakes). Their biggest slip was **${lbl}** (-${(top.cpLoss / 100).toFixed(1)}), where **${top.bestMoveSan}** was best.`;
      return {
        message: msg,
        focusPly: top.ply,
        boardState: 'before_move',
        showBestArrow: true,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.showVarMove(top.bestMoveSan), pack.chips.nextDecisive],
      };
    }
  }

  // E. Worst mistake / blunder list query
  if (
    q.includes('peggior') ||
    q.includes('errore più') ||
    q.includes('errori') ||
    q.includes('blunder') ||
    q.includes('worst') ||
    q.includes('biggest mistake') ||
    q.includes('sbagliato') ||
    q.includes('persa') ||
    q.includes('perso') ||
    q.includes('persa la partita')
  ) {
    const myErrors = analysis.moves
      .filter((m) => m.color === analysis.playerColor && m.cpLoss >= 60)
      .sort((a, b) => b.cpLoss - a.cpLoss);
    if (myErrors.length === 0) {
      return {
        message: isIt
          ? `Non hai commesso errori gravi in questa partita! Il momento più delicato è stato solo **${moveLabel}** (-${(curMove.cpLoss / 100).toFixed(1)}).`
          : `You made no major mistakes in this game! Your sharpest moment was **${moveLabel}** (-${(curMove.cpLoss / 100).toFixed(1)}).`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: true,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.phaseSummary, pack.chips.bestMoveQuery],
      };
    }
    const worst = myErrors[0];
    const list = myErrors
      .slice(0, 3)
      .map((m) => `**${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}** (-${(m.cpLoss / 100).toFixed(1)}, ${isIt ? 'meglio' : 'best'} **${m.bestMoveSan}**)`)
      .join(' · ');
    return {
      message: isIt
        ? `Ecco gli errori più costosi dalla tua parte: ${list}. Ho portato la scacchiera sul momento più critico (**${worst.moveNumber}${worst.color === 'w' ? '.' : '...'} ${worst.san}**): ${describeWhyMoveWasWrong(worst, playerElo, lang)}.`
        : `Here are your costliest mistakes: ${list}. I focused the board on the most critical moment (**${worst.moveNumber}${worst.color === 'w' ? '.' : '...'} ${worst.san}**): ${describeWhyMoveWasWrong(worst, playerElo, lang)}.`,
      focusPly: worst.ply,
      boardState: 'before_move',
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.showVarMove(worst.bestMoveSan), pack.chips.explainThis],
    };
  }

  // F. Threats, hanging pieces, checks, tactics in the current board position
  if (
    q.includes('minacc') ||
    q.includes('threat') ||
    q.includes('in presa') ||
    q.includes('indifeso') ||
    q.includes('hanging') ||
    q.includes('tattic') ||
    q.includes('tactic') ||
    q.includes('rischi') ||
    q.includes('pericol') ||
    q.includes('scacc') ||
    q.includes('check') ||
    q.includes('cattur') ||
    q.includes('captur') ||
    q.includes('matto') ||
    q.includes('mate')
  ) {
    try {
      const ch = new Chess(fen);
      const turnSide = ch.turn() === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black';
      const legal = ch.moves({ verbose: true });
      const checks = legal.filter((m) => m.san.includes('+') || m.san.includes('#')).map((m) => m.san);
      const captures = legal.filter((m) => Boolean(m.captured)).map((m) => m.san);
      const hanging: string[] = [];
      const b = ch.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const obj = b[r][c];
          if (!obj || obj.type === 'k') continue;
          const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
          const opp = obj.color === 'w' ? 'b' : 'w';
          const atks = ch.attackers(sq, opp);
          if (atks.length > 0 && ch.attackers(sq, obj.color).length === 0) {
            hanging.push(`${pieces[obj.type]} ${isIt ? 'in' : 'on'} **${sq}**`);
          }
        }
      }
      const pvText = curMove.bestPvSan.slice(0, 4).join(' ');
      const mateHint =
        curMove.mateAfter && boardState === 'after_move'
          ? isIt
            ? `Attenzione: qui c'è **matto forzato in ${Math.abs(curMove.mateAfter)}**!`
            : `Watch out: there is a **forced mate in ${Math.abs(curMove.mateAfter)}** here!`
          : '';
      const msg = isIt
        ? `Analisi tattica immediata (muove il **${turnSide}**): ${mateHint ? `${mateHint} ` : ''}${hanging.length > 0 ? `Pezzi indifesi sotto attacco: ${hanging.slice(0, 3).join(', ')}. ` : 'Nessun pezzo maggiore completamente indifeso sotto attacco diretto. '}${checks.length > 0 ? `Scacchi disponibili: **${checks.slice(0, 4).join(', ')}**. ` : ''}${captures.length > 0 ? `Catture possibili: ${captures.slice(0, 4).join(', ')}. ` : ''}${!isQuizLockedHere && pvText ? `Linea principale del motore: **${pvText}**.` : ''}`
        : `Immediate tactical scan (**${turnSide}** to move): ${mateHint ? `${mateHint} ` : ''}${hanging.length > 0 ? `Undefended pieces under attack: ${hanging.slice(0, 3).join(', ')}. ` : 'No major pieces left completely undefended under direct attack. '}${checks.length > 0 ? `Available checks: **${checks.slice(0, 4).join(', ')}**. ` : ''}${captures.length > 0 ? `Available captures: ${captures.slice(0, 4).join(', ')}. ` : ''}${!isQuizLockedHere && pvText ? `Engine main line: **${pvText}**.` : ''}`;
      return {
        message: msg.trim(),
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.showBestVar, pack.chips.nextDecisive],
      };
    } catch {
      // fall through
    }
  }

  // G. Plan / Strategy / How to improve in this position / What should I do next
  if (
    q.includes('piano') ||
    q.includes('plan') ||
    q.includes('idea') ||
    q.includes('strateg') ||
    q.includes('cosa faccio') ||
    q.includes('what should') ||
    q.includes('what do') ||
    q.includes('migliorare la posizione') ||
    (q.includes('migliorare') && asksAboutCurrentPos) ||
    q.includes('improve') ||
    q.includes('perché') ||
    q.includes('why')
  ) {
    if (
      livePositionEval &&
      livePositionEval.fen === fen &&
      livePositionEval.bestMoveSan &&
      !isQuizLockedHere
    ) {
      const bestObj = resolveMoveOnFen(fen, livePositionEval.bestMoveSan);
      const pv = livePositionEval.pvSan.slice(0, 5).join(' ') || livePositionEval.bestMoveSan;
      const ev = formatEvalText(livePositionEval.evalWhiteCp, livePositionEval.mateIn, lang);
      const tacRaw = bestObj
        ? buildQuickTacticalMoveAssessment(fen, bestObj, lang).replace(/\.$/, '')
        : '';
      const tac = tacRaw ? ` (${tacRaw})` : '';
      return {
        message: isIt
          ? `In questa posizione (${variationContext ? variationContext.label : moveLabel}), per migliorare il tuo gioco il piano migliore secondo **Stockfish 19** parte da **${livePositionEval.bestMoveSan}** (valutazione **${ev}**)${tac}.\n\n**Continuazione consigliata:** **${pv}**`
          : `In this position (${variationContext ? variationContext.label : moveLabel}), **Stockfish 19** suggests **${livePositionEval.bestMoveSan}** (eval **${ev}**)${tac}.\n\n**Recommended line:** **${pv}**`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: true,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.showBestVar, pack.chips.nextDecisive],
      };
    }

    if (curMove.bestMoveSan !== curMove.san && !isQuizLockedHere && !asksAboutCurrentPos) {
      return {
        message: isIt
          ? `Su **${moveLabel}**: ${describeWhyMoveWasWrong(curMove, playerElo, lang)}.\n\nIl piano migliore per il gioco era **${curMove.bestMoveSan}** (seguito da **${curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan}**), mantenendo la valutazione a **${formatEvalText(curMove.evalBeforeWhiteCp, curMove.mateBefore, lang)}**.`
          : `Regarding **${moveLabel}**: ${describeWhyMoveWasWrong(curMove, playerElo, lang)}.\n\nThe strongest plan was **${curMove.bestMoveSan}** (continuing **${curMove.bestPvSan.slice(0, 4).join(' ') || curMove.bestMoveSan}**), keeping the evaluation at **${formatEvalText(curMove.evalBeforeWhiteCp, curMove.mateBefore, lang)}**.`,
        focusPly: curMove.ply,
        boardState: 'before_move',
        showBestArrow: true,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.showVarMove(curMove.bestMoveSan), pack.chips.nextDecisive],
      };
    }
    try {
      const ch = new Chess(fen);
      const turn = ch.turn();
      const turnSide = turn === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black';
      const rights = ch.getCastlingRights(turn);
      const hangingHere = findHangingTargets(fen, turn, lang);
      const castleNote =
        rights.k || rights.q
          ? isIt
            ? 'Hai ancora possibilità di arroccare per mettere al sicuro il Re e collegare le Torri.'
            : 'You still retain castling rights to tuck your King away and connect rooks.'
          : isIt
            ? 'I Re hanno già definito la loro posizione: coordina i pezzi pesanti sulle colonne aperte e attiva il pezzo più passivo.'
            : 'Castling is resolved: coordinate heavy pieces along open files and improve your least active piece.';
      const hangingTip =
        hangingHere.length > 0
          ? isIt
            ? ` Prima di attaccare, difendi subito **${hangingHere[0].pieceName}** in **${hangingHere[0].square}**.`
            : ` First, protect your **${hangingHere[0].pieceName}** on **${hangingHere[0].square}**.`
          : '';
      const engineLine =
        !isQuizLockedHere
          ? boardState === 'before_move'
            ? curMove.bestPvSan.slice(0, 4).join(' ')
            : curMove.playedPvSan.slice(0, 4).join(' ')
          : '';
      const bestMoveHint =
        !isQuizLockedHere
          ? boardState === 'before_move'
            ? curMove.bestMoveSan
            : curMove.playedPvSan[0] || ''
          : '';
      return {
        message: isIt
          ? `Per migliorare in questa posizione (muove il **${turnSide}**, ${moveLabel}):${hangingTip} coordina i pezzi verso il centro e crea minacce sulle colonne o diagonali aperte. ${castleNote}${
              bestMoveHint
                ? `\n\n**Idea Stockfish:** gioca **${bestMoveHint}**${engineLine ? ` (**${engineLine}**)` : ''}.`
                : engineLine
                  ? ` Seguito del motore: **${engineLine}**.`
                  : ''
            }`
          : `To improve in this position (**${turnSide}** to move, ${moveLabel}):${hangingTip} coordinate your pieces toward the center and open lines. ${castleNote}${
              bestMoveHint
                ? `\n\n**Stockfish idea:** play **${bestMoveHint}**${engineLine ? ` (**${engineLine}**)` : ''}.`
                : engineLine
                  ? ` Engine line: **${engineLine}**.`
                  : ''
            }`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.nextDecisive, pack.chips.strengthsWeaknesses],
      };
    } catch {
      // fall through
    }
  }

  // H. Evaluation / Material balance / Who is winning
  if (
    q.includes('vantaggio') ||
    q.includes('chi sta') ||
    q.includes('chi vince') ||
    q.includes('winning') ||
    q.includes('better') ||
    q.includes('material') ||
    q.includes('valutazion') ||
    q.includes('eval') ||
    q.includes('puntegg') ||
    q.includes('score') ||
    q.includes('pezzi') ||
    q.includes('pieces')
  ) {
    try {
      const ch = new Chess(fen);
      const b = ch.board();
      let wMat = 0;
      let bMat = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const obj = b[r][c];
          if (!obj) continue;
          const v = obj.type === 'k' ? 0 : PIECE_VALUES[obj.type];
          if (obj.color === 'w') wMat += v;
          else bMat += v;
        }
      }
      const diff = wMat - bMat;
      const cp = boardState === 'before_move' ? curMove.evalBeforeWhiteCp : curMove.evalAfterWhiteCp;
      const mate = boardState === 'before_move' ? curMove.mateBefore : curMove.mateAfter;
      const ev = formatEvalText(cp, mate, lang);
      const matText =
        diff === 0
          ? isIt
            ? 'Materiale pari'
            : 'Material is equal'
          : diff > 0
            ? isIt
              ? `Il Bianco è avanti di **+${diff}** punti di materiale`
              : `White is ahead by **+${diff}** points of material`
            : isIt
              ? `Il Nero è avanti di **+${Math.abs(diff)}** punti di materiale`
              : `Black is ahead by **+${Math.abs(diff)}** points of material`;
      return {
        message: isIt
          ? `Valutazione alla mossa **${moveLabel}**: **${ev}**. ${matText} (Bianco ${wMat} vs Nero ${bMat}). ${curMove.tacticalNote}`
          : `Evaluation at **${moveLabel}**: **${ev}**. ${matText} (White ${wMat} vs Black ${bMat}). ${curMove.tacticalNote}`,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.explainThis, pack.chips.phaseSummary],
      };
    } catch {
      // fall through
    }
  }

  // I. Opening / Endgame / Phase questions
  if (
    q.includes('apertur') ||
    q.includes('opening') ||
    q.includes('teori') ||
    q.includes('book') ||
    q.includes('final') ||
    q.includes('endgame')
  ) {
    const myStats = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
    const opName = translateOpeningName(analysis.openingName, lang);
    return {
      message: isIt
        ? `Avete giocato **${analysis.openingEco} · ${opName}**. La tua precisione in apertura è stata del **${myStats.openingAcc}%**, nel mediogioco del **${myStats.middlegameAcc}%** e nel finale del **${myStats.endgameAcc}%**.`
        : `The game featured **${analysis.openingEco} · ${opName}**. Your accuracy was **${myStats.openingAcc}%** in the opening, **${myStats.middlegameAcc}%** in the middlegame, and **${myStats.endgameAcc}%** in the endgame.`,
      focusPly: curMove.ply,
      boardState,
      showBestArrow: !isQuizLockedHere,
      quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
      suggestedReplies: [pack.chips.nextDecisive, pack.chips.analyzeWeaknesses],
    };
  }

  // J. General chess concept definitions (pin, fork, skewer, tempo, gambit, en passant, castling)
  const concepts: Array<{ keys: string[]; it: string; en: string }> = [
    {
      keys: ['inchiodat', 'pin'],
      it: 'Un’**inchiodatura** si verifica quando un pezzo non può muoversi (inchiodatura assoluta sul Re) o non conviene che si muova perché esporrebbe un pezzo di maggior valore dietro di esso.',
      en: 'A **pin** happens when a piece cannot move (absolute pin against the King) or would expose a more valuable piece behind it if it moved.',
    },
    {
      keys: ['forchett', 'fork', 'attacco doppio'],
      it: 'Una **forchetta** (o attacco doppio) è una mossa con cui un solo pezzo — spesso un Cavallo o un Pedone — attacca contemporaneamente due o più bersagli avversari.',
      en: 'A **fork** is a single move that attacks two or more enemy pieces at the same time — Knights and Pawns are especially tricky at this.',
    },
    {
      keys: ['en passant', 'presa al varco'],
      it: 'L’**en passant** consente a un pedone sulla 5ª traversa (4ª per il Nero) di catturare un pedone avversario adiacente appena avanzato di due case, come se fosse avanzato di una sola casa (solo alla mossa subito successiva).',
      en: '**En passant** lets a pawn on the 5th rank (4th for Black) capture an adjacent enemy pawn that just moved two squares forward, only on the immediately following move.',
    },
    {
      keys: ['arrocco', 'castl'],
      it: 'L’**arrocco** mette al sicuro il Re e sviluppa una Torre in una sola mossa. È legale solo se Re e Torre non si sono mai mossi, le case tra loro sono libere, e il Re non è sotto scacco né attraversa case attaccate.',
      en: '**Castling** tucks the King to safety and activates a Rook in one move. Neither piece can have moved before, squares between them must be empty, and the King cannot castle out of, through, or into check.',
    },
    {
      keys: ['stallo', 'stalemate'],
      it: 'Lo **stallo** è patta immediata: si verifica quando chi deve muovere non è sotto scacco ma non ha nessuna mossa legale.',
      en: '**Stalemate** is an immediate draw: the player to move is NOT in check, yet has zero legal moves.',
    },
  ];
  for (const c of concepts) {
    if (c.keys.some((k) => q.includes(k))) {
      return {
        message: isIt ? c.it : c.en,
        focusPly: curMove.ply,
        boardState,
        showBestArrow: !isQuizLockedHere,
        quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
        suggestedReplies: [pack.chips.explainThis, pack.chips.nextDecisive],
      };
    }
  }

  // K. Position-aware fallback directly referencing the user's question
  const ev = formatEvalText(
    boardState === 'before_move' ? curMove.evalBeforeWhiteCp : curMove.evalAfterWhiteCp,
    boardState === 'before_move' ? curMove.mateBefore : curMove.mateAfter,
    lang
  );
  const pv = !isQuizLockedHere && curMove.bestPvSan.length > 0 ? curMove.bestPvSan.slice(0, 4).join(' ') : '';
  return {
    message: isIt
      ? `Riguardo alla tua domanda su **${moveLabel}** (${pack.clsMap[curMove.classification]}, valutazione **${ev}**): ${curMove.tacticalNote}${!isQuizLockedHere && curMove.bestMoveSan !== curMove.san ? ` Il motore preferiva **${curMove.bestMoveSan}**${pv ? ` (${pv})` : ''}.` : pv ? ` Continuazione tipica: **${pv}**.` : ''}\n\nSe vuoi un focus ancora più preciso, puoi indicarmi il **numero della mossa** (es. "mossa 12"), una **casa** (es. "e4") o chiedermi **"piano"**, **"minacce"** o **"errori"**.`
      : `Regarding your question at **${moveLabel}** (${pack.clsMap[curMove.classification]}, eval **${ev}**): ${curMove.tacticalNote}${!isQuizLockedHere && curMove.bestMoveSan !== curMove.san ? ` The engine preferred **${curMove.bestMoveSan}**${pv ? ` (${pv})` : ''}.` : pv ? ` Key continuation: **${pv}**.` : ''}\n\nFor a laser-focused answer, you can mention a **move number** (e.g. "move 12"), a **square** (e.g. "e4"), or ask about **"plan"**, **"threats"**, or **"worst mistakes"**.`,
    focusPly: curMove.ply,
    boardState,
    showBestArrow: !isQuizLockedHere,
    quizTargetPly: isQuizLockedHere ? curMove.ply : -1,
    suggestedReplies: [pack.chips.explainThis, pack.chips.nextDecisive, pack.chips.phaseSummary],
  };
}

export function handleDeterministicCoachQuestion(params: {
  question: string;
  analysis: FullGameAnalysis;
  focusedPly: number;
  quizTargetPly: number;
  playerElo: number;
  lang?: string;
  boardState?: 'before_move' | 'after_move';
  savedReviews?: SavedGameReview[];
  currentFen?: string;
  chatHistory?: CoachChatHistoryItem[];
  livePositionEval?: LivePositionEvalContext | null;
  variationContext?: { label: string; sans: string[]; stepIndex: number } | null;
}): CoachNarrativeResponse {
  const {
    question,
    analysis,
    focusedPly,
    quizTargetPly,
    playerElo,
    lang,
    boardState = 'after_move',
    savedReviews = [],
    currentFen,
    chatHistory = [],
    livePositionEval = null,
    variationContext = null,
  } = params;
  const { pack } = getPack(lang);
  const q = question.toLowerCase();
  const curMove =
    analysis.moves[Math.max(0, Math.min(analysis.moves.length - 1, focusedPly))] ||
    analysis.moves[0];

  // 1. Retry current quiz position
  if (
    q.includes('riprovar') ||
    q.includes('retry') ||
    q.includes('reintentar') ||
    q.includes('réessayer') ||
    q.includes('erneut') ||
    q.includes('tentar') ||
    q.includes('снова') ||
    q.includes('再试') ||
    q.includes('やり直') ||
    q.includes('다시') ||
    q.includes('أعد') ||
    q.includes('quiz') ||
    q.includes('indovinar')
  ) {
    const ml = `${curMove.moveNumber}${curMove.color === 'w' ? '.' : '...'} ${curMove.san}`;
    return {
      message: pack.retryMsg(ml),
      focusPly: curMove.ply,
      boardState: 'before_move',
      showBestArrow: false,
      quizTargetPly: curMove.ply,
      suggestedReplies: [pack.chips.showSolution, pack.chips.whyWrong],
    };
  }

  // 2. Game-wide best move query
  if (
    q.includes('è stata la mia') ||
    q.includes('mia mossa migliore') ||
    q.includes('was my best') ||
    q.includes('fue mi mejor') ||
    q.includes('mon meilleur coup') ||
    q.includes('mein bester zug') ||
    q.includes('meu melhor lance') ||
    q.includes('лучшим в партии') ||
    q.includes('最好的一步') ||
    q.includes('一番良かった') ||
    q.includes('최고의 수') ||
    q.includes('أفضل نقلة لي')
  ) {
    const myMoves = analysis.moves.filter((m) => m.color === analysis.playerColor);
    const highlight =
      myMoves.find((m) => m.classification === 'brilliant') ||
      myMoves.find((m) => m.classification === 'great') ||
      myMoves.find((m) => m.classification === 'best') ||
      myMoves
        .filter((m) => m.classification !== 'book')
        .sort((a, b) => a.cpLoss - b.cpLoss)[0] ||
      curMove;

    if (highlight) {
      const label = `${highlight.moveNumber}${highlight.color === 'w' ? '.' : '...'} ${highlight.san}`;
      return {
        message: pack.bestHighlightMsg(
          label,
          highlight.tacticalNote,
          formatEvalText(highlight.evalAfterWhiteCp, highlight.mateAfter, lang)
        ),
        focusPly: highlight.ply,
        boardState: 'after_move',
        showBestArrow: true,
        quizTargetPly: -1,
        suggestedReplies: [pack.chips.analyzeWeaknesses, pack.chips.nextDecisive],
      };
    }
  }

  // 3. Show solution to active quiz or current move
  if (
    q.includes('soluzion') ||
    q.includes('solution') ||
    q.includes('solución') ||
    q.includes('solução') ||
    q.includes('lösung') ||
    q.includes('решени') ||
    q.includes('正解') ||
    q.includes('정답') ||
    q.includes('الحل') ||
    q.includes('mostrami') ||
    q.includes('show me')
  ) {
    const targetPly = quizTargetPly >= 0 ? quizTargetPly : curMove.ply;
    const targetMove = analysis.moves[targetPly] || curMove;
    return generateMoveExplanation(targetMove, playerElo, analysis, 'solution', lang);
  }

  // 4. Next decisive moment
  if (
    q.includes('prossim') ||
    q.includes('next') ||
    q.includes('siguiente') ||
    q.includes('suivant') ||
    q.includes('nächst') ||
    q.includes('próximo') ||
    q.includes('следующ') ||
    q.includes('下一') ||
    q.includes('次の') ||
    q.includes('다음') ||
    q.includes('التال') ||
    q.includes('altro momento') ||
    q.includes('altro errore')
  ) {
    const nextDecisive =
      analysis.decisiveMoments.find((m) => m.ply > focusedPly) ||
      analysis.decisiveMoments[0] ||
      curMove;
    const isStudentError =
      nextDecisive.color === analysis.playerColor &&
      (nextDecisive.classification === 'blunder' ||
        nextDecisive.classification === 'mistake' ||
        nextDecisive.classification === 'missed_win');

    if (isStudentError) {
      const lbl = `${nextDecisive.moveNumber}${nextDecisive.color === 'w' ? '.' : '...'} ${nextDecisive.san}`;
      return {
        message: pack.nextQuizMsg(lbl),
        focusPly: nextDecisive.ply,
        boardState: 'before_move',
        showBestArrow: false,
        quizTargetPly: nextDecisive.ply,
        suggestedReplies: [pack.chips.showSolution, pack.chips.whyWrong],
      };
    }

    return generateMoveExplanation(nextDecisive, playerElo, analysis, 'explain', lang);
  }

  // 5. Strengths, weaknesses & phase summary
  if (
    q.includes('punt') ||
    q.includes('debol') ||
    q.includes('forza') ||
    q.includes('riepilog') ||
    q.includes('fase') ||
    q.includes('weak') ||
    q.includes('strength') ||
    q.includes('phase') ||
    q.includes('summary') ||
    q.includes('breakdown') ||
    q.includes('débil') ||
    q.includes('fuerte') ||
    q.includes('resumen') ||
    q.includes('faibl') ||
    q.includes('fort') ||
    q.includes('résumé') ||
    q.includes('schwä') ||
    q.includes('stärk') ||
    q.includes('zusammenfass') ||
    q.includes('fraco') ||
    q.includes('слаб') ||
    q.includes('сильн') ||
    q.includes('итог') ||
    q.includes('弱点') ||
    q.includes('阶段') ||
    q.includes('总结') ||
    q.includes('弱み') ||
    q.includes('強み') ||
    q.includes('要約') ||
    q.includes('약점') ||
    q.includes('강점') ||
    q.includes('요약') ||
    q.includes('ضعف') ||
    q.includes('القوة') ||
    q.includes('ملخص')
  ) {
    const myStats = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
    const phases = [
      { name: pack.phases.opening, val: myStats.openingAcc },
      { name: pack.phases.middlegame, val: myStats.middlegameAcc },
      { name: pack.phases.endgame, val: myStats.endgameAcc },
    ].sort((a, b) => b.val - a.val);

    const bestPhase = phases[0];
    const weakPhase = phases[phases.length - 1];
    const focusTip =
      myStats.blunder > 0
        ? pack.tipBlunders(myStats.blunder)
        : myStats.missedWin > 0
          ? pack.tipMissed(myStats.missedWin)
          : pack.tipClean(weakPhase.name);

    return {
      message: pack.phaseSummaryMsg(
        myStats.accuracyPct,
        pack.phases.opening,
        myStats.openingAcc,
        pack.phases.middlegame,
        myStats.middlegameAcc,
        pack.phases.endgame,
        myStats.endgameAcc,
        bestPhase.name,
        bestPhase.val,
        weakPhase.name,
        weakPhase.val,
        focusTip
      ),
      focusPly: curMove.ply,
      boardState: 'after_move',
      showBestArrow: true,
      quizTargetPly: -1,
      suggestedReplies: [pack.chips.nextDecisive, pack.chips.explainThis],
    };
  }

  // 6. Direct move explanation when explicitly requested ("Spiegami la mossa ...", "Perché questa mossa è sbagliata?")
  if (
    q.startsWith('spiegami la mossa') ||
    q.startsWith('explain the move') ||
    q.includes('perché era sbagliat') ||
    q.includes('perche era sbagliat') ||
    q.includes('perché questa mossa è sbagliat') ||
    q.includes('perche questa mossa e sbagliat') ||
    q.includes('perché è sbagliat') ||
    q.includes('perche e sbagliat') ||
    q.includes('why is this move wrong') ||
    q.includes('why was it wrong') ||
    q.includes('cosa c’è di sbagliato') ||
    q.includes("cosa c'è di sbagliato") ||
    q.includes('spiegami questa') ||
    q.includes('explain this')
  ) {
    return generateMoveExplanation(curMove, playerElo, analysis, 'explain', lang);
  }

  // 7. Position-aware Q&A fallback addressing the user's actual question
  return answerCoachQuestionLocally({
    question,
    analysis,
    curMove,
    boardState,
    quizTargetPly,
    playerElo,
    lang,
    savedReviews,
    currentFen,
    chatHistory,
    livePositionEval,
    variationContext,
  });
}
