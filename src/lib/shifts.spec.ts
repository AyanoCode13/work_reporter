import { describe, expect, it } from "vitest";
import {
  assertShiftRange,
  cleanNote,
  durationMinutes,
  formatHours,
  rangesOverlap,
} from "./shifts";

const at = (iso: string) => new Date(iso);

describe("shift rules", () => {
  it("treats touching shifts as separate", () => {
    expect(
      rangesOverlap(
        { start: at("2026-12-15T07:00:00.000Z"), end: at("2026-12-15T11:00:00.000Z") },
        { start: at("2026-12-15T11:00:00.000Z"), end: at("2026-12-15T15:00:00.000Z") },
      ),
    ).toBe(false);
  });

  it("detects an overlap and an open shift that runs into a later one", () => {
    expect(
      rangesOverlap(
        { start: at("2026-12-15T07:00:00.000Z"), end: at("2026-12-15T12:00:00.000Z") },
        { start: at("2026-12-15T11:00:00.000Z"), end: at("2026-12-15T15:00:00.000Z") },
      ),
    ).toBe(true);
    expect(
      rangesOverlap(
        { start: at("2026-12-15T07:00:00.000Z"), end: null },
        { start: at("2026-12-15T18:00:00.000Z"), end: at("2026-12-15T20:00:00.000Z") },
      ),
    ).toBe(true);
    expect(
      rangesOverlap(
        { start: at("2026-12-15T12:00:00.000Z"), end: null },
        { start: at("2026-12-15T07:00:00.000Z"), end: at("2026-12-15T11:00:00.000Z") },
      ),
    ).toBe(false);
  });

  it("requires the end to be after the start", () => {
    const start = at("2026-12-15T07:00:00.000Z");
    expect(assertShiftRange(start, at("2026-12-15T07:00:00.000Z"))).toBe(
      "End must be after start.",
    );
    expect(assertShiftRange(start, null)).toBeNull();
  });

  it("formats durations and rejects a long note", () => {
    expect(durationMinutes(at("2026-12-15T07:00:00.000Z"), at("2026-12-15T15:30:00.000Z"))).toBe(
      510,
    );
    expect(formatHours(510)).toBe("8h 30m");
    expect(formatHours(45)).toBe("45m");
    expect(formatHours(120)).toBe("2h");
    expect(cleanNote("  floor  ")).toEqual({ note: "floor" });
    expect(cleanNote("   ")).toEqual({ note: null });
    expect(cleanNote("x".repeat(501))).toEqual({
      error: "Note must be 500 characters or fewer.",
    });
  });
});
