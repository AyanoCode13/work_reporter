export type Interval = {
  start: Date;
  end: Date | null;
};

export function rangesOverlap(a: Interval, b: Interval): boolean {
  const aEnd = a.end?.getTime() ?? Number.POSITIVE_INFINITY;
  const bEnd = b.end?.getTime() ?? Number.POSITIVE_INFINITY;
  return a.start.getTime() < bEnd && b.start.getTime() < aEnd;
}

export function assertShiftRange(start: Date, end: Date | null): string | null {
  if (Number.isNaN(start.getTime())) return "Start time is invalid.";
  if (end && Number.isNaN(end.getTime())) return "End time is invalid.";
  if (end && end.getTime() <= start.getTime()) return "End must be after start.";
  return null;
}

export function durationMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60000);
}

export function formatHours(minutes: number): string {
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  const sign = minutes < 0 ? "-" : "";
  if (hours === 0) return `${sign}${rest}m`;
  if (rest === 0) return `${sign}${hours}h`;
  return `${sign}${hours}h ${rest}m`;
}

export function cleanNote(
  value: string | undefined | null,
): { note: string | null } | { error: string } {
  const note = value?.trim() ?? "";
  if (!note) return { note: null };
  if (note.length > 500) return { error: "Note must be 500 characters or fewer." };
  return { note };
}
