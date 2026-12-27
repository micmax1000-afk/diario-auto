import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

/** Link diretto alla scheda Play dell'app (mai la pagina sviluppatore). */
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.micmax.diarioauto";

/**
 * Condividi l'app: foglio di condivisione nativo su Android, Web Share
 * dove disponibile, altrimenti copia il link negli appunti.
 * Non lancia mai errori verso l'interfaccia.
 */
export async function shareApp(text: string): Promise<"shared" | "copied" | "cancelled"> {
  const payload = { title: "Diario Auto", text, url: PLAY_STORE_URL };
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ ...payload, dialogTitle: text });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share(payload);
      return "shared";
    }
    await navigator.clipboard.writeText(`${text} ${PLAY_STORE_URL}`);
    return "copied";
  } catch {
    return "cancelled";
  }
}
