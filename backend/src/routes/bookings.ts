import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  checkIdempotency,
  storeIdempotentResponse,
  IdempotencyConflictError,
} from "../lib/idempotency.js";
import { createBooking, InsufficientCapacityError } from "../services/bookingService.js";

const BookingBody = z.object({
  shipmentId: z.string(),
  tempZone: z.enum(["FROZEN_MINUS20", "CHILLED_2_8"]),
  palletCount: z.number().int().positive(),
});

export async function bookingRoutes(app: FastifyInstance) {
  app.post("/bookings", async (request, reply) => {
    const idemKey = request.headers["idempotency-key"];
    if (!idemKey || typeof idemKey !== "string") {
      return reply.code(400).send({ error: "MISSING_IDEMPOTENCY_KEY" });
    }

    const parsed = BookingBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "INVALID_BODY", details: parsed.error.issues });
    }

    try {
      const cached = await checkIdempotency(idemKey, parsed.data);
      if (cached) {
        return reply.code(200).send(cached);
      }

      const result = await createBooking({ ...parsed.data, idempotencyKey: idemKey });
      const response = { bookingId: result.booking.id, status: result.booking.status, plan: result.plan };

      await storeIdempotentResponse(idemKey, parsed.data, response);
      return reply.code(201).send(response);
    } catch (err) {
      if (err instanceof IdempotencyConflictError) {
        return reply.code(409).send({ error: "IDEMPOTENCY_CONFLICT" });
      }
      if (err instanceof InsufficientCapacityError) {
        return reply.code(409).send({ error: "INSUFFICIENT_CAPACITY" });
      }
      // Unique constraint race on idempotencyKey (two parallel identical
      // retries landing at once) -> treat as a conflict, client should retry
      // the GET-equivalent / re-send to get the now-cached response.
      if ((err as { code?: string }).code === "P2002") {
        return reply.code(409).send({ error: "DUPLICATE_IN_FLIGHT" });
      }
      request.log.error(err);
      return reply.code(500).send({ error: "INTERNAL_ERROR" });
    }
  });
}
