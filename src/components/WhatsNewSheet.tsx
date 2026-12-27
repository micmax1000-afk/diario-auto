import { useTranslation } from "react-i18next";
import { WHATS_NEW_VERSION } from "../utils/whatsNew";

/** Scheda "Cosa c'è di nuovo": una volta sola dopo l'aggiornamento, chiudibile. */
export default function WhatsNewSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const items = t("whatsNew.items", { returnObjects: true }) as unknown as string[];
  return (
    <>
      <div className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
        <span className="sheet__grab" aria-hidden="true" />
        <h2 id="whats-new-title" className="sheet__title">
          {t("whatsNew.title", { version: WHATS_NEW_VERSION })}
        </h2>
        <ul className="whats-new__list">
          {(Array.isArray(items) ? items : []).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <button type="button" className="btn btn--primary whats-new__ok" onClick={onClose} autoFocus>
          {t("whatsNew.ok")}
        </button>
      </div>
    </>
  );
}
