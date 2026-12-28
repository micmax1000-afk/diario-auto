import { readAppearance, restoreAppearance, type AppearanceBackup } from "./theme";
import type {
  Vehicle,
  FuelEntry,
  ChargingEntry,
  MaintenanceEntry,
  ExpenseEntry,
  Reminder,
  LogSession,
  ObdVehicleProfile,
  CommuteSettings,
  CommuteScenario,
  TripEntry,
} from "../types";
import { isoToLocalDate } from "./dates";
import {
  getAll,
  getAllByVehicle,
  replaceAll,
  putOne,
  softDeleteOne,
  getByVehicleKey,
  putByVehicleKey,
  deleteByVehicleKey,
  replaceAllByVehicleKey,
  getAllValues,
  getMeta,
  setMeta,
  runLocalStorageMigrationIfNeeded,
} from "./db";

// Ricorda l'ultimo prezzo/potenza usati per la ricarica a casa di ogni veicolo,
// così il form si precompila da solo dalle volte successive.
export interface HomeChargingDefaults {
  vehicleId: string;
  pricePerKWh: number;
  powerKW?: number;
}

/**
 * Da chiamare una volta all'avvio dell'app (es. in App.tsx prima del primo
 * caricamento dati): importa in IndexedDB eventuali dati salvati in
 * localStorage da versioni precedenti. Non fa nulla se già eseguita in passato
 * o se non c'è nulla da migrare.
 */
export async function initStorage(): Promise<void> {
  await runLocalStorageMigrationIfNeeded();
}

// ---------- Veicoli ----------

export async function loadVehicles(): Promise<Vehicle[]> {
  return getAll<Vehicle>("vehicles");
}
export async function saveVehicles(vehicles: Vehicle[]): Promise<void> {
  return replaceAll("vehicles", vehicles);
}
export async function putVehicle(vehicle: Vehicle): Promise<void> {
  return putOne("vehicles", vehicle);
}
export async function deleteVehicle(id: string): Promise<void> {
  return softDeleteOne("vehicles", id);
}

// ---------- Rifornimenti ----------

export async function loadFuelEntries(): Promise<FuelEntry[]> {
  return getAll<FuelEntry>("fuelEntries");
}
export async function saveFuelEntries(entries: FuelEntry[]): Promise<void> {
  return replaceAll("fuelEntries", entries);
}
export async function putFuelEntry(entry: FuelEntry): Promise<void> {
  return putOne("fuelEntries", entry);
}
export async function deleteFuelEntry(id: string): Promise<void> {
  return softDeleteOne("fuelEntries", id);
}

// ---------- Ricariche elettriche ----------

export async function loadChargingEntries(): Promise<ChargingEntry[]> {
  return getAll<ChargingEntry>("chargingEntries");
}
export async function saveChargingEntries(entries: ChargingEntry[]): Promise<void> {
  return replaceAll("chargingEntries", entries);
}
export async function putChargingEntry(entry: ChargingEntry): Promise<void> {
  return putOne("chargingEntries", entry);
}
export async function deleteChargingEntry(id: string): Promise<void> {
  return softDeleteOne("chargingEntries", id);
}

export async function getHomeChargingDefaults(vehicleId: string): Promise<HomeChargingDefaults | null> {
  return getByVehicleKey<HomeChargingDefaults>("homeChargingDefaults", vehicleId);
}
export async function setHomeChargingDefaults(vehicleId: string, pricePerKWh: number, powerKW?: number): Promise<void> {
  return putByVehicleKey<HomeChargingDefaults>("homeChargingDefaults", { vehicleId, pricePerKWh, powerKW });
}

// ---------- Manutenzioni ----------

export async function loadMaintenanceEntries(): Promise<MaintenanceEntry[]> {
  return getAll<MaintenanceEntry>("maintenanceEntries");
}
export async function saveMaintenanceEntries(entries: MaintenanceEntry[]): Promise<void> {
  return replaceAll("maintenanceEntries", entries);
}
export async function putMaintenanceEntry(entry: MaintenanceEntry): Promise<void> {
  return putOne("maintenanceEntries", entry);
}
export async function deleteMaintenanceEntry(id: string): Promise<void> {
  return softDeleteOne("maintenanceEntries", id);
}

// ---------- Spese ----------

export async function loadExpenseEntries(): Promise<ExpenseEntry[]> {
  return getAll<ExpenseEntry>("expenseEntries");
}
export async function saveExpenseEntries(entries: ExpenseEntry[]): Promise<void> {
  return replaceAll("expenseEntries", entries);
}
export async function putExpenseEntry(entry: ExpenseEntry): Promise<void> {
  return putOne("expenseEntries", entry);
}
export async function deleteExpenseEntry(id: string): Promise<void> {
  return softDeleteOne("expenseEntries", id);
}

// ---------- Scadenze ----------

export async function loadReminders(): Promise<Reminder[]> {
  return getAll<Reminder>("reminders");
}
export async function saveReminders(reminders: Reminder[]): Promise<void> {
  return replaceAll("reminders", reminders);
}
export async function putReminder(reminder: Reminder): Promise<void> {
  return putOne("reminders", reminder);
}
export async function deleteReminder(id: string): Promise<void> {
  return softDeleteOne("reminders", id);
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ---------- Sessioni di log OBD ----------

export async function loadLogSessions(): Promise<LogSession[]> {
  return getAll<LogSession>("logSessions");
}
export async function loadLogSessionsForVehicle(vehicleId: string): Promise<LogSession[]> {
  return getAllByVehicle<LogSession>("logSessions", vehicleId);
}
export async function saveLogSessions(sessions: LogSession[]): Promise<void> {
  return replaceAll("logSessions", sessions);
}
export async function putLogSession(session: LogSession): Promise<void> {
  return putOne("logSessions", session);
}
export async function deleteLogSession(id: string): Promise<void> {
  return softDeleteOne("logSessions", id);
}

export function logSessionToCsv(session: LogSession): string {
  const header = "t_ms;rpm;speed_kmh;coolant_temp_c";
  const rows = session.samples.map(
    (s) => `${s.t};${s.rpm ?? ""};${s.speedKmh ?? ""};${s.coolantTempC ?? ""}`,
  );
  return "\uFEFF" + [header, ...rows].join("\n");
}

// ---------- Profili OBD per veicolo (protocollo, ultimo device, allarmi) ----------

export async function loadObdProfiles(): Promise<ObdVehicleProfile[]> {
  return getAllValues<ObdVehicleProfile>("obdProfiles");
}
export async function getObdProfile(vehicleId: string): Promise<ObdVehicleProfile | null> {
  return getByVehicleKey<ObdVehicleProfile>("obdProfiles", vehicleId);
}
export async function upsertObdProfile(vehicleId: string, patch: Partial<ObdVehicleProfile>): Promise<ObdVehicleProfile> {
  const existing = await getObdProfile(vehicleId);
  const merged: ObdVehicleProfile = { vehicleId, ...(existing ?? {}), ...patch };
  await putByVehicleKey("obdProfiles", merged);
  return merged;
}

// ---------- Costo reale del tragitto ----------

export async function loadCommuteSettings(): Promise<CommuteSettings[]> {
  return getAllValues<CommuteSettings>("commuteSettings");
}
export async function getCommuteSettings(vehicleId: string): Promise<CommuteSettings | null> {
  return getByVehicleKey<CommuteSettings>("commuteSettings", vehicleId);
}
export async function upsertCommuteSettings(vehicleId: string, patch: Partial<CommuteSettings>): Promise<CommuteSettings> {
  const existing = await getCommuteSettings(vehicleId);
  const defaults: CommuteSettings = {
    vehicleId,
    kmPerTrip: 0,
    tripsPerDay: 2,
    workDaysPerWeek: 5,
    fuelPricePerLiter: 0,
  };
  const merged: CommuteSettings = { ...defaults, ...(existing ?? {}), ...patch };
  await putByVehicleKey("commuteSettings", merged);
  return merged;
}

/** Elimina il tragitto di un veicolo insieme ai suoi scenari di confronto. */
export async function deleteCommute(vehicleId: string): Promise<void> {
  await deleteByVehicleKey("commuteSettings", vehicleId);
  for (const s of await getCommuteScenarios(vehicleId)) await softDeleteOne("commuteScenarios", s.id);
}
export async function loadCommuteScenarios(): Promise<CommuteScenario[]> {
  return getAll<CommuteScenario>("commuteScenarios");
}
export async function getCommuteScenarios(vehicleId: string): Promise<CommuteScenario[]> {
  return getAllByVehicle<CommuteScenario>("commuteScenarios", vehicleId);
}
export async function addCommuteScenario(scenario: CommuteScenario): Promise<void> {
  return putOne("commuteScenarios", scenario);
}
export async function deleteCommuteScenario(id: string): Promise<void> {
  return softDeleteOne("commuteScenarios", id);
}

// ---------- Viaggi ----------

export async function loadTripEntries(): Promise<TripEntry[]> {
  return getAll<TripEntry>("tripEntries");
}
export async function putTripEntry(entry: TripEntry): Promise<void> {
  return putOne("tripEntries", entry);
}
export async function deleteTripEntry(id: string): Promise<void> {
  return softDeleteOne("tripEntries", id);
}

// ---------- Backup completo ----------

export interface BackupData {
  version: 2;
  exportedAt: string;
  vehicles: Vehicle[];
  fuelEntries: FuelEntry[];
  chargingEntries?: ChargingEntry[];
  maintenanceEntries: MaintenanceEntry[];
  expenseEntries?: ExpenseEntry[];
  reminders: Reminder[];
  logSessions?: LogSession[];
  obdProfiles?: ObdVehicleProfile[];
  commuteSettings?: CommuteSettings[];
  commuteScenarios?: CommuteScenario[];
  tripEntries?: TripEntry[];
  homeChargingDefaults?: HomeChargingDefaults[];
  /** Installata prima che il Pro fosse a pagamento: resta sbloccato anche su un telefono nuovo. */
  earlyUser?: boolean;
  /** Tema, colore principale e dimensione del testo. */
  appearance?: AppearanceBackup;
  /** Tariffa €/km del rimborso viaggi di lavoro. */
  tripRate?: string;
}

export async function buildBackup(): Promise<BackupData> {
  const [
    vehicles,
    fuelEntries,
    chargingEntries,
    maintenanceEntries,
    expenseEntries,
    reminders,
    logSessions,
    obdProfiles,
    commuteSettings,
    commuteScenarios,
    homeChargingDefaults,
    tripEntries,
  ] = await Promise.all([
    loadVehicles(),
    loadFuelEntries(),
    loadChargingEntries(),
    loadMaintenanceEntries(),
    loadExpenseEntries(),
    loadReminders(),
    loadLogSessions(),
    loadObdProfiles(),
    loadCommuteSettings(),
    loadCommuteScenarios(),
    getAllValues<HomeChargingDefaults>("homeChargingDefaults"),
    loadTripEntries(),
  ]);
  const earlyUser = (await getMeta("early-user")) === "1";
  const tripRate = await getMeta("trip-rate").catch(() => null);

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    vehicles,
    fuelEntries,
    chargingEntries,
    maintenanceEntries,
    expenseEntries,
    reminders,
    logSessions,
    obdProfiles,
    commuteSettings,
    commuteScenarios,
    homeChargingDefaults,
    tripEntries,
    ...(earlyUser ? { earlyUser: true } : {}),
    appearance: readAppearance(),
    ...(tripRate ? { tripRate } : {}),
  };
}

/**
 * Controlla che l'oggetto abbia davvero la forma di un backup di Diario Auto
 * prima di tentare il ripristino — non un controllo di verità generica
 * (es. "vehicles esiste"), ma che i campi chiave siano effettivamente array,
 * così un file corrotto o di un'altra app non arriva a metà del ripristino.
 */
export function isValidBackupData(data: unknown): data is BackupData {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  // Backup di una versione futura: formato ignoto, non si rischia.
  if (typeof d.version !== "number" || d.version > 2) return false;
  // Ogni elemento deve essere un oggetto con id: un backup con voci
  // corrotte (null, numeri, oggetti senza id) viene rifiutato PRIMA di
  // toccare i dati sul telefono, non a ripristino iniziato.
  const isEntryList = (v: unknown): boolean =>
    Array.isArray(v) &&
    v.every(
      (e) =>
        !!e &&
        typeof e === "object" &&
        typeof (e as Record<string, unknown>).id === "string" &&
        ((e as Record<string, unknown>).id as string).length > 0,
    );
  const optionalEntryList = (v: unknown): boolean => v === undefined || isEntryList(v);
  // Profili/impostazioni per veicolo: chiave vehicleId invece di id.
  const optionalVehicleKeyedList = (v: unknown): boolean =>
    v === undefined ||
    (Array.isArray(v) &&
      v.every(
        (e) =>
          !!e &&
          typeof e === "object" &&
          typeof (e as Record<string, unknown>).vehicleId === "string",
      ));
  if (!isEntryList(d.vehicles) || !isEntryList(d.fuelEntries)) return false;
  if (!isEntryList(d.maintenanceEntries) || !isEntryList(d.reminders)) return false;
  // Veicoli con nome/km illeggibili bloccherebbero la Home: rifiutati qui.
  const vehiclesOk = (d.vehicles as Record<string, unknown>[]).every(
    (v) => typeof v.name === "string" && typeof v.currentKm === "number" && Number.isFinite(v.currentKm),
  );
  if (!vehiclesOk) return false;
  return (
    optionalEntryList(d.chargingEntries) &&
    optionalEntryList(d.expenseEntries) &&
    optionalEntryList(d.logSessions) &&
    optionalEntryList(d.commuteScenarios) &&
    optionalEntryList(d.tripEntries) &&
    optionalVehicleKeyedList(d.obdProfiles) &&
    optionalVehicleKeyedList(d.commuteSettings) &&
    optionalVehicleKeyedList(d.homeChargingDefaults)
  );
}

export async function restoreBackup(data: BackupData): Promise<void> {
  await Promise.all([
    saveVehicles(data.vehicles ?? []),
    saveFuelEntries(data.fuelEntries ?? []),
    saveChargingEntries(data.chargingEntries ?? []),
    saveMaintenanceEntries(data.maintenanceEntries ?? []),
    saveExpenseEntries(data.expenseEntries ?? []),
    saveReminders(data.reminders ?? []),
    saveLogSessions(data.logSessions ?? []),
  ]);
  // Sostituzione completa (svuota+reinserisce), non upsert: un profilo OBD o
  // un'impostazione tragitto presenti solo sul dispositivo ma assenti dal
  // backup non devono sopravvivere al ripristino.
  await replaceAllByVehicleKey("obdProfiles", data.obdProfiles ?? []);
  await replaceAllByVehicleKey("commuteSettings", data.commuteSettings ?? []);
  await replaceAllByVehicleKey("homeChargingDefaults", data.homeChargingDefaults ?? []);
  await replaceAll("commuteScenarios", data.commuteScenarios ?? []);
  await replaceAll("tripEntries", data.tripEntries ?? []);
  if (data.earlyUser) await setMeta("early-user", "1");
  if (typeof data.tripRate === "string" && data.tripRate) await setMeta("trip-rate", data.tripRate);
  restoreAppearance(data.appearance);
}

export async function getLastBackupDate(): Promise<string | null> {
  return getMeta("last-backup");
}

export async function setLastBackupDate(iso: string): Promise<void> {
  return setMeta("last-backup", iso);
}

export function daysSince(iso: string): number {
  const then = new Date(iso).getTime();
  const now = Date.now();
  return Math.floor((now - then) / (1000 * 60 * 60 * 24));
}

// ---------- Export CSV ----------

export function toCsvRow(values: (string | number)[]): string {
  return values
    .map((v) => {
      let s = String(v ?? "");
      // Celle che iniziano con = + - @ verrebbero eseguite come formule dal
      // foglio di calcolo: apostrofo davanti, il testo resta leggibile.
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      if (s.includes(";") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    })
    .join(";");
}

export interface CsvExportOptions {
  /** Codice ISO della valuta scelta (default EUR). */
  currency?: string;
  /** Lingua dell'app per le intestazioni (default italiano). */
  language?: string;
}

const CSV_HEADERS: Record<string, Record<string, string>> = {
  it: { date: "Data", vehicle: "Veicolo", km: "Km", quantity: "Quantità (l/kg/kWh)", cost: "Costo", fuel: "Alimentazione", full: "Pieno", notes: "Note", category: "Categoria", description: "Descrizione", parts: "Ricambi", labor: "Manodopera", workshop: "Officina", amount: "Importo", yes: "Sì", no: "No" },
  en: { date: "Date", vehicle: "Vehicle", km: "Km", quantity: "Quantity (l/kg/kWh)", cost: "Cost", fuel: "Fuel", full: "Full tank", notes: "Notes", category: "Category", description: "Description", parts: "Parts", labor: "Labor", workshop: "Workshop", amount: "Amount", yes: "Yes", no: "No" },
  es: { date: "Fecha", vehicle: "Vehículo", km: "Km", quantity: "Cantidad (l/kg/kWh)", cost: "Coste", fuel: "Combustible", full: "Lleno", notes: "Notas", category: "Categoría", description: "Descripción", parts: "Repuestos", labor: "Mano de obra", workshop: "Taller", amount: "Importe", yes: "Sí", no: "No" },
  fr: { date: "Date", vehicle: "Véhicule", km: "Km", quantity: "Quantité (l/kg/kWh)", cost: "Coût", fuel: "Carburant", full: "Plein", notes: "Notes", category: "Catégorie", description: "Description", parts: "Pièces", labor: "Main-d'œuvre", workshop: "Garage", amount: "Montant", yes: "Oui", no: "Non" },
  pt: { date: "Data", vehicle: "Veículo", km: "Km", quantity: "Quantidade (l/kg/kWh)", cost: "Custo", fuel: "Combustível", full: "Cheio", notes: "Notas", category: "Categoria", description: "Descrição", parts: "Peças", labor: "Mão de obra", workshop: "Oficina", amount: "Valor", yes: "Sim", no: "Não" },
  de: { date: "Datum", vehicle: "Fahrzeug", km: "Km", quantity: "Menge (l/kg/kWh)", cost: "Kosten", fuel: "Kraftstoff", full: "Voll", notes: "Notizen", category: "Kategorie", description: "Beschreibung", parts: "Teile", labor: "Arbeitslohn", workshop: "Werkstatt", amount: "Betrag", yes: "Ja", no: "Nein" },
  ru: { date: "Дата", vehicle: "Автомобиль", km: "Km", quantity: "Количество (л/кг/кВт·ч)", cost: "Стоимость", fuel: "Топливо", full: "Полный бак", notes: "Заметки", category: "Категория", description: "Описание", parts: "Запчасти", labor: "Работа", workshop: "Сервис", amount: "Сумма", yes: "Да", no: "Нет" },
  id: { date: "Tanggal", vehicle: "Kendaraan", km: "Km", quantity: "Jumlah (l/kg/kWh)", cost: "Biaya", fuel: "Bahan bakar", full: "Penuh", notes: "Catatan", category: "Kategori", description: "Deskripsi", parts: "Suku cadang", labor: "Jasa", workshop: "Bengkel", amount: "Jumlah", yes: "Ya", no: "Tidak" },
  hi: { date: "तारीख", vehicle: "वाहन", km: "Km", quantity: "मात्रा (l/kg/kWh)", cost: "लागत", fuel: "ईंधन", full: "फुल टैंक", notes: "नोट्स", category: "श्रेणी", description: "विवरण", parts: "पुर्जे", labor: "मजदूरी", workshop: "वर्कशॉप", amount: "राशि", yes: "हाँ", no: "नहीं" },
  ar: { date: "التاريخ", vehicle: "المركبة", km: "Km", quantity: "الكمية (لتر/كغ/kWh)", cost: "التكلفة", fuel: "الوقود", full: "ممتلئ", notes: "ملاحظات", category: "الفئة", description: "الوصف", parts: "قطع الغيار", labor: "أجور العمل", workshop: "الورشة", amount: "المبلغ", yes: "نعم", no: "لا" },
};

function csvLabels(options: CsvExportOptions) {
  const lang = (options.language ?? "it").slice(0, 2);
  return { h: CSV_HEADERS[lang] ?? CSV_HEADERS.it, currency: options.currency ?? "EUR" };
}

/** Importo CSV con i decimali reali della valuta (JPY/KRW/VND: interi). */
function csvAmount(value: number, currency: string): string {
  let digits = 2;
  try {
    digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch { /* valuta sconosciuta: 2 decimali */ }
  return (Number(value) || 0).toFixed(digits);
}

export function fuelEntriesToCsv(entries: FuelEntry[], vehicles: Vehicle[], options: CsvExportOptions = {}): string {
  const { h, currency } = csvLabels(options);
  const header = toCsvRow([h.date, h.vehicle, h.km, h.quantity, `${h.cost} (${currency})`, h.fuel, h.full, h.notes]);
  const rows = entries.map((e) => {
    const vehicleName = vehicles.find((v) => v.id === e.vehicleId)?.name ?? "";
    return toCsvRow([
      isoToLocalDate(e.date),
      vehicleName,
      e.km,
      e.liters,
      csvAmount(e.totalCost, currency),
      e.source,
      e.fullTank ? h.yes : h.no,
      e.notes ?? "",
    ]);
  });
  return "\uFEFF" + [header, ...rows].join("\n");
}

export function maintenanceEntriesToCsv(entries: MaintenanceEntry[], vehicles: Vehicle[], options: CsvExportOptions = {}): string {
  const { h, currency } = csvLabels(options);
  const header = toCsvRow([
    h.date, h.vehicle, h.km, h.category, h.description,
    `${h.cost} (${currency})`, `${h.parts} (${currency})`, `${h.labor} (${currency})`,
    h.workshop, h.notes,
  ]);
  const rows = entries.map((e) => {
    const vehicleName = vehicles.find((v) => v.id === e.vehicleId)?.name ?? "";
    return toCsvRow([
      isoToLocalDate(e.date),
      vehicleName,
      e.km,
      e.category,
      e.description,
      csvAmount(e.cost, currency),
      e.partsCost !== undefined ? csvAmount(e.partsCost, currency) : "",
      e.laborCost !== undefined ? csvAmount(e.laborCost, currency) : "",
      e.workshop ?? "",
      e.notes ?? "",
    ]);
  });
  return "\uFEFF" + [header, ...rows].join("\n");
}

export function expenseEntriesToCsv(entries: ExpenseEntry[], vehicles: Vehicle[], options: CsvExportOptions = {}): string {
  const { h, currency } = csvLabels(options);
  const header = toCsvRow([h.date, h.vehicle, h.category, h.description, `${h.amount} (${currency})`, h.notes]);
  const rows = entries.map((e) => {
    const vehicleName = vehicles.find((v) => v.id === e.vehicleId)?.name ?? "";
    return toCsvRow([isoToLocalDate(e.date), vehicleName, e.category, e.description, csvAmount(e.amount, currency), e.notes ?? ""]);
  });
  return "\uFEFF" + [header, ...rows].join("\n");
}

// downloadTextFile è stata spostata in utils/nativeFileExport.ts come
// exportTextFile, ora native-aware (apre la condivisione su app Android
// invece del download diretto, che lì spesso non fa nulla di visibile).
