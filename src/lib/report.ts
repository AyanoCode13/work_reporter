import { durationMinutes, formatHours } from "./shifts";
import {
  formatDayHeading,
  formatTime,
  formatWeekTitle,
  dateKey,
} from "./time";

export type ReportShift = {
  startedAt: Date;
  endedAt: Date;
  note: string | null;
};

export type ReportShiftLine = {
  startLabel: string;
  endLabel: string;
  hoursLabel: string;
  minutes: number;
  note: string | null;
};

export type ReportDay = {
  dateKey: string;
  label: string;
  shifts: ReportShiftLine[];
  minutes: number;
};

export type WorkReport = {
  subject: string;
  text: string;
  html: string;
  totalMinutes: number;
  days: ReportDay[];
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildReport(
  shifts: ReportShift[],
  weekStart: Date,
  timeZone: string,
  name?: string | null,
  emailSubject?: string | null,
): WorkReport {
  const title = formatWeekTitle(weekStart, timeZone);
  const prefix = emailSubject?.trim() || "Work report";
  const subject = `${prefix} ${title}`;
  const byDay = new Map<string, ReportDay>();

  for (const shift of [...shifts].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  )) {
    const key = dateKey(shift.startedAt, timeZone);
    const minutes = durationMinutes(shift.startedAt, shift.endedAt);
    let day = byDay.get(key);
    if (!day) {
      day = {
        dateKey: key,
        label: formatDayHeading(shift.startedAt, timeZone),
        shifts: [],
        minutes: 0,
      };
      byDay.set(key, day);
    }
    day.shifts.push({
      startLabel: formatTime(shift.startedAt, timeZone),
      endLabel: formatTime(shift.endedAt, timeZone),
      hoursLabel: formatHours(minutes),
      minutes,
      note: shift.note,
    });
    day.minutes += minutes;
  }

  const days = [...byDay.values()];
  const totalMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
  const totalLabel = formatHours(totalMinutes);
  const who = name?.trim() || null;

  const text = [
    subject,
    who ? who : null,
    "",
    ...days.flatMap((day) => [
      day.label,
      ...day.shifts.flatMap((shift) => [
        `${shift.startLabel}–${shift.endLabel}  ${shift.hoursLabel}`,
        shift.note ? `  ${shift.note}` : null,
      ]),
      `Daily total: ${formatHours(day.minutes)}`,
      "",
    ]),
    days.length === 0 ? "No shifts recorded this week." : null,
    `Week total: ${totalLabel}`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const dayHtml = days
    .map((day) => {
      const rows = day.shifts
        .map((shift) => {
          const note = shift.note
            ? `<div style="color:#5e584f;font-size:13px;margin-top:2px;">${escapeHtml(shift.note)}</div>`
            : "";
          return `<tr>
            <td style="padding:6px 12px 6px 0;vertical-align:top;">${shift.startLabel}–${shift.endLabel}</td>
            <td style="padding:6px 0;vertical-align:top;text-align:right;">${shift.hoursLabel}${note}</td>
          </tr>`;
        })
        .join("");
      return `<h2 style="font-size:16px;margin:24px 0 8px;">${escapeHtml(day.label)}</h2>
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
        <p style="margin:8px 0 0;color:#5e584f;">Daily total: ${formatHours(day.minutes)}</p>`;
    })
    .join("");

  const html = `<div style="font-family:Georgia,serif;color:#1c1915;line-height:1.45;">
    <h1 style="font-size:22px;margin:0 0 4px;">${escapeHtml(subject)}</h1>
    ${who ? `<p style="margin:0 0 8px;">${escapeHtml(who)}</p>` : ""}
    ${days.length === 0 ? "<p>No shifts recorded this week.</p>" : dayHtml}
    <p style="margin-top:24px;font-size:16px;"><strong>Week total: ${totalLabel}</strong></p>
  </div>`;

  return { subject, text, html, totalMinutes, days };
}
