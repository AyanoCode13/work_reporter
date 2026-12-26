import { component$ } from "@builder.io/qwik";
import { routeLoader$ } from "@builder.io/qwik-city";
import { readUser } from "../../lib/session";

export const useHomeRedirect = routeLoader$(async ({ sharedMap, url, redirect }) => {
  if (readUser(sharedMap)) {
    const day = url.searchParams.get("day");
    throw redirect(302, day ? `/dashboard?day=${encodeURIComponent(day)}` : "/dashboard");
  }
  throw redirect(302, "/");
});

export default component$(() => {
  useHomeRedirect();
  return null;
});
