import { AppError } from "./errors";

export const MAX_ERROR_IMAGES = 4;
export const MAX_ERROR_IMAGE_BYTES = 4 * 1024 * 1024;

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type ErrorPicture = {
  contentType: string;
  filename: string | null;
  data: Uint8Array;
};

function isFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

export async function picturesFromField(value: unknown): Promise<ErrorPicture[]> {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  const files = list.filter((item): item is File => isFile(item) && item.size > 0);
  if (files.length > MAX_ERROR_IMAGES) {
    throw new AppError("An error can have at most 4 pictures.");
  }

  const pictures: ErrorPicture[] = [];
  for (const file of files) {
    const contentType = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(contentType)) {
      throw new AppError("Pictures must be JPEG, PNG, or WebP.");
    }
    if (file.size > MAX_ERROR_IMAGE_BYTES) {
      throw new AppError("Each picture must be 4 MB or smaller.");
    }
    const filename = file.name.replace(/[^\w.\- ]+/g, "").slice(0, 120) || null;
    pictures.push({
      contentType,
      filename,
      data: new Uint8Array(await file.arrayBuffer()),
    });
  }
  return pictures;
}
