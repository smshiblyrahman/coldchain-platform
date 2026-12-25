import { Controller, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";

@ApiTags("admin")
@Controller("admin")
export class AdminController {
  @Post("reset-demo")
  async reset() {
    await prisma.$transaction([prisma.bookingAllocation.deleteMany(), prisma.booking.deleteMany(), prisma.rescuePlanOption.deleteMany(), prisma.rescuePlan.deleteMany(), prisma.disruption.deleteMany(), prisma.auditLog.deleteMany()]);
    const trucks = await prisma.truck.findMany();
    for (const [index, truck] of trucks.entries()) await prisma.truck.update({ where: { id: truck.id }, data: { status: "ACTIVE", usedPallets: index % 2 === 0 ? Math.floor(truck.capacityPallets * 0.2) : Math.floor(truck.capacityPallets * 0.55) } });
    await redis.flushdb();
    return { ok: true, trucksReset: trucks.length, idempotencyCacheCleared: true };
  }
}
