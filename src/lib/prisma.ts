import { type Prisma, PrismaClient } from "@prisma/client";
import { appReviewEmail } from "@/src/lib/app-review";
import { TEST_STUDENT_EMAIL } from "@/src/lib/test-student";
import { nodePgAdapter, pgAdapter, workersRequest, type WorkersRequest } from "@/src/lib/prisma-workers";

/**
 * The App Review demo account (src/lib/app-review.ts) and the Test Student (src/lib/test-student.ts)
 * never appear in people lists: rosters,
 * pickers, cast randomizers, gradebooks, counts. Direct lookups (findUnique/findFirst) still
 * find them, so they can sign in or be viewed as. `email: null` is kept explicitly: SQL `NOT (email = x)` drops NULLs.
 */
export function withoutAppReviewUser<T extends { where?: Prisma.UserWhereInput }>(args: T, email = appReviewEmail()): T {
  if (!email) return args;
  const hide: Prisma.UserWhereInput = { OR: [{ email: null }, { NOT: { email: { equals: email, mode: "insensitive" } } }] };
  return { ...args, where: args.where ? { AND: [args.where, hide] } : hide };
}

function withoutHiddenUsers<T extends { where?: Prisma.UserWhereInput }>(args: T): T {
  return withoutAppReviewUser(withoutAppReviewUser(args), TEST_STUDENT_EMAIL);
}

// A query-only extension leaves every method's shape unchanged, so the client keeps its plain
// PrismaClient type (code across the app passes it and its transactions as PrismaClient).
// Prisma's TypeScript engine always runs through a driver adapter: on Cloudflare Workers over that
// request's Hyperdrive connection, elsewhere over DATABASE_URL.
function createPrismaClient(connectionString?: string): PrismaClient {
  const base = new PrismaClient({
    adapter: connectionString ? pgAdapter(connectionString) : nodePgAdapter(),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    // Image versions keep the whole file as base64 (up to ~13 MB) and every list/stage query that
    // includes versions would drag it along. Leave it out by default; the image route and project
    // download ask for it with an explicit `select: { imageBase64: true }`, which still works.
    // uploadSignature is write-only (set at upload init, never read back).
    omit: { mediaVersion: { imageBase64: true, uploadSignature: true } }
  });
  // Client bundles reach this file through shared libs (platform-admin). The browser PrismaClient
  // stub throws on any property access, so `$extends` there would crash every page on load.
  if (typeof window !== "undefined") return base as unknown as PrismaClient;
  const client = base.$extends({
    name: "hide-hidden-users",
    query: {
      user: {
        findMany: ({ args, query }) => query(withoutHiddenUsers(args)),
        count: ({ args, query }) => query(withoutHiddenUsers(args ?? {}))
      }
    }
  });
  // The cast also drops the global `omit` from the types: imageBase64 still type-checks on full
  // rows but is undefined at runtime unless the query selects it.
  return client as unknown as PrismaClient;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};
const clientsByRequest = new WeakMap<object, PrismaClient>();

/**
 * One client per Cloudflare Workers request (a connection there cannot outlive its request);
 * one shared client on every other host.
 */
export function resolvePrismaClient(
  request: WorkersRequest | null,
  {
    shared = globalForPrisma,
    perRequest = clientsByRequest,
    make = createPrismaClient
  }: {
    shared?: { prisma: PrismaClient | undefined };
    perRequest?: WeakMap<object, PrismaClient>;
    make?: (connectionString?: string) => PrismaClient;
  } = {}
): PrismaClient {
  if (!request) {
    shared.prisma ??= make();
    return shared.prisma;
  }
  const existing = perRequest.get(request.key);
  if (existing) return existing;
  const client = make(request.connectionString);
  perRequest.set(request.key, client);
  return client;
}

// Resolved on first use, so importing this file never builds a client or opens a connection.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = resolvePrismaClient(workersRequest());
    const value: unknown = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  }
});
