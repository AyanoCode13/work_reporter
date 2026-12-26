import { component$ } from "@builder.io/qwik";
import { routeLoader$, type DocumentHead } from "@builder.io/qwik-city";
import { WorkflowHome } from "../../components/workflow-home";
import { readUser } from "../../lib/session";

export const usePublicHome = routeLoader$(async ({ sharedMap, url, redirect }) => {
  if (readUser(sharedMap)) {
    const day = url.searchParams.get("day");
    throw redirect(302, day ? `/dashboard?day=${encodeURIComponent(day)}` : "/dashboard");
  }
  return {};
});

export default component$(() => {
  usePublicHome();
  return <WorkflowHome />;
});

export const head: DocumentHead = {
  title: "How it works · Work reporter",
};
