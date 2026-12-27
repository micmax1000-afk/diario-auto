import { describe, expect, it } from "vitest";
import { parseVoiceEntry } from "../voiceEntry";

const today = new Date(2026, 11, 27); // 27 dicembre 2026

describe("voce spese e scadenze", () => {
  it("spesa bollo 180 euro", () => {
    expect(parseVoiceEntry("spesa bollo 180 euro", today)).toEqual({
      kind: "expense",
      category: "bollo",
      description: "Bollo",
      amount: 180,
    });
  });

  it("importo a parole e con virgola", () => {
    expect(parseVoiceEntry("pagato assicurazione quattrocentoventi euro", today)).toMatchObject({
      kind: "expense",
      category: "assicurazione",
      amount: 420,
    });
    expect(parseVoiceEntry("spesa pedaggio 12,50 euro", today)).toMatchObject({ amount: 12.5, category: "altro" });
  });

  it("revisione il 15 marzo: anno prossimo se già passata", () => {
    const r = parseVoiceEntry("revisione il 15 marzo", today);
    expect(r?.kind).toBe("reminder");
    if (r?.kind === "reminder") {
      expect(r.label).toBe("Revisione");
      expect(new Date(r.dueDate).getFullYear()).toBe(2027);
      expect(new Date(r.dueDate).getMonth()).toBe(2);
      expect(new Date(r.dueDate).getDate()).toBe(15);
    }
  });

  it("scadenza con anno esplicito e data numerica", () => {
    const r = parseVoiceEntry("scadenza bollo 31/01/2027", today);
    expect(r).toMatchObject({ kind: "reminder", label: "Bollo" });
    if (r?.kind === "reminder") expect(new Date(r.dueDate).getFullYear()).toBe(2027);
  });

  it("le frasi da rifornimento restano al parser carburante", () => {
    expect(parseVoiceEntry("20 euro a 1,85 al litro, pieno", today)).toBeNull();
    expect(parseVoiceEntry("ricarica 30 kwh a casa", today)).toBeNull();
  });

  it("frasi senza importo né data non salvano nulla", () => {
    expect(parseVoiceEntry("bollo", today)).toBeNull();
    expect(parseVoiceEntry("ciao come va", today)).toBeNull();
  });
});
