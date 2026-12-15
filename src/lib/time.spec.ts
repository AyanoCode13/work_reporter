import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  dateKey,
  formatWeekTitle,
  parseDatetimeLocal,
  startOfWeek,
  zonedTimeToUtc,
} from "./time";

describe("time zones", () => {
  it("converts a Helsinki winter wall time to UTC", () => {
    const instant = zonedTimeToUtc(
      { year: 2026, month: 12, day: 15, hour: 9, minute: 30 },
      "Europe/Helsinki",
    );
    expect(instant.toISOString()).toBe("2026-12-15T07:30:00.000Z");
  });

  it("keeps Monday 00:00 across the European spring transition", () => {
    const sundayAfternoon = new Date("2026-03-29T12:00:00.000Z");
    expect(startOfWeek(sundayAfternoon, "Europe/Helsinki").toISOString()).toBe(
      "2026-03-22T22:00:00.000Z",
    );
    expect(dateKey(sundayAfternoon, "Europe/Helsinki")).toBe("2026-03-29");
  });

  it("starts the US week on the Monday before the spring transition", () => {
    const sunday = new Date("2026-03-08T18:00:00.000Z");
    expect(startOfWeek(sunday, "America/New_York").toISOString()).toBe(
      "2026-03-02T05:00:00.000Z",
    );
  });

  it("adds calendar days across a 23-hour DST day", () => {
    const monday = zonedTimeToUtc(
      { year: 2026, month: 3, day: 23, hour: 0, minute: 0 },
      "Europe/Helsinki",
    );
    expect(addCalendarDays(monday, "Europe/Helsinki", 6).toISOString()).toBe(
      "2026-03-28T22:00:00.000Z",
    );
  });

  it("rejects a wall time that does not exist", () => {
    expect(parseDatetimeLocal("2026-03-29T03:30", "Europe/Helsinki")).toBeNull();
  });

  it("formats week titles inside a month, across months, and across years", () => {
    const december = zonedTimeToUtc(
      { year: 2026, month: 12, day: 14, hour: 0, minute: 0 },
      "UTC",
    );
    const november = zonedTimeToUtc(
      { year: 2026, month: 11, day: 30, hour: 0, minute: 0 },
      "UTC",
    );
    const yearEnd = zonedTimeToUtc(
      { year: 2026, month: 12, day: 28, hour: 0, minute: 0 },
      "UTC",
    );
    expect(formatWeekTitle(december, "UTC")).toBe("14–20 Dec 2026");
    expect(formatWeekTitle(november, "UTC")).toBe("30 Nov–6 Dec 2026");
    expect(formatWeekTitle(yearEnd, "UTC")).toBe("28 Dec 2026–3 Jan 2027");
  });
});
