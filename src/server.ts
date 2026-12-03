import app from "./app";

import { env } from "./config/env";

import pool, {
  checkDatabaseConnection
} from "./config/database";

import { rabbitMQClient } from "./clients/rabbitmq.client";
import { OutboxRepository } from "./repositories/outbox.repository";
import { OutboxPublisherService } from "./services/outbox-publisher.service";
import { redisCache } from "./cache/redis-cache.service";

const outboxRepository = new OutboxRepository();
const outboxPublisherService = new OutboxPublisherService(outboxRepository);

const startServer = async () => {
  try {
    await checkDatabaseConnection();

    console.log("Database connection established.");

    await redisCache.connect();

    try {
      await rabbitMQClient.connect();
      void outboxPublisherService.start();
    } catch (err) {
      console.error("RabbitMQ/outbox init failed (continuing):", err);
    }

    const server = app.listen(env.port, () => {
      console.log(`Product Service running on port ${env.port}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      outboxPublisherService.stop();
      try {
        await rabbitMQClient.close();
      } catch (e) {
        console.error(e);
      }

      await redisCache.close();

      server.close(async (error) => {
        if (error) {
          console.error("Error while closing HTTP server:", error);
          process.exitCode = 1;
          return;
        }

        try {
          await pool.end();
          console.log("Database connection pool closed.");
          process.exitCode = 0;
        } catch (dbError) {
          console.error("Error while closing database pool:", dbError);
          process.exitCode = 1;
        }
      });
    };

    process.once("SIGTERM", () => {
      void shutdown("SIGTERM");
    });

    process.once("SIGINT", () => {
      void shutdown("SIGINT");
    });
  } catch (error) {
    console.error("Failed to start Product Service:", error);
    process.exit(1);
  }
};

startServer();
