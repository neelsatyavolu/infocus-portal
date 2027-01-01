import { fail } from "@/src/lib/http";
import { HUB_CLOSED_NOTICE, HUB_MAINTENANCE_ETA, isHubClosedRedirect } from "@/src/lib/portal-closure";

export function handleRouteError(error: unknown) {
  if (error instanceof Error) {
    // Older iPhone apps show only the message, so it says when the Portal reopens.
    if (isHubClosedRedirect(error)) {
      return fail(`The InFocus Portal is closed until ${HUB_MAINTENANCE_ETA}.`, 403, HUB_CLOSED_NOTICE);
    }

    if (error.message === "UNAUTHORIZED") {
      return fail("Unauthorized", 401);
    }

    if (error.message === "FORBIDDEN") {
      return fail("Forbidden", 403);
    }

    if (error.message === "NOT_FOUND") {
      return fail("Not found", 404);
    }

    if (error.message === "BAD_REQUEST") {
      return fail("Bad request", 400);
    }

    if (error.message === "CONFLICT") {
      return fail("Conflict", 409);
    }

    if (error.message === "GONE") {
      return fail("Gone", 410);
    }

    if (error.message === "TOO_MANY_REQUESTS") {
      return fail("Rate limit exceeded", 429);
    }

    // Prisma messages name tables, queries and the pooler; keep them in the logs, not the UI.
    if (error.name.startsWith("PrismaClient")) {
      console.error("Database error in route", error);
      return fail("Something went wrong on the server. Try again.", 500);
    }

    // Routes throw friendly messages on purpose, so the message still goes back; log it too so
    // anything unexpected shows up in Workers Logs.
    console.error("Unhandled route error", { name: error.name, message: error.message, stack: error.stack });
    return fail(error.message, 400);
  }

  console.error("Unhandled non-Error route failure", error);
  return fail("Unexpected server error", 500);
}
