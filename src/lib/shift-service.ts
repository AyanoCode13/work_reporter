import { prisma } from "./db";
import { AppError } from "./errors";
import { MAX_ERROR_IMAGES, type ErrorPicture } from "./error-pictures";
import { buildReport, toEmailHtml, type ReportShift } from "./report";
import { assertShiftRange, cleanNote, rangesOverlap } from "./shifts";
import { addCalendarDays, isValidTimeZone } from "./time";
import { sendGmail } from "./gmail";

const FAR_FUTURE = new Date("9999-01-01T00:00:00.000Z");

const errorSelect = {
  id: true,
  startedAt: true,
  endedAt: true,
  note: true,
  images: {
    orderBy: { createdAt: "asc" as const },
    select: { id: true, contentType: true, filename: true },
  },
};

type ShiftRecord = {
  id: string;
  startedAt: Date;
  endedAt: Date | null;
  note: string | null;
  errors: {
    id: string;
    startedAt: Date;
    endedAt: Date | null;
    note: string;
    images: { id: string; contentType: string; filename: string | null }[];
  }[];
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

function readErrorNote(value: string | undefined): string {
  const note = readNote(value);
  if (!note) throw new AppError("Enter a note for the error.");
  return note;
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
  return prisma.$transaction(async (tx) => {
    const openErrors = await tx.shiftError.findMany({
      where: { shiftId: open.id, endedAt: null },
    });
    for (const error of openErrors) {
      if (endedAt.getTime() <= error.startedAt.getTime()) {
        await tx.shiftError.delete({ where: { id: error.id } });
      } else {
        await tx.shiftError.update({
          where: { id: error.id },
          data: { endedAt },
        });
      }
    }
    return tx.shift.update({
      where: { id: open.id },
      data: { endedAt },
    });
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
  await assertShiftErrorsFit(input.id, input.startedAt, input.endedAt);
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
  await assertShiftErrorsFit(open.id, input.startedAt, null);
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
    select: {
      id: true,
      startedAt: true,
      endedAt: true,
      note: true,
      errors: { orderBy: { startedAt: "asc" }, select: errorSelect },
    },
  });
}

export async function openShift(userId: string): Promise<ShiftRecord | null> {
  return prisma.shift.findFirst({
    where: { userId, endedAt: null },
    select: {
      id: true,
      startedAt: true,
      endedAt: true,
      note: true,
      errors: { orderBy: { startedAt: "asc" }, select: errorSelect },
    },
  });
}

async function ownedShift(userId: string, shiftId: string) {
  const shift = await prisma.shift.findFirst({ where: { id: shiftId, userId } });
  if (!shift) throw new AppError("Shift not found.");
  return shift;
}

function assertErrorInside(
  shift: { startedAt: Date; endedAt: Date | null },
  start: Date,
  end: Date | null,
  now = new Date(),
) {
  const rangeError = assertShiftRange(start, end);
  if (rangeError) throw new AppError(rangeError);
  if (start.getTime() > now.getTime()) {
    throw new AppError("The error cannot start in the future.");
  }
  if (end && end.getTime() > now.getTime()) {
    throw new AppError("The error cannot end in the future.");
  }
  if (start.getTime() < shift.startedAt.getTime()) {
    throw new AppError("The error must start during the shift.");
  }
  if (shift.endedAt && start.getTime() >= shift.endedAt.getTime()) {
    throw new AppError("The error must start during the shift.");
  }
  if (!end && shift.endedAt) {
    throw new AppError("A finished shift cannot have an open error.");
  }
  if (end && shift.endedAt && end.getTime() > shift.endedAt.getTime()) {
    throw new AppError("The error must end during the shift.");
  }
}

async function assertNoErrorOverlap(
  shiftId: string,
  start: Date,
  end: Date | null,
  excludeId?: string,
) {
  const candidates = await prisma.shiftError.findMany({
    where: {
      shiftId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      startedAt: { lt: end ?? FAR_FUTURE },
      OR: [{ endedAt: null }, { endedAt: { gt: start } }],
    },
  });
  const hit = candidates.some((error) =>
    rangesOverlap({ start, end }, { start: error.startedAt, end: error.endedAt }),
  );
  if (hit) throw new AppError("That time overlaps another error.");
}

async function assertSingleOpenError(shiftId: string, excludeId?: string) {
  const open = await prisma.shiftError.findFirst({
    where: {
      shiftId,
      endedAt: null,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (open) throw new AppError("End the current error before starting another.");
}

async function assertShiftErrorsFit(shiftId: string, start: Date, end: Date | null) {
  const errors = await prisma.shiftError.findMany({ where: { shiftId } });
  for (const error of errors) {
    if (!error.endedAt && end) {
      throw new AppError("End the open error before changing this shift.");
    }
    const startsInside = error.startedAt.getTime() >= start.getTime();
    const startsBeforeEnd = !end || error.startedAt.getTime() < end.getTime();
    const endsInside = !error.endedAt || !end || error.endedAt.getTime() <= end.getTime();
    if (!startsInside || !startsBeforeEnd || !endsInside) {
      throw new AppError("That change leaves an error outside the shift.");
    }
  }
}

function imageRows(pictures: ErrorPicture[]) {
  return pictures.map((picture) => ({
    contentType: picture.contentType,
    filename: picture.filename,
    data: picture.data,
  }));
}

async function assertImageRoom(errorId: string | null, incoming: number) {
  if (incoming > MAX_ERROR_IMAGES) {
    throw new AppError("An error can have at most 4 pictures.");
  }
  if (!errorId) return;
  const count = await prisma.shiftErrorImage.count({ where: { errorId } });
  if (count + incoming > MAX_ERROR_IMAGES) {
    throw new AppError("An error can have at most 4 pictures.");
  }
}

export async function startError(input: {
  userId: string;
  shiftId: string;
  note?: string;
  pictures: ErrorPicture[];
  startedAt?: Date;
}) {
  const shift = await ownedShift(input.userId, input.shiftId);
  if (shift.endedAt) throw new AppError("Start an error on the shift that is in progress.");
  const startedAt = input.startedAt ?? new Date();
  const note = readErrorNote(input.note);
  assertErrorInside(shift, startedAt, null);
  await assertSingleOpenError(shift.id);
  await assertNoErrorOverlap(shift.id, startedAt, null);
  await assertImageRoom(null, input.pictures.length);
  return prisma.shiftError.create({
    data: {
      shiftId: shift.id,
      startedAt,
      note,
      images: { create: imageRows(input.pictures) },
    },
  });
}

export async function endError(userId: string, endedAt = new Date()) {
  const shift = await prisma.shift.findFirst({ where: { userId, endedAt: null } });
  if (!shift) throw new AppError("There is no shift in progress.");
  const error = await prisma.shiftError.findFirst({
    where: { shiftId: shift.id, endedAt: null },
  });
  if (!error) throw new AppError("There is no error in progress.");
  assertErrorInside(shift, error.startedAt, endedAt);
  await assertNoErrorOverlap(shift.id, error.startedAt, endedAt, error.id);
  return prisma.shiftError.update({
    where: { id: error.id },
    data: { endedAt },
  });
}

export async function addError(input: {
  userId: string;
  shiftId: string;
  startedAt: Date;
  endedAt: Date;
  note?: string;
  pictures: ErrorPicture[];
}) {
  const shift = await ownedShift(input.userId, input.shiftId);
  const note = readErrorNote(input.note);
  assertErrorInside(shift, input.startedAt, input.endedAt);
  await assertNoErrorOverlap(shift.id, input.startedAt, input.endedAt);
  await assertImageRoom(null, input.pictures.length);
  return prisma.shiftError.create({
    data: {
      shiftId: shift.id,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      note,
      images: { create: imageRows(input.pictures) },
    },
  });
}

export async function updateError(input: {
  userId: string;
  id: string;
  startedAt: Date;
  endedAt: Date | null;
  note?: string;
}) {
  const existing = await prisma.shiftError.findFirst({
    where: { id: input.id, shift: { userId: input.userId } },
    include: { shift: true },
  });
  if (!existing) throw new AppError("Error not found.");
  const note = readErrorNote(input.note);
  const endedAt = input.endedAt;
  if (!endedAt && existing.shift.endedAt) {
    throw new AppError("Enter an end time.");
  }
  if (!endedAt) await assertSingleOpenError(existing.shiftId, existing.id);
  assertErrorInside(existing.shift, input.startedAt, endedAt);
  await assertNoErrorOverlap(existing.shiftId, input.startedAt, endedAt, existing.id);
  return prisma.shiftError.update({
    where: { id: existing.id },
    data: { startedAt: input.startedAt, endedAt, note },
  });
}

export async function deleteError(userId: string, id: string) {
  const existing = await prisma.shiftError.findFirst({
    where: { id, shift: { userId } },
  });
  if (!existing) throw new AppError("Error not found.");
  await prisma.shiftError.delete({ where: { id } });
}

export async function addErrorImages(input: {
  userId: string;
  id: string;
  pictures: ErrorPicture[];
}) {
  if (input.pictures.length === 0) throw new AppError("Choose a picture to add.");
  const existing = await prisma.shiftError.findFirst({
    where: { id: input.id, shift: { userId: input.userId } },
  });
  if (!existing) throw new AppError("Error not found.");
  await assertImageRoom(existing.id, input.pictures.length);
  await prisma.shiftErrorImage.createMany({
    data: input.pictures.map((picture) => ({
      errorId: existing.id,
      contentType: picture.contentType,
      filename: picture.filename,
      data: picture.data,
    })),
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
    include: {
      errors: {
        orderBy: { startedAt: "asc" },
        include: { images: { select: { id: true, contentType: true } } },
      },
    },
  });
  if (shifts.length === 0) {
    throw new AppError("This week has no finished shifts to send.");
  }

  const completed: ReportShift[] = shifts.flatMap((shift) =>
    shift.endedAt
      ? [
          {
            startedAt: shift.startedAt,
            endedAt: shift.endedAt,
            note: shift.note,
            errors: shift.errors.map((error) => ({
              startedAt: error.startedAt,
              endedAt: error.endedAt,
              note: error.note,
              images: error.images,
            })),
          },
        ]
      : [],
  );
  const report = buildReport(
    completed,
    weekStart,
    user.timezone,
    user.name,
    user.emailSubject,
  );
  const imageIds = report.days.flatMap((day) =>
    day.shifts.flatMap((shift) => shift.errors.flatMap((error) => error.images.map((image) => image.id))),
  );
  const stored =
    imageIds.length === 0
      ? []
      : await prisma.shiftErrorImage.findMany({
          where: { id: { in: imageIds }, error: { shift: { userId } } },
        });
  const images = stored.map((image) => ({
    cid: `error-image-${image.id}@work-reporter`,
    contentType: image.contentType,
    filename: image.filename || "error.jpg",
    data: image.data instanceof Uint8Array ? image.data : new Uint8Array(image.data),
  }));
  const totalBytes = images.reduce((sum, image) => sum + image.data.byteLength, 0);
  if (totalBytes > 20 * 1024 * 1024) {
    throw new AppError("The error pictures are too large to email. Remove some and try again.");
  }

  await sendGmail({
    userId,
    fromName: user.name,
    fromEmail: user.email,
    to: user.bossEmail,
    subject: report.subject,
    text: report.text,
    html: toEmailHtml(report.html),
    images,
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
