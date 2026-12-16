import type { RequestHandler } from "@builder.io/qwik-city";
import { readUser } from "../../../lib/session";

export const onGet: RequestHandler = async (event) => {
  const user = readUser(event.sharedMap);
  if (!user) throw event.redirect(302, "/signin");

  const { prisma } = await import("../../../lib/db");
  const images = await prisma.shiftErrorImage.findMany({
    where: { errorId: event.params.errorId, error: { shift: { userId: user.id } } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  event.headers.set("Content-Type", "application/json");
  event.headers.set("Cache-Control", "no-store");
  throw event.send(200, JSON.stringify({ images }));
};
