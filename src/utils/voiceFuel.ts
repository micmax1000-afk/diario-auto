import type { Vehicle } from "../types";
import { currencyScale } from "./settings";

/** Cosa si capisce da una frase come "20 euro sulla Golf a 1,90 al litro, 92.900 km, pieno". */
export interface VoiceFuel {
  /** Ricarica se si parla di kWh, colonnina o "ricarica"; rifornimento se di litri o "pieno". */
  kind?: "fuel" | "charge";
  vehicleId?: string;
  kWh?: number;
  atHome?: boolean;
  totalCost?: number;
  pricePerUnit?: number;
  liters?: number;
  km?: number;
  fullTank?: boolean;
  /** Prezzo corretto da un intero senza virgola ("185" → 1,85): va segnalato come incerto. */
  uncertainPriceSaid?: string;
}

const NUM = String.raw`\d+(?:[.,]\d+)?`;
const toNum = (s: string) => Number(s.replace(",", "."));

const UNITS: Record<string, number> = {
  zero: 0, uno: 1, due: 2, tre: 3, "tré": 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9,
  dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16,
  diciassette: 17, diciotto: 18, diciannove: 19,
};
const TENS: [string, number][] = [
  ["vent", 20], ["trent", 30], ["quarant", 40], ["cinquant", 50], ["sessant", 60], ["settant", 70], ["ottant", 80], ["novant", 90],
];

/** Numero italiano scritto in lettere ("trentacinque", "duecentoventi", "novantaduemila"), o null. */
export function italianNumber(w: string): number | null {
  if (!w) return null;
  if (w in UNITS) return UNITS[w];
  if (w.startsWith("mille")) {
    const rest = w.slice(5);
    const r = rest ? italianNumber(rest) : 0;
    return r === null ? null : 1000 + r;
  }
  const mila = w.indexOf("mila");
  if (mila > 0) {
    const left = italianNumber(w.slice(0, mila));
    const rest = w.slice(mila + 4);
    const right = rest ? italianNumber(rest) : 0;
    return left === null || right === null ? null : left * 1000 + right;
  }
  const cento = w.indexOf("cento");
  if (cento >= 0) {
    const left = cento === 0 ? 1 : italianNumber(w.slice(0, cento));
    const rest = w.slice(cento + 5);
    const right = rest ? italianNumber(rest) : 0;
    return left === null || right === null || left > 9 ? null : left * 100 + right;
  }
  for (const [stem, n] of TENS) {
    if (!w.startsWith(stem)) continue;
    const rest = w.slice(stem.length);
    if (rest === "i" || rest === "a") return n; // venti, trenta
    const unit = rest.replace(/^[ia]/, ""); // ventidue, trentatré, ventuno, trentotto
    if (unit in UNITS && UNITS[unit] > 0 && UNITS[unit] < 10) return n + UNITS[unit];
  }
  return null;
}

/** Sostituisce i numeri detti a parole con le cifre: "venti euro a uno virgola ottantanove" → "20 euro a 1,89". */
function wordsToDigits(s: string): string {
  const out = s.split(" ").map((w) => {
    const n = italianNumber(w);
    return n === null ? w : String(n);
  });
  return out.join(" ").replace(/(\d+) virgola (\d+)/g, "$1,$2");
}

const PRICE_MAX_EUR = 4.5; // €/l, €/kg, €/kWh: sopra è un importo (scalato per valuta)

/** Quanti dati utili contiene un'interpretazione: serve a scegliere la migliore tra quelle proposte dal telefono. */
export function voiceScore(v: VoiceFuel): number {
  return [v.totalCost, v.pricePerUnit, v.liters ?? v.kWh, v.km, v.vehicleId].filter((x) => x !== undefined).length;
}

/**
 * Quanto è plausibile un'interpretazione, oltre al conteggio dei campi:
 * prezzo in fascia reale, km coerenti con quelli attuali, importo coerente
 * con litri × prezzo. Serve a scegliere tra le trascrizioni del telefono,
 * che spesso scrivono male proprio i numeri ("185" per 1,85, km spezzati).
 */
export function voicePlausibility(v: VoiceFuel, currentKm = 0, currency = "EUR"): number {
  const scale = currencyScale(currency);
  let score = voiceScore(v) * 10;
  if (v.pricePerUnit !== undefined) {
    if (v.pricePerUnit >= 0.5 * scale && v.pricePerUnit <= 3.5 * scale) score += 4;
    else if (v.pricePerUnit > 0 && v.pricePerUnit <= PRICE_MAX_EUR * scale) score += 1;
    else score -= 6;
    if (v.uncertainPriceSaid) score -= 1;
  }
  if (v.km !== undefined && currentKm > 0) {
    const diff = v.km - currentKm;
    if (diff >= 0 && diff <= 2500) score += 5;
    else if (diff > 2500) score -= 2;
    else if (String(Math.round(v.km)).length < String(Math.round(currentKm)).length) score += 1;
    else score -= 5;
  }
  if (v.totalCost !== undefined) score += v.totalCost >= scale && v.totalCost <= 400 * scale ? 2 : -4;
  const qty = v.liters ?? v.kWh;
  if (qty !== undefined) score += qty > 0 && qty <= 150 ? 2 : -4;
  if (v.totalCost && qty && v.pricePerUnit) {
    const expected = qty * v.pricePerUnit;
    if (Math.abs(expected - v.totalCost) <= Math.max(1, v.totalCost * 0.15)) score += 3;
  }
  return score;
}

/** Prepara la frase: minuscole, € e kWh scritti in un solo modo, numeri a parole in cifre. */
function normalize(text: string, scale = 1): string {
  let s = ` ${text.toLowerCase()} `
    .replace(/€/g, " euro ")
    .replace(/\b(?:kilowatt|chilowatt)\s*(?:ora|ore)?\b|\bkw\s*h\b|\bkwh\b/g, " kwh ")
    .replace(/[,;](?=\s)/g, " ")
    .replace(/\s+/g, " ");
  // "un euro e 89", "un virgola 85": qui "un" è il numero 1
  s = s.replace(/\bun(?=\s+(?:euro|e|virgola)\b)/g, "uno");
  s = wordsToDigits(s);
  return (
    s
      // "92 mila 900", "92mila 900", "92 mila e 900", "92mila" → 92900 / 92000
      .replace(/\b(\d{1,3})\s*mila(?:\s+(?:e\s+)?(\d{1,3}))?\b/g, (_m, a: string, b?: string) => String(Number(a) * 1000 + Number(b ?? 0)))
      // km detti a parole spezzati: "settantamila e cento" → "70000 e 100",
      // "settantamila settecentocinquanta" → "70000 750": ricuciti in un numero solo
      .replace(/\b(\d{2,3})000\s+(?:e\s+)?(\d{1,3})\b/g, (_m, a: string, b: string) => String(Number(a) * 1000 + Number(b)))
      // Forme con "centesimi" PRIMA delle altre: se "a 185" o "1 euro 85"
      // convertissero per prime, la regola centesimi ri-convertirebbe le
      // cifre dopo la virgola ("185 centesimi" → "1,85 centesimi" → "1,0,85").
      // "20 euro e 50 (centesimi)" → 20,50 euro
      .replace(/\b(\d{2,3})\s*euro\s*e\s*(\d{1,2})(?:\s*centesimi)?\b(?!\s*(?:km|litri|kwh))/g, scale < 10 ? "$1,$2 euro" : "$1 euro")
      // "20 euro 50 centesimi" / "1 euro 85 centesimi" → 20,50 / 1,85
      .replace(/\b(\d{1,3})\s*euro\s+(\d{2})\s*centesimi\b/g, "$1,$2 euro")
      // prezzo in centesimi: "85 centesimi" → 0,85 · "185 centesimi" → 1,85
      // (mai le cifre dopo una virgola: "1,85 centesimi" è già un prezzo)
      .replace(/(?<![\d.,])(\d{2,3})\s*centesimi\b/g, (_m, a: string) => (Number(a) / 100).toFixed(2).replace(".", ","))
      // "1 euro 85" (senza "e") → 1,85
      .replace(/\b(\d)\s*euro\s+(\d{2})\b(?!\s*(?:km|litri|kwh|centesimi))/g, "$1,$2 euro")
      // prezzo intero senza virgola in contesto prezzo: "a 185", "185 al litro" → 1,85
      // (segnalato come incerto da parseVoiceFuel; "185 centesimi" è già stato
      // convertito sopra e non deve passare di qui)
      .replace(/\ba\s+(\d{3})\b(?!\s*(?:km|chilometri|litri|kwh|euro|centesimi))/g, (_m, a: string) =>
        scale < 10 && Number(a) >= 50 && Number(a) <= 350 ? `a ${(Number(a) / 100).toFixed(2).replace(".", ",")}` : `a ${a}`,
      )
      .replace(/\b(\d{3})\s*(?:euro\s*)?(al\s+litro|\/\s*l\b)/g, (_m, a: string, unit: string) =>
        Number(a) >= 50 && Number(a) <= 350 ? `${(Number(a) / 100).toFixed(2).replace(".", ",")} ${unit}` : `${a} ${unit}`,
      )
      // "1 euro e 90" / "1 e 90" → 1,90 (prezzo detto a voce)
      .replace(/\b(\d)\s*(?:euro\s*)?e\s*(\d{2,3})\b/g, "$1,$2")
      .replace(/\s+/g, " ")
  );
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Interpreta la frase detta (in italiano) senza servizi esterni.
 * Prima trova tutti i numeri, poi decide cos'è ognuno guardando le parole vicine
 * (euro, litri, kWh, km, "al litro", "prezzo"...) e il valore.
 */
export function parseVoiceFuel(text: string, vehicles: Pick<Vehicle, "id" | "name" | "plate">[], currency = "EUR"): VoiceFuel {
  const PRICE_MAX = PRICE_MAX_EUR * currencyScale(currency);
  // Prezzo dettato come intero senza virgola ("185 al litro", "a 185"):
  // normalize lo corregge in 1,85, ma resta incerto e va segnalato.
  const raw = ` ${text.toLowerCase()} `;
  const uncertain =
    raw.match(/\b(\d{3})\s*(?:euro\s*)?(?:al\s+litro|\/\s*l\b)/) ??
    raw.match(/\ba\s+(\d{3})\b(?!\s*(?:km|chilometri|litri|kwh|euro|centesimi))/);
  const full = normalize(text, currencyScale(currency));
  let s = full;
  const out: VoiceFuel = {};
  const cut = (m: RegExpMatchArray) => {
    s = s.replace(m[0], " ");
  };

  // km: "92.900 km", "92 900 km", "km 92.900", "contachilometri 92900"
  const km =
    s.match(/(\d{1,3}(?:[.\s]\d{3})+|\d{2,7})\s*(?:km|chilometri|kilometri)\b/) ??
    s.match(/\b(?:km|chilometri|kilometri|contachilometri|contakm)\s*(?:a\s*|di\s*)?(\d{1,3}(?:[.\s]\d{3})+|\d{2,7})\b(?![.,]\d)/);
  if (km) {
    out.km = Number(km[1].replace(/[.\s]/g, ""));
    cut(km);
  }

  // prezzo dichiarato: "1,89 (euro) al litro", "0,25 al kwh", "1,89 €/l", "prezzo (di) 1,89"
  const priceUnit = s.match(new RegExp(`(${NUM})\\s*(?:euro\\s*)?(?:al\\s*(?:litro|lt|kg|chilo|kilo|kwh)\\b|/\\s*(?:l|litro|kg|kwh)\\b|per\\s*litro)`));
  const priceWord = s.match(new RegExp(`\\bprezzo\\s*(?:di\\s*|a\\s*)?(?:euro\\s*)?(${NUM})`));
  const priceDecl = priceUnit ?? priceWord;
  if (priceDecl && toNum(priceDecl[1]) > 0 && toNum(priceDecl[1]) <= PRICE_MAX) {
    out.pricePerUnit = toNum(priceDecl[1]);
    if (priceUnit && /kwh/.test(priceUnit[0])) out.kind = "charge";
    if (priceUnit && /litro|lt\b|\/\s*l\b|kg|chilo|kilo/.test(priceUnit[0])) out.kind = "fuel";
    cut(priceDecl);
  }

  // quantità: "40 litri", "40 l", "30 kwh"
  const kwh = s.match(new RegExp(`(${NUM})\\s*kwh\\b`));
  if (kwh) {
    out.kWh = toNum(kwh[1]);
    out.kind = "charge";
    cut(kwh);
  }
  const liters = s.match(new RegExp(`(${NUM})\\s*(?:litri|litro|lt|l)\\b`));
  if (liters) {
    out.liters = toNum(liters[1]);
    out.kind ??= "fuel";
    cut(liters);
  }
  // metano: "12 kg", "12 chili" — la quantità va in kg, mai persa o in litri
  const kilos = s.match(new RegExp(`(${NUM})\\s*(?:kg|chili|chilo|kili|kilo)\\b`));
  if (kilos && out.liters === undefined) {
    out.liters = toNum(kilos[1]);
    out.kind = "fuel";
    cut(kilos);
  }

  // i numeri rimasti: importo o prezzo, secondo il valore e le parole vicine
  const nums = [...s.matchAll(new RegExp(`(?:\\b(euro)\\s*|\\b(a)\\s+)?(${NUM})(\\s*euro)?`, "g"))].map((m) => ({
    value: toNum(m[3]),
    euro: !!m[1] || !!m[4],
    afterA: !!m[2],
    decimal: /[.,]\d/.test(m[3]),
  }));
  if (out.pricePerUnit === undefined) {
    // un prezzo ha i decimali ed è piccolo; "a 1,89" o "1,89 €" lo rendono certo
    const cand = nums.filter((n) => n.value > 0 && n.value <= PRICE_MAX && (n.decimal || n.afterA));
    const pick = cand.find((n) => n.afterA) ?? cand.find((n) => n.decimal);
    if (pick) {
      out.pricePerUnit = pick.value;
      nums.splice(nums.indexOf(pick), 1);
    }
  }
  // importo: il più grande tra i numeri con "euro", altrimenti il più grande rimasto
  const amounts = nums.filter((n) => n.value > 0 && (n.euro || n.value > PRICE_MAX));
  const amount = (amounts.filter((n) => n.euro).length ? amounts.filter((n) => n.euro) : amounts).sort((a, b) => b.value - a.value)[0];
  if (amount) out.totalCost = amount.value;

  if (/\b(?:a|da|in)\s+casa\b|wallbox|garage/.test(full)) out.atHome = true;
  else if (/colonnin|supercharger|fuori casa/.test(full)) out.atHome = false;
  if (out.atHome !== undefined || /\bricaric/.test(full)) out.kind = "charge";

  if (/\bnon\s+(?:il\s+)?pieno\b|\bparziale\b/.test(full)) out.fullTank = false;
  else if (/\bpieno\b/.test(full)) out.fullTank = true;
  if (out.kind === undefined && (out.fullTank !== undefined || /\brifornimento\b|\bbenzina\b|\bdiesel\b|\bgasolio\b|\bgpl\b|\bmetano\b/.test(full))) out.kind = "fuel";

  if (uncertain && out.pricePerUnit !== undefined && Math.abs(out.pricePerUnit - Number(uncertain[1]) / 100) < 0.001) {
    out.uncertainPriceSaid = uncertain[1];
  }

  // completa la terza grandezza se ne mancano solo una
  const qty = out.kWh ?? out.liters;
  if (out.totalCost === undefined && qty && out.pricePerUnit) out.totalCost = round(qty * out.pricePerUnit, currencyScale(currency) >= 50 ? 0 : 2);
  if (out.pricePerUnit === undefined && qty && out.totalCost) out.pricePerUnit = round(out.totalCost / qty, 3);

  // veicolo: la targa o una parola del nome (es. "golf" in "Volkswagen Golf")
  let best = 0;
  for (const v of vehicles) {
    const plate = v.plate?.toLowerCase().replace(/\s/g, "");
    let score = plate && full.replace(/\s/g, "").includes(plate) ? 10 : 0;
    for (const w of v.name.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (w.length >= 3 && new RegExp(`\\b${w}\\b`, "u").test(full)) score += w.length;
    }
    if (score > best) {
      best = score;
      out.vehicleId = v.id;
    }
  }
  return out;
}

export type VoiceKmCheck =
  | { status: "ok" }
  | { status: "lower" } // più bassi dei km attuali: non usabili
  | { status: "suffix"; suggestion: number } // detti solo gli ultimi numeri: "900" con 92.850 attuali → 92.900
  | { status: "jump"; distance: number }; // molto più alti del solito: possibile errore

/** Controlla i km detti a voce rispetto a quelli attuali del veicolo. */
export function checkVoiceKm(km: number, currentKm: number): VoiceKmCheck {
  if (km >= currentKm) {
    const distance = km - currentKm;
    return currentKm > 0 && distance > 2500 ? { status: "jump", distance } : { status: "ok" };
  }
  const digits = String(Math.round(km)).length;
  if (digits < String(Math.round(currentKm)).length) {
    // il primo valore sopra i km attuali che finisce con le cifre dette
    const base = 10 ** digits;
    let suggestion = Math.floor(currentKm / base) * base + km;
    if (suggestion < currentKm) suggestion += base;
    if (suggestion - currentKm <= 2500) return { status: "suffix", suggestion };
  }
  return { status: "lower" };
}
