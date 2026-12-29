import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Vehicle } from "../types";
import { formatDistance, isLikelyItaly } from "../utils/settings";
import { getNumberLocale } from "../utils/locale";
import { useAppSettings } from "../contexts/AppSettingsContext";
import ActionGridIcon from "./ActionGridIcon";
import VehicleThumb from "./VehicleThumb";
import { shareApp } from "../utils/shareApp";
import { PLAY_REVIEW_URL } from "../utils/inAppReview";
import type { TabId } from "./BottomTabBar";

interface Props {
  vehicle?: Vehicle;
  vehicleCount: number;
  active: TabId;
  onClose: () => void;
  onGarage: () => void;
  onUtilities: () => void;
  onSettings: () => void;
  onStations: () => void;
  onObd: () => void;
  onCustomizeHome: () => void;
}

function DrawerIcon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    garage: "M4 21V10l8-6 8 6v11M7 21v-8h10v8M7 16.5h10M7 19h10",
    utilities: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
    star: "m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.8z",
  };
  return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>);
}

/** Menu laterale sinistro: funzioni secondarie in un solo posto. */
export default function SideDrawer(p: Props) {
  const { t, i18n } = useTranslation();
  const { distanceUnit } = useAppSettings();
  const locale = getNumberLocale(i18n.language);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") p.onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p]);
  const go = (fn: () => void) => () => { p.onClose(); fn(); };
  const item = (id: TabId | null, icon: ReactNode, label: string, sub: string | undefined, onClick: () => void, disabled = false) => (
    <button type="button" className={`side-drawer__item${id && p.active === id ? " is-active" : ""}`} onClick={go(onClick)} disabled={disabled}
      aria-current={id && p.active === id ? "page" : undefined}>
      <span className="side-drawer__icon" aria-hidden="true">{icon}</span>
      <span className="side-drawer__text"><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <span className="side-drawer__chev" aria-hidden="true">›</span>
    </button>
  );
  return (
    <>
      <div className="side-drawer-scrim" onClick={p.onClose} aria-hidden="true" />
      <aside className="side-drawer" role="dialog" aria-modal="true" aria-label={t("menu.title")}>
        <div className="side-drawer__head">
          <span className="side-drawer__brand"><span className="app-topbar__logo" aria-hidden="true"><ActionGridIcon name="fuel" /></span>Diario Auto</span>
          <button ref={closeRef} type="button" className="side-drawer__close" onClick={p.onClose} aria-label={t("common.close")}>×</button>
        </div>
        {p.vehicle ? (
          <button type="button" className="side-drawer__vehicle" onClick={go(p.onGarage)}>
            <VehicleThumb vehicle={p.vehicle} className="side-drawer__thumb" />
            <span className="side-drawer__text"><b>{p.vehicle.name}</b>
              <small>{[p.vehicle.plate, formatDistance(p.vehicle.currentKm, distanceUnit, locale)].filter(Boolean).join(" · ")}</small></span>
            <span className="side-drawer__chev" aria-hidden="true">›</span>
          </button>
        ) : <p className="side-drawer__empty">{t("utilities.noVehicle")}</p>}
        <nav className="side-drawer__nav" aria-label={t("menu.title")}>
          {item("garage", <DrawerIcon name="garage" />, t("bottomNav.garage"), t("menu.vehiclesCount", { count: p.vehicleCount }), p.onGarage)}
          {item(null, <ActionGridIcon name="chart" />, t("homeCustomize.title"), t("homeCustomize.hint"), p.onCustomizeHome)}
          {item("utilita", <DrawerIcon name="utilities" />, t("utilities.title"), t("menu.utilitiesSub"), p.onUtilities)}
          {item("impostazioni", <DrawerIcon name="settings" />, t("settingsScreen.title"), t("utilities.settingsSub"), p.onSettings)}
          {isLikelyItaly(i18n.language) && item(null, <ActionGridIcon name="pin" />, t("stations.title"), t("stations.menuSub"), p.onStations)}
          {item("obd", <ActionGridIcon name="obd" />, t("utilities.obdLive"), t("utilities.obdLiveSub"), p.onObd, !p.vehicle)}
          {item(null, <ActionGridIcon name="share" />, t("utilities.share"), undefined, () => void shareApp(t("utilities.shareText")))}
          <a className="side-drawer__item" href={PLAY_REVIEW_URL} target="_blank" rel="noreferrer" onClick={p.onClose}>
            <span className="side-drawer__icon" aria-hidden="true"><DrawerIcon name="star" /></span>
            <span className="side-drawer__text"><b>{t("utilities.rate")}</b></span>
            <span className="side-drawer__chev" aria-hidden="true">›</span>
          </a>
        </nav>
      </aside>
    </>
  );
}
