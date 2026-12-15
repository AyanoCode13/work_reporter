import { component$ } from "@builder.io/qwik";
import {
  Form,
  routeAction$,
  routeLoader$,
  zod$,
  z,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { actionFailure, rethrowAbort } from "../lib/action";
import { AppError } from "../lib/errors";
import { readUser } from "../lib/session";
import { durationMinutes, formatHours } from "../lib/shifts";
import {
  activeTimeZone,
  addCalendarDays,
  dateKey,
  formatDayHeading,
  formatTime,
  parseDateKey,
  parseDatetimeLocal,
  toDatetimeLocalValue,
} from "../lib/time";

function instant(value: string, timeZone: string, label: string): Date {
  const parsed = parseDatetimeLocal(value, timeZone);
  if (!parsed) throw new AppError(`${label} is invalid.`);
  return parsed;
}

async function profile(userId: string) {
  const { prisma } = await import("../lib/db");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("Sign in again.");
  return user;
}

async function shiftApi() {
  return import("../lib/shift-service");
}

export const useToday = routeLoader$(async ({ sharedMap, url, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) throw redirect(302, "/signin");
  const { prisma } = await import("../lib/db");
  const user = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) throw redirect(302, "/signin");

  const timeZone = activeTimeZone(user.timezone);
  const requested = url.searchParams.get("day");
  if (requested && !parseDateKey(requested, timeZone)) throw redirect(302, "/");
  const dayStart =
    (requested && parseDateKey(requested, timeZone)) ||
    parseDateKey(dateKey(new Date(), timeZone), timeZone);
  if (!dayStart) throw redirect(302, "/");
  const dayEnd = addCalendarDays(dayStart, timeZone, 1);
  const service = await shiftApi();
  const [rows, current] = await Promise.all([
    service.shiftsForRange(user.id, dayStart, dayEnd),
    service.openShift(user.id),
  ]);

  const shifts = rows
    .filter((shift) => shift.endedAt)
    .map((shift) => {
      const minutes = durationMinutes(shift.startedAt, shift.endedAt!);
      return {
        id: shift.id,
        startLabel: formatTime(shift.startedAt, timeZone),
        endLabel: formatTime(shift.endedAt!, timeZone),
        hoursLabel: formatHours(minutes),
        minutes,
        startValue: toDatetimeLocalValue(shift.startedAt, timeZone),
        endValue: toDatetimeLocalValue(shift.endedAt!, timeZone),
        note: shift.note ?? "",
      };
    });

  return {
    dayKey: dateKey(dayStart, timeZone),
    dayLabel: formatDayHeading(dayStart, timeZone),
    prevDay: dateKey(addCalendarDays(dayStart, timeZone, -1), timeZone),
    nextDay: dateKey(dayEnd, timeZone),
    dayTotal: formatHours(shifts.reduce((sum, shift) => sum + shift.minutes, 0)),
    shifts,
    open: current
      ? {
          startLabel: formatTime(current.startedAt, timeZone),
          dayLabel: formatDayHeading(current.startedAt, timeZone),
          startValue: toDatetimeLocalValue(current.startedAt, timeZone),
        }
      : null,
  };
});

export const useStartShift = routeAction$(async (_data, { sharedMap, fail, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) return fail(401, { message: "Sign in again." });
  try {
    const user = await profile(sessionUser.id);
    const shift = await (await shiftApi()).startShift(user.id);
    const timeZone = activeTimeZone(user.timezone);
    throw redirect(303, `/?day=${dateKey(shift.startedAt, timeZone)}`);
  } catch (error) {
    rethrowAbort(error);
    const failure = actionFailure(error);
    return fail(failure.status, { message: failure.message });
  }
});

export const useEndShift = routeAction$(async (_data, { sharedMap, fail, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) return fail(401, { message: "Sign in again." });
  try {
    const user = await profile(sessionUser.id);
    const shift = await (await shiftApi()).endShift(user.id);
    const timeZone = activeTimeZone(user.timezone);
    throw redirect(303, `/?day=${dateKey(shift.startedAt, timeZone)}`);
  } catch (error) {
    rethrowAbort(error);
    const failure = actionFailure(error);
    return fail(failure.status, { message: failure.message });
  }
});

export const useAddShift = routeAction$(
  async (data, { sharedMap, fail, redirect }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      const timeZone = activeTimeZone(user.timezone);
      const startedAt = instant(data.start, timeZone, "Start");
      const endedAt = instant(data.end, timeZone, "End");
      await (await shiftApi()).addShift({ userId: user.id, startedAt, endedAt, note: data.note });
      throw redirect(303, `/?day=${dateKey(startedAt, timeZone)}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    start: z.string(),
    end: z.string(),
    note: z.string().optional(),
  }),
);

export const useUpdateShift = routeAction$(
  async (data, { sharedMap, fail, redirect }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      const timeZone = activeTimeZone(user.timezone);
      const startedAt = instant(data.start, timeZone, "Start");
      const endedAt = instant(data.end, timeZone, "End");
      await (await shiftApi()).updateShift({
        userId: user.id,
        id: data.id,
        startedAt,
        endedAt,
        note: data.note,
      });
      throw redirect(303, `/?day=${dateKey(startedAt, timeZone)}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    id: z.string(),
    start: z.string(),
    end: z.string(),
    note: z.string().optional(),
  }),
);

export const useUpdateOpenStart = routeAction$(
  async (data, { sharedMap, fail, redirect }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      const timeZone = activeTimeZone(user.timezone);
      const startedAt = instant(data.start, timeZone, "Start");
      await (await shiftApi()).updateOpenStart({ userId: user.id, startedAt });
      throw redirect(303, `/?day=${dateKey(startedAt, timeZone)}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({ start: z.string() }),
);

export const useDeleteShift = routeAction$(
  async (data, { sharedMap, fail, redirect }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      await (await shiftApi()).deleteShift(user.id, data.id);
      const timeZone = activeTimeZone(user.timezone);
      const day = data.day && parseDateKey(data.day, timeZone) ? data.day : dateKey(new Date(), timeZone);
      throw redirect(303, `/?day=${day}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    id: z.string(),
    day: z.string().optional(),
  }),
);

export default component$(() => {
  const today = useToday();
  const start = useStartShift();
  const end = useEndShift();
  const add = useAddShift();
  const update = useUpdateShift();
  const updateStart = useUpdateOpenStart();
  const remove = useDeleteShift();
  const message =
    start.value?.message ||
    end.value?.message ||
    add.value?.message ||
    update.value?.message ||
    updateStart.value?.message ||
    remove.value?.message;

  return (
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-sm text-muted">Workday</p>
          <h1 class="font-serif text-4xl tracking-tight">{today.value.dayLabel}</h1>
        </div>
        <div class="flex gap-2">
          <a class="btn btn-ghost" href={`/?day=${today.value.prevDay}`}>
            Previous day
          </a>
          <a class="btn btn-ghost" href={`/?day=${today.value.nextDay}`}>
            Next day
          </a>
        </div>
      </div>

      {message && (
        <p class="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
          {message}
        </p>
      )}

      <section class="card">
        {today.value.open ? (
          <div class="space-y-4">
            <div>
              <p class="text-sm font-semibold tracking-[0.14em] text-pine uppercase">In progress</p>
              <p class="mt-1 text-lg">
                Started {today.value.open.dayLabel} at {today.value.open.startLabel}
              </p>
            </div>
            <Form action={end}>
              <button class="btn btn-clay" type="submit">
                End shift
              </button>
            </Form>
            <Form action={updateStart} class="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <label class="block text-sm">
                Change start
                <input
                  class="field mt-1"
                  type="datetime-local"
                  name="start"
                  required
                  value={today.value.open.startValue}
                />
              </label>
              <button class="btn btn-ghost" type="submit">
                Save start
              </button>
            </Form>
          </div>
        ) : (
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-sm font-semibold tracking-[0.14em] text-pine uppercase">Clock</p>
              <p class="mt-1">No shift is running.</p>
            </div>
            <Form action={start}>
              <button class="btn btn-primary" type="submit">
                Start shift
              </button>
            </Form>
          </div>
        )}
      </section>

      <section class="space-y-3">
        <div class="flex items-baseline justify-between">
          <h2 class="font-serif text-2xl">Finished shifts</h2>
          {today.value.shifts.length > 0 && (
            <p class="text-sm text-muted">Day total {today.value.dayTotal}</p>
          )}
        </div>
        {today.value.shifts.length === 0 ? (
          <p class="card text-muted">No finished shifts on this day yet.</p>
        ) : (
          <ul class="space-y-3">
            {today.value.shifts.map((shift) => (
              <li key={shift.id} class="card">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p class="text-lg">
                      {shift.startLabel}–{shift.endLabel}
                      <span class="ml-2 text-sm text-muted">{shift.hoursLabel}</span>
                    </p>
                    {shift.note && <p class="mt-1 text-sm text-muted">{shift.note}</p>}
                  </div>
                  <Form action={remove}>
                    <input type="hidden" name="id" value={shift.id} />
                    <input type="hidden" name="day" value={today.value.dayKey} />
                    <button class="btn btn-ghost" type="submit">
                      Delete
                    </button>
                  </Form>
                </div>
                <details class="mt-3">
                  <summary class="cursor-pointer text-sm font-semibold text-pine">Edit</summary>
                  <Form action={update} class="mt-3 grid gap-3">
                    <input type="hidden" name="id" value={shift.id} />
                    <label class="block text-sm">
                      Start
                      <input class="field mt-1" type="datetime-local" name="start" required value={shift.startValue} />
                    </label>
                    <label class="block text-sm">
                      End
                      <input class="field mt-1" type="datetime-local" name="end" required value={shift.endValue} />
                    </label>
                    <label class="block text-sm">
                      Note
                      <input class="field mt-1" type="text" name="note" maxLength={500} value={shift.note} />
                    </label>
                    <button class="btn btn-primary w-fit" type="submit">
                      Save shift
                    </button>
                  </Form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="card">
        <h2 class="font-serif text-2xl">Add a finished shift</h2>
        <p class="mt-1 text-sm text-muted">Use this when you forgot to clock in or out. Times use your local timezone.</p>
        <Form action={add} class="mt-4 grid gap-3">
          <label class="block text-sm">
            Start
            <input class="field mt-1" type="datetime-local" name="start" required />
          </label>
          <label class="block text-sm">
            End
            <input class="field mt-1" type="datetime-local" name="end" required />
          </label>
          <label class="block text-sm">
            Note
            <input class="field mt-1" type="text" name="note" maxLength={500} />
          </label>
          <button class="btn btn-primary w-fit" type="submit">
            Add shift
          </button>
        </Form>
      </section>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Today · Work reporter",
};
