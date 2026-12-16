import { prisma } from "./db";
import { AppError } from "./errors";
import { buildRawMessage, type MailImage } from "./mail-message";

type GoogleAccount = {
  id: string;
  refresh_token: string | null;
  access_token: string | null;
  expires_at: number | null;
  scope: string | null;
};

async function refreshAccessToken(account: GoogleAccount): Promise<string> {
  if (!account.refresh_token) {
    throw new AppError(
      "Google did not grant a refresh token. Sign out, then sign in again and allow Gmail sending.",
    );
  }

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  if (!clientId || !clientSecret) {
    throw new AppError("Google sign-in is not configured.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: account.refresh_token,
      grant_type: "refresh_token",
    }),
  });

  const body = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    error?: string;
  };

  if (!response.ok || !body.access_token) {
    throw new AppError(
      body.error === "invalid_grant"
        ? "Google access expired. Sign out and sign in again."
        : "Could not refresh Google access for sending mail.",
    );
  }

  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: body.access_token,
      expires_at: Math.floor(Date.now() / 1000) + (body.expires_in ?? 3600),
      refresh_token: body.refresh_token ?? account.refresh_token,
    },
  });

  return body.access_token;
}

async function accessTokenFor(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
  });
  if (!account) {
    throw new AppError("Sign in with Google again before sending a report.");
  }
  if (account.scope && !account.scope.includes("https://www.googleapis.com/auth/gmail.send")) {
    throw new AppError(
      "Gmail sending was not allowed. Sign out and sign in again, then accept the Gmail permission.",
    );
  }

  const expiresAt = (account.expires_at ?? 0) * 1000;
  if (account.access_token && Date.now() < expiresAt - 60_000) {
    return account.access_token;
  }
  return refreshAccessToken(account);
}

export async function sendGmail(input: {
  userId: string;
  fromName: string | null | undefined;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  images?: MailImage[];
}): Promise<void> {
  const token = await accessTokenFor(input.userId);
  const raw = Buffer.from(
    buildRawMessage(input),
    "utf8",
  ).toString("base64url");

  const response = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    },
  );

  if (!response.ok) {
    throw new AppError("Gmail rejected the report. Sign in again and retry.");
  }
}
