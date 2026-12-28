import { useTranslation } from "react-i18next";

// Barra B approvata: cinque voci pari Home · Auto · Registra · Garage ·
// Utilità. "statistiche", "impostazioni" e "obd" restano rotte interne
// (statistiche dalla Home, OBD2 da Utilità), mai voci di barra.
export type TabId = "home" | "auto" | "garage" | "utilita" | "obd" | "statistiche" | "impostazioni";

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
  urgentCount?: number;
  /** Voce Registra: apre il foglio "Cosa vuoi registrare?" (voce in testa). */
  onAdd: () => void;
  addOpen?: boolean;
}

function Icon({ name }: { name: string }) {
  if (name === "home") return <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-2v-7H6v7H4a1 1 0 0 1-1-1z" />;
  if (name === "auto") return <><path d="M5 16 6.5 9.5A2 2 0 0 1 8.4 8h7.2a2 2 0 0 1 1.9 1.5L19 16M5 16h14M5 16v3h2.5v-1.5h9V19H19v-3" /><circle cx="7.5" cy="13.5" r=".6" fill="currentColor" /><circle cx="16.5" cy="13.5" r=".6" fill="currentColor" /></>;
  if (name === "garage") return <><path d="M4 21V10l8-6 8 6v11M7 21v-8h10v8M7 16.5h10M7 19h10" /></>;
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
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <Icon name={id} />
        </svg>
        {id === "auto" && urgentCount > 0 && <span className="bottom-tabbar__badge">{urgentCount > 9 ? "9+" : urgentCount}</span>}
      </span>
      <span className="bottom-tabbar__label">{label}</span>
    </button>
  );
  const addLabel = t("addSheet.open");
  return (
    <nav className="bottom-tabbar bottom-tabbar--five" aria-label={t("bottomNav.ariaLabel")}>
      {tab("home", t("bottomNav.home"))}
      {tab("auto", t("bottomNav.auto", "Auto"))}
      <button
        type="button"
        className={`bottom-tabbar__item bottom-tabbar__item--add${addOpen ? " is-open" : ""}`}
        onClick={onAdd}
        title={addLabel}
        aria-label={addLabel}
        aria-expanded={addOpen}
      >
        <span className="bottom-tabbar__add-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span className="bottom-tabbar__label">{addLabel}</span>
      </button>
      {tab("garage", t("bottomNav.garage"))}
      {tab("utilita", t("utilities.title"))}
    </nav>
  );
}
