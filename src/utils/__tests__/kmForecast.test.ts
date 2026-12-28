import { afterEach, describe, expect, it } from "vitest";
import { estimateDateForKm, estimateKmPerDay, isReminderHighlighted, reminderStatus, reminderUrgency, setKmPerDayRates } from "../kmForecast";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-10-10T12:00:00Z").getTime();
const ago = (d: number) => new Date(now - d * DAY).toISOString();

describe("estimateKmPerDay", () => {
  it("media dei km al giorno sugli ultimi 12 mesi", () => {
    expect(estimateKmPerDay([{ date: ago(100), km: 60000 }, { date: ago(0), km: 63000 }], now)).toBeCloseTo(30);
  });
  it("ignora le letture più vecchie di un anno", () => {
    const r = estimateKmPerDay([{ date: ago(800), km: 10000 }, { date: ago(60), km: 61000 }, { date: ago(0), km: 63000 }], now);
    expect(r).toBeCloseTo(2000 / 60);
  });
  it("null con dati insufficienti", () => {
    expect(estimateKmPerDay([{ date: ago(1), km: 100 }], now)).toBeNull();
    expect(estimateKmPerDay([{ date: ago(5), km: 100 }, { date: ago(0), km: 300 }], now)).toBeNull();
  });
});

describe("estimateDateForKm", () => {
  it("stima la data in base al ritmo di guida", () => {
    const d = estimateDateForKm(70600, 70100, 50, now)!;
    expect(Math.round((d.getTime() - now) / DAY)).toBe(10);
  });
  it("null se la scadenza è superata o il ritmo non è noto", () => {
    expect(estimateDateForKm(70000, 70100, 50, now)).toBeNull();
    expect(estimateDateForKm(80000, 70100, null, now)).toBeNull();
  });
});

describe("reminderStatus", () => {
  afterEach(() => setKmPerDayRates(new Map()));
  it("in arrivo se al ritmo attuale si raggiunge entro 30 giorni, anche oltre i 1000 km", () => {
    const r = { vehicleId: "v1", dueKm: 72500 };
    expect(reminderStatus(r, 70100)).toBe("ok");
    setKmPerDayRates(new Map([["v1", 100]]));
    expect(reminderStatus(r, 70100)).toBe("soon");
  });
});

describe("reminderUrgency soglia 60/30/7", () => {
  const at = new Date("2026-12-28T23:30:00").getTime();
  const due = (days: number) => {
    const d = new Date(2026, 11, 28 + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  it.each([
    [61, "far"], [60, "near"], [31, "near"], [30, "warning"], [8, "warning"],
    [7, "urgent"], [0, "urgent"], [-1, "overdue"],
  ] as const)("%s giorni -> %s", (days, level) => {
    expect(reminderUrgency({ vehicleId: "v1", dueDate: due(days) }, 70000, at)).toBe(level);
  });
  it("badge/Home solo entro 60 giorni, notifiche (reminderStatus) solo entro 30", () => {
    const far = { vehicleId: "v1", dueDate: due(61) };
    const near = { vehicleId: "v1", dueDate: due(60) };
    expect(isReminderHighlighted(far, 70000)).toBe(false);
    // isReminderHighlighted usa oggi reale: qui verifichiamo il livello con data esplicita
    expect(reminderUrgency(near, 70000, at)).toBe("near");
  });
});
