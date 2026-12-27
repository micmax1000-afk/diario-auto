import { useMemo, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useTranslation } from "react-i18next";
import { buildProblemReport } from "../utils/reportProblem";
import { getStoredTextSize, getStoredThemeMode } from "../utils/theme";

/**
 * "Segnala un problema" in Impostazioni: descrizione libera + anteprima del
 * rapporto (solo versione/piattaforma/lingua/tema). Niente invio automatico:
 * l'utente condivide o copia e sceglie lui a chi mandarlo.
 */
export default function ReportProblemPanel({ appVersion }: { appVersion: string }) {
  const { t, i18n } = useTranslation();
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const report = useMemo(
    () =>
      buildProblemReport(
        description,
        {
          appVersion,
          platform: Capacitor.getPlatform(),
          language: i18n.language,
          theme: getStoredThemeMode(),
          textSize: getStoredTextSize(),
        },
        {
          title: t("reportProblem.reportTitle"),
          description: t("reportProblem.descriptionLabel"),
          version: t("reportProblem.versionLabel"),
          platform: t("reportProblem.platformLabel"),
          language: t("reportProblem.languageLabel"),
          theme: t("reportProblem.themeLabel"),
          textSize: t("reportProblem.textSizeLabel"),
        },
      ),
    [description, appVersion, i18n.language, t],
  );

  async function share() {
    setFeedback(null);
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: t("reportProblem.reportTitle"), text: report });
      } else if (navigator.share) {
        await navigator.share({ title: t("reportProblem.reportTitle"), text: report });
      } else {
        await navigator.clipboard.writeText(report);
        setFeedback(t("reportProblem.copied"));
      }
    } catch {
      // condivisione annullata dall'utente: nessun errore da mostrare
    }
  }

  async function copy() {
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(report);
      setFeedback(t("reportProblem.copied"));
    } catch {
      setFeedback(t("reportProblem.copyFailed"));
    }
  }

  return (
    <div className="settings-row__panel settings-row__panel--stacked">
      <p className="settings-row__hint">{t("reportProblem.hint")}</p>
      <label className="report-problem__label" htmlFor="report-problem-text">
        {t("reportProblem.descriptionLabel")}
      </label>
      <textarea
        id="report-problem-text"
        className="report-problem__text"
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={t("reportProblem.placeholder")}
      />
      <span className="report-problem__label">{t("reportProblem.previewLabel")}</span>
      <pre className="report-problem__preview">{report}</pre>
      <div className="settings-chip-row">
        <button type="button" className="btn btn--primary btn--small" onClick={() => void share()}>
          {t("reportProblem.share")}
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => void copy()}>
          {t("reportProblem.copy")}
        </button>
      </div>
      {feedback && (
        <p className="settings-row__hint" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}
