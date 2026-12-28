import type { FuelEntry, ChargingEntry, MaintenanceEntry, ExpenseEntry, FuelSource, FuelType, Vehicle } from "../types";

export interface ConsumptionPoint {
  fromKm: number;
  toKm: number;
  date: string;
  liters: number;
  kmPerLiter: number;
  litersPer100Km: number;
  source: FuelSource;
  costPerKm: number;
}

/**
 * Calcola il consumo tra rifornimenti "pieno" consecutivi con la stessa alimentazione.
 * Metodo standard "da pieno a pieno": il pieno precedente segna il punto di
 * partenza; il carburante consumato per percorrere la distanza è quello
 * versato in tutti i rifornimenti successivi fino al pieno attuale compreso
 * (anche i parziali fatti in mezzo, altrimenti il consumo risulterebbe più
 * basso del reale).
 * Un rifornimento segnato "ho saltato un rifornimento" azzera il tratto in corso.
 */
export function calculateConsumption(entries: FuelEntry[]): ConsumptionPoint[] {
  const sorted = [...entries].sort((a, b) => a.km - b.km);
  const points: ConsumptionPoint[] = [];

  // raggruppa per fonte energetica, perché il consumo va confrontato entro la stessa alimentazione
  const bySource = new Map<FuelSource, FuelEntry[]>();
  for (const e of sorted) {
    if (!bySource.has(e.source)) bySource.set(e.source, []);
    bySource.get(e.source)!.push(e);
  }

  for (const [source, list] of bySource) {
    let prevFull: FuelEntry | null = null;
    let liters = 0;
    let cost = 0;
    for (const curr of list) {
      // Voci impossibili (km o quantità a zero/negativi): non devono
      // falsare il tratto in corso né azzerarlo.
      if (!(curr.km >= 0) || !(curr.liters > 0)) continue;
      // Rifornimento saltato prima di questo: il tratto non è affidabile, il calcolo riparte da qui.
      if (curr.missedBefore) {
        liters = 0;
        cost = 0;
        prevFull = curr.fullTank ? curr : null;
        continue;
      }
      if (!prevFull) {
        if (curr.fullTank) prevFull = curr;
        continue;
      }
      liters += curr.liters;
      cost += curr.totalCost;
      if (!curr.fullTank) continue;

      const distance = curr.km - prevFull.km;
      // Due pieni alla stessa lettura km: il carburante versato non si perde,
      // resta nel tratto che si chiuderà al prossimo pieno con km maggiori.
      if (distance <= 0) continue;
      if (liters > 0) {
        points.push({
          fromKm: prevFull.km,
          toKm: curr.km,
          date: curr.date,
          liters,
          kmPerLiter: distance / liters,
          litersPer100Km: (liters / distance) * 100,
          source,
          costPerKm: cost / distance,
        });
      }
      prevFull = curr;
      liters = 0;
      cost = 0;
    }
  }

  return points.sort((a, b) => a.toKm - b.toKm);
}

export interface ElectricConsumptionPoint {
  fromKm: number;
  toKm: number;
  date: string;
  kWh: number;
}

/**
 * Consumo delle elettriche tra una ricarica e la successiva: l'energia
 * caricata a una ricarica è quella usata dalla ricarica precedente.
 */
export function calculateElectricConsumption(entries: ChargingEntry[]): ElectricConsumptionPoint[] {
  const sorted = [...entries].filter((e) => e.kWh > 0 && e.km >= 0).sort((a, b) => a.km - b.km);
  const points: ElectricConsumptionPoint[] = [];
  let pendingKwh = 0;
  let segmentStartKm = sorted[0]?.km ?? 0;
  for (let i = 1; i < sorted.length; i++) {
    pendingKwh += sorted[i].kWh;
    // Ricariche alla stessa lettura km: l'energia non si perde, si somma
    // a quella del tratto che si chiude alla ricarica successiva.
    if (sorted[i].km <= segmentStartKm) continue;
    points.push({ fromKm: segmentStartKm, toKm: sorted[i].km, date: sorted[i].date, kWh: pendingKwh });
    pendingKwh = 0;
    segmentStartKm = sorted[i].km;
  }
  return points;
}


/** Unità della quantità per alimentazione: metano in kg, elettrico in kWh, resto in litri. */
export function quantityUnit(source: FuelSource | FuelType | undefined): "l" | "kg" | "kWh" {
  return source === "metano" ? "kg" : source === "elettrico" ? "kWh" : "l";
}

/** Unità del consumo ogni 100 km per alimentazione (mai l/100 per il metano). */
export function consumptionUnit(source: FuelSource | FuelType | undefined): "l/100" | "kg/100" | "kWh/100" {
  return `${quantityUnit(source)}/100` as "l/100" | "kg/100" | "kWh/100";
}

/**
 * Punti di consumo chiusi nel periodo: il calcolo va sempre fatto su tutto
 * lo storico (il pieno di partenza può stare prima del periodo), poi si
 * tengono solo i tratti chiusi dalla data indicata in poi.
 */
export function consumptionPointsSince<T extends { date: string }>(points: T[], from: Date | null): T[] {
  return from ? points.filter((p) => new Date(p.date) >= from) : points;
}

/** kWh ogni 100 km (null senza dati). */
export function averageElectricConsumption(points: ElectricConsumptionPoint[]): number | null {
  const distance = points.reduce((sum, p) => sum + (p.toKm - p.fromKm), 0);
  if (distance <= 0) return null;
  return (points.reduce((sum, p) => sum + p.kWh, 0) / distance) * 100;
}

/**
 * Alimentazione su cui calcolare il consumo "principale" di un veicolo.
 * Le auto a GPL o metano fanno anche qualche pieno di benzina: mescolare i
 * litri delle due alimentazioni darebbe un numero senza senso, quindi si usa
 * solo il GPL (o il metano). Per le altre nessun filtro.
 */
export function mainFuelSource(fuelType: FuelType | undefined): FuelSource | undefined {
  return fuelType === "gpl" || fuelType === "metano" ? fuelType : undefined;
}

/** Auto a doppia alimentazione (es. benzina + GPL). */
export function isBifuel(v: { secondFuel?: FuelSource } | undefined): boolean {
  return !!v?.secondFuel;
}

/** I due carburanti di una bifuel, nell'ordine [primo, secondo]; altrimenti null. */
export function bifuelSources(v: Pick<Vehicle, "fuelType" | "secondFuel"> | undefined): [FuelSource, FuelSource] | null {
  if (!v?.secondFuel || v.fuelType === "elettrico" || v.fuelType === "ibrido") return null;
  return [v.fuelType as FuelSource, v.secondFuel];
}

/**
 * Consumo da pieno a pieno per un veicolo. Con due serbatoi non si sa quanti km
 * siano stati fatti con ciascun carburante: il numero sarebbe sbagliato, quindi
 * per le bifuel non si calcola (restano precisi spesa e costo al km).
 */
export function vehicleConsumptionPoints(entries: FuelEntry[], v: { secondFuel?: FuelSource } | undefined): ConsumptionPoint[] {
  return isBifuel(v) ? [] : calculateConsumption(entries);
}

export interface EstimatedConsumption {
  /** Consumo stimato ogni 100 km (stessa unità del consumo misurato). */
  per100: number;
  /** Carburante immesso nel periodo usato per la stima. */
  quantity: number;
  /** Km del periodo usato per la stima. */
  distanceKm: number;
  /** Rifornimenti del periodo (primo escluso: segna l'inizio). */
  fills: number;
}

/**
 * Consumo STIMATO dai soli parziali, quando non esiste ancora un tratto
 * pieno-pieno misurato: carburante immesso dopo il primo rifornimento del
 * periodo diviso i km percorsi nello stesso periodo. È una stima dichiarata,
 * non una misura: il livello nel serbatoio a inizio/fine periodo è ignoto,
 * quindi va sempre mostrata con l'etichetta "Stimato" e mai usata per
 * avvisi anomalia o statistiche ufficiali. Appena un pieno chiude un tratto
 * misurato, la stima sparisce e resta il consumo vero.
 * Servono almeno 2 rifornimenti e 100 km, altrimenti il numero balla troppo.
 * Un rifornimento saltato fa ripartire il periodo; per le bifuel niente
 * stima (km per carburante ignoti, come per il consumo misurato).
 */
export function estimatedConsumption(
  entries: FuelEntry[],
  v: { fuelType?: FuelType; secondFuel?: FuelSource } | undefined,
): EstimatedConsumption | null {
  if (isBifuel(v)) return null;
  if (vehicleConsumptionPoints(entries, v).length > 0) return null;
  const source = mainFuelSource(v?.fuelType);
  const sorted = [...entries]
    .filter((e) => e.km >= 0 && e.liters > 0 && (!source || e.source === source))
    .sort((a, b) => a.km - b.km);
  let start: FuelEntry | null = null;
  let quantity = 0;
  let fills = 0;
  let lastKm = 0;
  for (const e of sorted) {
    if (e.missedBefore || !start) {
      start = e;
      quantity = 0;
      fills = 0;
      lastKm = e.km;
      continue;
    }
    if (e.km < lastKm) continue;
    quantity += e.liters;
    fills += 1;
    lastKm = e.km;
  }
  if (!start || fills < 1) return null;
  const distanceKm = lastKm - start.km;
  if (distanceKm < 100 || quantity <= 0) return null;
  return { per100: (quantity / distanceKm) * 100, quantity, distanceKm, fills };
}

export function averageConsumption(points: ConsumptionPoint[], source?: FuelSource): number | null {
  const filtered = source ? points.filter((p) => p.source === source) : points;
  if (filtered.length === 0) return null;
  const totalDistance = filtered.reduce((sum, p) => sum + (p.toKm - p.fromKm), 0);
  const totalLiters = filtered.reduce((sum, p) => sum + p.liters, 0);
  if (totalLiters === 0) return null;
  return totalDistance / totalLiters;
}

export interface VehicleCostSummary {
  fuelCost: number;
  chargingCost: number;
  maintenanceCost: number;
  expensesCost: number;
  totalCost: number;
  totalKm: number;
  costPerKm: number | null;
}

export function calculateVehicleCosts(
  fuelEntries: FuelEntry[],
  maintenanceEntries: MaintenanceEntry[],
  currentKm: number,
  expenseEntries: ExpenseEntry[] = [],
  chargingEntries: ChargingEntry[] = [],
): VehicleCostSummary {
  const fuelCost = fuelEntries.reduce((sum, e) => sum + e.totalCost, 0);
  const chargingCost = chargingEntries.reduce((sum, e) => sum + e.totalCost, 0);
  const maintenanceCost = maintenanceEntries.reduce((sum, e) => sum + e.cost, 0);
  const expensesCost = expenseEntries.reduce((sum, e) => sum + e.amount, 0);
  const totalCost = fuelCost + chargingCost + maintenanceCost + expensesCost;

  const allKm = [
    ...fuelEntries.map((e) => e.km),
    ...maintenanceEntries.map((e) => e.km),
    ...chargingEntries.map((e) => e.km),
  ];
  const minKm = allKm.length > 0 ? Math.min(...allKm) : currentKm;
  const totalKm = Math.max(currentKm - minKm, 0);

  return {
    fuelCost,
    chargingCost,
    maintenanceCost,
    expensesCost,
    totalCost,
    totalKm,
    costPerKm: totalKm > 0 ? totalCost / totalKm : null,
  };
}

/** Giorni di calendario tra oggi e la scadenza: stesso numero in Home, Auto e notifiche, a qualsiasi ora. */
export function calendarDaysUntil(dueDate: string, now: number = Date.now()): number {
  const due = new Date(dueDate);
  const today = new Date(now);
  const dueDay = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueDay - todayDay) / (1000 * 60 * 60 * 24));
}

export type ReminderUrgency = "far" | "near" | "warning" | "urgent" | "overdue";

/** Soglia unica scadenze: >60 neutra, <=60 evidenziata, <=30 arancione, <=7 rossa. */
export function reminderUrgencyForDays(days: number): ReminderUrgency {
  if (days < 0) return "overdue";
  if (days <= 7) return "urgent";
  if (days <= 30) return "warning";
  if (days <= 60) return "near";
  return "far";
}

export function isReminderDue(dueDate?: string, dueKm?: number, currentKm?: number, warningDays = 30, warningKm = 1000): "overdue" | "soon" | "ok" {
  let status: "overdue" | "soon" | "ok" = "ok";

  if (dueDate) {
    const diffDays = calendarDaysUntil(dueDate);
    if (diffDays < 0) status = "overdue";
    else if (diffDays <= warningDays) status = "soon";
  }

  if (dueKm !== undefined && currentKm !== undefined) {
    const diffKm = dueKm - currentKm;
    if (diffKm < 0) status = "overdue";
    else if (diffKm <= warningKm && status === "ok") status = "soon";
  }

  return status;
}

// ---------- Raggruppamento mensile (liste rifornimenti/ricarica) ----------

export interface MonthGroup<T> {
  key: string; // "2026-08"
  label: string; // "Agosto 2026"
  entries: T[];
}

export function groupByMonth<T>(entries: T[], getDate: (e: T) => string, locale = "it-IT"): MonthGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const entry of entries) {
    const d = new Date(getDate(entry));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const list = map.get(key) ?? [];
    list.push(entry);
    map.set(key, list);
  }
  const groups = Array.from(map.entries()).map(([key, groupEntries]) => {
    const [year, month] = key.split("-");
    const d = new Date(Number(year), Number(month) - 1, 1);
    return {
      key,
      label: d.toLocaleDateString(locale, { month: "long", year: "numeric" }),
      entries: groupEntries,
    };
  });
  return groups.sort((a, b) => b.key.localeCompare(a.key));
}

export interface ConsumptionAlert {
  recent: number; // l/100 km degli ultimi due pieni
  usual: number; // l/100 km dei pieni precedenti
  increasePct: number;
  /** km dell'ultimo pieno: serve a non riproporre lo stesso avviso dopo che è stato chiuso. */
  atKm: number;
}

/**
 * Avvisa se il consumo degli ultimi due pieni è peggiorato di almeno il 15%
 * rispetto alla media dei pieni precedenti (servono almeno 5 tratti misurati).
 */
export function consumptionAlert(points: ConsumptionPoint[], threshold = 0.15): ConsumptionAlert | null {
  const sorted = [...points].sort((a, b) => a.toKm - b.toKm);
  if (sorted.length < 5) return null;
  const per100 = (list: ConsumptionPoint[]) => {
    const km = list.reduce((s, p) => s + (p.toKm - p.fromKm), 0);
    const liters = list.reduce((s, p) => s + p.liters, 0);
    return km > 0 ? (liters / km) * 100 : null;
  };
  const recent = per100(sorted.slice(-2));
  const usual = per100(sorted.slice(-10, -2));
  if (!recent || !usual) return null;
  const increase = (recent - usual) / usual;
  if (increase < threshold) return null;
  return { recent, usual, increasePct: Math.round(increase * 100), atKm: sorted[sorted.length - 1].toKm };
}

/**
 * Serve ricordare di segnare "Pieno"? Il consumo si calcola solo tra due pieni:
 * se ci sono almeno 3 rifornimenti e nessun pieno, o 3 di fila dopo l'ultimo pieno,
 * il consumo resta fermo.
 */
export function needsFullTankHint(entries: Pick<FuelEntry, "km" | "fullTank">[]): boolean {
  if (entries.length < 3) return false;
  const sorted = [...entries].sort((a, b) => a.km - b.km);
  let sinceFull = 0;
  for (const e of sorted) sinceFull = e.fullTank ? 0 : sinceFull + 1;
  return sinceFull >= 3;
}

/**
 * I km dall'ultimo rifornimento sono molti più del solito? Allora forse un
 * rifornimento non è stato registrato. Confronta con la mediana degli ultimi
 * tratti (servono almeno 3 tratti per avere un "solito").
 */
export function suspectMissedFill(entries: Pick<FuelEntry, "km">[], newKm: number): number | null {
  const kms = [...entries].map((e) => e.km).filter((k) => k < newKm).sort((a, b) => a - b);
  if (kms.length < 4) return null;
  const gaps = kms.slice(1).map((k, i) => k - kms[i]).filter((g) => g > 0).slice(-8);
  if (gaps.length < 3) return null;
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const gap = newKm - kms[kms.length - 1];
  return median > 0 && gap >= median * 1.8 && gap >= 300 ? gap : null;
}

/** Km percorsi in un mese (AAAA-MM): lettura più alta del mese meno la più alta dei mesi precedenti. */
export function kmDrivenInMonth(readings: { date: string; km: number }[], month: string): number | null {
  let inMonth = -Infinity;
  let before = -Infinity;
  for (const r of readings) {
    const key = r.date.slice(0, 7);
    if (key === month) inMonth = Math.max(inMonth, r.km);
    else if (key < month) before = Math.max(before, r.km);
  }
  if (!Number.isFinite(inMonth) || !Number.isFinite(before) || inMonth <= before) return null;
  return inMonth - before;
}

/** Costo al km di un mese: spesa del mese / km percorsi nel mese (come Statistiche). */
export function monthCostPerKm(monthSpend: number, readings: { date: string; km: number }[], month: string): number | null {
  const km = kmDrivenInMonth(readings, month);
  return km && km > 0 ? monthSpend / km : null;
}
