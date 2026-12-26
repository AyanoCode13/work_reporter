import { component$ } from "@builder.io/qwik";
import { Link, routeLoader$, type DocumentHead } from "@builder.io/qwik-city";
import { readUser } from "../lib/session";

export const usePublicHome = routeLoader$(async ({ sharedMap, redirect }) => {
  if (readUser(sharedMap)) throw redirect(302, "/dashboard");
  return {};
});

export default component$(() => {
  usePublicHome();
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
      <Link class="btn btn-ghost w-full" href="/home">
        See how it works
      </Link>
    </section>
  );
});

export const head: DocumentHead = {
  title: "Work reporter",
  meta: [
    {
      name: "google-site-verification",
      content: "9rVTd-tFXaguVfLCiHnKRQeuNvKNSGoy73MU6MM2RWM",
    },
  ],
};
