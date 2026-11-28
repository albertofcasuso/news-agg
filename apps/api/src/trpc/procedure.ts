import { initTRPC, TRPCError } from "@trpc/server";
import { AppError } from "@news/backend";
import type { Services } from "@news/backend";

export const t = initTRPC
  .context<{ services: Services; actor: string; correlationId: string }>()
  .create({
    errorFormatter({ shape, error, ctx }) {
      const cause = error.cause;
      return {
        ...shape,
        message:
          error.code === "INTERNAL_SERVER_ERROR"
            ? "La operación no se pudo completar."
            : shape.message,
        data: {
          ...shape.data,
          stack: undefined,
          codeDetail: cause instanceof AppError ? cause.code : undefined,
          correlationId: ctx?.correlationId,
        },
      };
    },
  });
export const procedure = t.procedure.use(async ({ next, ctx }) => {
  const result = await next();
  if (result.ok) return result;
  const cause = result.error.cause;
  if (cause instanceof AppError) {
    const code =
      cause.code === "NOT_FOUND"
        ? "NOT_FOUND"
        : ["CONFLICT", "RETRY_NOT_BEFORE", "INACTIVE_FEED"].includes(cause.code)
          ? "CONFLICT"
          : cause.code === "ORIGIN_REQUIRED"
            ? "PRECONDITION_FAILED"
            : cause.transient
              ? "BAD_GATEWAY"
              : "BAD_REQUEST";
    throw new TRPCError({ code, message: cause.message, cause });
  }
  if (result.error.code === "INTERNAL_SERVER_ERROR")
    console.error(
      JSON.stringify({
        event: "api_error",
        correlationId: ctx.correlationId,
        code: "INTERNAL_SERVER_ERROR",
      }),
    );
  return result;
});
