import { component$ } from "@builder.io/qwik";
import { routeLoader$, type DocumentHead } from "@builder.io/qwik-city";
import { WorkflowHome } from "../components/workflow-home";
import { readUser } from "../lib/session";

export const usePublicHome = routeLoader$(async ({ sharedMap, redirect }) => {
  if (readUser(sharedMap)) throw redirect(302, "/dashboard");
  return {};
});

export default component$(() => {
  usePublicHome();
  return <WorkflowHome />;
});

export const head: DocumentHead = {
  title: "Work reporter",
  meta: [
    {
      name: "google-site-verification",
      content: "9rVTd-tFXaguVfLCiHnKRQeuNvKNSGoy73MU6MM2RWM",
    },
  ],
};
