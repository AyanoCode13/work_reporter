import { component$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";

const steps = [
  {
    n: "1",
    title: "Sign in with Google",
    body: "Agree to the privacy policy and terms, then continue with Google. The app asks for permission to send mail from your own Gmail account.",
  },
  {
    n: "2",
    title: "Save the report settings",
    body: "In Settings, add the boss email and the subject line. The first signed-in visit also stores the timezone from the browser.",
  },
  {
    n: "3",
    title: "Log each shift",
    body: "On Today, start a shift when work begins and end it when work stops. If a shift was missed, add the finished start and end times by hand.",
  },
  {
    n: "4",
    title: "Note error downtime",
    body: "When an error stops the work, record that interval with a note. Attach up to 4 pictures, from this computer or by scanning a QR code with a phone. Shift hours stay the same.",
  },
  {
    n: "5",
    title: "Send the weekly report",
    body: "Week shows Monday through Sunday. When every shift is finished and Settings are complete, send the report from Gmail to the saved boss email.",
  },
];

export const WorkflowHome = component$(() => {
  return (
    <div class="space-y-10">
      <section class="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div class="space-y-4">
          <p class="text-sm font-semibold tracking-[0.16em] text-pine uppercase">How it works</p>
          <h1 class="font-serif text-4xl leading-tight sm:text-5xl">
            Log the week, then send the report
          </h1>
          <p class="text-muted">
            Work reporter is a personal shift log. Record when work starts and ends, note the
            intervals when an error stops the work, and send a Monday–Sunday report from your own
            Gmail.
          </p>
          <div class="flex flex-wrap gap-3">
            <Link class="btn btn-primary" href="/signin">
              Sign in
            </Link>
            <a class="btn btn-ghost" href="#workflow">
              See the steps
            </a>
          </div>
        </div>
        <WorkflowOverview />
      </section>

      <section id="workflow" class="space-y-4">
        <h2 class="font-serif text-3xl">The weekly workflow</h2>
        <ol class="grid gap-3 sm:grid-cols-5">
          {steps.map((step) => (
            <li key={step.n} class="card">
              <p class="text-sm font-semibold text-pine">Step {step.n}</p>
              <p class="mt-2 font-semibold">{step.title}</p>
            </li>
          ))}
        </ol>
      </section>

      <section class="grid items-center gap-6 lg:grid-cols-2">
        <SignInVisual />
        <StepCopy step={steps[0]} />
      </section>

      <section class="grid items-center gap-6 lg:grid-cols-2">
        <div class="lg:order-2">
          <SettingsVisual />
        </div>
        <div class="lg:order-1">
          <StepCopy step={steps[1]} />
        </div>
      </section>

      <section class="grid items-center gap-6 lg:grid-cols-2">
        <ShiftVisual />
        <StepCopy step={steps[2]} />
      </section>

      <section class="grid items-center gap-6 lg:grid-cols-2">
        <div class="lg:order-2">
          <ErrorVisual />
        </div>
        <div class="lg:order-1">
          <StepCopy step={steps[3]} />
        </div>
      </section>

      <section class="grid items-center gap-6 lg:grid-cols-2">
        <WeekVisual />
        <StepCopy step={steps[4]} />
      </section>

      <section class="card space-y-4">
        <h2 class="font-serif text-3xl">Ready to log a shift</h2>
        <p class="text-muted">
          Sign in to open Today, Week, and Settings. The public pages stay available without an
          account.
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
        <Link class="btn btn-primary w-full sm:w-fit" href="/signin">
          Sign in with Google
        </Link>
      </section>
    </div>
  );
});

const StepCopy = component$<{ step: (typeof steps)[number] }>(({ step }) => {
  return (
    <div class="space-y-3">
      <p class="text-sm font-semibold tracking-[0.14em] text-pine uppercase">Step {step.n}</p>
      <h2 class="font-serif text-3xl leading-tight">{step.title}</h2>
      <p class="text-muted">{step.body}</p>
    </div>
  );
});

const WorkflowOverview = component$(() => {
  return (
    <figure class="card">
      <svg viewBox="0 0 420 280" role="img" aria-labelledby="workflow-overview-title" class="h-auto w-full">
        <title id="workflow-overview-title">
          Five steps from Google sign-in to sending the weekly report
        </title>
        <rect x="8" y="8" width="404" height="264" rx="24" fill="#f3efe6" />
        {[
          { x: 28, label: "Sign in" },
          { x: 108, label: "Settings" },
          { x: 188, label: "Shifts" },
          { x: 268, label: "Errors" },
          { x: 348, label: "Send" },
        ].map((item, index) => (
          <g key={item.label}>
            {index < 4 && (
              <path
                d={`M${item.x + 36} 78 H${item.x + 72}`}
                stroke="#1d6b48"
                stroke-width="3"
                fill="none"
              />
            )}
            <circle cx={item.x + 18} cy="78" r="18" fill="#1d6b48" />
            <text
              x={item.x + 18}
              y="83"
              text-anchor="middle"
              fill="#fff"
              font-size="13"
              font-family="Figtree, sans-serif"
            >
              {index + 1}
            </text>
            <text
              x={item.x + 18}
              y="116"
              text-anchor="middle"
              fill="#1c1915"
              font-size="11"
              font-family="Figtree, sans-serif"
            >
              {item.label}
            </text>
          </g>
        ))}
        <rect x="36" y="148" width="348" height="96" rx="16" fill="#fffdf8" stroke="#e3daca" />
        <text x="56" y="178" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Monday–Sunday report
        </text>
        <text x="56" y="206" fill="#1c1915" font-size="20" font-family="Fraunces, Georgia, serif">
          38.5 hours
        </text>
        <rect x="250" y="176" width="112" height="40" rx="20" fill="#1d6b48" />
        <text
          x="306"
          y="201"
          text-anchor="middle"
          fill="#fff"
          font-size="13"
          font-family="Figtree, sans-serif"
        >
          Send week
        </text>
      </svg>
      <figcaption class="mt-3 text-sm text-muted">
        Sign in, save the boss email, log shifts and errors, then send the week.
      </figcaption>
    </figure>
  );
});

const SignInVisual = component$(() => {
  return (
    <figure class="card">
      <svg viewBox="0 0 360 240" role="img" aria-labelledby="signin-visual-title" class="h-auto w-full">
        <title id="signin-visual-title">Sign-in card with Google and the agreement checkbox</title>
        <rect x="40" y="18" width="280" height="204" rx="22" fill="#fffdf8" stroke="#e3daca" />
        <text x="64" y="52" fill="#1d6b48" font-size="11" font-family="Figtree, sans-serif">
          WORK REPORTER
        </text>
        <text x="64" y="82" fill="#1c1915" font-size="20" font-family="Fraunces, Georgia, serif">
          Sign in to log shifts
        </text>
        <rect x="64" y="104" width="16" height="16" rx="3" fill="#fff" stroke="#1d6b48" />
        <path d="M67 112 l4 4 7-8" stroke="#1d6b48" stroke-width="2" fill="none" />
        <text x="88" y="117" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          I agree to the privacy policy and terms
        </text>
        <rect x="64" y="142" width="232" height="42" rx="21" fill="#1d6b48" />
        <text
          x="180"
          y="168"
          text-anchor="middle"
          fill="#fff"
          font-size="14"
          font-family="Figtree, sans-serif"
        >
          Continue with Google
        </text>
      </svg>
    </figure>
  );
});

const SettingsVisual = component$(() => {
  return (
    <figure class="card">
      <svg viewBox="0 0 360 240" role="img" aria-labelledby="settings-visual-title" class="h-auto w-full">
        <title id="settings-visual-title">Settings fields for boss email, subject, and timezone</title>
        <rect x="36" y="20" width="288" height="200" rx="22" fill="#fffdf8" stroke="#e3daca" />
        <text x="58" y="52" fill="#1c1915" font-size="18" font-family="Fraunces, Georgia, serif">
          Settings
        </text>
        <text x="58" y="80" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Boss email
        </text>
        <rect x="58" y="90" width="244" height="28" rx="10" fill="#fff" stroke="#e3daca" />
        <text x="70" y="109" fill="#1c1915" font-size="12" font-family="Figtree, sans-serif">
          boss@example.com
        </text>
        <text x="58" y="140" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Email subject
        </text>
        <rect x="58" y="150" width="244" height="28" rx="10" fill="#fff" stroke="#e3daca" />
        <text x="70" y="169" fill="#1c1915" font-size="12" font-family="Figtree, sans-serif">
          Work report
        </text>
        <text x="58" y="202" fill="#1d6b48" font-size="12" font-family="Figtree, sans-serif">
          Timezone saved from this browser
        </text>
      </svg>
    </figure>
  );
});

const ShiftVisual = component$(() => {
  return (
    <figure class="card">
      <svg viewBox="0 0 360 240" role="img" aria-labelledby="shift-visual-title" class="h-auto w-full">
        <title id="shift-visual-title">A workday timeline with a started and finished shift</title>
        <rect x="28" y="24" width="304" height="192" rx="22" fill="#fffdf8" stroke="#e3daca" />
        <text x="50" y="56" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Workday
        </text>
        <text x="50" y="84" fill="#1c1915" font-size="20" font-family="Fraunces, Georgia, serif">
          Today
        </text>
        <rect x="50" y="108" width="260" height="16" rx="8" fill="#efe8da" />
        <rect x="78" y="108" width="168" height="16" rx="8" fill="#1d6b48" />
        <text x="50" y="148" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          09:00
        </text>
        <text x="286" y="148" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          17:30
        </text>
        <rect x="50" y="164" width="96" height="32" rx="16" fill="#1d6b48" />
        <text x="98" y="185" text-anchor="middle" fill="#fff" font-size="12" font-family="Figtree, sans-serif">
          Start shift
        </text>
        <rect x="156" y="164" width="96" height="32" rx="16" fill="#8d3d2c" />
        <text x="204" y="185" text-anchor="middle" fill="#fff" font-size="12" font-family="Figtree, sans-serif">
          End shift
        </text>
      </svg>
    </figure>
  );
});

const ErrorVisual = component$(() => {
  return (
    <figure class="card">
      <svg viewBox="0 0 360 240" role="img" aria-labelledby="error-visual-title" class="h-auto w-full">
        <title id="error-visual-title">
          An error interval on the shift, with pictures and a phone QR code
        </title>
        <rect x="24" y="20" width="312" height="200" rx="22" fill="#fffdf8" stroke="#e3daca" />
        <text x="46" y="50" fill="#8d3d2c" font-size="12" font-family="Figtree, sans-serif">
          ERROR INTERVAL
        </text>
        <text x="46" y="76" fill="#1c1915" font-size="16" font-family="Fraunces, Georgia, serif">
          Line stopped, 20 min
        </text>
        <rect x="46" y="92" width="150" height="14" rx="7" fill="#efe8da" />
        <rect x="86" y="92" width="48" height="14" rx="7" fill="#8d3d2c" />
        <rect x="46" y="122" width="52" height="52" rx="10" fill="#e3daca" />
        <rect x="106" y="122" width="52" height="52" rx="10" fill="#d7cbb8" />
        <rect x="214" y="86" width="96" height="96" rx="12" fill="#f3efe6" stroke="#e3daca" />
        <rect x="228" y="100" width="18" height="18" fill="#1c1915" />
        <rect x="252" y="100" width="18" height="18" fill="#1c1915" />
        <rect x="276" y="100" width="18" height="18" fill="#1c1915" />
        <rect x="228" y="124" width="18" height="18" fill="#1c1915" />
        <rect x="276" y="124" width="18" height="18" fill="#1c1915" />
        <rect x="228" y="148" width="18" height="18" fill="#1c1915" />
        <rect x="252" y="148" width="18" height="18" fill="#1c1915" />
        <rect x="276" y="148" width="18" height="18" fill="#1c1915" />
        <text x="46" y="198" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Pictures from this computer or a phone
        </text>
      </svg>
    </figure>
  );
});

const WeekVisual = component$(() => {
  const days = [
    { label: "Mon", hours: 8 },
    { label: "Tue", hours: 7 },
    { label: "Wed", hours: 8 },
    { label: "Thu", hours: 6 },
    { label: "Fri", hours: 8 },
    { label: "Sat", hours: 0 },
    { label: "Sun", hours: 0 },
  ];
  return (
    <figure class="card">
      <svg viewBox="0 0 360 240" role="img" aria-labelledby="week-visual-title" class="h-auto w-full">
        <title id="week-visual-title">Monday to Sunday hours ready to send from Gmail</title>
        <rect x="20" y="18" width="320" height="204" rx="22" fill="#fffdf8" stroke="#e3daca" />
        <text x="40" y="48" fill="#5e584f" font-size="12" font-family="Figtree, sans-serif">
          Monday–Sunday
        </text>
        {days.map((day, index) => {
          const x = 42 + index * 42;
          const height = day.hours * 10;
          return (
            <g key={day.label}>
              <rect
                x={x}
                y={168 - height}
                width="24"
                height={height || 4}
                rx="6"
                fill={day.hours ? "#1d6b48" : "#e3daca"}
              />
              <text
                x={x + 12}
                y="188"
                text-anchor="middle"
                fill="#5e584f"
                font-size="11"
                font-family="Figtree, sans-serif"
              >
                {day.label}
              </text>
            </g>
          );
        })}
        <rect x="214" y="36" width="104" height="32" rx="16" fill="#1d6b48" />
        <text
          x="266"
          y="57"
          text-anchor="middle"
          fill="#fff"
          font-size="12"
          font-family="Figtree, sans-serif"
        >
          Send week
        </text>
      </svg>
    </figure>
  );
});
