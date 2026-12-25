import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { scoreRescueCandidates, type CandidateTruckInput } from "../services/rescueSolver.js";
import { OllamaRescueNarrator } from "../services/rescueNarrator.js";

const narrator = new OllamaRescueNarrator();

const DisruptionBody = z.object({
  truckId: z.string(),
  type: z.enum(["BREAKDOWN", "COOLING_FAIL"]),
});

const ApproveBody = z.object({
  optionId: z.string(),
  version: z.number().int(),
  approvedBy: z.string(),
});

export async function disruptionRoutes(app: FastifyInstance) {
  // 1. Report a disruption -> mark truck, run deterministic solver, get
  //    AI narration, store a PROPOSED rescue plan with ranked options.
  app.post("/disruptions", async (request, reply) => {
    const parsed = DisruptionBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_BODY" });

    const { truckId, type } = parsed.data;

    const truck = await prisma.truck.findUnique({ where: { id: truckId } });
    if (!truck) return reply.code(404).send({ error: "TRUCK_NOT_FOUND" });

    await prisma.truck.update({
      where: { id: truckId },
      data: { status: type === "BREAKDOWN" ? "BROKEN_DOWN" : "COOLING_FAILED" },
    });

    const disruption = await prisma.disruption.create({
      data: { truckId, type, status: "OPEN" },
    });

    // Gather candidate trucks: same route preferred, compatible zone, spare capacity.
    const strandedPallets = truck.usedPallets;
    const others = await prisma.truck.findMany({
      where: { status: "ACTIVE", tempZone: truck.tempZone, id: { not: truck.id } },
    });

    const candidateInputs: CandidateTruckInput[] = others.map((t) => ({
      id: t.id,
      tempZone: t.tempZone,
      spareCapacity: t.capacityPallets - t.usedPallets,
      sameRoute: t.routeId === truck.routeId,
      etaMinutes: t.routeId === truck.routeId ? 15 : 45, // simplified; swap for real geo/ETA service
    }));

    const scored = scoreRescueCandidates(truck.tempZone, strandedPallets, candidateInputs);
    const top = scored.slice(0, 3);

    const rescuePlan = await prisma.rescuePlan.create({
      data: {
        disruptionId: disruption.id,
        status: "PROPOSED",
        options: {
          create: top.map((c) => ({
            candidateTruckId: c.truckId,
            score: c.score,
          })),
        },
      },
      include: { options: true },
    });

    const narration = await narrator.narrate(
      `Truck ${truck.id} ${type} with ${strandedPallets} pallets stranded (${truck.tempZone}).`,
      top
    );

    await prisma.auditLog.create({
      data: {
        actor: "system",
        action: "RESCUE_PLAN_PROPOSED",
        entity: "RescuePlan",
        entityId: rescuePlan.id,
        payload: JSON.parse(JSON.stringify({ top, narration })),
      },
    });

    return reply.code(201).send({ disruption, rescuePlan, narration });
  });

  // 2. Approve one rescue option with optimistic concurrency. Two
  //    dispatchers racing on the same version -> exactly one succeeds.
  app.post("/rescue-plans/:id/approve", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = ApproveBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_BODY" });
    const { optionId, version, approvedBy } = parsed.data;

    try {
      const updated = await prisma.$transaction(async (tx) => {
        // Optimistic lock: only succeeds if version still matches what the
        // dispatcher's UI last read. Prisma returns count 0 on mismatch.
        const result = await tx.rescuePlan.updateMany({
          where: { id, version, status: "PROPOSED" },
          data: { status: "APPROVED", version: { increment: 1 } },
        });

        if (result.count === 0) {
          throw new Error("STALE_VERSION");
        }

        await tx.auditLog.create({
          data: {
            actor: approvedBy,
            action: "RESCUE_PLAN_APPROVED",
            entity: "RescuePlan",
            entityId: id,
            payload: { optionId },
          },
        });

        return tx.rescuePlan.findUniqueOrThrow({ where: { id }, include: { options: true } });
      });

      return reply.code(200).send(updated);
    } catch (err) {
      if (err instanceof Error && err.message === "STALE_VERSION") {
        return reply.code(409).send({ error: "STALE_VERSION" });
      }
      request.log.error(err);
      return reply.code(500).send({ error: "INTERNAL_ERROR" });
    }
  });
}
