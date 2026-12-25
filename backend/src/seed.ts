import { prisma } from "./lib/prisma.js";

async function main() {
  const existing = await prisma.route.count();
  if (existing > 0) {
    console.log("Seed skipped, data already present.");
    return;
  }

  const routeA = await prisma.route.create({
    data: { originHub: "Dhaka Hub", destHub: "Chattogram Hub" },
  });
  const routeB = await prisma.route.create({
    data: { originHub: "Chattogram Hub", destHub: "Sylhet Hub" },
  });

  const trucksData = [
    { routeId: routeA.id, tempZone: "FROZEN_MINUS20", capacityPallets: 20, usedPallets: 4 },
    { routeId: routeA.id, tempZone: "FROZEN_MINUS20", capacityPallets: 20, usedPallets: 11 },
    { routeId: routeA.id, tempZone: "CHILLED_2_8", capacityPallets: 24, usedPallets: 4 },
    { routeId: routeA.id, tempZone: "CHILLED_2_8", capacityPallets: 24, usedPallets: 13 },
    { routeId: routeB.id, tempZone: "FROZEN_MINUS20", capacityPallets: 18, usedPallets: 3 },
    { routeId: routeB.id, tempZone: "FROZEN_MINUS20", capacityPallets: 18, usedPallets: 10 },
    { routeId: routeB.id, tempZone: "CHILLED_2_8", capacityPallets: 22, usedPallets: 4 },
    { routeId: routeB.id, tempZone: "CHILLED_2_8", capacityPallets: 22, usedPallets: 12 },
  ] as const;

  for (const t of trucksData) {
    await prisma.truck.create({ data: t });
  }

  console.log(`Seeded ${trucksData.length} trucks across 2 routes.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
