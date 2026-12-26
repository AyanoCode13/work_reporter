import { component$, useSignal, useTask$ } from "@builder.io/qwik";
import {
  Form,
  Link,
  routeAction$,
  routeLoader$,
  zod$,
  z,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { actionFailure, rethrowAbort } from "../lib/action";
import { picturesFromField } from "../lib/error-pictures";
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

type ShownError = {
  id: string;
  startLabel: string;
  endLabel: string;
  startValue: string;
  endValue: string;
  note: string;
  open: boolean;
  images: { id: string; filename: string | null }[];
};

function shownErrors(
  errors: {
    id: string;
    startedAt: Date;
    endedAt: Date | null;
    note: string;
    images: { id: string; filename: string | null }[];
  }[],
  timeZone: string,
): ShownError[] {
  return errors.map((error) => ({
    id: error.id,
    startLabel: formatTime(error.startedAt, timeZone),
    endLabel: error.endedAt ? formatTime(error.endedAt, timeZone) : "open",
    startValue: toDatetimeLocalValue(error.startedAt, timeZone),
    endValue: error.endedAt ? toDatetimeLocalValue(error.endedAt, timeZone) : "",
    note: error.note,
    open: error.endedAt === null,
    images: error.images.map((image) => ({ id: image.id, filename: image.filename })),
  }));
}

export const useToday = routeLoader$(async ({ sharedMap, url, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) return { publicHome: true as const };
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
        errors: shownErrors(shift.errors, timeZone),
      };
    });

  return {
    publicHome: false as const,
    dayKey: dateKey(dayStart, timeZone),
    dayLabel: formatDayHeading(dayStart, timeZone),
    prevDay: dateKey(addCalendarDays(dayStart, timeZone, -1), timeZone),
    nextDay: dateKey(dayEnd, timeZone),
    dayTotal: formatHours(shifts.reduce((sum, shift) => sum + shift.minutes, 0)),
    shifts,
    open: current
      ? {
          id: current.id,
          startLabel: formatTime(current.startedAt, timeZone),
          dayLabel: formatDayHeading(current.startedAt, timeZone),
          startValue: toDatetimeLocalValue(current.startedAt, timeZone),
          errors: shownErrors(current.errors, timeZone),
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

async function dayRedirect(
  userId: string,
  day: string | undefined,
  redirect: (status: 303, url: string) => unknown,
) {
  const user = await profile(userId);
  const timeZone = activeTimeZone(user.timezone);
  const chosen = day && parseDateKey(day, timeZone) ? day : dateKey(new Date(), timeZone);
  throw redirect(303, `/?day=${chosen}`);
}

export const useStartError = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      const pictures = await picturesFromField(data.pictures);
      await (await shiftApi()).startError({
        userId: sessionUser.id,
        shiftId: data.shiftId,
        note: data.note,
        pictures,
      });
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    shiftId: z.string(),
    note: z.string(),
    day: z.string().optional(),
    pictures: z.any().optional(),
  }),
);

export const useEndError = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      await (await shiftApi()).endError(sessionUser.id);
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({ day: z.string().optional() }),
);

export const useAddError = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      const timeZone = activeTimeZone(user.timezone);
      const pictures = await picturesFromField(data.pictures);
      await (await shiftApi()).addError({
        userId: user.id,
        shiftId: data.shiftId,
        startedAt: instant(data.start, timeZone, "Start"),
        endedAt: instant(data.end, timeZone, "End"),
        note: data.note,
        pictures,
      });
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    shiftId: z.string(),
    start: z.string(),
    end: z.string(),
    note: z.string(),
    day: z.string().optional(),
    pictures: z.any().optional(),
  }),
);

export const useUpdateError = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      const user = await profile(sessionUser.id);
      const timeZone = activeTimeZone(user.timezone);
      await (await shiftApi()).updateError({
        userId: user.id,
        id: data.id,
        startedAt: instant(data.start, timeZone, "Start"),
        endedAt: data.end ? instant(data.end, timeZone, "End") : null,
        note: data.note,
      });
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    id: z.string(),
    start: z.string(),
    end: z.string().optional(),
    note: z.string(),
    day: z.string().optional(),
  }),
);

export const useDeleteError = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      await (await shiftApi()).deleteError(sessionUser.id, data.id);
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    id: z.string(),
    day: z.string().optional(),
  }),
);

export const useAddErrorImages = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      const pictures = await picturesFromField(data.pictures);
      await (await shiftApi()).addErrorImages({
        userId: sessionUser.id,
        id: data.id,
        pictures,
      });
      await dayRedirect(sessionUser.id, data.day, event.redirect);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    id: z.string(),
    day: z.string().optional(),
    pictures: z.any().optional(),
  }),
);

export const usePhoneLink = routeAction$(
  async (data, event) => {
    const sessionUser = readUser(event.sharedMap);
    if (!sessionUser) return event.fail(401, { message: "Sign in again." });
    try {
      const { prisma } = await import("../lib/db");
      const error = await prisma.shiftError.findFirst({
        where: { id: data.id, shift: { userId: sessionUser.id } },
        select: { id: true },
      });
      if (!error) return event.fail(404, { message: "Error not found." });
      const secret = event.env.get("AUTH_SECRET") ?? process.env.AUTH_SECRET;
      if (!secret) return event.fail(500, { message: "Sign-in is not configured." });
      const { signUploadToken } = await import("../lib/upload-token");
      const { phoneOrigin } = await import("../lib/phone-origin");
      const url = `${await phoneOrigin(event.url)}/upload/${signUploadToken(error.id, secret)}`;
      const { default: qrcode } = await import("qrcode");
      const image = await qrcode.toDataURL(url, { margin: 1, width: 280 });
      return { url, image };
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({ id: z.string() }),
);

export const ErrorCard = component$<{ error: ShownError; dayKey: string }>((props) => {
  const endError = useEndError();
  const updateError = useUpdateError();
  const deleteError = useDeleteError();
  const addImages = useAddErrorImages();
  const phoneLink = usePhoneLink();
  const images = useSignal(props.error.images);
  const qr = useSignal<{ url: string; image: string } | null>(null);
  const phoneMessage = useSignal("");

  useTask$(({ track }) => {
    images.value = track(() => props.error.images);
  });

  useTask$(({ track, cleanup }) => {
    const active = track(() => qr.value);
    if (!active || typeof window === "undefined") return;
    const pull = async () => {
      const response = await fetch(`/error-pictures/${props.error.id}`);
      if (!response.ok) return;
      const body = (await response.json()) as { images: { id: string }[] };
      images.value = body.images.map((image) => ({ id: image.id, filename: null }));
    };
    void pull();
    const timer = window.setInterval(pull, 3000);
    cleanup(() => window.clearInterval(timer));
  });

  return (
    <li class="rounded-2xl bg-paper px-3 py-3">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-sm font-semibold tracking-[0.14em] text-clay uppercase">
            {props.error.open ? "Error in progress" : "Error"}
          </p>
          <p>
            {props.error.startLabel}–{props.error.endLabel}
          </p>
          <p class="mt-1 text-sm text-muted">{props.error.note}</p>
        </div>
        <Form action={deleteError}>
          <input type="hidden" name="id" value={props.error.id} />
          <input type="hidden" name="day" value={props.dayKey} />
          <button class="btn btn-ghost" type="submit">
            Delete
          </button>
        </Form>
      </div>
      {images.value.length > 0 && (
        <div class="mt-3 flex flex-wrap gap-2">
          {images.value.map((image) => (
            <img
              key={image.id}
              src={`/error-images/${image.id}`}
              alt={props.error.note}
              width={96}
              height={96}
              class="h-24 w-24 rounded-lg object-cover"
            />
          ))}
        </div>
      )}
      {props.error.open && (
        <Form action={endError} class="mt-3">
          <input type="hidden" name="day" value={props.dayKey} />
          <button class="btn btn-clay" type="submit">
            End error
          </button>
        </Form>
      )}
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          class="btn btn-ghost"
          type="button"
          onClick$={async () => {
            const result = await phoneLink.submit({ id: props.error.id });
            if (result.value && "image" in result.value && result.value.image && result.value.url) {
              phoneMessage.value = "";
              qr.value = { url: result.value.url, image: result.value.image };
            } else if (result.value && "message" in result.value && result.value.message) {
              phoneMessage.value = result.value.message;
            }
          }}
        >
          Add from phone
        </button>
      </div>
      {phoneMessage.value && (
        <p class="mt-3 rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
          {phoneMessage.value}
        </p>
      )}
      {qr.value && (
        <div class="mt-3 space-y-2">
          <img
            src={qr.value.image}
            width={280}
            height={280}
            alt="QR code that opens the picture page on your phone"
            class="rounded-xl bg-white p-2"
          />
          <p class="text-sm text-muted">
            Scan this with your phone on the same Wi-Fi. It works for 15 minutes, and new pictures show up here.
          </p>
        </div>
      )}
      <Form action={addImages} enctype="multipart/form-data" class="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label class="block text-sm">
          Add pictures
          <input
            class="field mt-1"
            type="file"
            name="pictures[]"
            accept="image/jpeg,image/png,image/webp"
            multiple
          />
        </label>
        <input type="hidden" name="id" value={props.error.id} />
        <input type="hidden" name="day" value={props.dayKey} />
        <button class="btn btn-ghost" type="submit">
          Upload
        </button>
      </Form>
      <details class="mt-3">
        <summary class="cursor-pointer text-sm font-semibold text-pine">Edit</summary>
        <Form action={updateError} class="mt-3 grid gap-3">
          <input type="hidden" name="id" value={props.error.id} />
          <input type="hidden" name="day" value={props.dayKey} />
          <label class="block text-sm">
            Start
            <input class="field mt-1" type="datetime-local" name="start" required value={props.error.startValue} />
          </label>
          <label class="block text-sm">
            End
            <input
              class="field mt-1"
              type="datetime-local"
              name="end"
              required={!props.error.open}
              value={props.error.endValue}
            />
          </label>
          <label class="block text-sm">
            Note
            <input class="field mt-1" type="text" name="note" required maxLength={500} value={props.error.note} />
          </label>
          <button class="btn btn-primary w-fit" type="submit">
            Save error
          </button>
        </Form>
      </details>
    </li>
  );
});

export const ShiftErrors = component$<{
  shiftId: string;
  dayKey: string;
  errors: ShownError[];
  canStart: boolean;
}>((props) => {
  const startError = useStartError();
  const endError = useEndError();
  const addError = useAddError();
  const updateError = useUpdateError();
  const deleteError = useDeleteError();
  const addImages = useAddErrorImages();
  const message =
    startError.value?.message ||
    endError.value?.message ||
    addError.value?.message ||
    updateError.value?.message ||
    deleteError.value?.message ||
    addImages.value?.message;

  return (
    <div class="mt-4 space-y-3 border-t border-line pt-4">
      <h3 class="font-serif text-xl">Errors</h3>
      {message && (
        <p class="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
          {message}
        </p>
      )}
      {props.errors.length === 0 && <p class="text-sm text-muted">No errors recorded for this shift.</p>}
      <ul class="space-y-3">
        {props.errors.map((error) => (
          <ErrorCard key={error.id} error={error} dayKey={props.dayKey} />
        ))}
      </ul>
      {props.canStart && (
        <Form action={startError} enctype="multipart/form-data" class="grid gap-3">
          <input type="hidden" name="shiftId" value={props.shiftId} />
          <input type="hidden" name="day" value={props.dayKey} />
          <label class="block text-sm">
            What went wrong
            <input class="field mt-1" type="text" name="note" required maxLength={500} />
          </label>
          <label class="block text-sm">
            Pictures
            <input
              class="field mt-1"
              type="file"
              name="pictures[]"
              accept="image/jpeg,image/png,image/webp"
              multiple
            />
          </label>
          <button class="btn btn-clay w-fit" type="submit">
            Start error
          </button>
        </Form>
      )}
      <Form action={addError} enctype="multipart/form-data" class="grid gap-3">
        <p class="text-sm text-muted">Add an error you already finished.</p>
        <input type="hidden" name="shiftId" value={props.shiftId} />
        <input type="hidden" name="day" value={props.dayKey} />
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
          <input class="field mt-1" type="text" name="note" required maxLength={500} />
        </label>
        <label class="block text-sm">
          Pictures
          <input class="field mt-1" type="file" name="pictures[]" accept="image/jpeg,image/png,image/webp" multiple />
        </label>
        <button class="btn btn-ghost w-fit" type="submit">
          Add error
        </button>
      </Form>
    </div>
  );
});

export default component$(() => {
  const today = useToday();
  const start = useStartShift();
  const end = useEndShift();
  const add = useAddShift();
  const update = useUpdateShift();
  const updateStart = useUpdateOpenStart();
  const remove = useDeleteShift();
  const page = today.value;
  if (page.publicHome) {
    return (
      <section class="card space-y-4">
        <p class="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Work reporter</p>
        <h1 class="font-serif text-4xl leading-tight">Log shifts and send a weekly report</h1>
        <p class="text-muted">
          Work reporter is a personal shift log. Sign in with Google, record when each shift starts
          and ends, and note the intervals when an error stops the work. You can attach pictures to
          those errors from this computer or from a phone.
        </p>
        <p class="text-muted">
          At the end of the week, the app builds a Monday–Sunday report and sends it from your own
          Gmail account to the boss email saved in Settings.
        </p>
        <p class="text-sm">
          Read the{" "}
          <Link class="font-semibold text-pine underline" href="/privacy">
            privacy policy
          </Link>{" "}
          and the{" "}
          <Link class="font-semibold text-pine underline" href="/terms">
            terms of service
          </Link>
          .
        </p>
        <Link class="btn btn-primary w-full" href="/signin">
          Sign in
        </Link>
      </section>
    );
  }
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
          <h1 class="font-serif text-4xl tracking-tight">{page.dayLabel}</h1>
        </div>
        <div class="flex gap-2">
          <a class="btn btn-ghost" href={`/?day=${page.prevDay}`}>
            Previous day
          </a>
          <a class="btn btn-ghost" href={`/?day=${page.nextDay}`}>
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
        {page.open ? (
          <div class="space-y-4">
            <div>
              <p class="text-sm font-semibold tracking-[0.14em] text-pine uppercase">In progress</p>
              <p class="mt-1 text-lg">
                Started {page.open.dayLabel} at {page.open.startLabel}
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
                  value={page.open.startValue}
                />
              </label>
              <button class="btn btn-ghost" type="submit">
                Save start
              </button>
            </Form>
            <ShiftErrors
              shiftId={page.open.id}
              dayKey={page.dayKey}
              errors={page.open.errors}
              canStart={!page.open.errors.some((error) => error.open)}
            />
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
          {page.shifts.length > 0 && (
            <p class="text-sm text-muted">Day total {page.dayTotal}</p>
          )}
        </div>
        {page.shifts.length === 0 ? (
          <p class="card text-muted">No finished shifts on this day yet.</p>
        ) : (
          <ul class="space-y-3">
            {page.shifts.map((shift) => (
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
                    <input type="hidden" name="day" value={page.dayKey} />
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
                <ShiftErrors
                  shiftId={shift.id}
                  dayKey={page.dayKey}
                  errors={shift.errors}
                  canStart={false}
                />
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

export const head: DocumentHead = ({ resolveValue }) => {
  const today = resolveValue(useToday);
  return {
    title: today.publicHome ? "Work reporter" : "Today · Work reporter",
    meta: [
      {
        name: "google-site-verification",
        content: "9rVTd-tFXaguVfLCiHnKRQeuNvKNSGoy73MU6MM2RWM",
      },
    ],
  };
};
