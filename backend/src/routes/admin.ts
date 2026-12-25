import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

/**
 * Demo-only convenience route: resets all trucks back to ACTIVE status and
 * restores a healthy spread of spare capacity, and clears bookings/
 * disruptions/rescue plans, so the ops console demos (booking simulator,
 * rescue triage, conflict race) can be re-run repeatedly without needing to
 * restart the whole stack. Not part of the core business logic.
 */
export async function adminRoutes(app: FastifyInstance) {
  app.post("/admin/reset-demo", async (_request, reply) => {
    await prisma.$transaction([
      prisma.bookingAllocation.deleteMany(),
      prisma.booking.deleteMany(),
      prisma.rescuePlanOption.deleteMany(),
      prisma.rescuePlan.deleteMany(),
      prisma.disruption.deleteMany(),
      prisma.auditLog.deleteMany(),
    ]);

    const trucks = await prisma.truck.findMany();
    for (const [i, t] of trucks.entries()) {
      // Leave a couple of trucks with healthy spare capacity so a rescue
      // always has at least one real candidate to demo against.
      const used = i % 2 === 0 ? Math.floor(t.capacityPallets * 0.2) : Math.floor(t.capacityPallets * 0.55);
      await prisma.truck.update({
        where: { id: t.id },
        data: { status: "ACTIVE", usedPallets: used },
      });
    }

    return reply.send({ ok: true, trucksReset: trucks.length });
  });
}
