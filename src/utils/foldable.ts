// Gestione della cerniera (hinge) sui pieghevoli a due schermi.
//
// Il problema che risolve: su un pieghevole a due schermi separati
// (es. Surface Duo) la WebView occupa entrambi gli schermi e la colonna
// centrale dell'app — larga al massimo 960px e centrata — finirebbe
// esattamente a cavallo della cerniera, con il testo spezzato in due.
// Sui pieghevoli a schermo unico (Galaxy Fold/Flip) non c'è nessuna
// cerniera che separa lo schermo: in quel caso qui non cambia nulla.
//
// Come funziona: non serve nessuna dipendenza nativa. Tutta l'interfaccia
// è contenuto web in una WebView Chromium, che espone già la geometria
// dei segmenti di schermo con l'API standard `window.visualViewport.segments`
// (presente solo sui pieghevoli; assente altrove, quindi altrove questo
// modulo non fa nulla). Quando i segmenti sono più di uno e tra di loro
// c'è uno spazio vuoto — la cerniera — il modulo:
//   1. imposta `data-fold="vertical"` (o "horizontal") su <html>;
//   2. espone le misure in variabili CSS (--fold-segment-left,
//      --fold-segment-width, --fold-size) che index.css usa per tenere
//      la colonna dell'app e la tab bar in basso sul primo schermo.
//
// Perché non Jetpack WindowManager: per questa app non aggiungerebbe
// nulla — la WebView espone già le stesse informazioni — e richiederebbe
// una nuova dipendenza Gradle più un ponte nativo verso il JavaScript
// solo per duplicare quello che il browser sa già. Se in futuro servirà
// anche la postura (es. modalità "libro"/tavolo, Tier 1), quella è la
// strada da valutare, con WindowManager lato nativo.
//
// Limiti, dichiarati apertamente:
//   - la gestione copre la cerniera verticale (schermi affiancati), il
//     caso dei pieghevoli a due schermi. Per una cerniera orizzontale
//     (postura tavolo/libro) vengono esposte le variabili CSS ma il
//     layout non viene spostato: è un caso Tier 1, fuori da Tier 3.
//   - le finestre modali restano centrate sullo schermo intero: sono
//     dialoghi temporanei, restano usabili anche se una striscia cade
//     sulla cerniera.
//   - tutto questo va verificato su un pieghevole vero o sull'emulatore:
//     qui non c'è modo di provarlo, e `visualViewport.segments` è
//     supportato solo dove il sistema espone davvero i segmenti.

export type FoldOrientation = "vertical" | "horizontal";

export interface FoldSegment {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FoldGeometry {
  orientation: FoldOrientation;
  /** Inizio della cerniera, in pixel CSS dalla sinistra / dall'alto. */
  foldStart: number;
  /** Larghezza (o altezza) della cerniera, in pixel CSS. */
  foldSize: number;
  /** Fine della cerniera, in pixel CSS. */
  foldEnd: number;
  /** Lato sinistro / superiore del primo segmento, in pixel CSS. */
  segmentStart: number;
  /** Larghezza (o altezza) del primo segmento, in pixel CSS. */
  segmentSize: number;
}

interface VisualViewportWithSegments {
  segments?: ReadonlyArray<FoldSegment>;
}

const MIN_FOLD_SIZE_PX = 1;

/** Funzione pura, testabile: ricava la geometria della cerniera dai segmenti. */
export function detectFold(
  segments: ReadonlyArray<FoldSegment> | null | undefined,
): FoldGeometry | null {
  if (!segments || segments.length < 2) return null;

  const [first, second] = segments;

  // Schermi affiancati (cerniera verticale): stessa riga, uno a fianco all'altro.
  if (first.y === second.y && first.height === second.height) {
    const gap = second.x - (first.x + first.width);
    if (gap < MIN_FOLD_SIZE_PX) return null;
    return {
      orientation: "vertical",
      foldStart: first.x + first.width,
      foldSize: gap,
      foldEnd: second.x,
      segmentStart: first.x,
      segmentSize: first.width,
    };
  }

  // Schermi sovrapposti (cerniera orizzontale): stessa colonna, uno sopra l'altro.
  if (first.x === second.x && first.width === second.width) {
    const gap = second.y - (first.y + first.height);
    if (gap < MIN_FOLD_SIZE_PX) return null;
    return {
      orientation: "horizontal",
      foldStart: first.y + first.height,
      foldSize: gap,
      foldEnd: second.y,
      segmentStart: first.y,
      segmentSize: first.height,
    };
  }

  return null;
}

function readSegments(): ReadonlyArray<FoldSegment> | null {
  try {
    if (typeof window === "undefined") return null;
    const viewport = window.visualViewport as
      | VisualViewportWithSegments
      | null
      | undefined;
    return viewport?.segments ?? null;
  } catch {
    return null;
  }
}

function applyFold(fold: FoldGeometry | null): void {
  try {
    const root = document.documentElement;
    if (!fold) {
      delete root.dataset.fold;
      root.style.removeProperty("--fold-start");
      root.style.removeProperty("--fold-end");
      root.style.removeProperty("--fold-size");
      root.style.removeProperty("--fold-segment-left");
      root.style.removeProperty("--fold-segment-width");
      return;
    }
    root.dataset.fold = fold.orientation;
    root.style.setProperty("--fold-start", `${fold.foldStart}px`);
    root.style.setProperty("--fold-end", `${fold.foldEnd}px`);
    root.style.setProperty("--fold-size", `${fold.foldSize}px`);
    root.style.setProperty("--fold-segment-left", `${fold.segmentStart}px`);
    root.style.setProperty("--fold-segment-width", `${fold.segmentSize}px`);
  } catch {
    // Se il DOM non è scrivibile, l'app continua a funzionare senza la
    // gestione della cerniera: non è un errore che deve bloccare nulla.
  }
}

let initialized = false;

/**
 * Attiva la gestione della cerniera. Da chiamare una sola volta
 * all'avvio (main.tsx). Non fa nulla sui dispositivi senza segmenti.
 * Restituisce la funzione per rimuovere gli ascoltatori.
 */
export function initFoldableLayout(): () => void {
  if (initialized) return () => undefined;
  initialized = true;

  let scheduled = false;
  const update = (): void => {
    scheduled = false;
    applyFold(detectFold(readSegments()));
  };
  const scheduleUpdate = (): void => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener("resize", scheduleUpdate);
  window.visualViewport?.addEventListener("resize", scheduleUpdate);

  return () => {
    window.removeEventListener("resize", scheduleUpdate);
    window.visualViewport?.removeEventListener("resize", scheduleUpdate);
  };
}
