import { describe, expect, it } from "vitest";
import { buildProblemReport } from "../reportProblem";

const labels = {
  title: "Segnalazione Diario Auto",
  description: "Descrizione",
  version: "Versione app",
  platform: "Piattaforma",
  language: "Lingua",
  theme: "Tema",
  textSize: "Dimensione testo",
};
const ctx = { appVersion: "1.0.109 (111)", platform: "android", language: "it", theme: "dark", textSize: "normal" };

describe("buildProblemReport", () => {
  it("include descrizione e dati tecnici, niente altro", () => {
    const r = buildProblemReport("La voce non capisce 1,85", ctx, labels);
    expect(r).toContain("La voce non capisce 1,85");
    expect(r).toContain("Versione app: 1.0.109 (111)");
    expect(r).toContain("Piattaforma: android");
    expect(r).not.toMatch(/km|targa|email|password/i);
  });

  it("descrizione vuota: solo dati tecnici, nessun blocco vuoto", () => {
    const r = buildProblemReport("   ", ctx, labels);
    expect(r).not.toContain("Descrizione:");
    expect(r).toContain("Lingua: it");
  });

  it("versione sconosciuta: trattino, mai undefined", () => {
    const r = buildProblemReport("", { ...ctx, appVersion: "" }, labels);
    expect(r).toContain("Versione app: -");
    expect(r).not.toContain("undefined");
  });
});
