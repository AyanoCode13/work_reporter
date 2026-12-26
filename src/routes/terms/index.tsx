import { component$ } from "@builder.io/qwik";
import { Link, type DocumentHead } from "@builder.io/qwik-city";

export default component$(() => {
  return (
    <article class="card">
      <p class="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Work reporter</p>
      <h1 class="mt-3 font-serif text-4xl leading-tight">Terms of service</h1>
      <p class="mt-3 text-sm text-muted">Last updated 26 December 2026</p>
      <div class="mt-6 space-y-5 text-[0.98rem] leading-relaxed">
        <p>
          These terms apply when you use this copy of Work reporter. By signing in, you agree to
          them and to the{" "}
          <Link class="font-semibold text-pine underline" href="/privacy">
            privacy policy
          </Link>
          . The operator of this deployment runs this copy of the app.
        </p>
        <section>
          <h2 class="font-serif text-2xl">The service</h2>
          <p class="mt-2">
            Work reporter lets you log shift start and end times, save your timezone, record
            error notes and pictures, and send a weekly report from your own Gmail account to
            the boss email you save in Settings.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Your account</h2>
          <p class="mt-2">
            You sign in with Google. You are responsible for the Google account you use and for
            the shift times, notes, pictures, and reports you create. This deployment may allow
            only one Google account to sign in.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Sending reports</h2>
          <p class="mt-2">
            A weekly report is sent only when you choose to send it. It goes from your Gmail to
            the boss address you saved. You are responsible for the contents of that email,
            including any error notes and pictures.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Acceptable use</h2>
          <p class="mt-2">
            Use the app to record your own work time and send your own reports. Do not try to
            access another person's data, upload pictures you do not have the right to share, or
            interfere with the service.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Availability</h2>
          <p class="mt-2">
            The operator of this deployment may change, pause, or stop the service. The app is
            provided as it is, without a promise that it will always be available or free of
            errors.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Contact</h2>
          <p class="mt-2">
            For questions about these terms, contact the operator of this deployment.
          </p>
        </section>
      </div>
      <p class="mt-6 text-sm">
        <Link class="font-semibold text-pine underline" href="/privacy">
          Privacy policy
        </Link>
        <span class="text-muted"> · </span>
        <Link class="font-semibold text-pine underline" href="/signin">
          Sign in
        </Link>
      </p>
    </article>
  );
});

export const head: DocumentHead = {
  title: "Terms of service · Work reporter",
};
