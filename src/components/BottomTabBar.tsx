import { useTranslation } from "react-i18next";

// "statistiche", "impostazioni" e "obd" non sono nella barra: statistiche e
// impostazioni si aprono dalla Home, i dati OBD2 live dalla schermata Utilità.
export type TabId = "garage" | "movimenti" | "manutenzione" | "utilita" | "obd" | "statistiche" | "impostazioni";

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
  urgentCount?: number;
  /** Tasto + centrale: apre il foglio "Cosa vuoi registrare?". */
  onAdd: () => void;
  addOpen?: boolean;
}

function Icon({ name }: { name: string }) {
  if (name === "garage") return <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-2v-7H6v7H4a1 1 0 0 1-1-1z" />;
  if (name === "movimenti") return <path d="M3 22V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 22h10M3 10h10M16 6.5l2.5 2.5V17a1.5 1.5 0 0 0 3 0v-5.5a2 2 0 0 0-.6-1.4L18 7" />;
  if (name === "manutenzione") return <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />;
  if (name === "utilita") return <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>;
  return null;
}

export default function BottomTabBar({ active, onChange, urgentCount = 0, onAdd, addOpen = false }: Props) {
  const { t } = useTranslation();
  const tab = (id: TabId, label: string) => (
    <button
      key={id}
      type="button"
      className={`bottom-tabbar__item ${active === id ? "is-active" : ""}`}
      onClick={() => onChange(id)}
      title={label}
      aria-label={label}
      aria-current={active === id ? "page" : undefined}
    >
      <span className="bottom-tabbar__icon-wrap">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <Icon name={id} />
        </svg>
        {id === "manutenzione" && urgentCount > 0 && <span className="bottom-tabbar__badge">{urgentCount > 9 ? "9+" : urgentCount}</span>}
      </span>
      <span className="bottom-tabbar__label">{label}</span>
    </button>
  );
  return (
    <nav className="bottom-tabbar" aria-label={t("bottomNav.ariaLabel")}>
      {tab("garage", t("bottomNav.home"))}
      {tab("movimenti", t("bottomNav.movements", "Rifornimento"))}
      <span className="bottom-tabbar__fab-wrap">
        <button
          type="button"
          className={`bottom-tabbar__fab${addOpen ? " is-open" : ""}`}
          onClick={onAdd}
          aria-label={t("addSheet.open")}
          aria-expanded={addOpen}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <span className="bottom-tabbar__label">{t("addSheet.open")}</span>
      </span>
      {tab("manutenzione", t("bottomNav.maintenanceShort", t("bottomNav.maintenance")))}
      {tab("utilita", t("utilities.title"))}
    </nav>
  );
}
