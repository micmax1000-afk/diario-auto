export type AutoSegment = "scadenze" | "manutenzioni" | "spese" | "rifornimenti";

/** Vecchie rotte della barra precedente → segmento della scheda Auto unica. */
export function legacyRouteToAutoSegment(route: string): AutoSegment | null {
  switch (route) {
    case "movimenti":
    case "rifornimenti":
      return "rifornimenti";
    case "manutenzione":
    case "manutenzioni":
      return "manutenzioni";
    case "spese":
      return "spese";
    case "scadenze":
      return "scadenze";
    default:
      return null;
  }
}
