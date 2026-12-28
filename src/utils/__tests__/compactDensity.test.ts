import { describe, expect, it } from "vitest";
// I tipi dell'app sono solo browser (vite/client): questi import Node servono
// solo al test, che gira in Vitest/Node. In Vitest l'import `?raw` di un CSS
// restituisce una stringa vuota, quindi il file va letto da disco.
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { readFileSync } from "node:fs";
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { dirname, resolve } from "node:path";
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { fileURLToPath } from "node:url";

const css: string = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../../modern.css"),
  "utf8",
);

// Contratto grafico della densità compatta: il CSS è l'unica fonte, i test
// impediscono regressioni su zoom, parole spezzate e target di tocco.
const compact = css.slice(css.indexOf("Densità compatta globale"));

describe("densità compatta globale", () => {
  it("riduce la base rem e tiene il testo grande più grande della normale", () => {
    expect(compact).toContain(":root { font-size: 92.5%; }");
    expect(compact).toContain(':root[data-text="large"] { font-size: 104%; }');
  });

  it("segmenti Auto e tessere Registra non spezzano le parole", () => {
    expect(compact).toMatch(/\.auto-segments \.period-filter__btn \{[^}]*white-space: normal;/s);
    expect(compact).toMatch(/\.auto-segments \.period-filter__btn \{[^}]*overflow: visible;/s);
    expect(compact).toContain('[dir="rtl"] .auto-segments .period-filter__btn { letter-spacing: normal; }');
    expect(compact).toMatch(/\.auto-segments \.period-filter__btn \{[^}]*font-size: clamp\([^)]*vw/s);
    expect(compact).toMatch(/\.add-sheet__tile \{[^}]*overflow-wrap: normal;/s);
    expect(compact).toMatch(/\.add-sheet__tile \{[^}]*word-break: normal;/s);
  });

  it("Garage: badge dentro la scheda, venduto a capo se la riga non ci sta", () => {
    expect(compact).toMatch(/\.vehicle-card__stamp \{[^}]*top: 0\.8rem;/s);
    expect(compact).toMatch(/\.vehicle-card__footer \{[^}]*gap: 0\.5rem;/s);
    expect(compact).toMatch(/\.vehicle-card__footer \{[^}]*flex-wrap: wrap;/s);
    expect(compact).toMatch(/\.vehicle-card__sold \{[^}]*white-space: nowrap;/s);
  });

  it("Home: scadenza lontana senza card annidata", () => {
    expect(compact).toContain(".upcoming-reminders:has(> .upcoming-reminders__far)");
    expect(compact).toMatch(/\.upcoming-reminders__far \{[^}]*background: transparent;/s);
    expect(compact).toMatch(/\.upcoming-reminders__far \{[^}]*box-shadow: none;/s);
  });

  it("target di tocco principali mai sotto 44px", () => {
    for (const selector of [".btn", ".btn--small", ".field input"]) {
      const escaped = selector.replace(".", "\\.");
      expect(compact).toMatch(new RegExp(`${escaped}[^{]*\\{[^}]*min-height: 44px;`, "s"));
    }
    expect(compact).toMatch(/\.settings-row \{[^}]*min-height: 48px;/s);
    expect(compact).toMatch(/\.big-btn \{[^}]*min-height: 48px;/s);
  });
});
