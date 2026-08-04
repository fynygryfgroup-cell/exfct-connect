import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";
import { getOptionalRequestContext } from "@cloudflare/next-on-pages";

/**
 * The `DB` D1 binding is the production data plane. It is declared on
 * CloudflareEnv so `getRequestContext().env.DB` is typed rather than cast.
 */
declare global {
  interface CloudflareEnv {
    DB?: D1Database;
  }
}

/**
 * On Cloudflare the D1 binding is only reachable per request, so a client must
 * be built from that request's binding rather than at module load. One client
 * is cached per binding instance (a WeakMap so it cannot outlive the request).
 * Off Cloudflare (local `next dev`, `next build`, tests) there is no request
 * context, so fall back to the DATABASE_URL SQLite client as a singleton.
 */
const d1Clients = new WeakMap<D1Database, PrismaClient>();
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function localClient(): PrismaClient {
  const url = process.env.DATABASE_URL?.trim() || "file:./prisma/dev.db";
  const client =
    globalForPrisma.prisma ?? new PrismaClient({ datasources: { db: { url } } });
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = client;
  return client;
}

function resolveClient(): PrismaClient {
  const db = getOptionalRequestContext()?.env.DB;
  if (db) {
    let client = d1Clients.get(db);
    if (!client) {
      client = new PrismaClient({ adapter: new PrismaD1(db) });
      d1Clients.set(db, client);
    }
    return client;
  }
  return localClient();
}

/**
 * A stand-in for the PrismaClient that resolves the correct request-scoped
 * client on every access, so call sites keep using `prisma.$executeRaw…`
 * unchanged. Methods are bound to the real client so Prisma's own `this` works.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = resolveClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
});
