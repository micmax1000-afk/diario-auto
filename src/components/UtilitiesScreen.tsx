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
  onOpenExpenses: () => void;
  onOpenKmHistory: () => void;
  onOpenReminders: () => void;
  onOpenAdapters: () => void;
  onOpenGarage: () => void;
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
        {tile("car", "green", t("menu.garage"), p.onOpenGarage)}
        {isLikelyItaly(i18n.language) &&
          tile("pin", "blue", t("stations.title"), p.onOpenStations)}
        {tile("briefcase", "amber", t("trips.title"), p.onOpenTrips, noVehicle)}
        {tile("route", "green", t("detail.tabs.commute"), p.onOpenCommute, noVehicle)}
        {tile("folder", "red", t("detail.expensesTitle"), p.onOpenExpenses, noVehicle)}
        {tile("chart", "blue", t("kmHistory.title"), p.onOpenKmHistory, noVehicle)}
        {tile("bell", "amber", t("dashboardGarage.deadlines"), p.onOpenReminders, noVehicle)}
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
