import "dotenv/config";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { prisma } from "./prisma.js";

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Dew-licious API listening on port ${config.port}`);
});

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);

  const forceExit = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await prisma.$disconnect();
    clearTimeout(forceExit);
  } catch (error) {
    console.error("Could not shut down cleanly:", error);
    process.exitCode = 1;
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
