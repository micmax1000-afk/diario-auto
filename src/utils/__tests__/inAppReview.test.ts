import { describe, expect, it } from "vitest";
import { shouldAskReview } from "../inAppReview";

describe("richiesta recensione", () => {
  it("chiede solo dal terzo rifornimento in poi", () => {
    expect(shouldAskReview(0, false)).toBe(false);
    expect(shouldAskReview(2, false)).toBe(false);
    expect(shouldAskReview(3, false)).toBe(true);
    expect(shouldAskReview(10, false)).toBe(true);
  });

  it("non chiede mai una seconda volta", () => {
    expect(shouldAskReview(3, true)).toBe(false);
    expect(shouldAskReview(50, true)).toBe(false);
  });
});
