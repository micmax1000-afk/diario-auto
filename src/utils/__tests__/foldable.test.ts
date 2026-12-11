import { describe, expect, it } from "vitest";
import { detectFold, type FoldSegment } from "../foldable";

const left: FoldSegment = { x: 0, y: 0, width: 1350, height: 1800 };
const right: FoldSegment = { x: 1434, y: 0, width: 1350, height: 1800 };
const top: FoldSegment = { x: 0, y: 0, width: 1800, height: 900 };
const bottom: FoldSegment = { x: 0, y: 984, width: 1800, height: 900 };

describe("detectFold", () => {
  it("senza segmenti non fa nulla", () => {
    expect(detectFold(null)).toBe(null);
    expect(detectFold(undefined)).toBe(null);
    expect(detectFold([])).toBe(null);
  });

  it("con un solo segmento (schermo unico) non fa nulla", () => {
    expect(detectFold([left])).toBe(null);
  });

  it("rileva una cerniera verticale tra due schermi affiancati", () => {
    expect(detectFold([left, right])).toEqual({
      orientation: "vertical",
      foldStart: 1350,
      foldSize: 84,
      foldEnd: 1434,
      segmentStart: 0,
      segmentSize: 1350,
    });
  });

  it("rileva una cerniera orizzontale tra due schermi sovrapposti", () => {
    expect(detectFold([top, bottom])).toEqual({
      orientation: "horizontal",
      foldStart: 900,
      foldSize: 84,
      foldEnd: 984,
      segmentStart: 0,
      segmentSize: 900,
    });
  });

  it("due segmenti senza spazio tra loro non sono una cerniera", () => {
    expect(
      detectFold([left, { x: 1350, y: 0, width: 1350, height: 1800 }]),
    ).toBe(null);
  });

  it("segmenti non allineati non sono una cerniera", () => {
    expect(
      detectFold([left, { x: 1400, y: 100, width: 1350, height: 1700 }]),
    ).toBe(null);
  });
});
