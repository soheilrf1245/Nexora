import { Queue } from "bullmq";

import { logger } from "@/lib/logger";
import { sendEmail, type EmailMessage } from "@/lib/mailer";
import { getQueueConnection } from "@/lib/redis";

export const QUEUE_NAME = "nexora";

let queue: Queue | null = null;

export function getJobQueue() {
  const connection = getQueueConnection();
  if (!connection) return null;
  queue ??= new Queue(QUEUE_NAME, { connection });
  return queue;
}

const defaultJobOptions = {
  attempts: 5,
  backoff: { type: "exponential" as const, delay: 5_000 },
  removeOnComplete: 200,
  removeOnFail: 200,
};

export async function enqueueEmail(message: EmailMessage) {
  const jobQueue = getJobQueue();
  if (!jobQueue) {
    await sendEmail(message);
    return;
  }
  try {
    await jobQueue.add("send-email", message, defaultJobOptions);
  } catch (error) {
    logger.error({ err: error }, "email queue unavailable");
    await sendEmail(message);
  }
}

export async function enqueueMaintenance(name: "deadline-reminders" | "expire-invitations" | "cleanup-files") {
  const jobQueue = getJobQueue();
  if (!jobQueue) return;
  await jobQueue.add(name, {}, { ...defaultJobOptions, jobId: name });
}
