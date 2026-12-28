// Importazione di rifornimenti da file CSV di altre app (Fuelio, Drivvo, fogli
// di calcolo) o dall'esportazione CSV di Diario Auto stessa.
//
// Non si dà per scontato un formato preciso: si cerca la riga di intestazione
// e si riconoscono le colonne dal nome (in più lingue). Le colonne non
// riconosciute si possono scegliere a mano nell'anteprima.

export type CsvField = "date" | "km" | "liters" | "totalCost" | "unitPrice" | "fullTank" | "notes" | "station" | "fuelType" | "missed" | "title" | "category" | "vehicleName";

export type ImportSource = "fuelio" | "drivvo" | "generic";
export type ImportedFuelSource = "benzina" | "diesel" | "gpl" | "metano" | "elettrico";

export type ColumnMapping = Partial<Record<CsvField, number>>;

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface ImportedFuelRow {
  date: string; // AAAA-MM-GG
  km: number;
  liters: number;
  totalCost: number;
  fullTank: boolean;
  notes?: string;
  source?: ImportedFuelSource;
  missedBefore?: boolean;
}

export interface ImportedCostRow {
  kind: "maintenance" | "expense";
  date: string;
  km: number;
  title: string;
  category: string;
  amount: number;
  notes?: string;
  workshop?: string;
}

export interface ImportedVehicle {
  name: string;
  plate?: string;
  year?: number;
  fuelType?: ImportedFuelSource | "ibrido";
  secondFuel?: ImportedFuelSource;
}

export interface ImportRowError {
  section: string;
  row: number;
  reason: "date" | "km" | "quantity" | "amount";
}

export interface ImportPreview {
  source: ImportSource;
  vehicle?: ImportedVehicle;
  fuelTable: CsvTable | null;
  fuelRows: ImportedFuelRow[];
  costRows: ImportedCostRow[];
  errors: ImportRowError[];
  skipped: number;
}

export interface ImportResult {
  rows: ImportedFuelRow[];
  /** Righe scartate perché senza data, km o litri validi. */
  skipped: number;
}

// Parole che identificano ogni colonna (minuscole, senza accenti). L'ordine conta:
// per il prezzo, "totale" va cercato prima di "prezzo" (che può essere al litro).
const FIELD_KEYWORDS: Record<CsvField, string[]> = {
  date: ["data", "date", "datum", "fecha", "дата", "tanggal"],
  km: ["odo", "odometer", "odometro", "contachilometri", "chilometraggio", "km", "kilometerstand", "mileage", "kilometraje", "quilometragem", "пробег"],
  liters: ["litri", "litres", "liters", "liter", "litros", "fuel (", "quantity", "quantita", "volume", "menge", "kwh", "kg", "chili", "кг", "литр"],
  totalCost: ["costo", "total cost", "totale", "total", "importo", "amount", "kosten", "betrag", "coste", "custo", "сумма", "price (optional)", "valore", "value", "valor", "montante", "preco total", "prezzo totale"],
  unitPrice: ["prezzo/l", "prezzo al litro", "prezzo/kg", "prezzo al kg", "price/l", "price/kg", "price per", "volumeprice", "unit price", "preis/l", "preis/kg", "precio/l", "preco/l", "prezzo unitario"],
  fullTank: ["pieno", "full", "voll", "lleno", "cheio", "полный"],
  notes: ["note", "notes", "notizen", "notas", "заметки", "catatan", "observacoes", "observações"],
  station: ["station", "distributore", "gas station", "posto", "posto de combustivel", "tankstelle", "estacion", "заправка", "city (optional)", "citta", "city", "localita", "location", "luogo", "place", "oficina", "workshop", "officina"],
  fuelType: ["fueltype", "fuel type", "tipo carburante", "tipo de combustivel", "carburante", "combustivel", "kraftstoff", "alimentazione"],
  missed: ["missed", "skipped", "saltato", "perdido"],
  title: ["title", "titolo", "description", "descrizione", "descricao", "service", "servizio", "servico", "intervento", "expense", "spesa", "despesa", "name", "nome"],
  category: ["category", "categoria", "kategorie", "costtypeid", "type", "tipo"],
  vehicleName: ["vehicle", "veicolo", "veiculo", "fahrzeug", "vehiculo", "автомобиль"],
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** Divide il testo CSV in righe e celle, con virgolette e separatore , ; o tabulazione. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const sample = clean.split(/\r?\n/).slice(0, 20).join("\n");
  const counts = { ",": 0, ";": 0, "\t": 0 } as Record<string, number>;
  for (const ch of sample) if (ch in counts) counts[ch]++;
  const sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

/** Indovina la colonna di ogni campo dai nomi dell'intestazione. */
export function detectMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  const norm = headers.map(normalize);
  const order: CsvField[] = ["date", "km", "unitPrice", "liters", "totalCost", "fullTank", "station", "fuelType", "missed", "notes", "category", "title", "vehicleName"];
  for (const field of order) {
    for (const keyword of FIELD_KEYWORDS[field]) {
      const idx = norm.findIndex((h, i) => !used.has(i) && (keyword.length <= 3 ? h === keyword || h.startsWith(`${keyword} `) || h.startsWith(`${keyword}(`) : h.includes(keyword)));
      if (idx !== -1) {
        mapping[field] = idx;
        used.add(idx);
        break;
      }
    }
  }
  return mapping;
}

/**
 * Trova la tabella dei rifornimenti: la prima riga che ha almeno una colonna
 * data e una km fa da intestazione; i dati finiscono alla riga vuota di fine
 * file o a una nuova sezione (Fuelio separa le sezioni con "## ...").
 */
export function findTable(rows: string[][]): CsvTable | null {
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0]?.startsWith("#")) continue;
    const m = detectMapping(rows[i]);
    if (m.date === undefined || m.km === undefined) continue;
    const data: string[][] = [];
    for (let j = i + 1; j < rows.length; j++) {
      if (rows[j][0]?.startsWith("#")) break;
      data.push(rows[j]);
    }
    return { headers: rows[i], rows: data };
  }
  return null;
}

/** Numero scritto all'italiana ("1.234,56") o all'inglese ("1,234.56"). */
export function parseNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else if (lastDot > lastComma && lastComma !== -1) s = s.replace(/,/g, "");
  else if (lastComma === -1 && (s.match(/\./g)?.length ?? 0) > 1) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Km: sono interi, quindi "1.250" o "1,250" sono migliaia, non decimali. */
export function parseKm(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const s = raw.replace(/[^\d.,]/g, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  return parseNumber(raw);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Data in AAAA-MM-GG da "2026-03-15", "15/03/2026", "15.03.2026", "15-03-26", con o senza ora. */
export function parseDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s);
  if (m) {
    let [a, b] = [+m[1], +m[2]];
    const year = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    // Giorno prima del mese (uso europeo); se il secondo numero è > 12 è per forza mese/giorno.
    if (b > 12 && a <= 12) [a, b] = [b, a];
    return valid(year, b, a);
  }
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1950 || y > 2100) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** Data secondo il formato dichiarato da Fuelio (ImportCSVDateFormat), es. dd/MM/yyyy. */
export function parseDateWithFormat(raw: string | undefined, format: string | undefined): string | null {
  if (!raw || !format) return parseDate(raw);
  const parts = raw.trim().split(/[-/. ]+/).filter(Boolean);
  const tokens = format.toLowerCase().split(/[-/. ]+/).filter(Boolean);
  if (parts.length < 3 || tokens.length < 3) return parseDate(raw);
  const get = (prefix: string) => {
    const i = tokens.findIndex((t) => t.startsWith(prefix));
    return i >= 0 ? Number(parts[i]) : NaN;
  };
  let year = get("y");
  if (year < 100) year += 2000;
  return valid(year, get("m"), get("d")) ?? parseDate(raw);
}

function parseFull(raw: string | undefined): boolean {
  if (raw === undefined || raw.trim() === "") return true;
  return /^(1|si|sì|yes|y|true|x|ja|oui|sim|да|ya|vero|full|pieno)$/i.test(normalize(raw)) || normalize(raw) === "si";
}

function truthy(raw: string | undefined): boolean {
  return !!raw && /^(1|si|yes|y|true|x|ja|oui|sim|da|ya|vero)$/i.test(normalize(raw));
}

export function fuelSourceFromText(raw: string | undefined): ImportedFuelSource | undefined {
  if (!raw) return undefined;
  const v = normalize(raw).trim();
  const code = Number(v);
  if (Number.isFinite(code) && v !== "") {
    if (code >= 100 && code < 200) return "benzina";
    if (code >= 200 && code < 300) return "diesel";
    if (code >= 300 && code < 400) return "gpl";
    if (code >= 400 && code < 500) return "metano";
    if (code >= 500 && code < 600) return "elettrico";
  }
  if (/(diesel|gasolio|gasoleo|dizel)/.test(v)) return "diesel";
  if (/(gpl|lpg|autogas)/.test(v)) return "gpl";
  if (/(metano|cng|gnv|natural gas|gas natural)/.test(v)) return "metano";
  if (/(elettr|electric|eletric|kwh|ev\b)/.test(v)) return "elettrico";
  if (/(benzina|gasoline|petrol|gasolina|benzin|ethanol|etanol)/.test(v)) return "benzina";
  return undefined;
}

function unitFactors(headers: string[], mapping: ColumnMapping): { km: number; quantity: number } {
  const kmHeader = mapping.km !== undefined ? normalize(headers[mapping.km]) : "";
  const qHeader = mapping.liters !== undefined ? normalize(headers[mapping.liters]) : "";
  // Metano (kg) ed elettrico (kWh): mai conversione galloni->litri.
  if (/(^|[^a-z])(kg|kwh|chili)([^a-z]|$)/.test(qHeader)) {
    return { km: /(^|[^a-z])(mi|mile|miles|milha|milhas)([^a-z]|$)/.test(kmHeader) ? 1.609344 : 1, quantity: 1 };
  }
  return {
    km: /(^|[^a-z])(mi|mile|miles|milha|milhas)([^a-z]|$)/.test(kmHeader) ? 1.609344 : 1,
    quantity: /us gallons|us gallon|gallons \(us\)/.test(qHeader)
      ? 3.785411784
      : /imp gallons|imperial gallons|uk gallons/.test(qHeader)
        ? 4.54609
        : /(^|[^a-z])gal/.test(qHeader)
          ? 3.785411784
          : 1,
  };
}

export interface ConvertOptions {
  dateFormat?: string;
  section?: string;
}

/** Converte le righe della tabella in rifornimenti secondo la mappatura delle colonne. */
export function convertRowsWithErrors(table: CsvTable, mapping: ColumnMapping, options: ConvertOptions = {}): ImportResult & { errors: ImportRowError[] } {
  const rows: ImportedFuelRow[] = [];
  const errors: ImportRowError[] = [];
  const factors = unitFactors(table.headers, mapping);
  table.rows.forEach((r, index) => {
    const get = (f: CsvField) => (mapping[f] !== undefined ? r[mapping[f]!] : undefined);
    const date = parseDateWithFormat(get("date"), options.dateFormat);
    const rawKm = parseKm(get("km"));
    const rawQuantity = parseNumber(get("liters"));
    const km = rawKm === null ? null : rawKm * factors.km;
    const liters = rawQuantity === null ? null : rawQuantity * factors.quantity;
    let total = parseNumber(get("totalCost"));
    const unit = parseNumber(get("unitPrice"));
    if ((total === null || total <= 0) && unit !== null && rawQuantity !== null) total = unit * rawQuantity;
    const reason = !date ? "date" : km === null || km < 0 ? "km" : liters === null || liters <= 0 ? "quantity" : null;
    if (reason) {
      errors.push({ section: options.section ?? "fuel", row: index + 1, reason });
      return;
    }
    const station = get("station")?.trim();
    const ownNotes = get("notes")?.trim();
    const notes = [station, ownNotes].filter(Boolean).join(" · ") || undefined;
    const source = fuelSourceFromText(get("fuelType"));
    rows.push({
      date: date!,
      km: Math.round(km!),
      liters: Math.round(liters! * 100) / 100,
      totalCost: Math.round((total ?? 0) * 100) / 100,
      fullTank: parseFull(get("fullTank")),
      ...(notes ? { notes } : {}),
      ...(source ? { source } : {}),
      ...(truthy(get("missed")) ? { missedBefore: true } : {}),
    });
  });
  return { rows, skipped: errors.length, errors };
}

export function convertRows(table: CsvTable, mapping: ColumnMapping): ImportResult {
  const { rows, skipped } = convertRowsWithErrors(table, mapping);
  return { rows, skipped };
}

/** Tiene solo le righe non già presenti (stessa data e stessi km di un rifornimento esistente). */
export function withoutDuplicates(rows: ImportedFuelRow[], existing: { date: string; km: number }[], toLocalDate: (iso: string) => string): ImportedFuelRow[] {
  const keys = new Set(existing.map((e) => `${toLocalDate(e.date)}|${Math.round(e.km)}`));
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = `${r.date}|${r.km}`;
    if (keys.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const MAINTENANCE_WORDS = /(tagliando|manutenz|service|servico|wartung|mantenimiento|entretien|olio|oil|oleo|fren|brake|freio|gomm|pneumat|tyre|tire|batter|revisione|inspection|mot\b|itv|riparaz|repair|reparo|filtro|filter|cinghia|belt|ammortizz|clutch|frizione)/;
const EXPENSE_WORDS = /(assicuraz|insurance|seguro|versicherung|bollo|tassa|tax|imposto|multa|fine|parcheggio|parking|estacionamento|pedaggio|toll|pedagio|lavaggio|wash|document)/;

export function classifyCost(title: string, category: string, sectionKind?: "maintenance" | "expense"): "maintenance" | "expense" {
  const text = normalize(`${category} ${title}`);
  if (EXPENSE_WORDS.test(text)) return "expense";
  if (sectionKind) return sectionKind;
  return MAINTENANCE_WORDS.test(text) ? "maintenance" : "expense";
}

export function convertCostRows(
  table: CsvTable,
  options: ConvertOptions & { sectionKind?: "maintenance" | "expense"; categories?: Map<string, string> } = {},
): { rows: ImportedCostRow[]; errors: ImportRowError[] } {
  const mapping = detectMapping(table.headers);
  if (mapping.totalCost === undefined) {
    const idx = table.headers.findIndex((h) => ["price", "cost", "amount", "valore", "valor", "importo"].includes(normalize(h)));
    if (idx >= 0) mapping.totalCost = idx;
  }
  const rows: ImportedCostRow[] = [];
  const errors: ImportRowError[] = [];
  const factors = unitFactors(table.headers, mapping);
  table.rows.forEach((r, index) => {
    const get = (f: CsvField) => (mapping[f] !== undefined ? r[mapping[f]!] : undefined);
    const date = parseDateWithFormat(get("date"), options.dateFormat);
    const rawKm = parseKm(get("km"));
    const amount = parseNumber(get("totalCost"));
    const reason = !date ? "date" : amount === null || amount < 0 ? "amount" : null;
    if (reason) {
      errors.push({ section: options.section ?? "costs", row: index + 1, reason });
      return;
    }
    const rawCategory = get("category")?.trim() ?? "";
    const category = options.categories?.get(rawCategory) ?? rawCategory;
    const title = get("title")?.trim() || category || "—";
    const workshop = get("station")?.trim();
    const notes = get("notes")?.trim();
    rows.push({
      kind: classifyCost(title, category, options.sectionKind),
      date: date!,
      km: rawKm === null ? 0 : Math.round(rawKm * factors.km),
      title,
      category: category || title,
      amount: Math.round(amount! * 100) / 100,
      ...(notes ? { notes } : {}),
      ...(workshop ? { workshop } : {}),
    });
  });
  return { rows, errors };
}

/** Drivvo scrive una riga per lavoro: stessa visita = una manutenzione con titoli uniti. */
export function groupServiceRows(rows: ImportedCostRow[]): ImportedCostRow[] {
  const grouped = new Map<string, ImportedCostRow>();
  const out: ImportedCostRow[] = [];
  for (const row of rows) {
    if (row.kind !== "maintenance") {
      out.push(row);
      continue;
    }
    const key = `${row.date}|${row.km}|${normalize(row.workshop ?? "")}`;
    const prev = grouped.get(key);
    if (!prev) {
      const copy = { ...row };
      grouped.set(key, copy);
      out.push(copy);
    } else {
      if (!normalize(prev.title).includes(normalize(row.title))) prev.title = `${prev.title}, ${row.title}`;
      prev.amount = Math.round((prev.amount + row.amount) * 100) / 100;
      if (row.notes && !(prev.notes ?? "").includes(row.notes)) prev.notes = [prev.notes, row.notes].filter(Boolean).join(" · ");
    }
  }
  return out;
}

export function costKey(row: Pick<ImportedCostRow, "date" | "km" | "amount" | "title">): string {
  return `${row.date}|${row.km}|${row.amount.toFixed(2)}|${normalize(row.title)}`;
}

export function withoutCostDuplicates(
  rows: ImportedCostRow[],
  existing: { date: string; km: number; amount: number; title: string; kind?: "maintenance" | "expense" }[],
  toLocalDate: (iso: string) => string,
): ImportedCostRow[] {
  const keyOf = (r: { date: string; km: number; amount: number; title: string; kind?: string }) =>
    r.kind === "expense" ? `${r.date}|${r.amount.toFixed(2)}|${normalize(r.title)}` : costKey(r);
  const keys = new Set(existing.map((e) => keyOf({ ...e, date: toLocalDate(e.date) })));
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = keyOf(r);
    if (keys.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

interface Section {
  name: string;
  kind: "vehicle" | "fuel" | "categories" | "costs" | "maintenance" | "expense" | "other";
  table: CsvTable | null;
}

function sectionKind(raw: string): Section["kind"] {
  const s = normalize(raw).replace(/^#+\s*/, "");
  if (/vehicle|veicolo|veiculo|fahrzeug|vehiculo/.test(s)) return "vehicle";
  if (/costcategor|categor/.test(s)) return "categories";
  if (/^(log|refuel|riforniment|abastecimento|betankung|repostaje|ravitaillement)/.test(s)) return "fuel";
  if (/service|servizi|manutenz|servico|wartung|mantenimiento|entretien/.test(s)) return "maintenance";
  if (/expense|spes|despesa|ausgabe|gasto|depense/.test(s)) return "expense";
  if (/cost|costi|custos/.test(s)) return "costs";
  return "other";
}

function splitSections(rows: string[][]): Section[] {
  const sections: Section[] = [];
  let current: { name: string; kind: Section["kind"]; lines: string[][] } = { name: "", kind: "other", lines: [] };
  const flush = () => {
    if (!current.lines.length && !current.name) return;
    const headerIndex = current.lines.findIndex((r) => {
      const headers = r.map(normalize);
      // Sezioni Fuelio senza colonna data: Vehicle (Name/Make/Model) e
      // CostCategories (CostTypeID,Name) vanno riconosciute dalle loro colonne,
      // altrimenti la mappa id categoria -> nome resta vuota.
      if (current.kind === "categories") {
        return headers.some((h) => h === "costtypeid" || h === "id") && headers.some((h) => ["name", "nome", "title", "titolo"].includes(h));
      }
      if (current.kind === "vehicle") {
        return headers.some((h) => ["name", "nome", "make", "model"].includes(h));
      }
      const m = detectMapping(r);
      return m.date !== undefined && (m.km !== undefined || m.totalCost !== undefined);
    });
    sections.push({
      name: current.name,
      kind: current.kind,
      table: headerIndex >= 0 ? { headers: current.lines[headerIndex], rows: current.lines.slice(headerIndex + 1) } : null,
    });
  };
  for (const row of rows) {
    const first = row[0]?.trim() ?? "";
    const restEmpty = row.slice(1).every((c) => !c.trim());
    const marker = first.startsWith("#") || (restEmpty && sectionKind(first) !== "other" && first.length <= 40);
    if (marker) {
      flush();
      current = { name: first.replace(/^#+\s*/, ""), kind: sectionKind(first), lines: [] };
    } else {
      const m = detectMapping(row);
      const isHeader = m.date !== undefined && (m.liters !== undefined || m.totalCost !== undefined);
      const alreadyHasHeader = current.lines.some((r) => {
        const mm = detectMapping(r);
        return mm.date !== undefined && (mm.liters !== undefined || mm.totalCost !== undefined);
      });
      if (isHeader && alreadyHasHeader && current.kind === "other") {
        flush();
        current = { name: "", kind: "other", lines: [row] };
      } else {
        current.lines.push(row);
      }
    }
  }
  flush();
  return sections;
}

function rowObject(table: CsvTable, row: string[]): Record<string, string> {
  return Object.fromEntries(table.headers.map((h, i) => [normalize(h), row[i]?.trim() ?? ""]));
}

function vehicleFromFuelio(table: CsvTable | null): { vehicle?: ImportedVehicle; dateFormat?: string } {
  if (!table?.rows.length) return {};
  const v = rowObject(table, table.rows[0]);
  const name = v.name || [v.make, v.model].filter(Boolean).join(" ");
  if (!name) return { dateFormat: v.importcsvdateformat || undefined };
  const first = fuelSourceFromText(v.tank1type);
  const second = fuelSourceFromText(v.tank2type);
  const year = Number(v.year);
  return {
    dateFormat: v.importcsvdateformat || undefined,
    vehicle: {
      name,
      ...(v.plate ? { plate: v.plate } : {}),
      ...(Number.isFinite(year) && year >= 1950 ? { year } : {}),
      ...(first ? { fuelType: first } : {}),
      ...(second && second !== first ? { secondFuel: second } : {}),
    },
  };
}

function vehicleNameFromFile(fileName?: string): string | undefined {
  if (!fileName) return undefined;
  const base = fileName.replace(/\.[^.]+$/, "").replace(/^\d{8}[_-]\d{6}[_-]?/i, "").replace(/[_-]?drivvo$/i, "").replace(/[_-]+/g, " ").trim();
  return base && !/^drivvo$/i.test(base) ? base : undefined;
}

/**
 * Anteprima completa senza salvare nulla: Fuelio a sezioni (## Vehicle/Log/
 * CostCategories/Costs), Drivvo a sezioni rifornimenti/servizi/spese con
 * intestazioni nella lingua dell'app, oppure CSV generico mappabile a mano.
 */
export function parseImportFile(text: string, fileName?: string): ImportPreview {
  const parsed = parseCsv(text);
  const sections = splitSections(parsed);
  const isFuelio = sections.some((s) => s.kind === "vehicle") && sections.some((s) => s.kind === "fuel");
  const hasDrivvoSections = sections.some((s) => ["maintenance", "expense"].includes(s.kind)) || /drivvo/i.test(fileName ?? "");
  const source: ImportSource = isFuelio ? "fuelio" : hasDrivvoSections ? "drivvo" : "generic";

  let vehicle: ImportedVehicle | undefined;
  let dateFormat: string | undefined;
  const vehicleSection = sections.find((s) => s.kind === "vehicle");
  if (vehicleSection) ({ vehicle, dateFormat } = vehicleFromFuelio(vehicleSection.table));

  const categories = new Map<string, string>();
  for (const section of sections.filter((s) => s.kind === "categories" && s.table)) {
    for (const row of section.table!.rows) {
      const obj = rowObject(section.table!, row);
      const id = obj.costtypeid || obj.id || row[0];
      const name = obj.name || obj.nome || row[1];
      if (id && name) categories.set(id.trim(), name.trim());
    }
  }

  let fuelTable: CsvTable | null = null;
  const fuelRows: ImportedFuelRow[] = [];
  const costRows: ImportedCostRow[] = [];
  const errors: ImportRowError[] = [];

  for (const section of sections) {
    if (!section.table) continue;
    const mapping = detectMapping(section.table.headers);
    const looksFuel = mapping.liters !== undefined && mapping.date !== undefined;
    if (section.kind === "fuel" || (section.kind === "other" && looksFuel && !fuelTable)) {
      fuelTable = section.table;
      const converted = convertRowsWithErrors(section.table, mapping, { dateFormat, section: section.name || "fuel" });
      fuelRows.push(...converted.rows);
      errors.push(...converted.errors);
      if (!vehicle && mapping.vehicleName !== undefined) {
        const name = section.table.rows.map((r) => r[mapping.vehicleName!]?.trim()).find(Boolean);
        if (name) vehicle = { name };
      }
    } else if (["costs", "maintenance", "expense"].includes(section.kind) || (section.kind === "other" && mapping.date !== undefined && mapping.totalCost !== undefined && !looksFuel)) {
      const converted = convertCostRows(section.table, {
        dateFormat,
        section: section.name || "costs",
        sectionKind: section.kind === "maintenance" ? "maintenance" : section.kind === "expense" ? "expense" : undefined,
        categories,
      });
      costRows.push(...converted.rows);
      errors.push(...converted.errors);
    }
  }

  if (!fuelTable && !costRows.length) {
    const table = findTable(parsed);
    if (table) {
      fuelTable = table;
      const converted = convertRowsWithErrors(table, detectMapping(table.headers), { dateFormat, section: "fuel" });
      fuelRows.push(...converted.rows);
      errors.push(...converted.errors);
    }
  }
  if (!vehicle) {
    const name = vehicleNameFromFile(fileName);
    if (name && source === "drivvo") vehicle = { name };
  }
  const groupedCosts = groupServiceRows(costRows);
  return { source, vehicle, fuelTable, fuelRows, costRows: groupedCosts, errors, skipped: errors.length };
}
