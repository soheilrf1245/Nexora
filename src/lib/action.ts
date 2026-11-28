import { unstable_rethrow } from "next/navigation";

import { AppError, toErrorMessage } from "@/lib/errors";
import { logger } from "@/lib/logger";

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; message: string };

export function fail(error: unknown): ActionResult<never> {
  unstable_rethrow(error);
  if (!(error instanceof AppError)) logger.error({ err: error }, "action failed");
  return { ok: false, message: toErrorMessage(error) };
}
