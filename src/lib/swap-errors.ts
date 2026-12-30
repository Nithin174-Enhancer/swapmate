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

interface SafeRuleMatch {
  match: string;
  status: number;
  message: string;
}

// Explicit allowlist of safe business-rule messages raised by Migration 002
// triggers/RPCs. Raw PostgreSQL errors outside this list are never returned.
const EXACT_SAFE_RULES: SafeRuleMatch[] = [
  // 401 Unauthorized
  {
    match: "authentication required.",
    status: 401,
    message: "Authentication required.",
  },

  // 403 Forbidden
  {
    match: "you can only update your own listings.",
    status: 403,
    message: "You can only update your own listings.",
  },
  {
    match: "you are not a participant in this request.",
    status: 403,
    message: "You are not a participant in this request.",
  },
  {
    match: "only the item owner can decline this request.",
    status: 403,
    message: "Only the item owner can decline this request.",
  },
  {
    match: "only the requester can cancel a pending request.",
    status: 403,
    message: "Only the requester can cancel a pending request.",
  },
  {
    match: "only the item owner can accept this request.",
    status: 403,
    message: "Only the item owner can accept this request.",
  },
  {
    match: "you can only offer an item that you own.",
    status: 403,
    message: "You can only offer an item that you own.",
  },
  {
    match: "you cannot send a request on your own item.",
    status: 403,
    message: "You cannot send a request on your own item.",
  },

  // 404 Not Found
  {
    match: "item not found.",
    status: 404,
    message: "Item not found.",
  },
  {
    match: "requested item not found.",
    status: 404,
    message: "Requested item not found.",
  },
  {
    match: "offered item not found.",
    status: 404,
    message: "Offered item not found.",
  },
  {
    match: "swap request not found.",
    status: 404,
    message: "Swap request not found.",
  },
  {
    match: "target item not found.",
    status: 404,
    message: "Target item not found.",
  },

  // 400 Bad Request
  {
    match: "invalid item status. owners may only set available or unavailable.",
    status: 400,
    message: "Invalid item status. Owners may only set available or unavailable.",
  },
  {
    match: "you cannot offer the same item.",
    status: 400,
    message: "You cannot offer the same item.",
  },
  {
    match: "a swap request requires selecting one of your available items to offer.",
    status: 400,
    message: "A Swap request requires selecting one of your available items to offer.",
  },
  {
    match: "an offered item can only be attached to swap requests.",
    status: 400,
    message: "An offered item can only be attached to Swap requests.",
  },
  {
    match: "return confirmation applies only to lend transactions.",
    status: 400,
    message: "Return confirmation applies only to Lend transactions.",
  },

  // 409 Conflict — F1/F2/F3/F4 guards & swap workflow state conflicts
  {
    match: "listing type cannot be changed after requests exist for this item. create a new listing instead.",
    status: 409,
    message:
      "Listing type cannot be changed after requests exist for this item. Create a new listing instead.",
  },
  {
    match: "listing type cannot be changed while this item is offered in an active swap request.",
    status: 409,
    message:
      "Listing type cannot be changed while this item is offered in an active swap request.",
  },
  {
    match: "cannot delete an item while it is reserved or borrowed in an active transaction.",
    status: 409,
    message:
      "Cannot delete an item while it is reserved or borrowed in an active transaction.",
  },
  {
    match: "cannot delete an item with accepted, borrowed, or completed transaction history. mark it unavailable instead.",
    status: 409,
    message:
      "Cannot delete an item with accepted, borrowed, or completed transaction history. Mark it unavailable instead.",
  },
  {
    match: "cancel your pending swap request before deleting this offered item.",
    status: 409,
    message: "Cancel your pending swap request before deleting this offered item.",
  },
  {
    match: "cannot change item status while it has pending, accepted, or borrowed requests.",
    status: 409,
    message:
      "Cannot change item status while it has pending, accepted, or borrowed requests.",
  },
  {
    match: "this item is not currently available.",
    status: 409,
    message: "This item is not currently available.",
  },
  {
    match: "this item is already reserved in an active transaction.",
    status: 409,
    message: "This item is already reserved in an active transaction.",
  },
  {
    match: "your offered item is not currently available.",
    status: 409,
    message: "Your offered item is not currently available.",
  },
  {
    match: "your offered item is already reserved in an active transaction.",
    status: 409,
    message: "Your offered item is already reserved in an active transaction.",
  },
  {
    match: "one or both items are already reserved by another active transaction.",
    status: 409,
    message: "One or both items are already reserved by another active transaction.",
  },
  {
    match: "swap request items changed concurrently; please retry.",
    status: 409,
    message: "This request was updated at the same time. Please refresh and try again.",
  },
  {
    match: "only pending requests can be declined.",
    status: 409,
    message: "Only pending requests can be declined.",
  },
  {
    match: "active loans cannot be cancelled after handover.",
    status: 409,
    message: "Active loans cannot be cancelled after handover.",
  },
  {
    match: "only pending requests can be accepted.",
    status: 409,
    message: "Only pending requests can be accepted.",
  },
  {
    match: "your item is no longer available.",
    status: 409,
    message: "Your item is no longer available.",
  },
  {
    match: "your item is already reserved by another active transaction.",
    status: 409,
    message: "Your item is already reserved by another active transaction.",
  },
  {
    match: "a valid offered item is required to accept a swap.",
    status: 409,
    message: "A valid offered item is required to accept a Swap.",
  },
  {
    match: "the offered item is no longer available for swap.",
    status: 409,
    message: "The offered item is no longer available for swap.",
  },
  {
    match: "the offered item is already reserved by another active transaction.",
    status: 409,
    message: "The offered item is already reserved by another active transaction.",
  },
  {
    match: "handover can only be confirmed on accepted requests.",
    status: 409,
    message: "Handover can only be confirmed on accepted requests.",
  },
  {
    match: "return can only be confirmed on an active borrowed loan.",
    status: 409,
    message: "Return can only be confirmed on an active borrowed loan.",
  },
];

const EXACT_SAFE_RULE_MAP = new Map<string, SafeRuleMatch>(
  EXACT_SAFE_RULES.map((rule) => [rule.match, rule])
);

const SAFE_ITEM_STATUSES = new Set([
  "available",
  "pending",
  "swapped",
  "given",
  "borrowed",
  "unavailable",
]);

const SAFE_REQUEST_STATUSES = new Set([
  "pending",
  "accepted",
  "borrowed",
  "declined",
  "completed",
  "cancelled",
]);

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
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof pg.message === "string"
      ? pg.message
      : "";
  const lower = rawMessage.trim().toLowerCase();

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

  if (code === "23503") {
    return new SwapWorkflowError(
      "This item is linked to an existing transaction and cannot be deleted.",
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
    return new SwapWorkflowError(
      "This action violates a workflow rule. Please refresh and try again.",
      400,
      code
    );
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

  // Exact allowlist lookup for known Migration 002 business-rule exceptions
  const exact = EXACT_SAFE_RULE_MAP.get(lower);
  if (exact) {
    return new SwapWorkflowError(exact.message, exact.status, code);
  }

  // Safe parameterized rule templates
  const itemStatusMatch = lower.match(
    /^cannot change item status while it is "([a-z_]+)"\.?$/
  );
  if (itemStatusMatch && SAFE_ITEM_STATUSES.has(itemStatusMatch[1])) {
    return new SwapWorkflowError(
      `Cannot change item status while it is "${itemStatusMatch[1]}".`,
      409,
      code
    );
  }

  const reqStatusMatch = lower.match(/^this request is already ([a-z_]+)\.?$/);
  if (reqStatusMatch && SAFE_REQUEST_STATUSES.has(reqStatusMatch[1])) {
    return new SwapWorkflowError(
      `This request is already ${reqStatusMatch[1]}.`,
      409,
      code
    );
  }

  if (lower.startsWith("invalid swap action:")) {
    return new SwapWorkflowError("Invalid swap action.", 400, code);
  }

  // Never leak unrecognized raw database/internal error text to clients.
  console.error("[swap-error]", {
    code: code ?? null,
    message: rawMessage || fallbackMessage,
  });
  return new SwapWorkflowError(fallbackMessage, 500, code);
}
