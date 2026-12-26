import type { RequestHandler } from "@builder.io/qwik-city";

export const onGet: RequestHandler = async (event) => {
  event.headers.set("Content-Type", "text/html; charset=utf-8");
  event.headers.set("Cache-Control", "no-store");
  throw event.send(200, "google-site-verification: googlef1c80b1aa94ac987.html");
};
