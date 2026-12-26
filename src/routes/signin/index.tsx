import { component$, useSignal } from "@builder.io/qwik";
import { Form, Link, type DocumentHead, useLocation } from "@builder.io/qwik-city";
import { safePath } from "../../lib/session";
import { useSignIn } from "../plugin@auth";

const errorCopy: Record<string, string> = {
  AccessDenied: "This Google account is not allowed to use this app.",
  Configuration: "Google sign-in is not configured yet. Add the OAuth client to .env.",
  OAuthSignin: "Google sign-in could not start. Check the OAuth client and try again.",
  OAuthCallback: "Google sign-in did not finish. Try again.",
  Callback: "Google sign-in did not finish. Try again.",
  Default: "Sign-in failed. Try again.",
};

export default component$(() => {
  const signIn = useSignIn();
  const location = useLocation();
  const error = location.url.searchParams.get("error");
  const callback = safePath(location.url.searchParams.get("callbackUrl"));
  const agreed = useSignal(false);

  return (
    <section class="card">
      <p class="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Work reporter</p>
      <h1 class="mt-3 font-serif text-4xl leading-tight">Sign in to log your shifts</h1>
      <p class="mt-3 text-muted">
        Record a start and end for each shift, then send the Monday–Sunday report from your Gmail.
      </p>
      {error && (
        <p class="mt-4 rounded-2xl bg-warn-bg px-3 py-2 text-sm text-warn" role="alert">
          {errorCopy[error] ?? errorCopy.Default}
        </p>
      )}
      <Form action={signIn} class="mt-6">
        <input type="hidden" name="providerId" value="google" />
        <input type="hidden" name="redirectTo" value={callback === "/" ? "/dashboard" : callback} />
        <div class="flex items-start gap-3 text-sm">
          <input
            id="agree-legal"
            class="mt-1"
            type="checkbox"
            required
            checked={agreed.value}
            onChange$={(_, element) => {
              agreed.value = element.checked;
            }}
          />
          <p>
            <label for="agree-legal">I agree to the </label>
            <Link class="font-semibold text-pine underline" href="/privacy">
              privacy policy
            </Link>
            <label for="agree-legal"> and </label>
            <Link class="font-semibold text-pine underline" href="/terms">
              terms of service
            </Link>
            <label for="agree-legal">.</label>
          </p>
        </div>
        <button class="btn btn-primary mt-4 w-full" type="submit" disabled={!agreed.value}>
          Continue with Google
        </button>
      </Form>
    </section>
  );
});

export const head: DocumentHead = {
  title: "Sign in · Work reporter",
};
