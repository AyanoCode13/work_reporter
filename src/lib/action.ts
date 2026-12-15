import { AbortMessage } from "@builder.io/qwik-city/middleware/request-handler";
import { AppError } from "./errors";

export function rethrowAbort(error: unknown): void {
  if (error instanceof AbortMessage) throw error;
}

export function actionFailure(error: unknown): { status: 400 | 500; message: string } {
  if (error instanceof AppError) return { status: 400, message: error.message };
  console.error(error);
  return { status: 500, message: "Something went wrong." };
}
