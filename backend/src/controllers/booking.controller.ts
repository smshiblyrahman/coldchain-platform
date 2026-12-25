import { Body, Controller, Headers, HttpException, Post, Res } from "@nestjs/common";
import { ApiHeader, ApiTags } from "@nestjs/swagger";
import { checkIdempotency, IdempotencyConflictError, storeIdempotentResponse } from "../lib/idempotency.js";
import { createBooking, InsufficientCapacityError } from "../services/bookingService.js";
import { prisma } from "../lib/prisma.js";

@ApiTags("bookings")
@Controller("bookings")
export class BookingController {
  private async recoverConcurrentBooking(key: string, body: any) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const existing = await prisma.booking.findUnique({ where: { idempotencyKey: key }, include: { allocations: true } });
      if (existing) {
        if (existing.shipmentId !== body.shipmentId || existing.tempZone !== body.tempZone || existing.palletCount !== body.palletCount) throw new HttpException({ error: "IDEMPOTENCY_CONFLICT" }, 409);
        return { bookingId: existing.id, status: existing.status, plan: existing.allocations.map((allocation) => ({ truckId: allocation.truckId, pallets: allocation.pallets })) };
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return null;
  }
  @Post()
  @ApiHeader({ name: "Idempotency-Key", required: true })
  async create(@Headers("idempotency-key") key: string | undefined, @Body() body: any, @Res({ passthrough: true }) response: any) {
    if (!key) throw new HttpException({ error: "MISSING_IDEMPOTENCY_KEY" }, 400);
    if (key.trim().length === 0 || key.length > 256) throw new HttpException({ error: "INVALID_IDEMPOTENCY_KEY" }, 400);
    if (!body?.shipmentId || !["FROZEN_MINUS20", "CHILLED_2_8"].includes(body.tempZone) || !Number.isInteger(body.palletCount) || body.palletCount <= 0) throw new HttpException({ error: "INVALID_BODY" }, 400);
    try {
      const cached = await checkIdempotency(key, body);
      if (cached) { response.statusCode = 200; return cached; }
      const result = await createBooking({ ...body, idempotencyKey: key });
      const output = { bookingId: result.booking.id, status: result.booking.status, plan: result.plan };
      await storeIdempotentResponse(key, body, output);
      response.statusCode = 201;
      return output;
    } catch (error) {
      if (error instanceof IdempotencyConflictError) throw new HttpException({ error: "IDEMPOTENCY_CONFLICT" }, 409);
      if (error instanceof InsufficientCapacityError) {
        const recovered = await this.recoverConcurrentBooking(key, body);
        if (recovered) { response.statusCode = 200; return recovered; }
        throw new HttpException({ error: "INSUFFICIENT_CAPACITY" }, 409);
      }
      if ((error as { code?: string }).code === "P2002") {
        const recovered = await this.recoverConcurrentBooking(key, body);
        if (recovered) { response.statusCode = 200; return recovered; }
        throw new HttpException({ error: "DUPLICATE_IN_FLIGHT" }, 409);
      }
      throw error;
    }
  }
}
