import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Vehicle, Reminder, MaintenanceEntry, FuelEntry, ChargingEntry, ExpenseEntry } from "../types";
import { getNumberLocale } from "../utils/locale";
import { formatDistance } from "../utils/settings";
import { useAppSettings } from "../contexts/AppSettingsContext";
import UpcomingReminders from "./UpcomingReminders";
import VehicleThumb from "./VehicleThumb";
import ActionGridIcon from "./ActionGridIcon";
import { quantityUnit } from "../utils/calculations";
import { monthKeysEnding, monthlyKmSeries } from "../utils/statsCharts";
import {
  vehicleConsumptionPoints,
  averageConsumption,
  calculateElectricConsumption,
  averageElectricConsumption,
  mainFuelSource,
  consumptionAlert,
  consumptionUnit,
  monthCostPerKm,
  estimatedConsumption,
} from "../utils/calculations";
import { getMeta, setMeta } from "../utils/db";
import { isoToLocalDate, localMonthString } from "../utils/dates";
import { DEFAULT_HOME_LAYOUT, loadHomeLayout, moveHomeSection, moveHomeSectionTo, saveHomeLayout, toggleHomeSection, shouldOpenHomeCustomize, type HomeLayout, type HomeSectionId } from "../utils/homeLayout";
import { shareApp } from "../utils/shareApp";
import { PLAY_REVIEW_URL } from "../utils/inAppReview";

export type ActivityKind = "fuel" | "charging" | "maintenance" | "expense";

interface Props {
  vehicles: Vehicle[];
  reminders: Reminder[];
  maintenanceEntries: MaintenanceEntry[];
  fuelEntries: FuelEntry[];
  chargingEntries: ChargingEntry[];
  expenseEntries: ExpenseEntry[];
  /** Veicolo mostrato nella scheda in primo piano (si cambia scorrendo). */
  currentVehicleId: string | null;
  onSelectVehicle: (id: string) => void;
  onAddVehicle: () => void;
  onOpenReminder: (vehicleId: string) => void;
  onOpenReminders: () => void;
  onOpenCharts: () => void;
  onOpenActivity: (vehicleId: string, kind: ActivityKind) => void;
  customizeSignal?: number;
  onCustomizeSignalHandled?: () => void;
  onOpenShortcut?: (id: HomeSectionId) => void;
}

export default function Dashboard({
  vehicles,
  reminders,
  maintenanceEntries,
  fuelEntries,
  chargingEntries,
  expenseEntries,
  currentVehicleId,
  onSelectVehicle,
  onAddVehicle,
  onOpenReminder,
  onOpenReminders: _onOpenReminders,
  onOpenCharts,
  onOpenActivity,
  customizeSignal = 0,
  onCustomizeSignalHandled,
  onOpenShortcut,
}: Props) {
  const { t, i18n } = useTranslation();
  const { distanceUnit, formatMoney } = useAppSettings();
  const locale = getNumberLocale(i18n.language);
  const activeVehicles = vehicles.filter((v) => !v.archived);
  const current = activeVehicles.find((v) => v.id === currentVehicleId) ?? activeVehicles[0];

  // Avvisi intelligenti chiusi: si ricordano i km del pieno a cui si riferivano.
  const [dismissed, setDismissed] = useState<Record<string, number>>({});
  const [homeLayout, setHomeLayout] = useState<HomeLayout>(() => loadHomeLayout());
  const [customizing, setCustomizing] = useState(false);
  const customizeRef = useRef<HTMLElement | null>(null);
  useEffect(() => { if (shouldOpenHomeCustomize(customizeSignal)) { setCustomizing(true); onCustomizeSignalHandled?.(); } }, [customizeSignal, onCustomizeSignalHandled]);
  useEffect(() => {
    if (customizing) customizeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [customizing]);
  const updateLayout = (next: HomeLayout) => { setHomeLayout(next); saveHomeLayout(next); };
  useEffect(() => {
    let cancelled = false;
    Promise.all(activeVehicles.map(async (v) => [`consumption-alert-${v.id}`, Number(await getMeta(`consumption-alert-${v.id}`))] as const)).then((pairs) => {
      if (!cancelled) setDismissed(Object.fromEntries(pairs.filter(([, km]) => km > 0)));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVehicles.map((v) => v.id).join()]);
  function dismissAlert(key: string, atKm: number) {
    setDismissed((d) => ({ ...d, [key]: atKm }));
    void setMeta(key, String(atKm));
  }

  const currentIndex = current ? activeVehicles.findIndex((v) => v.id === current.id) : 0;
  // Hook sempre prima del ritorno "nessun veicolo": aggiungendo la prima
  // auto il numero di hook non deve cambiare, altrimenti React crasha
  // e resta lo schermo bianco a fine inserimento.
  const dragRef = useRef<{ id: HomeSectionId; startY: number; startIndex: number } | null>(null);
  const [draggingId, setDraggingId] = useState<HomeSectionId | null>(null);

  if (!current) {
    return (
      <div className="home">
        <section className="home-welcome">
          <span className="home-welcome__plus" aria-hidden="true">+</span>
          <h2>{t("home.welcomeTitle")}</h2>
          <p>{t("home.welcomeBody")}</p>
          <button type="button" className="btn btn--primary" onClick={onAddVehicle}>
            {t("home.welcomeCta")}
          </button>
        </section>
        {/* Anteprima dichiarata: così si capisce cosa mostrerà la Home con i propri dati. */}
        <section className="home-example" aria-label={t("home.exampleBadge")}>
          <span className="home-example__badge">{t("home.exampleBadge")}</span>
          <div className="home-example__nums">
            <span>{t("home.thisMonth")}<b>{formatMoney(132, 0)}</b></span>
            <span>{t("home.consumption")}<b>6,4 <small>l/100</small></b></span>
            <span>{t("home.costPerKm")}<b>{formatMoney(0.21, 2)}</b></span>
          </div>
          <p className="home-empty">{t("home.exampleBody")}</p>
        </section>
      </div>
    );
  }

  // ---- Numeri del mese per il veicolo in primo piano ----
  const ym = localMonthString();
  const inMonth = (d: string) => isoToLocalDate(d).slice(0, 7) === ym;
  const electric = current.fuelType === "elettrico";
  const vFuel = fuelEntries.filter((e) => e.vehicleId === current.id);
  const vCharge = chargingEntries.filter((e) => e.vehicleId === current.id);
  const vMaint = maintenanceEntries.filter((e) => e.vehicleId === current.id);
  const vExp = expenseEntries.filter((e) => e.vehicleId === current.id);
  const sum = (list: { d: string; v: number }[], keep: (d: string) => boolean) => list.filter((x) => keep(x.d)).reduce((a, x) => a + x.v, 0);
  const allCosts = [
    ...vFuel.map((e) => ({ d: e.date, v: e.totalCost })),
    ...vCharge.map((e) => ({ d: e.date, v: e.totalCost })),
    ...vMaint.map((e) => ({ d: e.date, v: e.cost })),
    ...vExp.map((e) => ({ d: e.date, v: e.amount })),
  ];
  const monthSpend = sum(allCosts, inMonth);
  const per100 = electric
    ? averageElectricConsumption(calculateElectricConsumption(vCharge))
    : (() => {
        const kmPerL = averageConsumption(vehicleConsumptionPoints(vFuel, current), mainFuelSource(current.fuelType));
        return kmPerL ? 100 / kmPerL : null;
      })();
  const alert = electric
    ? null
    : consumptionAlert(vehicleConsumptionPoints(vFuel, current).filter((p) => !mainFuelSource(current.fuelType) || p.source === mainFuelSource(current.fuelType)));
  const alertKey = `consumption-alert-${current.id}`;
  // Costo/km dello stesso mese della spesa mostrata accanto (come Statistiche).
  const costPerKm = monthCostPerKm(monthSpend, [...vFuel, ...vCharge, ...vMaint], ym);
  // Senza tratto pieno-pieno: stima dichiarata dai parziali, mai spacciata
  // per misura; al primo pieno che chiude un tratto resta il consumo vero.
  const estimate = !electric && per100 === null ? estimatedConsumption(vFuel, current) : null;
  const shownPer100 = per100 ?? estimate?.per100 ?? null;
  const consumptionMissing = shownPer100 === null && (vFuel.length > 0 || vCharge.length > 0);
  const monthName = new Date().toLocaleDateString(locale, { month: "long" });
  const totalSpend = allCosts.reduce((a, x) => a + x.v, 0);
  const categoryTotals = [
    { key: "fuel", label: t("summary.fuel"), value: vFuel.reduce((a, e) => a + e.totalCost, 0) + vCharge.reduce((a, e) => a + e.totalCost, 0), color: "var(--warn)" },
    { key: "maintenance", label: t("summary.maintenance"), value: vMaint.reduce((a, e) => a + e.cost, 0), color: "var(--green)" },
    { key: "expenses", label: t("summary.expensesLong"), value: vExp.reduce((a, e) => a + e.amount, 0), color: "var(--purple)" },
  ];


  const lastFuel = [...vFuel].sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastCharge = [...vCharge].sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastPrice = electric
    ? (lastCharge ? lastCharge.pricePerKWh : null)
    : (lastFuel && lastFuel.liters > 0 ? lastFuel.totalCost / lastFuel.liters : null);
  const lastPriceUnit = electric ? "kWh" : quantityUnit(lastFuel?.source ?? current.fuelType);
  const trendMonths = monthKeysEnding(new Date(), 6);
  const trend = monthlyKmSeries(
    [...vFuel, ...vCharge, ...vMaint, { date: new Date().toISOString(), km: current.currentKm }],
    trendMonths,
  );
  const trendMax = Math.max(1, ...trend.rows.map((r) => r.km ?? 0));
  type Recent = { id: string; date: string; kind: ActivityKind; label: string; sub: string; amount: number };
  const recent: Recent[] = [
    ...vFuel.map((e): Recent => ({ id: e.id, date: e.date, kind: "fuel", label: t(e.fullTank ? "home.fullTank" : "fuel.partialShort"), sub: `${formatNumberSafe(e.liters)} ${quantityUnit(e.source)} · ${formatDistance(e.km, distanceUnit, locale)}`, amount: e.totalCost })),
    ...vCharge.map((e): Recent => ({ id: e.id, date: e.date, kind: "charging", label: t("home.charge"), sub: `${formatNumberSafe(e.kWh)} kWh · ${formatDistance(e.km, distanceUnit, locale)}`, amount: e.totalCost })),
    ...vMaint.map((e): Recent => ({ id: e.id, date: e.date, kind: "maintenance", label: e.description || t(`maintenanceCategory.${e.category}`), sub: formatDistance(e.km, distanceUnit, locale), amount: e.cost })),
    ...vExp.map((e): Recent => ({ id: e.id, date: e.date, kind: "expense", label: e.description || t(`expenseCategory.${e.category}`), sub: t(`expenseCategory.${e.category}`), amount: e.amount })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  function formatNumberSafe(v: number) { return v.toLocaleString(locale, { maximumFractionDigits: 2 }); }
  const sectionHead = (icon: ReactNode, title: string) => (
    <div className="home-sect home-sect--icon"><span className="home-sect__icon" aria-hidden="true">{icon}</span><h2>{title}</h2></div>
  );

  const sectionLabels: Record<HomeSectionId, string> = {
    charts: t("charts.title"), reminders: t("reminders.title"), fuel: t("summary.fuel"), costs: t("charts.costi"),
    trends: t("home.trends"), latest: t("home.latestEntries"), stations: t("stations.title"), obd: t("utilities.obdLive"),
    garage: t("bottomNav.garage"), utilities: t("utilities.title"), settings: t("settingsScreen.title"),
    share: t("utilities.share"), rate: t("utilities.rate"),
  };
  const visibleCount = homeLayout.order.length - homeLayout.hidden.length;
  const onDragStart = (id: HomeSectionId, index: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    dragRef.current = { id, startY: e.clientY, startIndex: index };
    setDraggingId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const target = drag.startIndex + Math.round((e.clientY - drag.startY) / 56);
    setHomeLayout((current) => {
      const next = moveHomeSectionTo(current, drag.id, target);
      if (next !== current) saveHomeLayout(next);
      return next;
    });
  };
  const onDragEnd = () => { dragRef.current = null; setDraggingId(null); };
  const customizePanel = customizing ? (
    <section ref={customizeRef} className="home-customize" aria-label={t("homeCustomize.title")}>
      <div className="home-customize__head"><h2>{t("homeCustomize.title")}</h2><button type="button" className="btn btn--primary btn--small" onClick={() => { setCustomizing(false); onCustomizeSignalHandled?.(); }}>{t("homeCustomize.done")}</button></div>
      <p>{t("homeCustomize.hint")}</p>
      <ul className="home-customize__list">
        {homeLayout.order.map((id, i) => { const visible = !homeLayout.hidden.includes(id); return (
          <li key={id} className={`${visible ? "" : "is-hidden"}${draggingId === id ? " is-dragging" : ""}`}>
            <button type="button" className="home-customize__drag" aria-label={`${t("homeCustomize.drag")}: ${sectionLabels[id]}`}
              onPointerDown={onDragStart(id, i)} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp") { e.preventDefault(); updateLayout(moveHomeSection(homeLayout, id, -1)); }
                if (e.key === "ArrowDown") { e.preventDefault(); updateLayout(moveHomeSection(homeLayout, id, 1)); }
              }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <span className="home-customize__label">{sectionLabels[id]}</span>
            <button type="button" className="home-customize__eye" aria-label={`${t(visible ? "homeCustomize.hide" : "homeCustomize.show")}: ${sectionLabels[id]}`}
              aria-pressed={visible} disabled={visible && visibleCount <= 1}
              onClick={() => updateLayout(toggleHomeSection(homeLayout, id))}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" />
                {!visible && <path d="M4 4l16 16" />}
              </svg>
            </button>
          </li>); })}
      </ul>
      {visibleCount <= 1 && <p className="home-customize__note">{t("homeCustomize.atLeastOne")}</p>}
      <button type="button" className="btn btn--ghost btn--small" onClick={() => updateLayout({ order: [...DEFAULT_HOME_LAYOUT.order], hidden: [...DEFAULT_HOME_LAYOUT.hidden] })}>{t("homeCustomize.reset")}</button>
    </section>
  ) : null;
  const homeSections: Record<HomeSectionId, ReactNode> = {
    charts: (<>
      <button type="button" className="home-charts-shortcut" onClick={onOpenCharts}>
        <ActionGridIcon name="chart" /> {t("charts.title")} <span aria-hidden="true">›</span>
      </button>
    </>),
    reminders: (<>
      {sectionHead(<ActionGridIcon name="bell" />, t("reminders.title"))}
      {reminders.some((r) => r.vehicleId === current.id && !r.completed) ? (
        <UpcomingReminders vehicles={[current]} reminders={reminders} distanceUnit={distanceUnit} onOpenReminder={onOpenReminder} limit={3} includeAll />
      ) : (
        <p className="home-empty">{t("home.noUpcoming")}</p>
      )}
    </>),
    fuel: (<>
      {sectionHead(<ActionGridIcon name="fuel" />, t("summary.fuel"))}
      <section className="home-card" aria-label={t("summary.fuel")}>
        <div className="home-kpis home-kpis--static">
          <span className="home-kpi"><span className="home-kpi__label">{t("charts.latestPrice")}</span>
            <b>{lastPrice !== null ? `${formatMoney(lastPrice, 3)}/${lastPriceUnit}` : "–"}</b></span>
          <span className="home-kpi"><span className="home-kpi__label">{t(estimate ? "home.consumptionEstimated" : "home.consumption")}</span>
            <b>{shownPer100 !== null ? shownPer100.toLocaleString(locale, { maximumFractionDigits: 1 }) : "–"} <small>{consumptionUnit(current.fuelType)}</small></b></span>
          <span className="home-kpi"><span className="home-kpi__label">{t("home.costPerKm")}</span>
            <b>{costPerKm !== null ? formatMoney(costPerKm, 3) : "–"}</b></span>
        </div>
        {estimate && <p className="home-kpi-note">{t("home.consumptionEstimatedNote")}</p>}
        {consumptionMissing && <p className="home-kpi-note">{t(electric ? "home.consumptionMissingCharge" : "home.consumptionMissing")}</p>}
        {alert && dismissed[alertKey] !== alert.atKm && (
          <div className="smart-alert smart-alert--inline" role="status">
            <b>{t("smart.consumptionTitle", { pct: alert.increasePct })}</b>
            <small>{t("smart.consumptionBody", {
              recent: alert.recent.toLocaleString(locale, { maximumFractionDigits: 1 }),
              unit: consumptionUnit(mainFuelSource(current.fuelType) ?? current.fuelType).replace("/100", ""),
              usual: alert.usual.toLocaleString(locale, { maximumFractionDigits: 1 }),
            })}</small>
            <ul className="smart-alert__tips"><li>{t("smart.tipTyres")}</li><li>{t("smart.tipLoad")}</li><li>{t("smart.tipFilter")}</li><li>{t("smart.tipStyle")}</li></ul><button type="button" className="dash-link" onClick={() => dismissAlert(alertKey, alert.atKm)}>{t("smart.dismiss")}</button>
          </div>
        )}
      </section>
    </>),
    costs: (<>
      {sectionHead(<span className="home-sect__euro" aria-hidden="true">€</span>, t("charts.costi"))}
      <section className="home-card" aria-label={t("charts.costi")}>
        <p className="home-stats__total"><span>{t("home.thisMonth")}</span><b>{formatMoney(monthSpend)}</b></p>
        <p className="home-stats__total"><span>{t("home.totalAlways")}</span><b>{formatMoney(totalSpend)}</b></p>
        <div className="sbreak home-stats__cats">
          {categoryTotals.map((c) => {
            const pct = totalSpend > 0 ? (c.value / totalSpend) * 100 : 0;
            return (
              <div key={c.key} className="sbreak__row">
                <span className="sbreak__name"><i style={{ background: c.color }} aria-hidden="true" />{c.label}</span>
                <span className="sbreak__value">{formatMoney(c.value, 0)}<small>{Math.round(pct)}%</small></span>
                <span className="sbreak__bar" aria-hidden="true"><i style={{ width: `${pct}%`, background: c.color }} /></span>
              </div>
            );
          })}
        </div>
      </section>
    </>),
    trends: (<>
      {sectionHead(<ActionGridIcon name="chart" />, t("home.trends"))}
      <section className="home-card home-trend" aria-label={t("home.trends")}>
        <div className="home-trend__bars" role="img" aria-label={`${t("summary.kmChartTitle")}: ${trend.last ? `${trend.last.month} ${formatDistance(trend.last.km ?? 0, distanceUnit, locale)}` : "–"}`}>
          {trend.rows.map((r) => (
            <span key={r.month} className="home-trend__col">
              <i style={{ height: `${Math.max(4, ((r.km ?? 0) / trendMax) * 100)}%` }} className={r.month === trendMonths[trendMonths.length - 1] ? "is-current" : ""} />
              <small>{new Date(Number(r.month.slice(0, 4)), Number(r.month.slice(5)) - 1, 1).toLocaleDateString(locale, { month: "short" })}</small>
            </span>
          ))}
        </div>
        <div className="home-trend__kpi">
          <span>{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</span>
          <b>{trend.last ? formatDistance(trend.last.km ?? 0, distanceUnit, locale) : "–"}</b>
          <small>{t("summary.kmChartTitle")}</small>
        </div>
      </section>
    </>),
    latest: (<>
      {sectionHead(<ActionGridIcon name="folder" />, t("home.latestEntries"))}
      {recent.length === 0 ? <p className="home-empty">{t("home.recentEmpty")}</p> : (
        <div className="home-recent">
          {recent.map((r) => (
            <button key={`${r.kind}-${r.id}`} type="button" className="home-recent__row" onClick={() => onOpenActivity(current.id, r.kind)}>
              <span className="home-recent__icon" aria-hidden="true"><ActionGridIcon name={r.kind === "fuel" ? "fuel" : r.kind === "charging" ? "bolt" : r.kind === "maintenance" ? "wrench" : "folder"} /></span>
              <span className="home-recent__text"><b>{r.label}</b><small>{new Date(r.date).toLocaleDateString(locale, { day: "numeric", month: "short" })} · {r.sub}</small></span>
              <b className="home-recent__amount">{formatMoney(r.amount)}</b>
            </button>
          ))}
        </div>
      )}
    </>),
    stations: (<button type="button" className="home-shortcut" onClick={() => onOpenShortcut?.("stations")}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="pin" /></span>{t("stations.title")}<span aria-hidden="true">›</span></button>),
    obd: (<button type="button" className="home-shortcut" onClick={() => onOpenShortcut?.("obd")}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="obd" /></span>{t("utilities.obdLive")}<span aria-hidden="true">›</span></button>),
    garage: (<button type="button" className="home-shortcut" onClick={() => onOpenShortcut?.("garage")}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="car" /></span>{t("bottomNav.garage")}<span aria-hidden="true">›</span></button>),
    utilities: (<button type="button" className="home-shortcut" onClick={() => onOpenShortcut?.("utilities")}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="folder" /></span>{t("utilities.title")}<span aria-hidden="true">›</span></button>),
    settings: (<button type="button" className="home-shortcut" onClick={() => onOpenShortcut?.("settings")}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="gauge" /></span>{t("settingsScreen.title")}<span aria-hidden="true">›</span></button>),
    share: (<button type="button" className="home-shortcut" onClick={() => void shareApp(t("utilities.shareText"))}><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="share" /></span>{t("utilities.share")}<span aria-hidden="true">›</span></button>),
    rate: (<a className="home-shortcut" href={PLAY_REVIEW_URL} target="_blank" rel="noreferrer"><span className="home-shortcut__icon" aria-hidden="true"><ActionGridIcon name="bell" /></span>{t("utilities.rate")}<span aria-hidden="true">›</span></a>),
  };
  return (
    <div className="home home--sections">

      <section className="home-vehicle" aria-label={current.name}>
        <VehicleThumb vehicle={current} className="home-vehicle__thumb" />
        {!current.photo && !current.bodyType && <span className="home-vehicle__initial" aria-hidden="true">{current.name.slice(0, 1).toUpperCase()}</span>}
        <span className="home-vehicle__text">
          <b>{current.name}</b>
          <small>{[current.plate, formatDistance(current.currentKm, distanceUnit, locale)].filter(Boolean).join(" · ")}</small>
        </span>
        {activeVehicles.length > 1 && (
          <span className="home-vehicle__switch">
            <button type="button" aria-label="‹" onClick={() => onSelectVehicle(activeVehicles[(currentIndex - 1 + activeVehicles.length) % activeVehicles.length].id)}>‹</button>
            <span>{currentIndex + 1}/{activeVehicles.length}</span>
            <button type="button" aria-label="›" onClick={() => onSelectVehicle(activeVehicles[(currentIndex + 1) % activeVehicles.length].id)}>›</button>
          </span>
        )}
      </section>

      {customizePanel}
      {homeLayout.order.filter((id) => !homeLayout.hidden.includes(id)).map((id) => <div key={id} className="home-section-slot">{homeSections[id]}</div>)}
    </div>
  );
}
