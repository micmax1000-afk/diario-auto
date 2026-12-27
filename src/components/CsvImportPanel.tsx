import { useMemo, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import type {
  ChargingEntry,
  ExpenseCategory,
  ExpenseEntry,
  FuelEntry,
  FuelSource,
  FuelType,
  MaintenanceCategory,
  MaintenanceEntry,
  Vehicle,
} from "../types";
import {
  convertRowsWithErrors,
  detectMapping,
  parseImportFile,
  withoutCostDuplicates,
  withoutDuplicates,
  type ColumnMapping,
  type CsvField,
  type ImportPreview,
  type ImportedCostRow,
} from "../utils/csvImport";
import { isoToLocalDate, localDateToIso } from "../utils/dates";
import {
  generateId,
  putChargingEntry,
  putExpenseEntry,
  putFuelEntry,
  putMaintenanceEntry,
  putVehicle,
} from "../utils/storage";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { getNumberLocale } from "../utils/locale";

interface Props {
  vehicles: Vehicle[];
  fuelEntries: FuelEntry[];
  chargingEntries: ChargingEntry[];
  maintenanceEntries: MaintenanceEntry[];
  expenseEntries: ExpenseEntry[];
  canCreateVehicle: boolean;
  onImported: () => void;
}

const FIELDS: CsvField[] = ["date", "km", "liters", "totalCost", "unitPrice", "fullTank", "notes"];
const REQUIRED: CsvField[] = ["date", "km", "liters"];
const NEW_VEHICLE = "__new__";

function defaultSource(vehicle: Pick<Vehicle, "fuelType">): FuelSource {
  return vehicle.fuelType === "ibrido" ? "benzina" : vehicle.fuelType;
}

function maintenanceCategory(row: ImportedCostRow): MaintenanceCategory {
  const text = `${row.category} ${row.title}`.toLowerCase();
  if (/tagliando|service|servico|wartung|mantenimiento|entretien/.test(text)) return "tagliando";
  if (/gomm|pneumat|tyre|tire/.test(text)) return "gomme";
  if (/fren|brake|freio/.test(text)) return "freni";
  if (/olio|oil|oleo/.test(text)) return "olio";
  if (/batter/.test(text)) return "batteria";
  if (/raffredd|coolant|liquido/.test(text)) return "raffreddamento";
  if (/software|aggiornament|update/.test(text)) return "software";
  if (/carrozzer|body|pintura/.test(text)) return "carrozzeria";
  if (/revision|inspection|mot|itv/.test(text)) return "revisione";
  return "altro";
}

function expenseCategory(row: ImportedCostRow): ExpenseCategory {
  const text = `${row.category} ${row.title}`.toLowerCase();
  if (/assicuraz|insurance|seguro|versicherung/.test(text)) return "assicurazione";
  if (/bollo|tassa|tax|imposto/.test(text)) return "bollo";
  if (/multa|fine/.test(text)) return "multa";
  if (/document|patente|libretto/.test(text)) return "documenti";
  return "altro";
}

/** Importazione Fuelio/Drivvo/CSV generico: anteprima completa, salvataggio solo su conferma. */
export default function CsvImportPanel({
  vehicles,
  fuelEntries,
  chargingEntries,
  maintenanceEntries,
  expenseEntries,
  canCreateVehicle,
  onImported,
}: Props) {
  const { t, i18n } = useTranslation();
  const locale = getNumberLocale(i18n.language);
  const { formatMoney } = useAppSettings();
  const activeVehicles = vehicles.filter((v) => !v.archived);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [vehicleId, setVehicleId] = useState(activeVehicles[0]?.id ?? NEW_VEHICLE);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setDone(null);
    try {
      const found = parseImportFile(await file.text(), file.name);
      if (!found.fuelRows.length && !found.costRows.length && !found.fuelTable) {
        setError(t("csvImport.noTable"));
        setPreview(null);
        return;
      }
      setPreview(found);
      setFileName(file.name);
      setMapping(found.fuelTable ? detectMapping(found.fuelTable.headers) : {});
      const exact = found.vehicle
        ? activeVehicles.find((v) => v.name.trim().toLowerCase() === found.vehicle!.name.trim().toLowerCase())
        : undefined;
      setVehicleId(exact?.id ?? (found.vehicle && canCreateVehicle ? NEW_VEHICLE : activeVehicles[0]?.id ?? NEW_VEHICLE));
    } catch {
      setError(t("csvImport.readError"));
    }
  }

  const creating = vehicleId === NEW_VEHICLE;
  const vehicle = activeVehicles.find((v) => v.id === vehicleId);
  const targetFuelType: FuelType = creating
    ? preview?.vehicle?.fuelType ?? (preview?.fuelRows.some((r) => r.source === "elettrico") ? "elettrico" : "benzina")
    : vehicle?.fuelType ?? "benzina";
  const electric = targetFuelType === "elettrico";
  const missing = preview?.fuelTable ? REQUIRED.filter((f) => mapping[f] === undefined) : [];

  const fuelResult = useMemo(() => {
    if (!preview) return null;
    if (preview.source !== "generic" || !preview.fuelTable || missing.length) {
      return { rows: preview.fuelRows, skipped: preview.skipped, errors: preview.errors };
    }
    const converted = convertRowsWithErrors(preview.fuelTable, mapping, { section: "fuel" });
    return { rows: converted.rows, skipped: converted.skipped, errors: converted.errors };
  }, [preview, mapping, missing.length]);

  const existingFuel = creating
    ? []
    : electric
      ? chargingEntries.filter((e) => e.vehicleId === vehicleId)
      : fuelEntries.filter((e) => e.vehicleId === vehicleId);
  const fuelToImport = fuelResult ? withoutDuplicates(fuelResult.rows, existingFuel, isoToLocalDate) : [];
  const fuelDuplicates = fuelResult ? fuelResult.rows.length - fuelToImport.length : 0;

  const existingCosts = creating
    ? []
    : [
        ...maintenanceEntries
          .filter((e) => e.vehicleId === vehicleId)
          .map((e) => ({ date: e.date, km: e.km, amount: e.cost, title: e.description, kind: "maintenance" as const })),
        ...expenseEntries
          .filter((e) => e.vehicleId === vehicleId)
          .map((e) => ({ date: e.date, km: 0, amount: e.amount, title: e.description, kind: "expense" as const })),
      ];
  const costsToImport = preview ? withoutCostDuplicates(preview.costRows, existingCosts, isoToLocalDate) : [];
  const costDuplicates = preview ? preview.costRows.length - costsToImport.length : 0;
  const totalToImport = fuelToImport.length + costsToImport.length;

  async function handleImport() {
    if (!preview || totalToImport === 0 || (creating && !canCreateVehicle) || (!creating && !vehicle)) return;
    setBusy(true);
    setError(null);
    try {
      const maxKm = Math.max(0, ...fuelToImport.map((r) => r.km), ...costsToImport.map((r) => r.km));
      const target: Vehicle = creating
        ? {
            id: generateId(),
            name: preview.vehicle?.name || t("csvImport.importedVehicle"),
            plate: preview.vehicle?.plate,
            year: preview.vehicle?.year,
            fuelType: targetFuelType,
            secondFuel: preview.vehicle?.secondFuel,
            currentKm: maxKm,
            createdAt: new Date().toISOString(),
          }
        : vehicle!;
      if (creating) await putVehicle(target);

      for (const row of fuelToImport) {
        const date = localDateToIso(row.date);
        if (electric || row.source === "elettrico") {
          await putChargingEntry({
            id: generateId(),
            vehicleId: target.id,
            date,
            km: row.km,
            kWh: row.liters,
            pricePerKWh: row.liters > 0 ? Math.round((row.totalCost / row.liters) * 1000) / 1000 : 0,
            totalCost: row.totalCost,
            notes: row.notes,
          });
        } else {
          await putFuelEntry({
            id: generateId(),
            vehicleId: target.id,
            date,
            km: row.km,
            liters: row.liters,
            totalCost: row.totalCost,
            source: row.source ?? defaultSource(target),
            fullTank: row.fullTank,
            missedBefore: row.missedBefore,
            notes: row.notes,
          });
        }
      }
      for (const row of costsToImport) {
        const date = localDateToIso(row.date);
        if (row.kind === "maintenance") {
          await putMaintenanceEntry({
            id: generateId(),
            vehicleId: target.id,
            date,
            km: row.km,
            category: maintenanceCategory(row),
            description: row.title,
            cost: row.amount,
            workshop: row.workshop,
            notes: row.notes,
          });
        } else {
          await putExpenseEntry({
            id: generateId(),
            vehicleId: target.id,
            date,
            category: expenseCategory(row),
            description: row.title,
            amount: row.amount,
            notes: [row.workshop, row.notes].filter(Boolean).join(" · ") || undefined,
          });
        }
      }
      if (!creating && maxKm > target.currentKm) await putVehicle({ ...target, currentKm: maxKm });
      setDone(t("csvImport.doneAll", { fuel: fuelToImport.length, costs: costsToImport.length, name: target.name }));
      setPreview(null);
      onImported();
    } catch {
      setError(t("csvImport.saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backup-panel__csv csv-import">
      <span className="backup-panel__csv-label">{t("csvImport.title")}</span>
      <p className="backup-panel__hint">{t("csvImport.hint")}</p>
      <label className="btn btn--ghost csv-import__pick">
        {t("csvImport.chooseFile")}
        <input type="file" accept=".csv,text/csv,text/plain" onChange={handleFile} hidden />
      </label>
      {error && <p className="backup-panel__message backup-panel__message--error">{error}</p>}
      {done && <p className="backup-panel__message backup-panel__message--ok">{done}</p>}

      {preview && (
        <div className="csv-import__preview">
          <p className="csv-import__file">
            {fileName} · {t(`csvImport.source.${preview.source}`)}
            {preview.vehicle ? ` · ${preview.vehicle.name}` : ""}
          </p>

          <label className="field">
            <span>{t("csvImport.vehicle")}</span>
            <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value={NEW_VEHICLE} disabled={!canCreateVehicle}>
                {t("csvImport.createVehicle", { name: preview.vehicle?.name ?? t("csvImport.importedVehicle") })}
              </option>
              {activeVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          {!canCreateVehicle && <p className="obd-hint">{t("csvImport.vehicleLimit")}</p>}

          {preview.source === "generic" && preview.fuelTable && (
            <>
              <p className="obd-hint">{t("csvImport.columnsHint")}</p>
              <div className="csv-import__mapping">
                {FIELDS.map((field) => (
                  <label key={field} className="field">
                    <span>
                      {t(`csvImport.fields.${field}`)}
                      {REQUIRED.includes(field) ? " *" : ""}
                    </span>
                    <select
                      value={mapping[field] ?? ""}
                      onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                    >
                      <option value="">—</option>
                      {preview.fuelTable!.headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h || `#${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </>
          )}

          {missing.length > 0 ? (
            <p className="form-error">{t("csvImport.missingColumns")}</p>
          ) : (
            <>
              <ul className="csv-import__sample">
                {fuelToImport.slice(0, 3).map((r, i) => (
                  <li key={`f${i}`}>
                    <span>{new Date(localDateToIso(r.date)).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "2-digit" })}</span>
                    <span>{r.km.toLocaleString(locale)} km</span>
                    <span>{r.liters} {electric || r.source === "elettrico" ? "kWh" : "L"}</span>
                    <span>{formatMoney(r.totalCost)}</span>
                  </li>
                ))}
                {costsToImport.slice(0, 3).map((r, i) => (
                  <li key={`c${i}`}>
                    <span>{new Date(localDateToIso(r.date)).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "2-digit" })}</span>
                    <span>{r.title}</span>
                    <span>{r.km ? `${r.km.toLocaleString(locale)} km` : ""}</span>
                    <span>{formatMoney(r.amount)}</span>
                  </li>
                ))}
              </ul>
              <p className="obd-hint">
                {t("csvImport.summaryAll", {
                  fuel: fuelToImport.length,
                  costs: costsToImport.length,
                  duplicates: fuelDuplicates + costDuplicates,
                  skipped: fuelResult?.skipped ?? preview.skipped,
                })}
              </p>
              {(fuelResult?.errors.length ?? 0) > 0 && (
                <ul className="csv-import__errors">
                  {fuelResult!.errors.slice(0, 5).map((e, i) => (
                    <li key={i}>{t("csvImport.rowError", { section: e.section, row: e.row, reason: t(`csvImport.errorReason.${e.reason}`) })}</li>
                  ))}
                </ul>
              )}
              <div className="backup-panel__actions">
                <button type="button" className="btn btn--ghost" onClick={() => setPreview(null)}>
                  {t("common.cancel")}
                </button>
                <button type="button" className="btn btn--primary" onClick={handleImport} disabled={busy || totalToImport === 0}>
                  {t("csvImport.import", { count: totalToImport })}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
