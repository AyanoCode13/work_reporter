import { $, component$, Slot } from "@builder.io/qwik";
import { Form, Link, routeAction$, useLocation, zod$, z } from "@builder.io/qwik-city";
import { isValidTimeZone } from "../lib/time";
import { readUser } from "../lib/session";
import { useSession, useSignOut } from "./plugin@auth";

const links = [
  { href: "/dashboard", label: "Today" },
  { href: "/week", label: "Week" },
  { href: "/settings", label: "Settings" },
];

export const useCaptureTimezone = routeAction$(
  async (data, { sharedMap, fail }) => {
    const sessionUser = readUser(sharedMap);
    if (!sessionUser) return fail(401, { message: "Sign in again." });
    const timezone = data.timezone.trim();
    if (!isValidTimeZone(timezone)) return fail(400, { message: "Invalid timezone." });
    const { prisma } = await import("../lib/db");
    const existing = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { timezone: true },
    });
    if (!existing) return fail(401, { message: "Sign in again." });
    if (!existing.timezone) {
      await prisma.user.update({
        where: { id: sessionUser.id },
        data: { timezone },
      });
    }
    return { ok: true };
  },
  zod$({ timezone: z.string() }),
);

export default component$(() => {
  const captureTimezone = useCaptureTimezone();
  const session = useSession();
  const signOut = useSignOut();
  const location = useLocation();

  // qvisible is observed only on elements with on:qvisible. A document
  // listener never runs, so the timezone would stay empty and Send stays off.
  const saveTimezone = $(async () => {
    const current = session.value?.user;
    if (!current || current.timezone) return;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timezone) return;
    const saved = await captureTimezone.submit({ timezone });
    if (saved.value && "ok" in saved.value && saved.value.ok) window.location.reload();
  });
  const path =
    location.url.pathname.length > 1
      ? location.url.pathname.replace(/\/+$/, "")
      : location.url.pathname;
  const user = session.value?.user;

  const legalPage = path === "/privacy" || path === "/terms";

  if (!user && (path === "/" || path === "/home" || path === "/signin" || legalPage)) {
    return (
      <div class="min-h-screen">
        <header class="border-b border-line bg-card">
          <div class="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-4">
            <Link
              href="/"
              class="flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight"
            >
              <img
                src="/logo.png"
                alt=""
                width={36}
                height={36}
                class="h-9 w-9 rounded-lg"
              />
              Work reporter
            </Link>
            <Link class="btn btn-primary ml-auto" href="/signin">
              Sign in
            </Link>
          </div>
        </header>
        {path === "/signin" ? (
          <main class="mx-auto flex max-w-lg items-center px-4 py-16">
            <div class="w-full">
              <Slot />
            </div>
          </main>
        ) : legalPage ? (
          <main class="mx-auto max-w-lg px-4 py-16">
            <Slot />
          </main>
        ) : (
          <main class="mx-auto max-w-5xl px-4 py-10">
            <Slot />
          </main>
        )}
      </div>
    );
  }

  if (path === "/signin" || path.startsWith("/auth") || !user) {
    return (
      <main class="mx-auto flex min-h-screen max-w-lg items-center px-4 py-16">
        <div class="w-full">
          <Slot />
        </div>
      </main>
    );
  }

  return (
    <div class="min-h-screen" onQvisible$={saveTimezone}>
      <header class="border-b border-line bg-card">
        <div class="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4">
          <Link
            href="/dashboard"
            class="flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight"
          >
            <img
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              class="h-9 w-9 rounded-lg"
            />
            Work reporter
          </Link>
          <nav class="flex gap-1" aria-label="Sections">
            {links.map((link) => {
              const active = path === link.href || path.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  class="nav-link"
                  data-active={active ? "true" : "false"}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div class="ml-auto flex items-center gap-3">
            <span class="max-w-40 truncate text-sm text-muted">
              {user.name || user.email}
            </span>
            <Form action={signOut}>
              <input type="hidden" name="redirectTo" value="/" />
              <button class="btn btn-ghost" type="submit">
                Sign out
              </button>
            </Form>
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-3xl px-4 py-8">
        <Slot />
      </main>
    </div>
  );
});
