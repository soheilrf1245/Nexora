import { Worker } from "bullmq";

import { QUEUE_NAME, getJobQueue } from "../src/lib/jobs";
import { logger } from "../src/lib/logger";
import { sendEmail, type EmailMessage } from "../src/lib/mailer";
import { getQueueConnection } from "../src/lib/redis";
import { runCleanup, sendDeadlineReminders } from "../src/services/maintenance";

async function main() {
  const connection = getQueueConnection();
  if (!connection) {
    throw new Error("REDIS_URL is required to run the worker");
  }
  const queue = getJobQueue();
  if (queue) {
    await queue.upsertJobScheduler("deadline-reminders", { every: 60 * 60 * 1000 }, { name: "deadline-reminders", data: {} });
    await queue.upsertJobScheduler("cleanup", { every: 6 * 60 * 60 * 1000 }, { name: "cleanup", data: {} });
  }

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      logger.info({ job: job.name, id: job.id }, "job started");
      if (job.name === "send-email") await sendEmail(job.data as EmailMessage);
      if (job.name === "deadline-reminders") await sendDeadlineReminders();
      if (job.name === "cleanup") await runCleanup();
    },
    { connection, concurrency: 4 },
  );

  worker.on("failed", (job, error) => {
    logger.error({ err: error, job: job?.name, id: job?.id }, "job failed");
  });
  logger.info("nexora worker listening");
}

main().catch((error) => {
  logger.error({ err: error }, "worker crashed");
  process.exit(1);
});
