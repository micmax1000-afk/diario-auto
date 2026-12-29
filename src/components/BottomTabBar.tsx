import { useTranslation } from "react-i18next";

// Barra a cinque voci Home · Auto · + centrale · Statistiche · OBD2.
// Garage, Utilità, Impostazioni, Distributori, Condividi e Valuta vivono
// nel menu laterale (hamburger). Le scadenze restano in Home/Auto: il loro
// badge sta su Auto, dove si apre il segmento Scadenze.
export type TabId = "home" | "auto" | "garage" | "utilita" | "obd" | "statistiche" | "scadenze" | "impostazioni";

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
  urgentCount?: number;
  onAdd: () => void;
  addOpen?: boolean;
}

function Icon({ name }: { name: string }) {
  if (name === "home") return <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-2v-7H6v7H4a1 1 0 0 1-1-1z" />;
  if (name === "auto") return <><path d="M5 16 6.5 9.5A2 2 0 0 1 8.4 8h7.2a2 2 0 0 1 1.9 1.5L19 16M5 16h14M5 16v3h2.5v-1.5h9V19H19v-3" /><circle cx="7.5" cy="13.5" r=".6" fill="currentColor" /><circle cx="16.5" cy="13.5" r=".6" fill="currentColor" /></>;
  if (name === "statistiche") return <path d="M4 20V10M11 20V4M18 20v-7M3 20h18" />;
  if (name === "obd") return <><path d="M4.5 19a9 9 0 1 1 15 0" /><path d="m12 14 4.2-4.2" /><circle cx="12" cy="14" r="1" fill="currentColor" /><path d="M2.8 19h18.4" /></>;
  return null;
}

export default function BottomTabBar({ active, onChange, urgentCount = 0, onAdd, addOpen = false }: Props) {
  const { t } = useTranslation();
  const tab = (id: TabId, label: string, ariaLabel = label) => (
    <button key={id} type="button" className={`bottom-tabbar__item ${active === id ? "is-active" : ""}`}
      onClick={() => onChange(id)} title={ariaLabel} aria-label={ariaLabel}
      aria-current={active === id ? "page" : undefined}>
      <span className="bottom-tabbar__pill">
        <span className="bottom-tabbar__icon-wrap">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><Icon name={id} /></svg>
          {id === "auto" && urgentCount > 0 && <span className="bottom-tabbar__badge">{urgentCount > 9 ? "9+" : urgentCount}</span>}
        </span>
      </span>
      <span className="bottom-tabbar__label">{label}</span>
    </button>
  );
  const addLabel = t("addSheet.open");
  return (
    <nav className="bottom-tabbar bottom-tabbar--five" aria-label={t("bottomNav.ariaLabel")}>
      {tab("home", t("bottomNav.home"))}
      {tab("auto", t("bottomNav.auto", "Auto"))}
      <button type="button" className={`bottom-tabbar__item bottom-tabbar__item--add${addOpen ? " is-open" : ""}`}
        onClick={onAdd} title={addLabel} aria-label={addLabel} aria-expanded={addOpen}>
        <span className="bottom-tabbar__add-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">{addOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M12 5v14M5 12h14" />}</svg>
        </span>
      </button>
      {tab("statistiche", t("bottomNav.stats"))}
      {tab("obd", "OBD2", t("utilities.obdLive"))}
    </nav>
  );
}
