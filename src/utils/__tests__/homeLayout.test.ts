import { describe, it, expect } from "vitest";
import {
  normalizeHomeLayout,
  moveHomeSection,
  moveHomeSectionTo,
  toggleHomeSection,
  HOME_SECTIONS,
  HOME_SHORTCUT_SECTIONS,
  shouldOpenHomeCustomize,
  consumeHomeCustomizeSignal,
} from "../homeLayout";

describe("homeLayout", () => {
  it("normalizza e aggiunge sezioni mancanti", () => {
    const l = normalizeHomeLayout({ order: ["costs", "x"], hidden: ["fuel", "fuel"] });
    expect(l.order[0]).toBe("costs");
    expect(l.order).toHaveLength(HOME_SECTIONS.length);
    expect(l.hidden).toContain("fuel");
  });

  it("Personalizza: segnale consumato, Fatto non si riapre al rimontaggio", () => {
    let signal = 1;
    expect(shouldOpenHomeCustomize(signal)).toBe(true);
    signal = consumeHomeCustomizeSignal();
    expect(shouldOpenHomeCustomize(signal)).toBe(false);
    expect(shouldOpenHomeCustomize(0)).toBe(false);
  });

  it("scorciatoie nascoste di default e nei layout vecchi", () => {
    expect(normalizeHomeLayout(null).hidden).toEqual(HOME_SHORTCUT_SECTIONS);
    const old = normalizeHomeLayout({
      order: ["charts", "reminders", "fuel", "costs", "trends", "latest"],
      hidden: [],
    });
    expect(old.hidden).toEqual(HOME_SHORTCUT_SECTIONS);
  });

  it("riordina su e giù e con trascinamento", () => {
    const l = normalizeHomeLayout(null);
    expect(moveHomeSection(l, "reminders", -1).order[0]).toBe("reminders");
    expect(moveHomeSection(l, "charts", -1)).toEqual(l);
    expect(moveHomeSectionTo(l, "latest", 0).order[0]).toBe("latest");
    expect(moveHomeSectionTo(l, "charts", 99).order.at(-1)).toBe("charts");
  });

  it("almeno una sezione visibile", () => {
    let l = normalizeHomeLayout(null);
    for (const id of HOME_SECTIONS.filter((id) => !l.hidden.includes(id))) {
      l = toggleHomeSection(l, id);
    }
    expect(l.hidden).toHaveLength(HOME_SECTIONS.length - 1);
    const visible = HOME_SECTIONS.filter((id) => !l.hidden.includes(id));
    expect(visible).toHaveLength(1);
    expect(toggleHomeSection(l, visible[0])).toEqual(l);
  });
});
