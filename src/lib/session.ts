export type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  bossEmail?: string | null;
  timezone?: string | null;
};

type SessionRecord = {
  user?: SessionUser;
  expires?: string;
};

export function readUser(sharedMap: { get(key: string): unknown }): SessionUser | null {
  const session = sharedMap.get("session") as SessionRecord | null;
  if (!session?.user?.id) return null;
  if (session.expires && new Date(session.expires).getTime() < Date.now()) return null;
  return session.user;
}

export function safePath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  if (value === "/") return "/dashboard";
  return value;
}
