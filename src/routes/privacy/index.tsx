import { component$ } from "@builder.io/qwik";
import { Link, type DocumentHead } from "@builder.io/qwik-city";

export default component$(() => {
  return (
    <article class="card">
      <p class="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Work reporter</p>
      <h1 class="mt-3 font-serif text-4xl leading-tight">Privacy policy</h1>
      <p class="mt-3 text-sm text-muted">Last updated 26 December 2026</p>
      <div class="mt-6 space-y-5 text-[0.98rem] leading-relaxed">
        <p>
          This page describes what Work reporter stores and how it uses that information. The
          operator of this deployment is responsible for the data in this copy of the app.
        </p>
        <section>
          <h2 class="font-serif text-2xl">What this app does</h2>
          <p class="mt-2">
            Work reporter lets a signed-in person log shift start and end times, record downtime
            from errors, attach pictures to those errors, and send a Monday–Sunday report from
            that person's own Gmail account.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">What is stored</h2>
          <ul class="mt-2 list-disc space-y-2 pl-5">
            <li>
              Google account details used to sign in: name, email address, and profile picture,
              plus the Google tokens needed to keep the session and to send mail.
            </li>
            <li>The timezone taken from the browser the first time the signed-in person opens the app.</li>
            <li>Shift start and end times, and any note saved on a shift.</li>
            <li>Error start and end times, error notes, and pictures attached to an error.</li>
            <li>The boss email address and email subject saved in Settings.</li>
            <li>
              A record of each sent weekly report: the week, the recipient address, the time it
              was sent, and the total minutes in that report.
            </li>
          </ul>
        </section>
        <section>
          <h2 class="font-serif text-2xl">How the information is used</h2>
          <p class="mt-2">
            The stored data is used to show the signed-in person's shifts, build the weekly
            report, and send that report when they choose to send it. Pictures can be added on
            the signed-in device or from a phone using a short-lived upload link. The weekly
            email is sent from the signed-in person's Gmail to the boss address they saved. It
            can include shift times, notes, error notes, and error pictures.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Google sign-in and Gmail</h2>
          <p class="mt-2">
            Sign-in uses Google. The app asks for permission to see the Google account's basic
            profile and email, and for permission to send mail as that account. It does not read
            the inbox. Mail is sent only when the signed-in person sends a weekly report.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Who can see the data</h2>
          <p class="mt-2">
            Shift data, error notes, and pictures stay with the signed-in account, except for
            what that person includes in a weekly report they send. A phone upload link can add
            pictures to one error for a short time. This deployment may limit sign-in to one
            allowed Google account.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">How long data is kept</h2>
          <p class="mt-2">
            Data stays in this deployment until the signed-in person deletes shifts, errors, or
            pictures in the app, or until the operator of this deployment removes it.
          </p>
        </section>
        <section>
          <h2 class="font-serif text-2xl">Contact</h2>
          <p class="mt-2">
            For questions about this privacy policy or the data in this deployment, contact the
            operator of this deployment.
          </p>
        </section>
      </div>
      <p class="mt-6 text-sm">
        <Link class="font-semibold text-pine underline" href="/terms">
          Terms of service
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
  title: "Privacy policy · Work reporter",
};
