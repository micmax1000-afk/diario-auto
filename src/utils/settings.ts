import { getMeta, setMeta } from "./db";

// ---------- Valuta ----------
// Solo il simbolo/formato cambia: i numeri salvati restano invariati.
// Cambiare valuta NON converte gli importi storici (sarebbe fuorviante senza
// un tasso di cambio storico reale) — è un'etichetta di visualizzazione,
// non una conversione.

export interface CurrencyOption {
  code: string;
  symbol: string;
  labelKey: string; // chiave i18n per il nome esteso nel selettore
}

export const CURRENCIES: CurrencyOption[] = [
  { code: "EUR", symbol: "€", labelKey: "currency.EUR" },
  { code: "USD", symbol: "$", labelKey: "currency.USD" },
  { code: "GBP", symbol: "£", labelKey: "currency.GBP" },
  { code: "CHF", symbol: "CHF", labelKey: "currency.CHF" },
  { code: "PLN", symbol: "zł", labelKey: "currency.PLN" },
  { code: "RON", symbol: "lei", labelKey: "currency.RON" },
  { code: "CZK", symbol: "Kč", labelKey: "currency.CZK" },
  { code: "HUF", symbol: "Ft", labelKey: "currency.HUF" },
  { code: "SEK", symbol: "kr", labelKey: "currency.SEK" },
  { code: "NOK", symbol: "kr", labelKey: "currency.NOK" },
  { code: "DKK", symbol: "kr", labelKey: "currency.DKK" },
  { code: "TRY", symbol: "₺", labelKey: "currency.TRY" },
  { code: "JPY", symbol: "¥", labelKey: "currency.JPY" },
  { code: "CNY", symbol: "¥", labelKey: "currency.CNY" },
  { code: "KRW", symbol: "₩", labelKey: "currency.KRW" },
  { code: "RUB", symbol: "₽", labelKey: "currency.RUB" },
  { code: "INR", symbol: "₹", labelKey: "currency.INR" },
  { code: "IDR", symbol: "Rp", labelKey: "currency.IDR" },
  { code: "THB", symbol: "฿", labelKey: "currency.THB" },
  { code: "VND", symbol: "₫", labelKey: "currency.VND" },
  { code: "PHP", symbol: "₱", labelKey: "currency.PHP" },
  { code: "BRL", symbol: "R$", labelKey: "currency.BRL" },
  { code: "MXN", symbol: "$", labelKey: "currency.MXN" },
  { code: "ARS", symbol: "$", labelKey: "currency.ARS" },
  { code: "CAD", symbol: "$", labelKey: "currency.CAD" },
  { code: "AUD", symbol: "$", labelKey: "currency.AUD" },
  { code: "AED", symbol: "د.إ", labelKey: "currency.AED" },
  { code: "SAR", symbol: "ر.س", labelKey: "currency.SAR" },
];

const DEFAULT_CURRENCY = "EUR";
const CURRENCY_META_KEY = "settings:currency";

// Mappa regione (parte finale del locale del dispositivo, es. "PL" da "pl-PL")
// -> valuta più probabile. Usata solo come stima ragionevole alla primissima
// apertura, quando l'utente non ha ancora scelto nulla — resta comunque
// modificabile a mano in qualunque momento dalle Impostazioni.
const REGION_TO_CURRENCY: Record<string, string> = {
  IT: "EUR", ES: "EUR", PT: "EUR", DE: "EUR", FR: "EUR", NL: "EUR", AT: "EUR", IE: "EUR", GR: "EUR",
  BE: "EUR", LU: "EUR", FI: "EUR", SK: "EUR", SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR", MT: "EUR", CY: "EUR", HR: "EUR",
  SM: "EUR", VA: "EUR", MC: "EUR", AD: "EUR", ME: "EUR", XK: "EUR", LI: "CHF",
  PL: "PLN", RO: "RON", CZ: "CZK", HU: "HUF", SE: "SEK", NO: "NOK", DK: "DKK", TR: "TRY",
  GB: "GBP", CH: "CHF",
  RU: "RUB", IN: "INR", ID: "IDR", BR: "BRL", TH: "THB", VN: "VND", PH: "PHP",
  MX: "MXN", AR: "ARS", CA: "CAD", AU: "AUD",
  CN: "CNY", KR: "KRW",
  AE: "AED", SA: "SAR", JP: "JPY", US: "USD",
};

/** Regione del dispositivo (es. "PL" da "pl-PL"), o null se non indicata. */
function deviceRegion(locale?: string): string | null {
  try {
    const tag = locale ?? navigator.language ?? "";
    // "zh-Hant-TW" → "TW": la regione è la parte di due lettere o tre cifre.
    const region = tag.split("-").slice(1).find((part) => /^([A-Za-z]{2}|\d{3})$/.test(part));
    return region ? region.toUpperCase() : null;
  } catch {
    // navigator non disponibile (es. rendering lato server)
    return null;
  }
}

/**
 * Il telefono sembra usato in Italia: regione del dispositivo IT (anche "en-IT")
 * oppure app in italiano senza un'altra regione. Serve per le funzioni che usano
 * dati solo italiani, come i prezzi dei distributori del Ministero.
 */
export function isLikelyItaly(appLanguage: string): boolean {
  const tags = typeof navigator !== "undefined" ? [...(navigator.languages ?? []), navigator.language] : [];
  const regions = tags.map((tag) => deviceRegion(tag)).filter(Boolean);
  if (regions.includes("IT")) return true;
  return appLanguage.startsWith("it") && regions.every((r) => r === "IT" || r === "SM" || r === "VA" || r === "CH");
}

/** Coordinate dentro l'Italia (rettangolo largo: comprende San Marino e il Vaticano). */
export function isInItaly(lat: number, lng: number): boolean {
  return lat > 35.2 && lat < 47.2 && lng > 6.5 && lng < 18.6;
}

export function guessCurrencyFromDeviceLocale(locale?: string): string {
  const region = deviceRegion(locale);
  return (region && REGION_TO_CURRENCY[region]) || DEFAULT_CURRENCY;
}

export function getCurrencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? "€";
}

/**
 * Ordine di grandezza di 1 euro in ciascuna valuta (valori indicativi, NON
 * tassi di cambio): serve solo a scalare soglie di plausibilità dei prezzi
 * (es. benzina ~1,8 EUR/l ma ~290 JPY/l), mai a convertire importi.
 */
const CURRENCY_SCALE: Record<string, number> = {
  EUR: 1, USD: 1.1, GBP: 0.85, CHF: 0.95, PLN: 4.3, RON: 5, CZK: 25, HUF: 400,
  SEK: 11, NOK: 11.5, DKK: 7.5, TRY: 38, JPY: 165, CNY: 8, KRW: 1500, RUB: 100,
  INR: 92, IDR: 17500, THB: 38, VND: 27000, PHP: 63, BRL: 6.2, MXN: 20, ARS: 1100,
  CAD: 1.5, AUD: 1.65, AED: 4, SAR: 4.1,
};
export function currencyScale(code: string): number {
  return CURRENCY_SCALE[code] ?? 1;
}

/** Decimali reali della valuta (JPY/KRW/VND/HUF/IDR: zero). */
export function currencyFractionDigits(code: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** Formatta un importo con il simbolo scelto, es. "€ 42.50" oppure "$ 42.50". */
export function formatCurrency(value: number, code: string, decimals = 2, locale = "it-IT"): string {
  const symbol = getCurrencySymbol(code);
  // Valute senza decimali (JPY, KRW, VND...): importi interi; per i prezzi
  // unitari (decimals=3) resta al massimo 1 decimale, mai "¥ 180,123".
  const digits = currencyFractionDigits(code);
  const effective = digits === 0 ? (decimals >= 3 ? 1 : 0) : decimals;
  return `${symbol} ${value.toLocaleString(locale, { minimumFractionDigits: effective, maximumFractionDigits: effective })}`;
}

export async function loadCurrencyPreference(): Promise<string> {
  const stored = await getMeta(CURRENCY_META_KEY);
  return stored ?? guessCurrencyFromDeviceLocale();
}

export async function saveCurrencyPreference(code: string): Promise<void> {
  await setMeta(CURRENCY_META_KEY, code);
}

// ---------- Unità di distanza ----------
// I dati restano SEMPRE salvati in km (nessuna ambiguità nello storico o
// nei calcoli). La scelta "miglia" converte solo ciò che viene mostrato,
// non cambia ancora i campi di inserimento dei form, che restano in km.

export type DistanceUnit = "km" | "mi";

const DISTANCE_UNIT_META_KEY = "settings:distanceUnit";
const KM_TO_MILES = 0.621371;

export function kmToDisplayDistance(km: number, unit: DistanceUnit): number {
  return unit === "mi" ? km * KM_TO_MILES : km;
}

/** Formatta una distanza in km convertendola nell'unità scelta, con etichetta. es. "128 mi" o "206 km". */
export function formatDistance(km: number, unit: DistanceUnit, locale: string): string {
  const converted = kmToDisplayDistance(km, unit);
  return `${converted.toLocaleString(locale, { maximumFractionDigits: 0 })} ${unit}`;
}

/**
 * Le miglia sono disattivate finché i form non accettano l'inserimento in miglia
 * e i consumi in mpg: con la sola conversione a video l'app risultava incoerente
 * (intestazione in miglia, campi in km). Chi le aveva scelte torna ai km.
 */
export const MILES_ENABLED = false;

export async function loadDistanceUnitPreference(): Promise<DistanceUnit> {
  if (!MILES_ENABLED) return "km";
  const stored = await getMeta(DISTANCE_UNIT_META_KEY);
  return stored === "mi" ? "mi" : "km";
}

export async function saveDistanceUnitPreference(unit: DistanceUnit): Promise<void> {
  await setMeta(DISTANCE_UNIT_META_KEY, unit);
}

// ---------- Unità di temperatura (dati OBD) ----------
// I dati OBD sono sempre letti e salvati in Celsius (è l'unità nativa dei PID
// standard) — questa impostazione converte solo ciò che viene mostrato
// nell'interfaccia, stesso principio delle distanze.

export type TemperatureUnit = "C" | "F";

const TEMPERATURE_UNIT_META_KEY = "settings:temperatureUnit";

export function celsiusToDisplayTemp(celsius: number, unit: TemperatureUnit): number {
  return unit === "F" ? celsius * 1.8 + 32 : celsius;
}

/** Converte dal valore mostrato (nell'unità scelta dall'utente) di nuovo in Celsius, per confronti/soglie interne. */
export function displayTempToCelsius(value: number, unit: TemperatureUnit): number {
  return unit === "F" ? (value - 32) / 1.8 : value;
}

export function formatTemp(celsius: number, unit: TemperatureUnit): string {
  return `${Math.round(celsiusToDisplayTemp(celsius, unit))}°${unit}`;
}

// Paesi che usano ancora i gradi Fahrenheit.
const FAHRENHEIT_REGIONS = new Set(["US", "LR", "BS", "BZ", "KY", "PW", "FM", "MH"]);

export function guessTemperatureUnitFromDeviceLocale(locale?: string): TemperatureUnit {
  const region = deviceRegion(locale);
  return region && FAHRENHEIT_REGIONS.has(region) ? "F" : "C";
}

export async function loadTemperatureUnitPreference(): Promise<TemperatureUnit> {
  const stored = await getMeta(TEMPERATURE_UNIT_META_KEY);
  if (stored === "F" || stored === "C") return stored;
  return guessTemperatureUnitFromDeviceLocale();
}

export async function saveTemperatureUnitPreference(unit: TemperatureUnit): Promise<void> {
  await setMeta(TEMPERATURE_UNIT_META_KEY, unit);
}
