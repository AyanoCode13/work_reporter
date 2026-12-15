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
import { readUser } from "../../lib/session";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const defaultSubject = "Work report";

function cleanSubject(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export const useSettings = routeLoader$(async ({ sharedMap, redirect }) => {
  const sessionUser = readUser(sharedMap);
  if (!sessionUser) throw redirect(302, "/signin");
  const { prisma } = await import("../../lib/db");
  const user = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!user) throw redirect(302, "/signin");
  return {
    email: user.email,
    bossEmail: user.bossEmail ?? "",
    emailSubject: user.emailSubject ?? "",
  };
});

export const useSaveSettings = routeAction$(
  async (data, { sharedMap, fail }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    const bossEmail = data.bossEmail.trim();
    const emailSubject = cleanSubject(data.emailSubject);
    if (!emailPattern.test(bossEmail)) {
      return fail(400, { message: "Enter a valid boss email." });
    }
    if (!emailSubject) {
      return fail(400, { message: "Enter an email subject." });
    }
    if (emailSubject.length > 120) {
      return fail(400, { message: "Keep the email subject to 120 characters." });
    }
    try {
      const { prisma } = await import("../../lib/db");
      await prisma.user.update({
        where: { id: sessionUser.id },
        data: { bossEmail, emailSubject },
      });
      return { ok: true };
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return fail(failure.status, { message: failure.message });
    }
  },
  zod$({
    bossEmail: z.string(),
    emailSubject: z.string(),
  }),
);

export default component$(() => {
  const settings = useSettings();
  const save = useSaveSettings();

  return (
    <div class="space-y-6">
      <div>
        <p class="text-sm text-muted">Signed in as {settings.value.email}</p>
        <h1 class="font-serif text-4xl tracking-tight">Settings</h1>
      </div>
      <Form action={save} class="space-y-6">
        <section class="card grid gap-4">
          <h2 class="font-serif text-2xl">Boss email</h2>
          <label class="block text-sm">
            Email
            <input
              class="field mt-1"
              type="email"
              name="bossEmail"
              required
              value={settings.value.bossEmail}
              autocomplete="email"
            />
          </label>
        </section>
        <section class="card grid gap-4">
          <h2 class="font-serif text-2xl">Email subject</h2>
          <label class="block text-sm">
            Subject
            <input
              class="field mt-1"
              type="text"
              name="emailSubject"
              required
              maxLength={120}
              value={settings.value.emailSubject || defaultSubject}
              autocomplete="off"
            />
          </label>
          <p class="text-sm text-muted">
            The week dates are added automatically, for example Work report 14–20 Dec 2026.
          </p>
          {save.value?.message && (
            <p class="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
              {save.value.message}
            </p>
          )}
          {save.value?.ok && <p class="text-sm text-pine">Saved.</p>}
          <button class="btn btn-primary w-fit" type="submit">
            Save settings
          </button>
        </section>
      </Form>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Settings · Work reporter",
};
