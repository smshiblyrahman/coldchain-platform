import { Body, Controller, HttpCode, HttpException, HttpStatus, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { prisma } from "../lib/prisma.js";
import { scoreRescueCandidates } from "../services/rescueSolver.js";
import { OllamaRescueNarrator } from "../services/rescueNarrator.js";

@ApiTags("disruptions")
@Controller()
export class DisruptionController {
  private readonly narrator = new OllamaRescueNarrator();

  @Post("disruptions")
  async create(@Body() body: any) {
    if (!body?.truckId || !["BREAKDOWN", "COOLING_FAIL"].includes(body.type)) throw new HttpException({ error: "INVALID_BODY" }, 400);
    const truck = await prisma.truck.findUnique({ where: { id: body.truckId } });
    if (!truck) throw new HttpException({ error: "TRUCK_NOT_FOUND" }, 404);
    await prisma.truck.update({ where: { id: truck.id }, data: { status: body.type === "BREAKDOWN" ? "BROKEN_DOWN" : "COOLING_FAILED" } });
    const disruption = await prisma.disruption.create({ data: { truckId: truck.id, type: body.type, status: "OPEN" } });
    const others = await prisma.truck.findMany({ where: { status: "ACTIVE", tempZone: truck.tempZone, id: { not: truck.id } } });
    const scored = scoreRescueCandidates(truck.tempZone, truck.usedPallets, others.map((candidate) => ({ id: candidate.id, tempZone: candidate.tempZone, spareCapacity: candidate.capacityPallets - candidate.usedPallets, sameRoute: candidate.routeId === truck.routeId, etaMinutes: candidate.routeId === truck.routeId ? 15 : 45 })));
    const top = scored.slice(0, 3);
    const rescuePlan = await prisma.rescuePlan.create({ data: { disruptionId: disruption.id, status: "PROPOSED", options: { create: top.map((candidate) => ({ candidateTruckId: candidate.truckId, score: candidate.score })) } }, include: { options: true } });
    const narration = await this.narrator.narrate(`Truck ${truck.id} ${body.type} with ${truck.usedPallets} pallets stranded (${truck.tempZone}).`, top);
    await prisma.auditLog.create({ data: { actor: "system", action: "RESCUE_PLAN_PROPOSED", entity: "RescuePlan", entityId: rescuePlan.id, payload: JSON.parse(JSON.stringify({ top, narration })) } });
    return { disruption, rescuePlan, narration };
  }

  @Post("rescue-plans/:id/approve")
  @HttpCode(HttpStatus.OK)
  async approve(@Param("id") id: string, @Body() body: any) {
    if (!body?.optionId || !Number.isInteger(body.version) || !body.approvedBy) throw new HttpException({ error: "INVALID_BODY" }, 400);
    try {
      return await prisma.$transaction(async (tx) => {
        const option = await tx.rescuePlanOption.findFirst({ where: { id: body.optionId, rescuePlanId: id } });
        if (!option) throw new HttpException({ error: "OPTION_NOT_FOUND" }, 404);
        const result = await tx.rescuePlan.updateMany({ where: { id, version: body.version, status: "PROPOSED" }, data: { status: "APPROVED", version: { increment: 1 } } });
        if (result.count === 0) throw new Error("STALE_VERSION");
        await tx.auditLog.create({ data: { actor: body.approvedBy, action: "RESCUE_PLAN_APPROVED", entity: "RescuePlan", entityId: id, payload: { optionId: body.optionId } } });
        return tx.rescuePlan.findUniqueOrThrow({ where: { id }, include: { options: true } });
      });
    } catch (error) { if (error instanceof Error && error.message === "STALE_VERSION") throw new HttpException({ error: "STALE_VERSION" }, 409); throw error; }
  }
}
