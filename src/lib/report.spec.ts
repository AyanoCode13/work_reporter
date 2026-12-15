import { describe, expect, it } from "vitest";
import { buildReport } from "./report";
import { zonedTimeToUtc } from "./time";
import { buildRawMessage } from "./mail-message";

describe("weekly report", () => {
  it("groups a day, skips empty days, and totals the week", () => {
    const weekStart = zonedTimeToUtc(
      { year: 2026, month: 12, day: 14, hour: 0, minute: 0 },
      "Europe/Helsinki",
    );
    const report = buildReport(
      [
        {
          startedAt: zonedTimeToUtc(
            { year: 2026, month: 12, day: 15, hour: 9, minute: 0 },
            "Europe/Helsinki",
          ),
          endedAt: zonedTimeToUtc(
            { year: 2026, month: 12, day: 15, hour: 17, minute: 0 },
            "Europe/Helsinki",
          ),
          note: "Stock <room>",
        },
        {
          startedAt: zonedTimeToUtc(
            { year: 2026, month: 12, day: 15, hour: 18, minute: 0 },
            "Europe/Helsinki",
          ),
          endedAt: zonedTimeToUtc(
            { year: 2026, month: 12, day: 15, hour: 20, minute: 0 },
            "Europe/Helsinki",
          ),
          note: null,
        },
      ],
      weekStart,
      "Europe/Helsinki",
      "Ada",
    );

    expect(report.subject).toBe("Work report 14–20 Dec 2026");
    const custom = buildReport([], weekStart, "Europe/Helsinki", null, "Hours");
    expect(custom.subject).toBe("Hours 14–20 Dec 2026");
    expect(report.days).toHaveLength(1);
    expect(report.days[0]?.label).toBe("Tuesday, 15 Dec 2026");
    expect(report.days[0]?.shifts.map((shift) => shift.hoursLabel)).toEqual(["8h", "2h"]);
    expect(report.totalMinutes).toBe(600);
    expect(report.text).toContain("Ada");
    expect(report.text).toContain("09:00–17:00  8h");
    expect(report.text).toContain("Week total: 10h");
    expect(report.text).not.toContain("Monday");
    expect(report.html).toContain("Stock &lt;room&gt;");
    expect(report.html).not.toContain("Stock <room>");
  });

  it("encodes a non-ascii subject in the Gmail message", () => {
    const raw = buildRawMessage({
      fromName: "Ada",
      fromEmail: "ada@example.com",
      to: "boss@example.com",
      subject: "Work report 14–20 Dec 2026",
      text: "Week total: 10h",
      html: "<p>Week total: 10h</p>",
    });
    expect(raw).toContain("From: \"Ada\" <ada@example.com>");
    expect(raw).toContain("To: boss@example.com");
    expect(raw).toContain("Subject: =?UTF-8?B?");
    expect(raw).toContain("Week total: 10h");
    expect(raw.startsWith("From:")).toBe(true);
    expect(raw.includes("\r\n")).toBe(true);
  });
});
