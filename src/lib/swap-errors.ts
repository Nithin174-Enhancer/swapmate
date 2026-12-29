export class SwapWorkflowError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.name = "SwapWorkflowError";
    this.status = status;
    this.code = code;
  }
}

interface PgLikeError {
  code?: string;
  message?: string;
}

/**
 * Translates PostgreSQL / PostgREST / RPC errors into safe HTTP status codes
 * and user-friendly messages without leaking internal SQL details.
 */
export function toSwapWorkflowError(
  err: unknown,
  fallbackMessage = "Could not process this request."
): SwapWorkflowError {
  if (err instanceof SwapWorkflowError) {
    return err;
  }

  const pg = (err && typeof err === "object" ? err : {}) as PgLikeError;
  const code = typeof pg.code === "string" ? pg.code : undefined;
  const message =
    err instanceof Error
      ? err.message
      : typeof pg.message === "string"
      ? pg.message
      : fallbackMessage;
  const lower = message.toLowerCase();

  // PostgreSQL concurrency / uniqueness violations -> HTTP 409 Conflict
  if (code === "23505") {
    if (lower.includes("one_active_per_user")) {
      return new SwapWorkflowError(
        "You already have an active request for this item.",
        409,
        code
      );
    }
    return new SwapWorkflowError(
      "One or both items are already reserved by another active transaction. Please refresh.",
      409,
      code
    );
  }

  if (code === "40P01" || code === "40001") {
    return new SwapWorkflowError(
      "Another user updated this request at the same time. Please refresh and try again.",
      409,
      code
    );
  }

  if (code === "22P02") {
    return new SwapWorkflowError("Invalid request identifier.", 400, code);
  }

  if (code === "23514") {
    if (lower.includes("offered_item_required")) {
      return new SwapWorkflowError(
        "A Swap request requires selecting one of your available items to offer.",
        400,
        code
      );
    }
    return new SwapWorkflowError("Request violates workflow rules.", 400, code);
  }

  if (code === "42501") {
    return new SwapWorkflowError(
      "You are not authorized to perform this action.",
      403,
      code
    );
  }

  if (code === "PGRST202") {
    return new SwapWorkflowError(
      "Request actions are temporarily unavailable while we complete a system update. Please try again shortly.",
      503,
      code
    );
  }

  if (lower.includes("authentication required")) {
    return new SwapWorkflowError("Authentication required.", 401, code);
  }

  if (
    lower.includes("not a participant") ||
    lower.includes("only the item owner") ||
    lower.includes("only the requester") ||
    lower.includes("not authorized") ||
    lower.includes("can only offer an item that you own")
  ) {
    return new SwapWorkflowError(message, 403, code);
  }

  if (lower.includes("not found")) {
    return new SwapWorkflowError(message, 404, code);
  }

  if (
    lower.includes("already reserved") ||
    lower.includes("no longer available") ||
    lower.includes("not currently available") ||
    lower.includes("changed concurrently") ||
    lower.includes("is already ") ||
    lower.includes("already have an active") ||
    lower.includes("cannot be cancelled") ||
    lower.includes("only pending requests") ||
    lower.includes("handover can only") ||
    lower.includes("return can only")
  ) {
    return new SwapWorkflowError(message, 409, code);
  }

  return new SwapWorkflowError(message || fallbackMessage, 400, code);
}
