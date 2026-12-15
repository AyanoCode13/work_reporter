import { prisma } from "./db";
import { AppError } from "./errors";
import { buildReport, type ReportShift } from "./report";
import { assertShiftRange, cleanNote, rangesOverlap } from "./shifts";
import { addCalendarDays, isValidTimeZone } from "./time";
import { sendGmail } from "./gmail";

const FAR_FUTURE = new Date("9999-01-01T00:00:00.000Z");

type ShiftRecord = {
  id: string;
  startedAt: Date;
  endedAt: Date | null;
  note: string | null;
};

async function assertNoOverlap(
  userId: string,
  start: Date,
  end: Date | null,
  excludeId?: string,
) {
  const candidates = await prisma.shift.findMany({
    where: {
      userId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      startedAt: { lt: end ?? FAR_FUTURE },
      OR: [{ endedAt: null }, { endedAt: { gt: start } }],
    },
  });
  const hit = candidates.some((shift) =>
    rangesOverlap(
      { start, end },
      { start: shift.startedAt, end: shift.endedAt },
    ),
  );
  if (hit) throw new AppError("That time overlaps another shift.");
}

function readNote(value: string | undefined): string | null {
  const note = cleanNote(value);
  if ("error" in note) throw new AppError(note.error);
  return note.note;
}

export async function startShift(userId: string, startedAt = new Date()) {
  const rangeError = assertShiftRange(startedAt, null);
  if (rangeError) throw new AppError(rangeError);

  const open = await prisma.shift.findFirst({
    where: { userId, endedAt: null },
  });
  if (open) throw new AppError("End the current shift before starting another.");
  await assertNoOverlap(userId, startedAt, null);
  return prisma.shift.create({ data: { userId, startedAt } });
}

export async function endShift(userId: string, endedAt = new Date()) {
  const open = await prisma.shift.findFirst({
    where: { userId, endedAt: null },
  });
  if (!open) throw new AppError("There is no shift in progress.");
  const rangeError = assertShiftRange(open.startedAt, endedAt);
  if (rangeError) throw new AppError(rangeError);
  await assertNoOverlap(userId, open.startedAt, endedAt, open.id);
  return prisma.shift.update({
    where: { id: open.id },
    data: { endedAt },
  });
}

export async function addShift(input: {
  userId: string;
  startedAt: Date;
  endedAt: Date;
  note?: string;
}) {
  const rangeError = assertShiftRange(input.startedAt, input.endedAt);
  if (rangeError) throw new AppError(rangeError);
  const note = readNote(input.note);
  await assertNoOverlap(input.userId, input.startedAt, input.endedAt);
  return prisma.shift.create({
    data: {
      userId: input.userId,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      note,
    },
  });
}

export async function updateShift(input: {
  userId: string;
  id: string;
  startedAt: Date;
  endedAt: Date;
  note?: string;
}) {
  const existing = await prisma.shift.findFirst({
    where: { id: input.id, userId: input.userId },
  });
  if (!existing) throw new AppError("Shift not found.");
  const rangeError = assertShiftRange(input.startedAt, input.endedAt);
  if (rangeError) throw new AppError(rangeError);
  const note = readNote(input.note);
  await assertNoOverlap(input.userId, input.startedAt, input.endedAt, input.id);
  return prisma.shift.update({
    where: { id: input.id },
    data: { startedAt: input.startedAt, endedAt: input.endedAt, note },
  });
}

export async function updateOpenStart(input: {
  userId: string;
  startedAt: Date;
}) {
  const open = await prisma.shift.findFirst({
    where: { userId: input.userId, endedAt: null },
  });
  if (!open) throw new AppError("There is no shift in progress.");
  const rangeError = assertShiftRange(input.startedAt, null);
  if (rangeError) throw new AppError(rangeError);
  await assertNoOverlap(input.userId, input.startedAt, null, open.id);
  return prisma.shift.update({
    where: { id: open.id },
    data: { startedAt: input.startedAt },
  });
}

export async function deleteShift(userId: string, id: string) {
  const existing = await prisma.shift.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("Shift not found.");
  await prisma.shift.delete({ where: { id } });
}

export async function shiftsForRange(
  userId: string,
  start: Date,
  end: Date,
): Promise<ShiftRecord[]> {
  return prisma.shift.findMany({
    where: { userId, startedAt: { gte: start, lt: end } },
    orderBy: { startedAt: "asc" },
    select: { id: true, startedAt: true, endedAt: true, note: true },
  });
}

export async function openShift(userId: string): Promise<ShiftRecord | null> {
  return prisma.shift.findFirst({
    where: { userId, endedAt: null },
    select: { id: true, startedAt: true, endedAt: true, note: true },
  });
}

export async function sendWeekReport(userId: string, weekStart: Date) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.email) throw new AppError("Sign in again before sending.");
  if (!user.bossEmail) {
    throw new AppError("Add your boss's email in Settings before sending.");
  }
  if (!user.timezone || !isValidTimeZone(user.timezone)) {
    throw new AppError("Reload the page so your timezone can be saved, then try again.");
  }

  const weekEnd = addCalendarDays(weekStart, user.timezone, 7);
  const blockingOpen = await prisma.shift.findFirst({
    where: { userId, endedAt: null, startedAt: { lt: weekEnd } },
  });
  if (blockingOpen) {
    throw new AppError("End the open shift before sending this week.");
  }

  const shifts = await prisma.shift.findMany({
    where: { userId, startedAt: { gte: weekStart, lt: weekEnd }, endedAt: { not: null } },
    orderBy: { startedAt: "asc" },
  });
  if (shifts.length === 0) {
    throw new AppError("This week has no finished shifts to send.");
  }

  const completed: ReportShift[] = shifts.flatMap((shift) =>
    shift.endedAt
      ? [{ startedAt: shift.startedAt, endedAt: shift.endedAt, note: shift.note }]
      : [],
  );
  const report = buildReport(
    completed,
    weekStart,
    user.timezone,
    user.name,
    user.emailSubject,
  );

  await sendGmail({
    userId,
    fromName: user.name,
    fromEmail: user.email,
    to: user.bossEmail,
    subject: report.subject,
    text: report.text,
    html: report.html,
  });

  await prisma.sentReport.create({
    data: {
      userId,
      weekStart,
      toEmail: user.bossEmail,
      totalMinutes: report.totalMinutes,
    },
  });

  return report;
}
