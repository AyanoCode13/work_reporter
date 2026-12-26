import { QwikAuth$, type QwikAuthConfig } from "@auth/qwik";
import type { DefaultSession } from "@auth/qwik";
import Google from "@auth/qwik/providers/google";
import {
  server$,
  type RequestEventCommon,
  type RequestHandler,
} from "@builder.io/qwik-city";
import { readUser, safePath } from "../lib/session";

declare module "@auth/core/types" {
  interface Session {
    user: {
      id: string;
      bossEmail: string | null;
      timezone: string | null;
    } & DefaultSession["user"];
  }
}

// Auth.js awaits this factory. It has to live in server$ so the Prisma
// adapter stays out of the browser bundle (QwikAuth$ itself is a client QRL).
const loadAuthConfig = server$(async function loadAuthConfig(): Promise<QwikAuthConfig> {
  // Read the request from `this`. Passing it in as an argument would freeze it
  // in dev, because server$ deep-freezes its arguments.
  const ev = this as RequestEventCommon;
  const { PrismaAdapter } = await import("@auth/prisma-adapter");
  const { prisma } = await import("../lib/db");
  const allowed = (
    ev.env.get("ALLOWED_GOOGLE_EMAIL") ?? process.env.ALLOWED_GOOGLE_EMAIL
  )
    ?.trim()
    .toLowerCase();

  return {
    adapter: PrismaAdapter(prisma),
    trustHost: true,
    session: { strategy: "database" },
    providers: [
      Google({
        clientId: ev.env.get("AUTH_GOOGLE_ID") ?? undefined,
        clientSecret: ev.env.get("AUTH_GOOGLE_SECRET") ?? undefined,
        authorization: {
          params: {
            prompt: "consent",
            access_type: "offline",
            response_type: "code",
            scope:
              "openid email profile https://www.googleapis.com/auth/gmail.send",
          },
        },
      }),
    ],
    pages: {
      signIn: "/signin",
      error: "/signin",
    },
    callbacks: {
      async signIn({ user }) {
        if (!user.email) return false;
        if (!allowed) return true;
        return user.email.toLowerCase() === allowed;
      },
      async session({ session, user }) {
        const record = user as typeof user & {
          bossEmail?: string | null;
          timezone?: string | null;
        };
        session.user.id = user.id ?? "";
        session.user.bossEmail = record.bossEmail ?? null;
        session.user.timezone = record.timezone ?? null;
        return session;
      },
    },
  };
});

const auth = QwikAuth$(
  (() => loadAuthConfig()) as unknown as (
    ev: RequestEventCommon,
  ) => QwikAuthConfig,
);

export const useSession = auth.useSession;
export const useSignIn = auth.useSignIn;
export const useSignOut = auth.useSignOut;

export const onRequest: RequestHandler = async (event) => {
  await auth.onRequest(event);
  const path =
    event.url.pathname.length > 1
      ? event.url.pathname.replace(/\/+$/, "")
      : event.url.pathname;
  if (
    path === "/" ||
    path === "/home" ||
    path === "/signin" ||
    path === "/privacy" ||
    path === "/terms" ||
    path === "/googlef1c80b1aa94ac987.html" ||
    path === "/sitemap.xml" ||
    path === "/robots.txt" ||
    path.startsWith("/auth") ||
    path.startsWith("/upload")
  )
    return;

  const user = readUser(event.sharedMap);
  if (!user) {
    const next = safePath(`${path}${event.url.search}`);
    throw event.redirect(302, `/signin?callbackUrl=${encodeURIComponent(next)}`);
  }
};
