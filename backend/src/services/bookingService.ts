import { prisma } from "../lib/prisma.js";
import { randomUUID } from "node:crypto";

export class InsufficientCapacityError extends Error {
  constructor() {
    super("INSUFFICIENT_CAPACITY");
  }
}

interface BookRequest {
  shipmentId: string;
  tempZone: "FROZEN_MINUS20" | "CHILLED_2_8";
  palletCount: number;
  idempotencyKey: string;
}

/**
 * Atomically allocates `palletCount` pallets of `tempZone` across one or more
 * trucks. Either the whole shipment lands, or nothing does (no stranded
 * partial split-shipments).
 *
 * Concurrency strategy:
 *  - Single Postgres transaction per request.
 *  - `SELECT ... FOR UPDATE SKIP LOCKED` on candidate trucks so concurrent
 *    requests never block each other on rows they don't need, and never
 *    double-read the same spare capacity (prevents TOCTOU oversell).
 *  - All writes (booking + allocations + truck capacity) commit together.
 */
export async function createBooking(req: BookRequest) {
  return prisma.$transaction(async (tx) => {
    // Lock candidate trucks for this zone, skip ones already locked by a
    // concurrent transaction so we don't deadlock / block unnecessarily.
    const candidates = await tx.$queryRawUnsafe<
      { id: string; capacityPallets: number; usedPallets: number }[]
    >(
      `SELECT id, "capacityPallets", "usedPallets"
       FROM "Truck"
       WHERE "tempZone" = $1::"TempZone" AND status = 'ACTIVE'
         AND "capacityPallets" > "usedPallets"
       ORDER BY id
       FOR UPDATE SKIP LOCKED`,
      req.tempZone
    );

    let remaining = req.palletCount;
    const plan: { truckId: string; pallets: number }[] = [];

    for (const truck of candidates) {
      if (remaining <= 0) break;
      const spare = truck.capacityPallets - truck.usedPallets;
      const take = Math.min(spare, remaining);
      if (take > 0) {
        plan.push({ truckId: truck.id, pallets: take });
        remaining -= take;
      }
    }

    if (remaining > 0) {
      // Not enough total spare capacity across any locked, visible trucks.
      // Throwing inside $transaction rolls back automatically — no writes
      // from this attempt reach the database.
      throw new InsufficientCapacityError();
    }

    const booking = await tx.booking.create({
      data: {
        id: randomUUID(),
        shipmentId: req.shipmentId,
        tempZone: req.tempZone,
        palletCount: req.palletCount,
        status: "CONFIRMED",
        idempotencyKey: req.idempotencyKey,
      },
    });

    for (const alloc of plan) {
      await tx.bookingAllocation.create({
        data: {
          bookingId: booking.id,
          truckId: alloc.truckId,
          pallets: alloc.pallets,
        },
      });
      await tx.truck.update({
        where: { id: alloc.truckId },
        data: { usedPallets: { increment: alloc.pallets } },
      });
    }

    await tx.auditLog.create({
      data: {
        actor: "system",
        action: "BOOKING_CONFIRMED",
        entity: "Booking",
        entityId: booking.id,
        payload: JSON.parse(JSON.stringify({ plan })),
      },
    });

    return { booking, plan };
  });
}
