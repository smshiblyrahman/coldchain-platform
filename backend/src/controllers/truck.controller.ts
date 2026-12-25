import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { prisma } from "../lib/prisma.js";

@ApiTags("trucks")
@Controller("trucks")
export class TruckController {
  @Get()
  findAll() { return prisma.truck.findMany({ include: { route: true } }); }
}
