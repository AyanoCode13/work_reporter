const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: string;
};

export type WallTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function activeTimeZone(timeZone: string | null | undefined): string {
  if (timeZone && isValidTimeZone(timeZone)) return timeZone;
  return "UTC";
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  let hour = Number(read("hour"));
  let day = Number(read("day"));
  let month = Number(read("month"));
  let year = Number(read("year"));
  if (hour === 24) {
    hour = 0;
    const shifted = new Date(Date.UTC(year, month - 1, day + 1));
    year = shifted.getUTCFullYear();
    month = shifted.getUTCMonth() + 1;
    day = shifted.getUTCDate();
  }

  return {
    year,
    month,
    day,
    hour,
    minute: Number(read("minute")),
    second: Number(read("second")),
    weekday: read("weekday"),
  };
}

export function zonedTimeToUtc(local: WallTime, timeZone: string): Date {
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    0,
  );
  let instant = asUtc;

  for (let pass = 0; pass < 3; pass++) {
    const parts = zonedParts(new Date(instant), timeZone);
    const shown = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const next = asUtc - (shown - instant);
    if (next === instant) break;
    instant = next;
  }

  return new Date(instant);
}

export function dateKey(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function parseDateKey(value: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return parseDatetimeLocal(`${value}T00:00`, timeZone);
}

export function toDatetimeLocalValue(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function parseDatetimeLocal(value: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const local: WallTime = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  if (local.month < 1 || local.month > 12 || local.hour > 23 || local.minute > 59) {
    return null;
  }

  const date = zonedTimeToUtc(local, timeZone);
  if (toDatetimeLocalValue(date, timeZone) !== value) return null;
  return date;
}

function calendarShift(parts: ZonedParts, days: number): WallTime {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: 0,
    minute: 0,
  };
}

export function addCalendarDays(date: Date, timeZone: string, days: number): Date {
  return zonedTimeToUtc(calendarShift(zonedParts(date, timeZone), days), timeZone);
}

export function startOfWeek(date: Date, timeZone: string): Date {
  const parts = zonedParts(date, timeZone);
  const index = WEEKDAY_INDEX[parts.weekday];
  if (index === undefined) {
    throw new Error(`Unexpected weekday "${parts.weekday}"`);
  }
  return zonedTimeToUtc(calendarShift(parts, -index), timeZone);
}

export function formatTime(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatDayLabel(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.day} ${MONTHS[parts.month - 1]} ${parts.year}`;
}

export function formatDayHeading(date: Date, timeZone: string): string {
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
  }).format(date);
  return `${weekday}, ${formatDayLabel(date, timeZone)}`;
}

export function formatDateTime(date: Date, timeZone: string): string {
  return `${formatDayLabel(date, timeZone)}, ${formatTime(date, timeZone)}`;
}

export function formatWeekTitle(weekStart: Date, timeZone: string): string {
  const end = addCalendarDays(weekStart, timeZone, 6);
  const startParts = zonedParts(weekStart, timeZone);
  const endParts = zonedParts(end, timeZone);
  const startMonth = MONTHS[startParts.month - 1];
  const endMonth = MONTHS[endParts.month - 1];

  if (startParts.year === endParts.year && startParts.month === endParts.month) {
    return `${startParts.day}–${endParts.day} ${endMonth} ${endParts.year}`;
  }
  if (startParts.year === endParts.year) {
    return `${startParts.day} ${startMonth}–${endParts.day} ${endMonth} ${endParts.year}`;
  }
  return `${startParts.day} ${startMonth} ${startParts.year}–${endParts.day} ${endMonth} ${endParts.year}`;
}
