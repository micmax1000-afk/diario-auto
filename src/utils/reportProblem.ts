// "Segnala un problema": costruisce un rapporto leggibile con solo i dati
// tecnici utili a capire il guasto (versione, piattaforma, lingua, tema).
// Nessun dato personale, nessun veicolo, nessuna chiave: l'utente vede
// l'anteprima e decide lui se condividerla (email, messaggi...).

export interface ReportContext {
  appVersion: string;
  platform: string;
  language: string;
  theme: string;
  textSize: string;
}

export interface ReportLabels {
  title: string;
  description: string;
  version: string;
  platform: string;
  language: string;
  theme: string;
  textSize: string;
}

/** Rapporto in testo semplice, pronto da condividere. Descrizione vuota = solo dati tecnici. */
export function buildProblemReport(description: string, ctx: ReportContext, labels: ReportLabels): string {
  const lines = [labels.title, ""];
  const desc = description.trim();
  if (desc) lines.push(`${labels.description}:`, desc, "");
  lines.push(
    `${labels.version}: ${ctx.appVersion || "-"}`,
    `${labels.platform}: ${ctx.platform}`,
    `${labels.language}: ${ctx.language}`,
    `${labels.theme}: ${ctx.theme}`,
    `${labels.textSize}: ${ctx.textSize}`,
  );
  return lines.join("\n");
}
