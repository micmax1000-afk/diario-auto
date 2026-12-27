import { useTranslation } from "react-i18next";
import type { Vehicle } from "../types";
import { getNumberLocale } from "../utils/locale";
import { formatDistance } from "../utils/settings";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { FREE_VEHICLE_LIMIT } from "../services/billing/useProStatus";
import VehicleThumb from "./VehicleThumb";

interface Props {
  vehicles: Vehicle[];
  isPro: boolean;
  onEditVehicle: (vehicle: Vehicle) => void;
  onAddVehicle: () => void;
  onManageVehicles: () => void;
}


/** Garage in cima al Menu che si apre dall'ingranaggio della Home. Le Utilità stanno nella barra in basso. */
export default function MenuSections({
  vehicles,
  isPro,
  onEditVehicle,
  onAddVehicle,
  onManageVehicles,
}: Props) {
  const { t, i18n } = useTranslation();
  const { distanceUnit } = useAppSettings();
  const locale = getNumberLocale(i18n.language);

  return (
    <>
      <h2 className="menu-sect">
        {t("menu.garage")}
        {!isPro && vehicles.length <= FREE_VEHICLE_LIMIT && <span className="menu-sect__count"> {vehicles.length}/{FREE_VEHICLE_LIMIT}</span>}
      </h2>
      <div className="menu-garage">
        {vehicles.map((v) => (
          <button key={v.id} type="button" className="menu-garage__item" onClick={() => onEditVehicle(v)}>
            <VehicleThumb vehicle={v} className="menu-garage__thumb" />
            <span className="menu-garage__text">
              <span className="menu-garage__name">{v.name}</span>
              <span className="menu-garage__sub">
                {[v.plate, formatDistance(v.currentKm, distanceUnit, locale)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="settings-row__chevron">›</span>
          </button>
        ))}
        <div className="menu-garage__actions">
          <button type="button" className="btn btn--primary btn--small" onClick={onAddVehicle}>
            + {t("menu.addVehicle")}
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={onManageVehicles}>
            {t("menu.manageVehicles")}
          </button>
        </div>
      </div>

    </>
  );
}
