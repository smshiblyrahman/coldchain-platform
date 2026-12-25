import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function truckRoutes(app: FastifyInstance) {
  app.get("/trucks", async (_request, reply) => {
    const trucks = await prisma.truck.findMany({ include: { route: true } });
    return reply.send(trucks);
  });
}
