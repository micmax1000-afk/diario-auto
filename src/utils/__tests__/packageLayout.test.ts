import { describe, expect, it } from "vitest";
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { readFileSync } from "node:fs";
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { dirname, resolve } from "node:path";
// @ts-ignore -- modulo Node, tipi non inclusi nel tsconfig dell'app
import { fileURLToPath } from "node:url";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path: string): string => readFileSync(resolve(src, path), "utf8");
const bottomTabBar = read("components/BottomTabBar.tsx");
const vehicleForm = read("components/VehicleForm.tsx");
const dashboard = read("components/Dashboard.tsx");
const app = read("App.tsx");
const main = read("main.tsx");
const packageCss = read("package.css");

describe("barra inferiore e selezione auto Home", () => {
  it("OBD2 in barra al posto di Scadenze, badge scadenze su Auto", () => {
    expect(bottomTabBar).toContain('{tab("obd", "OBD2", t("utilities.obdLive"))}');
    expect(bottomTabBar).not.toContain('{tab("scadenze"');
    expect(bottomTabBar).toContain('{id === "auto" && urgentCount > 0');
  });

  it("Home A: nome su una riga e frecce piccole", () => {
    expect(packageCss).toMatch(/\.home-vehicle__text b\{[^}]*white-space:nowrap;[^}]*text-overflow:ellipsis\}/s);
    expect(packageCss).toMatch(/\.home-vehicle__switch button\{width:34px;height:34px;/s);
  });

  it("colore auto sempre visibile in cima all'aspetto, anche senza tipo o con foto", () => {
    expect(vehicleForm).not.toContain("{bodyType && !photo && (");
    expect(vehicleForm.indexOf('className="field vform-car-color"')).toBeLessThan(
      vehicleForm.indexOf('t("vehicleForm.colorTitle")'),
    );
    expect(vehicleForm).toContain("carColor: carColor ?? DEFAULT_CAR_COLOR");
  });

  it("prima auto: hook Dashboard prima del ritorno senza veicolo, niente schermo bianco", () => {
    expect(dashboard.indexOf("const dragRef")).toBeLessThan(dashboard.indexOf("if (!current)"));
    expect(dashboard.indexOf("const [draggingId")).toBeLessThan(dashboard.indexOf("if (!current)"));
    expect(main).toContain("<ErrorBoundary><App /></ErrorBoundary>");
  });

  it("salvataggio veicolo: database prima della chiusura, errore nel form", () => {
    expect(app.indexOf("await putVehicle(vehicle);")).toBeLessThan(app.indexOf("setShowNewVehicleForm(false);", app.indexOf("await putVehicle(vehicle);")));
    expect(vehicleForm).toContain("await onSave(vehicle);");
    expect(vehicleForm).toContain('t("vehicleForm.saveFailed"');
  });

  it("scritte a voce tradotte nelle 8 lingue, widget non in italiano", () => {
    for (const lang of ["es", "fr", "pt", "de", "ru", "id", "hi", "ar"]) {
      const locale = JSON.parse(read(`i18n/locales/${lang}.json`));
      expect(locale.voiceFuel.speak).not.toBe("Speak");
      expect(locale.voiceFuel.continue).not.toBe("Check and save");
      expect(locale.voiceFuel.kmSuffix).toContain("{{said}}");
      expect(locale.voiceFuel.kmJump).toContain("{{distance}}");
      expect(locale.widget.voice).not.toBe("A voce");
      expect(locale.vehicleForm.saveFailed).toBeTruthy();
    }
  });

  it("ingranaggio Personalizza piccolo in alto sulla Home, etichetta corta 10 lingue", () => {
    expect(app).toContain('className="app-topbar__customize"');
    expect(app).toContain('mainTab === "home"');
    expect(app).toContain('t("homeCustomize.short")');
    expect(packageCss).toMatch(/\.app-topbar__customize\{[^}]*margin-inline-start:auto;[^}]*min-height:44px;[^}]*font-size:\.78rem;/s);
    expect(packageCss).toMatch(/\.app-topbar__customize svg\{width:15px;height:15px;/s);
    for (const lang of ["it", "en", "es", "fr", "pt", "de", "ru", "id", "hi", "ar"]) {
      const locale = JSON.parse(read(`i18n/locales/${lang}.json`));
      expect(locale.homeCustomize.short).toBeTruthy();
      expect(locale.homeCustomize.short.length).toBeLessThan(locale.homeCustomize.title.length);
    }
  });
});
