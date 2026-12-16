import { describe, expect, it } from "vitest";
import { buildReport, toEmailHtml } from "./report";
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
          errors: [
            {
              startedAt: zonedTimeToUtc(
                { year: 2026, month: 12, day: 15, hour: 12, minute: 0 },
                "Europe/Helsinki",
              ),
              endedAt: zonedTimeToUtc(
                { year: 2026, month: 12, day: 15, hour: 12, minute: 30 },
                "Europe/Helsinki",
              ),
              note: "Line stopped",
              images: [{ id: "img1", contentType: "image/jpeg" }],
            },
          ],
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
    expect(report.text).toContain("Line stopped");
    expect(report.text).toContain("1 picture");
    expect(report.html).toContain("/error-images/img1");
    expect(toEmailHtml(report.html)).toContain("cid:error-image-img1@work-reporter");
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
    const withPicture = buildRawMessage({
      fromName: "Ada",
      fromEmail: "ada@example.com",
      to: "boss@example.com",
      subject: "Work report",
      text: "1 picture",
      html: '<img src="cid:error-image-img1@work-reporter" alt="Line stopped" />',
      images: [
        {
          cid: "error-image-img1@work-reporter",
          contentType: "image/jpeg",
          filename: "line.jpg",
          data: new Uint8Array([1, 2, 3]),
        },
      ],
    });
    expect(withPicture).toContain("multipart/mixed");
    expect(withPicture).toContain("Content-ID: <error-image-img1@work-reporter>");
    expect(withPicture).toContain("Content-Type: image/jpeg");
  });
});
