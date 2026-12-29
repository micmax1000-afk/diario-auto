import { useTranslation } from "react-i18next";
import type { Vehicle } from "../types";
import { formatDistance } from "../utils/settings";
import { getNumberLocale } from "../utils/locale";
import { useAppSettings } from "../contexts/AppSettingsContext";
import ActionGridIcon from "./ActionGridIcon";

interface Props {
  vehicle?: Vehicle;
  onOpenTrips: () => void;
  onOpenCommute: () => void;
  onOpenKmHistory: () => void;
  onOpenAdapters: () => void;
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



      <div className="add-sheet__grid">
        {tile("briefcase", "amber", t("trips.title"), p.onOpenTrips, noVehicle)}
        {tile("route", "green", t("detail.tabs.commute"), p.onOpenCommute, noVehicle)}
        {tile("chart", "blue", t("kmHistory.title"), p.onOpenKmHistory, noVehicle)}
      </div>


      <button type="button" className="utilities__row" onClick={p.onOpenAdapters}>
        <span>
          <b>{t("obdAdapters.menuTitle")}</b>
        </span>
        <span className="settings-row__chevron" aria-hidden="true">›</span>
      </button>
    </section>
  );
}
