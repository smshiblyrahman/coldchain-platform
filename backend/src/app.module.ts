import { Module } from "@nestjs/common";
import { BookingController } from "./controllers/booking.controller.js";
import { DisruptionController } from "./controllers/disruption.controller.js";
import { TruckController } from "./controllers/truck.controller.js";
import { AdminController } from "./controllers/admin.controller.js";

@Module({ controllers: [BookingController, DisruptionController, TruckController, AdminController] })
export class AppModule {}
