import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, NestFastifyApplication } from "@nestjs/platform-fastify";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: ["log", "error", "warn"] });
  app.enableCors({ origin: true });
  const swaggerConfig = new DocumentBuilder().setTitle("ColdChain Operations API").setDescription("Cargo booking and rescue operations API").setVersion("1.0").build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, swaggerConfig));
  app.getHttpAdapter().get("/health", (_request, reply) => reply.send({ ok: true }));
  await app.listen(Number(process.env.PORT || 4000), "0.0.0.0");
}
bootstrap();
