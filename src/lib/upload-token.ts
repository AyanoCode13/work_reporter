import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 15 * 60 * 1000;

type Payload = {
  errorId: string;
  exp: number;
};

export function signUploadToken(errorId: string, secret: string, now = Date.now()): string {
  const body = Buffer.from(
    JSON.stringify({ errorId, exp: now + TOKEN_TTL_MS } satisfies Payload),
    "utf8",
  ).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function readUploadToken(
  token: string,
  secret: string,
  now = Date.now(),
): { errorId: string } | null {
  const split = token.split(".");
  if (split.length !== 2) return null;
  const [body, signature] = split;
  if (!body || !signature) return null;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (!payload.errorId || typeof payload.exp !== "number" || payload.exp < now) return null;
    return { errorId: payload.errorId };
  } catch {
    return null;
  }
}
