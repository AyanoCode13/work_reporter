import type { RequestHandler } from "@builder.io/qwik-city";
import { readUser } from "../../../lib/session";

export const onGet: RequestHandler = async (event) => {
  const user = readUser(event.sharedMap);
  if (!user) throw event.redirect(302, "/signin");

  const { prisma } = await import("../../../lib/db");
  const image = await prisma.shiftErrorImage.findFirst({
    where: { id: event.params.imageId, error: { shift: { userId: user.id } } },
    select: { contentType: true, data: true },
  });
  if (!image) {
    event.headers.set("Content-Type", "text/plain; charset=utf-8");
    throw event.send(404, "Not found");
  }

  const bytes = image.data instanceof Uint8Array ? image.data : new Uint8Array(image.data);
  event.headers.set("Content-Type", image.contentType);
  event.headers.set("Cache-Control", "private, max-age=3600");
  throw event.send(200, bytes);
};
