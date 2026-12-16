import { component$ } from "@builder.io/qwik";
import {
  Form,
  routeAction$,
  routeLoader$,
  zod$,
  z,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { actionFailure, rethrowAbort } from "../../lib/action";
import { buildReport, type ReportShift } from "../../lib/report";
import { formatHours } from "../../lib/shifts";
import { readUser } from "../../lib/session";
import {
  activeTimeZone,
  addCalendarDays,
  dateKey,
  formatDateTime,
  formatWeekTitle,
  parseDateKey,
  startOfWeek,
} from "../../lib/time";

export const useWeek = routeLoader$(async ({ sharedMap, url, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) throw redirect(302, "/signin");
  const { prisma } = await import("../../lib/db");
  const user = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) throw redirect(302, "/signin");

  const timeZone = activeTimeZone(user.timezone);
  const requested = url.searchParams.get("week");
  if (requested && !parseDateKey(requested, timeZone)) throw redirect(302, "/week");
  const anchor = (requested && parseDateKey(requested, timeZone)) || new Date();
  const weekStart = startOfWeek(anchor, timeZone);
  const weekEnd = addCalendarDays(weekStart, timeZone, 7);
  const weekKey = dateKey(weekStart, timeZone);

  const [rows, blockingOpen, lastSent] = await Promise.all([
    prisma.shift.findMany({
      where: {
        userId: user.id,
        startedAt: { gte: weekStart, lt: weekEnd },
        endedAt: { not: null },
      },
      orderBy: { startedAt: "asc" },
      include: {
        errors: {
          orderBy: { startedAt: "asc" },
          include: { images: { select: { id: true, contentType: true } } },
        },
      },
    }),
    prisma.shift.findFirst({
      where: { userId: user.id, endedAt: null, startedAt: { lt: weekEnd } },
    }),
    prisma.sentReport.findFirst({
      where: { userId: user.id, weekStart },
      orderBy: { sentAt: "desc" },
    }),
  ]);

  const completed: ReportShift[] = rows.flatMap((shift) =>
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
  const report = buildReport(completed, weekStart, timeZone, user.name, user.emailSubject);

  let blockReason: string | null = null;
  if (!user.bossEmail) blockReason = "Add your boss's email in Settings before sending.";
  else if (!user.timezone) blockReason = "Reload the page so your timezone can be saved.";
  else if (blockingOpen) blockReason = "End the open shift before sending this week.";
  else if (report.days.length === 0) blockReason = "This week has no finished shifts to send.";

  return {
    title: report.subject,
    weekKey,
    prevWeek: dateKey(addCalendarDays(weekStart, timeZone, -7), timeZone),
    nextWeek: dateKey(weekEnd, timeZone),
    rangeLabel: formatWeekTitle(weekStart, timeZone),
    days: report.days.map((day) => ({
      ...day,
      totalLabel: formatHours(day.minutes),
    })),
    totalLabel: formatHours(report.totalMinutes),
    bossEmail: user.bossEmail,
    blockReason,
    canSend: blockReason === null,
    lastSent: lastSent
      ? {
          toEmail: lastSent.toEmail,
          sentLabel: formatDateTime(lastSent.sentAt, timeZone),
        }
      : null,
  };
});

export const useSendReport = routeAction$(
  async (data, { sharedMap, fail, redirect }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    try {
      const { prisma } = await import("../../lib/db");
      const user = await prisma.user.findUnique({ where: { id: sessionUser.id } });
      if (!user) return fail(401, { message: "Sign in again." });
      const timeZone = activeTimeZone(user.timezone);
      const anchor = parseDateKey(data.week, timeZone);
      if (!anchor) return fail(400, { message: "That week is invalid." });
      const weekStart = startOfWeek(anchor, timeZone);
      const { sendWeekReport } = await import("../../lib/shift-service");
      await sendWeekReport(user.id, weekStart);
      throw redirect(303, `/week?week=${dateKey(weekStart, timeZone)}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({ week: z.string() }),
);

export default component$(() => {
  const week = useWeek();
  const send = useSendReport();

  return (
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-sm text-muted">Monday–Sunday</p>
          <h1 class="font-serif text-4xl tracking-tight">{week.value.rangeLabel}</h1>
        </div>
        <div class="flex gap-2">
          <a class="btn btn-ghost" href={`/week?week=${week.value.prevWeek}`}>
            Previous week
          </a>
          <a class="btn btn-ghost" href={`/week?week=${week.value.nextWeek}`}>
            Next week
          </a>
        </div>
      </div>

      <section class="card space-y-5">
        <div>
          <p class="text-sm font-semibold tracking-[0.14em] text-pine uppercase">Email preview</p>
          <h2 class="mt-1 font-serif text-2xl">{week.value.title}</h2>
        </div>

        {week.value.days.length === 0 ? (
          <p class="text-muted">No finished shifts this week.</p>
        ) : (
          week.value.days.map((day) => (
            <div key={day.dateKey}>
              <h3 class="font-semibold">{day.label}</h3>
              <ul class="mt-2 space-y-2">
                {day.shifts.map((shift, index) => (
                  <li key={`${day.dateKey}-${index}`} class="text-sm">
                    <p>
                      {shift.startLabel}–{shift.endLabel}
                      <span class="ml-2 text-muted">{shift.hoursLabel}</span>
                    </p>
                    {shift.note && <p class="text-muted">{shift.note}</p>}
                    {shift.errors.map((error, errorIndex) => (
                      <div key={`${day.dateKey}-${index}-${errorIndex}`} class="mt-2 border-l-2 border-clay pl-3">
                        <p>
                          Error {error.startLabel}–{error.endLabel}
                        </p>
                        <p class="text-muted">{error.note}</p>
                        {error.images.length > 0 && (
                          <div class="mt-2 flex flex-wrap gap-2">
                            {error.images.map((image) => (
                              <img
                                key={image.id}
                                src={`/error-images/${image.id}`}
                                alt={error.note}
                                width={96}
                                height={96}
                                class="h-24 w-24 rounded-lg object-cover"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
              <p class="mt-2 text-sm text-muted">Daily total {day.totalLabel}</p>
            </div>
          ))
        )}

        <p class="border-t border-line pt-4 text-lg">
          Week total <span class="font-semibold">{week.value.totalLabel}</span>
        </p>
      </section>

      <section class="card space-y-3">
        {week.value.lastSent && (
          <p class="text-sm text-muted">
            Last sent to {week.value.lastSent.toEmail} on {week.value.lastSent.sentLabel}. Sending again is allowed.
          </p>
        )}
        {send.value?.message && (
          <p class="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
            {send.value.message}
          </p>
        )}
        {week.value.blockReason && <p class="text-sm text-muted">{week.value.blockReason}</p>}
        <Form action={send}>
          <input type="hidden" name="week" value={week.value.weekKey} />
          <button class="btn btn-primary" type="submit" disabled={!week.value.canSend}>
            {week.value.bossEmail ? `Send to ${week.value.bossEmail}` : "Send weekly report"}
          </button>
        </Form>
      </section>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Week · Work reporter",
};
