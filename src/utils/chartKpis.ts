/** Ultimo, media e migliore di una serie: la media può essere pesata. */
export function latestAverageBest(
  values: number[],
  best: "min" | "max",
  weights?: number[],
): { latest: number | null; average: number | null; best: number | null } {
  const clean = values.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return { latest: null, average: null, best: null };
  const w = weights && weights.length === values.length ? weights : null;
  const totalWeight = w ? w.reduce((a, x) => a + Math.max(0, x), 0) : 0;
  const average = w && totalWeight > 0
    ? values.reduce((a, v, i) => a + v * Math.max(0, w[i]), 0) / totalWeight
    : clean.reduce((a, v) => a + v, 0) / clean.length;
  return {
    latest: clean[clean.length - 1],
    average,
    best: best === "min" ? Math.min(...clean) : Math.max(...clean),
  };
}
