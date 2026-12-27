import { Capacitor, registerPlugin } from "@capacitor/core";
import { getMeta, setMeta } from "./db";
import { PLAY_STORE_URL } from "./shareApp";

interface InAppReviewPlugin {
  requestReview(): Promise<void>;
}

const InAppReview = registerPlugin<InAppReviewPlugin>("InAppReview");

const ASKED_KEY = "review:asked";
/** Dopo quanti rifornimenti salvati chiedere la recensione (una volta sola). */
export const REVIEW_AFTER_FUEL_ENTRIES = 3;

export function shouldAskReview(fuelEntryCount: number, alreadyAsked: boolean): boolean {
  return !alreadyAsked && fuelEntryCount >= REVIEW_AFTER_FUEL_ENTRIES;
}

/**
 * Chiede la recensione Play dopo il terzo rifornimento, una volta sola e
 * mai in modo bloccante: Google decide se mostrare la finestra.
 * Su web non fa nulla (resta il link "Valuta l'app" in Utilità).
 */
export async function maybeRequestReview(fuelEntryCount: number): Promise<void> {
  try {
    const asked = (await getMeta(ASKED_KEY)) === "true";
    if (!shouldAskReview(fuelEntryCount, asked)) return;
    // Segnato prima di chiedere: anche se la finestra non compare, non si ripete.
    await setMeta(ASKED_KEY, "true");
    if (!Capacitor.isNativePlatform()) return;
    await InAppReview.requestReview();
  } catch {
    /* la recensione non deve mai disturbare l'uso dell'app */
  }
}

/** Link diretto per valutare l'app su Play (fallback manuale). */
export const PLAY_REVIEW_URL = `${PLAY_STORE_URL}&showAllReviews=true`;
