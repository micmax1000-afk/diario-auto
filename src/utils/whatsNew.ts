// "Cosa c'è di nuovo" dopo un aggiornamento: mostrato una volta sola a chi
// usava già l'app, mai a chi la installa da zero (per lui è tutto nuovo).

/** Versione per cui esiste una scheda novità. Aggiornare a ogni rilascio con novità visibili. */
export const WHATS_NEW_VERSION = "1.0.114";
export const WHATS_NEW_META_KEY = "whatsnew:seen-version";

export function shouldShowWhatsNew(opts: {
  hasAnyData: boolean;
  seenVersion: string | null;
  currentVersion?: string;
}): boolean {
  const current = opts.currentVersion ?? WHATS_NEW_VERSION;
  if (!opts.hasAnyData) return false; // nuovo utente: niente scheda
  return opts.seenVersion !== current;
}
