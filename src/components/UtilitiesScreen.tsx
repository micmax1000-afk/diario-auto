import { useTranslation } from "react-i18next";
import type { Vehicle } from "../types";
import { formatDistance, isLikelyItaly } from "../utils/settings";
import { getNumberLocale } from "../utils/locale";
import { useAppSettings } from "../contexts/AppSettingsContext";
import ActionGridIcon from "./ActionGridIcon";
import { shareApp } from "../utils/shareApp";
import { PLAY_REVIEW_URL } from "../utils/inAppReview";

interface Props {
  vehicle?: Vehicle;
  onOpenObdLive: () => void;
  onOpenStations: () => void;
  onOpenTrips: () => void;
  onOpenCommute: () => void;
  onOpenKmHistory: () => void;
  onOpenAdapters: () => void;
  onOpenSettings: () => void;
}

/**
 * Schermata Utilità (voce della barra in basso, al posto di OBD2):
 * dati OBD2 live in alto, poi Garage e le funzioni che prima stavano
 * dietro l'ingranaggio (che ora apre solo le Impostazioni).
 * Riusa le schermate esistenti.
 */
export default function UtilitiesScreen(p: Props) {
  const { t, i18n } = useTranslation();
  const { distanceUnit } = useAppSettings();
  const locale = getNumberLocale(i18n.language);
  // Stessa tessera del menu + (AddSheet): fondo piatto, icona colorata, solo nome.
  const tile = (
    icon: Parameters<typeof ActionGridIcon>[0]["name"],
    tone: string,
    label: string,
    onClick: () => void,
    disabled = false,
  ) => (
    <button type="button" className="add-sheet__tile" onClick={onClick} disabled={disabled}>
      <span className={`add-sheet__icon add-sheet__icon--${tone}`}>
        <ActionGridIcon name={icon} />
      </span>
      {label}
    </button>
  );
  const noVehicle = !p.vehicle;
  return (
    <section className="utilities">
      <h1 className="utilities__title">{t("utilities.title")}</h1>
      {p.vehicle && (
        <p className="utilities__sub">
          {p.vehicle.name} · {formatDistance(p.vehicle.currentKm, distanceUnit, locale)}
        </p>
      )}
      {noVehicle && <p className="utilities__sub">{t("utilities.noVehicle")}</p>}

      <button type="button" className="add-sheet__repeat utilities__settings" onClick={p.onOpenSettings}>
        <span className="add-sheet__icon add-sheet__icon--solid" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
        <span className="add-sheet__repeat-text">
          <b>{t("settingsScreen.title")}</b>
          <span>{t("utilities.settingsSub")}</span>
        </span>
        <span className="add-sheet__go">{t("utilities.open")}</span>
      </button>

      <button type="button" className="add-sheet__repeat utilities__obd" onClick={p.onOpenObdLive} disabled={noVehicle}>
        <span className="add-sheet__icon add-sheet__icon--solid">
          <ActionGridIcon name="obd" />
        </span>
        <span className="add-sheet__repeat-text">
          <b>{t("utilities.obdLive")}</b>
          <span>{t("utilities.obdLiveSub")}</span>
        </span>
        <span className="add-sheet__go">{t("utilities.open")}</span>
      </button>

      <div className="add-sheet__grid">
        {isLikelyItaly(i18n.language) &&
          tile("pin", "blue", t("stations.title"), p.onOpenStations)}
        {tile("briefcase", "amber", t("trips.title"), p.onOpenTrips, noVehicle)}
        {tile("route", "green", t("detail.tabs.commute"), p.onOpenCommute, noVehicle)}
        {tile("chart", "blue", t("kmHistory.title"), p.onOpenKmHistory, noVehicle)}
        {tile("share", "blue", t("utilities.share"), () => void shareApp(t("utilities.shareText")))}
      </div>

      <a className="utilities__row" href={PLAY_REVIEW_URL} target="_blank" rel="noreferrer">
        <span>
          <b>{t("utilities.rate")}</b>
        </span>
        <span className="settings-row__chevron" aria-hidden="true">›</span>
      </a>

      <button type="button" className="utilities__row" onClick={p.onOpenAdapters}>
        <span>
          <b>{t("obdAdapters.menuTitle")}</b>
        </span>
        <span className="settings-row__chevron" aria-hidden="true">›</span>
      </button>
    </section>
  );
}
