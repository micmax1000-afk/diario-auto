# Diario Auto — Play Console: qualità adattiva Tier 3 (pieghevoli)

## Cosa chiede Google, e quando

Annuncio Google del 18 novembre 2026 (blog Android Developers, "Elevating apps:
New adaptive quality standards on Google Play"):

- **Da aprile 2027** le app devono rispettare almeno il **Tier 3 ("Adaptive ready")**
  delle linee guida di qualità adattiva per i pieghevoli, altrimenti non si
  possono più pubblicare o aggiornare su Google Play (le app non aggiornate
  restano scaricabili, ma con visibilità ridotta). Tier 3 chiede: riempire
  tutto lo schermo senza letterboxing o modalità compatibilità, conservare lo
  stato (posizione di scorrimento, testo digitato, riproduzione) durante
  rotazione, apertura/chiusura e ridimensionamento, e supportare il
  multi-window.
- **Da aprile 2027** servono anche **3 screenshot per pieghevoli** in più
  rispetto ai 2 screenshot telefono standard, a ogni nuova pubblicazione o
  aggiornamento della scheda.
- **Da agosto 2027** gli aggiornamenti dovranno puntare ad **Android 17
  (API 37)**. Questo PR **non** fa quel passaggio: è prematuro e rischioso
  ora, va fatto con Capacitor e dipendenze aggiornate più avanti.

## Cosa è già a posto (verificato su `main`)

- **Target SDK 36 (API 36)** — soddisfa il requisito in vigore dal 31 agosto
  2026. Niente da fare ora.
- **Attività Android** (`android/app/src/main/AndroidManifest.xml`):
  nessun blocco di orientamento, `configChanges` copre già orientamento,
  dimensioni schermo, `smallestScreenSize` e `screenLayout`, quindi
  l'attività non si riavvia quando il pieghevole si apre o si chiude.
- **Layout web fluido** (`src/index.css`, `src/modern.css`): colonne con
  `max-width: 960px` centrate, griglie `auto-fill/minmax(260px, 1fr)`,
  breakpoint a 380/480/520/600 px, margini `env(safe-area-inset-*)` e
  altezze `100dvh`. Nessuna larghezza fissa a 900/960 px che blocchi il
  ridimensionamento.

## Cosa cambia questa PR

| File | Modifica | Perché |
|---|---|---|
| `public/manifest.json` | `orientation`: `portrait-primary` → `any` | La PWA non deve più bloccare il verticale: su pieghevoli e tablet l'app deve poter ruotare. Su un telefono si apre comunque in verticale, che è l'orientamento del dispositivo. |
| `index.html` | viewport: aggiunto `viewport-fit=cover` | Abilita le `safe-area-inset-*` già usate nei CSS sui display edge-to-edge e pieghevoli; senza di esso il contenuto può finire sotto tacca/cerniera. |
| `android/app/src/main/AndroidManifest.xml` | aggiunto `android:resizeableActivity="true"` all'attività (il valore predefinito è già `true`, qui è esplicitato) + commento Tier 3 | Dichiara il supporto a multi-window/ridimensionamento richiesto da Tier 3. Nessun cambio di comportamento. |
| `src/utils/foldable.ts` (nuovo) | Rileva la cerniera con `window.visualViewport.segments` (API standard Chromium, presente solo sui pieghevoli) e imposta `data-fold` + variabili CSS `--fold-*` | Su pieghevoli a due schermi (es. Surface Duo) tiene la colonna dell'app e la tab bar sul primo schermo; altrove non fa nulla. Nessuna dipendenza nativa aggiunta (vedi sotto). |
| `src/utils/__tests__/foldable.test.ts` (nuovo) | Test della geometria della cerniera | Copertura in CI (`npm test`) per i casi: nessun segmento, un segmento, cerniera verticale, cerniera orizzontale, segmenti senza spazio. |
| `src/index.css` | Regole `html[data-fold="vertical"]` per `.app` e `.bottom-tabbar` | Solo con cerniera verticale rilevata, app e tab bar vivono sul primo schermo. |
| `src/main.tsx` | Chiama `initFoldableLayout()` all'avvio | Attiva il rilevamento prima che React monti l'app. |
| `docs/play-tier3-pieghevoli.md` | Questo documento | Riepilogo e cose che restano fuori dal codice. |

### Perché non Jetpack WindowManager

Tutta l'interfaccia è contenuto web in una WebView Chromium, che espone già
la geometria dei segmenti con `visualViewport.segments`. Aggiungere
`androidx.window:window` + un ponte nativo verso JavaScript duplicherebbe
quella informazione, con una dipendenza Gradle in più e più rischio per la
build, senza benefici per questa app. Se in futuro servirà la postura
(modalità libro/tavolo, Tier 1), quella sarà la strada da valutare.

### Limiti dichiarati

- La gestione copre la **cerniera verticale** (schermi affiancati). Per una
  cerniera orizzontale vengono esposte le variabili CSS ma il layout non
  viene spostato: è un caso Tier 1, fuori da Tier 3.
- Le **finestre modali** restano centrate sullo schermo intero: sono dialoghi
  temporanei e restano usabili.
- `twa-manifest.json` **non** è stato toccato: è solo archivio della vecchia
  TWA (vedi `BILLING_SETUP.md`); il manifest vivo è `public/manifest.json`.
- **Versione invariata: 1.0.101** (versionCode 103).

## Cosa resta fuori dal codice (da fare a mano)

### 1. Prova su pieghevole vero o emulatore — obbligatoria

Questa PR non è stata provata su un pieghevole (qui non ce n'è uno). Prima
di aprile 2027, provare su dispositivo fisico oppure con l'emulatore
Android (dispositivi pieghevoli 1:1 e 4:3, anche via Android Device
Streaming): aprire/chiudere il dispositivo, ruotarlo, ridimensionarlo in
multi-window, controllare che non compaiano barre nere, che lo scorrimento
e il testo digitato si conservino, e che la colonna non cada sulla cerniera
su un due schermi.

### 2. Screenshot per Play Console — 3 pieghevoli + 2 telefono

**Non sono stati generati screenshot finti**: vanno fatti su pieghevole vero
o emulatore e caricati dall'utente. Dove: Play Console →
**Grow → Store presence → Store listings**. Formato PNG o JPEG (come gli
screenshot telefono già in `docs/play-store/`, 1080×1920).

| # | Cosa | Rapporto | Note |
|---|---|---|---|
| 1 | Interno aperto, display 1:1 | **1:1** | Almeno uno, es. Home/Garage |
| 2 | Interno aperto, display 4:3 | **4:3** | Almeno uno |
| 3 | Esterno chiuso, display verticale | **10:16** | Almeno uno, in verticale |
| — | Telefono standard (già esistenti) | 9:16 | 2 obbligatori, 1080×1920 |
| — | Facoltativo: telefono orizzontale | 16:9 | — |
| — | Facoltativo: pieghevole orizzontale | 16:10 | — |

Gli screenshot da emulatore pieghevole sono accettati da Google come
conformi.

### 3. Android 17 (API 37) — agosto 2027

Da agosto 2027 gli aggiornamenti dovranno puntare ad API 37. Servirà un
aggiornamento di Capacitor e delle dipendenze: lavoro separato, da fare
quando Capacitor supporterà API 37 in modo stabile.
