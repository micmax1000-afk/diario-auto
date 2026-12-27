import { useTranslation } from "react-i18next";
import { isRtlLanguage } from "../i18n";
import { PRIVACY_URL, TERMS_URL } from "../utils/links";
import QuickEntryHeader from "./QuickEntryHeader";

interface Props {
  onBack: () => void;
}

/**
 * Avvertenze importanti: schermata di sola lettura, raggiungibile da
 * Impostazioni. Non blocca piu' il primo avvio: l'app si apre subito e
 * chi vuole puo' leggerle quando vuole. La nota breve di sicurezza resta
 * anche nella schermata OBD2 live (obdNotice.safetyWarning).
 */
export default function DisclaimerScreen({ onBack }: Props) {
  const { t, i18n } = useTranslation();
  const points = t("disclaimer.points", { returnObjects: true }) as unknown as string[];
  const rtl = isRtlLanguage(i18n.language.split("-")[0]);

  return (
    <div className="disclaimer" dir={rtl ? "rtl" : "ltr"}>
      <QuickEntryHeader title={t("disclaimer.title")} onBack={onBack} tone="blue" />
      <div className="disclaimer__body">
        <ol className="disclaimer__list">
          {Array.isArray(points) && points.map((p, i) => <li key={i}>{p}</li>)}
        </ol>
        <p className="disclaimer__docs">
          {t("disclaimer.readAlso")}{" "}
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">{t("settingsScreen.terms")}</a>
          {" · "}
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">{t("settingsScreen.privacy")}</a>
        </p>
      </div>
    </div>
  );
}
