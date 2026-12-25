import { createHash } from "node:crypto";
import { redis } from "./redis.js";

const TTL_SECONDS = 60 * 60 * 24; // 24h

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>).sort().reduce<Record<string, unknown>>((result, key) => {
      result[key] = canonicalize((value as Record<string, unknown>)[key]);
      return result;
    }, {});
  }
  return value;
}

function hashBody(body: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonicalize(body))).digest("hex");
}

export class IdempotencyConflictError extends Error {
  constructor() {
    super("IDEMPOTENCY_CONFLICT");
  }
}

/**
 * Returns a cached response for (key, body) if this exact request was
 * already handled. Throws IdempotencyConflictError if the same key was used
 * with a *different* body (misuse / bug on caller side). Returns null if
 * this is a fresh request that should proceed.
 */
export async function checkIdempotency(
  key: string,
  body: unknown
): Promise<unknown | null> {
  const bodyHash = hashBody(body);
  const stored = await redis.get(`idem:${key}`);
  if (!stored) return null;

  const parsed = JSON.parse(stored) as { bodyHash: string; response: unknown };
  if (parsed.bodyHash !== bodyHash) {
    throw new IdempotencyConflictError();
  }
  return parsed.response;
}

export async function storeIdempotentResponse(
  key: string,
  body: unknown,
  response: unknown
) {
  const bodyHash = hashBody(body);
  await redis.set(
    `idem:${key}`,
    JSON.stringify({ bodyHash, response }),
    "EX",
    TTL_SECONDS
  );
}
