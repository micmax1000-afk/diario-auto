/**
 * Testo sicuro per Helvetica standard dei PDF: alfabeto latino + €.
 * I simboli valuta non latini diventano il codice ISO (₽ -> RUB, ₹ -> INR),
 * mai "?": l'importo resta leggibile in ogni valuta.
 */
const SYMBOL_TO_ISO: Record<string, string> = {
  "₽": "RUB ", "₹": "INR ", "₺": "TRY ", "₩": "KRW ", "₫": "VND ", "₱": "PHP ",
  "฿": "THB ", "₴": "UAH ", "₸": "KZT ", "₼": "AZN ", "₾": "GEL ", "֏": "AMD ",
  "zł": "PLN ", "Kč": "CZK ", "lei": "RON ", "Ft": "HUF ", "Rp": "IDR ",
  "R$": "BRL ", "د.إ": "AED ", "ر.س": "SAR ", "¥": "JPY/CNY ",
};

export function pdfSafeText(s: string): string {
  let out = s.replace(/→/g, "-");
  for (const [symbol, iso] of Object.entries(SYMBOL_TO_ISO)) {
    out = out.split(symbol).join(iso);
  }
  return out.replace(/[^\x20-\x7E\xA0-\xFF€·—–‘’“”]/g, "?");
}
