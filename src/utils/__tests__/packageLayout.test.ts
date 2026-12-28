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
});
