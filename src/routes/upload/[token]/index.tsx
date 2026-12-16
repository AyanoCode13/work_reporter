import { component$ } from "@builder.io/qwik";
import {
  Form,
  routeAction$,
  routeLoader$,
  zod$,
  z,
  type DocumentHead,
} from "@builder.io/qwik-city";
import { actionFailure, rethrowAbort } from "../../../lib/action";
import { MAX_ERROR_IMAGES, picturesFromField } from "../../../lib/error-pictures";

export const usePhoneUpload = routeLoader$(async ({ params }) => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return { expired: true as const };
  const { readUploadToken } = await import("../../../lib/upload-token");
  const parsed = readUploadToken(params.token, secret);
  if (!parsed) return { expired: true as const };
  const { prisma } = await import("../../../lib/db");
  const error = await prisma.shiftError.findUnique({
    where: { id: parsed.errorId },
    select: { note: true, _count: { select: { images: true } } },
  });
  if (!error) return { expired: true as const };
  return {
    expired: false as const,
    note: error.note,
    count: error._count.images,
    remaining: Math.max(0, MAX_ERROR_IMAGES - error._count.images),
  };
});

export const usePhoneAddPictures = routeAction$(
  async (data, event) => {
    const secret = process.env.AUTH_SECRET;
    if (!secret) return event.fail(400, { message: "This link has expired. Scan the code again." });
    try {
      const { readUploadToken } = await import("../../../lib/upload-token");
      const parsed = readUploadToken(event.params.token, secret);
      if (!parsed) return event.fail(400, { message: "This link has expired. Scan the code again." });
      const { prisma } = await import("../../../lib/db");
      const error = await prisma.shiftError.findUnique({
        where: { id: parsed.errorId },
        select: { id: true, shift: { select: { userId: true } } },
      });
      if (!error) return event.fail(400, { message: "This link has expired. Scan the code again." });
      const pictures = await picturesFromField(data.pictures);
      const { addErrorImages } = await import("../../../lib/shift-service");
      await addErrorImages({ userId: error.shift.userId, id: error.id, pictures });
      throw event.redirect(303, `/upload/${event.params.token}`);
    } catch (error) {
      rethrowAbort(error);
      const failure = actionFailure(error);
      return event.fail(failure.status, { message: failure.message });
    }
  },
  zod$({ pictures: z.any().optional() }),
);

export default component$(() => {
  const upload = usePhoneUpload();
  const add = usePhoneAddPictures();

  if (upload.value.expired) {
    return (
      <section class="card space-y-3">
        <h1 class="font-serif text-3xl tracking-tight">Link expired</h1>
        <p>Scan the code on your computer again to add pictures.</p>
      </section>
    );
  }

  return (
    <section class="card space-y-4">
      <div>
        <p class="text-sm font-semibold tracking-[0.14em] text-clay uppercase">Error pictures</p>
        <h1 class="mt-1 font-serif text-3xl tracking-tight">{upload.value.note}</h1>
        <p class="mt-2 text-sm text-muted">
          {upload.value.count} of {MAX_ERROR_IMAGES} pictures attached.
        </p>
      </div>
      {add.value?.message && (
        <p class="rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn" role="alert">
          {add.value.message}
        </p>
      )}
      {upload.value.remaining === 0 ? (
        <p>This error already has {MAX_ERROR_IMAGES} pictures. You can close this page.</p>
      ) : (
        <Form action={add} enctype="multipart/form-data" class="grid gap-3">
          <label class="block text-sm">
            Take a picture
            <input
              class="field mt-1"
              type="file"
              name="pictures[]"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              multiple
              required
            />
          </label>
          <button class="btn btn-primary" type="submit">
            Attach pictures
          </button>
        </Form>
      )}
    </section>
  );
});

export const head: DocumentHead = {
  title: "Add error pictures",
};
