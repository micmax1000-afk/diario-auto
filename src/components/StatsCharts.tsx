import { useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Vehicle, FuelEntry } from "../types";
import { consumptionUnit, mainFuelSource, type ConsumptionPoint, type ElectricConsumptionPoint, type EstimatedConsumption } from "../utils/calculations";
import { getNumberLocale } from "../utils/locale";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { getCurrencySymbol, kmToDisplayDistance } from "../utils/settings";
import { latestAverageBest } from "../utils/chartKpis";
import {
  consumptionChartRows,
  cumulativeCostSeries,
  monthKeysEnding,
  monthKeysForYear,
  monthlyKmSeries,
  openSegmentEstimate,
} from "../utils/statsCharts";

interface Props {
  vehicle: Vehicle;
  /** Tutti i rifornimenti del veicolo (per la stima del tratto aperto). */
  fuelEntries: FuelEntry[];
  /** Tratti pieno-pieno già filtrati sul periodo scelto. */
  fuelPoints: ConsumptionPoint[];
  electricPoints: ElectricConsumptionPoint[];
  /** Stima dai soli parziali (periodo intero, nessun tratto misurato). */
  estimate: EstimatedConsumption | null;
  /** Costi del periodo scelto, per la cumulativa. */
  costItems: { date: string; value: number }[];
  /** Letture km di tutto lo storico, per i km al mese. */
  kmReadings: { date: string; km: number }[];
  /** Anno scelto nelle Statistiche, null per "Sempre". */
  periodYear: number | null;
  /** Grafici dedicati: mostra solo il grafico scelto. Senza, tutti e tre. */
  only?: "consumo" | "costi" | "km";
}

const tick = { fontFamily: "Inter", fontSize: 11, fill: "var(--text-muted)" };
const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--text)",
} as const;

function monthLabel(key: string, locale: string): string {
  if (!key.includes("-")) return key;
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(locale, { month: "short", year: "2-digit" });
}

/** Frecce sinistra/destra per scorrere i punti del grafico da tastiera. */
function arrowSelect(event: KeyboardEvent, count: number, selected: number, setSelected: (i: number) => void) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const next = event.key === "ArrowLeft" ? selected - 1 : selected + 1;
  setSelected(Math.min(count - 1, Math.max(0, next)));
}

function pickIndex(state: unknown, count: number, setSelected: (i: number) => void) {
  const index = Number((state as { activeTooltipIndex?: unknown } | null)?.activeTooltipIndex);
  if (Number.isInteger(index) && index >= 0 && index < count) setSelected(index);
}

/**
 * Grafici aggiuntivi delle Statistiche: consumo nel tempo, km al mese e
 * spese cumulative. Stessa grafica degli altri grafici, dati reali del
 * periodo scelto, vuoti dichiarati invece di numeri inventati.
 */
export default function StatsCharts({ vehicle, fuelEntries, fuelPoints, electricPoints, estimate, costItems, kmReadings, periodYear, only }: Props) {
  const { t, i18n } = useTranslation();
  const { formatMoney, currency, distanceUnit } = useAppSettings();
  const locale = getNumberLocale(i18n.language);
  const currencySymbol = getCurrencySymbol(currency);
  const [consumptionIndex, setConsumptionIndex] = useState<number | null>(null);
  const [kmIndex, setKmIndex] = useState<number | null>(null);
  const [cumulativeIndex, setCumulativeIndex] = useState<number | null>(null);

  const isElectric = vehicle.fuelType === "elettrico";
  const unit = consumptionUnit(isElectric ? "elettrico" : mainFuelSource(vehicle.fuelType) ?? vehicle.fuelType);
  const fmtConsumption = (v: number) => `${v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;

  // ---- Consumo nel tempo ----
  const mainSource = mainFuelSource(vehicle.fuelType);
  const measured = isElectric
    ? electricPoints.map((p) => ({ date: p.date, value: (p.kWh / (p.toKm - p.fromKm)) * 100, distanceKm: p.toKm - p.fromKm }))
    : fuelPoints
        .filter((p) => !mainSource || p.source === mainSource)
        .map((p) => ({ date: p.date, value: p.litersPer100Km, distanceKm: p.toKm - p.fromKm }));
  const openEstimate = !isElectric && measured.length > 0 ? openSegmentEstimate(fuelEntries, vehicle) : null;
  const estimatePoint = estimate
    ? {
        date: [...fuelEntries].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.date ?? new Date().toISOString(),
        value: estimate.per100,
      }
    : openEstimate && (periodYear === null || new Date(openEstimate.date).getFullYear() === periodYear)
      ? { date: openEstimate.date, value: openEstimate.per100 }
      : null;
  const consumption = consumptionChartRows(measured, estimatePoint);
  const consumptionSelected =
    consumptionIndex !== null && consumptionIndex < consumption.rows.length ? consumptionIndex : consumption.rows.length - 1;
  const consumptionRow = consumption.rows[consumptionSelected];

  // ---- Km al mese ----
  const now = new Date();
  const months = periodYear === null ? monthKeysEnding(now, 12) : monthKeysForYear(periodYear, now);
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  // Il contachilometri di oggi è una lettura vera: chiude il mese corrente.
  const readingsWithToday =
    periodYear === null || periodYear === now.getFullYear()
      ? [...kmReadings, { date: now.toISOString(), km: vehicle.currentKm }]
      : kmReadings;
  const kmSeries = monthlyKmSeries(readingsWithToday, months);
  const kmData = kmSeries.rows.map((r) => ({
    ...r,
    label: monthLabel(r.month, locale),
    displayKm: r.km === null ? null : Math.round(kmToDisplayDistance(r.km, distanceUnit)),
  }));
  const kmKnown = kmData.filter((r) => r.displayKm !== null);
  const kmSelected = kmIndex !== null && kmIndex < kmData.length ? kmIndex : kmData.length - 1;
  const kmRow = kmData[kmSelected];
  const kmAverageDisplay = kmSeries.average === null ? null : kmToDisplayDistance(kmSeries.average, distanceUnit);
  const fmtDistance = (v: number) => `${v.toLocaleString(locale, { maximumFractionDigits: 0 })} ${distanceUnit}`;

  // ---- Spese cumulative ----
  const cumulative = cumulativeCostSeries(costItems).map((r) => ({ ...r, label: monthLabel(r.period, locale) }));
  const cumulativeSelected =
    cumulativeIndex !== null && cumulativeIndex < cumulative.length ? cumulativeIndex : cumulative.length - 1;
  const cumulativeRow = cumulative[cumulativeSelected];
  const cumulativeTotal = cumulative[cumulative.length - 1]?.total ?? 0;

  const kpiRow = (latest: string, average: string, best: string) => (
    <div className="chart-kpis" aria-label={`${t("charts.latest")} ${latest} · ${t("charts.average")} ${average} · ${t("charts.best")} ${best}`}>
      <span><small>{t("charts.latest")}</small><b>{latest}</b></span>
      <span><small>{t("charts.average")}</small><b>{average}</b></span>
      <span><small>{t("charts.best")}</small><b>{best}</b></span>
    </div>
  );
  const consumptionKpis = latestAverageBest(measured.map((m) => m.value), "min", measured.map((m) => m.distanceKm));
  const kmKpis = latestAverageBest(kmKnown.map((r) => r.displayKm ?? 0), "max");
  const monthlyCosts = cumulative.map((r) => r.monthly).filter((v) => v > 0);
  const costKpis = latestAverageBest(monthlyCosts, "min");

  return (
    <>
      {(!only || only === "consumo") && (<>
      {kpiRow(
        consumptionKpis.latest !== null ? fmtConsumption(consumptionKpis.latest) : estimatePoint ? `${fmtConsumption(estimatePoint.value)} · ${t("summary.chartEstimated")}` : "–",
        consumption.average !== null ? fmtConsumption(consumption.average) : "–",
        consumptionKpis.best !== null ? fmtConsumption(consumptionKpis.best) : "–",
      )}
      <div className="chart-wrap price-chart stats-chart">
        <div className="price-chart__head">
          <strong>{t("summary.consumptionChartTitle")}</strong>
          {consumption.last !== null && (
            <span>
              {t("summary.chartLast", { value: fmtConsumption(consumption.last) })}
              {consumption.average !== null && ` · ${t("summary.chartAverage", { value: fmtConsumption(consumption.average) })}`}
              {estimatePoint && ` · ${t("summary.chartEstimated")}`}
            </span>
          )}
        </div>
        {consumption.rows.length === 0 ? (
          <p className="stats-chart__empty">{t("summary.consumptionChartEmpty")}</p>
        ) : (
          <>
            <div
              role="img"
              tabIndex={0}
              aria-label={`${t("summary.consumptionChartTitle")}: ${consumptionRow ? `${new Date(consumptionRow.date).toLocaleDateString(locale)} ${fmtConsumption(consumptionRow.measured ?? consumptionRow.estimated ?? 0)}${consumptionRow.measured === undefined ? ` (${t("summary.chartEstimated")})` : ""}` : ""}`}
              onKeyDown={(e) => arrowSelect(e, consumption.rows.length, consumptionSelected, setConsumptionIndex)}
            >
              <ResponsiveContainer width="100%" height={200}>
                <ComposedChart
                  data={consumption.rows}
                  margin={{ top: 8, right: 22, left: 0, bottom: 0 }}
                  onMouseMove={(state) => pickIndex(state, consumption.rows.length, setConsumptionIndex)}
                  onClick={(state) => pickIndex(state, consumption.rows.length, setConsumptionIndex)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="t"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    minTickGap={16}
                    tick={tick}
                    stroke="var(--border)"
                    tickFormatter={(v: number) => new Date(v).toLocaleDateString(locale, { month: "short", year: "2-digit" })}
                  />
                  <YAxis
                    width={44}
                    domain={[(min: number) => Math.max(0, Math.floor(min) - 1), (max: number) => Math.ceil(max) + 1]}
                    tick={tick}
                    stroke="var(--border)"
                    tickFormatter={(v: number) => v.toLocaleString(locale, { maximumFractionDigits: 1 })}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    separator=": "
                    labelFormatter={(v) => new Date(Number(v)).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" })}
                    formatter={(value, name) => [
                      fmtConsumption(Number(value)),
                      name === "estimated" ? t("summary.chartEstimated") : t("summary.consumptionChartTitle"),
                    ]}
                  />
                  {consumption.average !== null && (
                    <ReferenceLine y={consumption.average} stroke="var(--text-muted)" strokeDasharray="4 4" />
                  )}
                  <Line
                    type="linear"
                    dataKey="measured"
                    connectNulls
                    stroke="#2f7cf6"
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="linear"
                    dataKey="estimated"
                    connectNulls
                    stroke="#f5901f"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            {consumptionRow && (
              <p className="stats-chart__detail" aria-live="polite">
                <strong>{new Date(consumptionRow.date).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" })}</strong>
                <b>
                  {fmtConsumption(consumptionRow.measured ?? consumptionRow.estimated ?? 0)}
                  {consumptionRow.measured === undefined && ` · ${t("summary.chartEstimated")}`}
                </b>
              </p>
            )}
          </>
        )}
      </div>

      </>)}

      {(!only || only === "km") && (kmKnown.length > 0 ? (<>
        {kpiRow(kmKpis.latest !== null ? fmtDistance(kmKpis.latest) : "–", kmAverageDisplay !== null ? fmtDistance(kmAverageDisplay) : "–", kmKpis.best !== null ? fmtDistance(kmKpis.best) : "–")}
        <div className="chart-wrap price-chart stats-chart">
          <div className="price-chart__head">
            <strong>{t("summary.kmChartTitle")}</strong>
            <span>
              {kmSeries.last && `${monthLabel(kmSeries.last.month, locale)} ${fmtDistance(kmToDisplayDistance(kmSeries.last.km ?? 0, distanceUnit))}`}
              {kmAverageDisplay !== null && ` · ${t("summary.chartAverage", { value: fmtDistance(kmAverageDisplay) })}`}
            </span>
          </div>
          <div
            role="img"
            tabIndex={0}
            aria-label={`${t("summary.kmChartTitle")}: ${kmRow ? `${kmRow.label} ${kmRow.displayKm === null ? "—" : fmtDistance(kmRow.displayKm)}` : ""}`}
            onKeyDown={(e) => arrowSelect(e, kmData.length, kmSelected, setKmIndex)}
          >
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={kmData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                onMouseMove={(state) => pickIndex(state, kmData.length, setKmIndex)}
                onClick={(state) => pickIndex(state, kmData.length, setKmIndex)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={12} tick={tick} stroke="var(--border)" />
                <YAxis
                  width={48}
                  tick={tick}
                  stroke="var(--border)"
                  tickFormatter={(v: number) => v.toLocaleString(locale, { maximumFractionDigits: 0 })}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: "color-mix(in srgb, var(--text-muted) 12%, transparent)" }}
                  formatter={(value) => [value === null || value === undefined ? "—" : fmtDistance(Number(value)), t("summary.kmChartTitle")]}
                />
                {kmAverageDisplay !== null && (
                  <ReferenceLine y={kmAverageDisplay} stroke="var(--text-muted)" strokeDasharray="4 4" />
                )}
                <Bar dataKey="displayKm" maxBarSize={30} radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {kmData.map((row, i) => (
                    <Cell
                      key={row.month}
                      fill={row.month === currentMonthKey ? "#2f7cf6" : "#bcd6fb"}
                      fillOpacity={i === kmSelected ? 1 : 0.75}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {kmRow && (
            <p className="stats-chart__detail" aria-live="polite">
              <strong>{kmRow.label}</strong>
              <b>{kmRow.displayKm === null ? "—" : fmtDistance(kmRow.displayKm)}</b>
            </p>
          )}
        </div>
      )}

      </>) : <p className="stats-chart__empty">{t("charts.empty")}</p>)}

      {(!only || only === "costi") && (cumulative.length >= 2 ? (<>
        {kpiRow(formatMoney(cumulativeTotal), costKpis.average !== null ? formatMoney(costKpis.average) : "–", costKpis.best !== null ? formatMoney(costKpis.best) : "–")}
        <div className="chart-wrap price-chart stats-chart">
          <div className="price-chart__head">
            <strong>{t("summary.cumulativeChartTitle")}</strong>
            <span>{t("summary.total")} {formatMoney(cumulativeTotal)}</span>
          </div>
          <div
            role="img"
            tabIndex={0}
            aria-label={`${t("summary.cumulativeChartTitle")}: ${cumulativeRow ? `${cumulativeRow.label} ${formatMoney(cumulativeRow.total)}` : ""}`}
            onKeyDown={(e) => arrowSelect(e, cumulative.length, cumulativeSelected, setCumulativeIndex)}
          >
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart
                data={cumulative}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                onMouseMove={(state) => pickIndex(state, cumulative.length, setCumulativeIndex)}
                onClick={(state) => pickIndex(state, cumulative.length, setCumulativeIndex)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" interval="preserveStartEnd" minTickGap={12} tick={tick} stroke="var(--border)" />
                <YAxis
                  width={56}
                  tick={tick}
                  stroke="var(--border)"
                  tickFormatter={(v: number) => `${currencySymbol} ${v.toLocaleString(locale, { maximumFractionDigits: 0 })}`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [formatMoney(Number(value)), t("summary.cumulativeChartTitle")]}
                />
                <Area
                  type="linear"
                  dataKey="total"
                  stroke="#f5901f"
                  strokeWidth={2.5}
                  fill="#f5901f"
                  fillOpacity={0.18}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {cumulativeRow && (
            <p className="stats-chart__detail" aria-live="polite">
              <strong>{cumulativeRow.label}</strong>
              <b>{formatMoney(cumulativeRow.total)}</b>
            </p>
          )}
        </div>
      </>) : <p className="stats-chart__empty">{t("charts.empty")}</p>)}
    </>
  );
}
