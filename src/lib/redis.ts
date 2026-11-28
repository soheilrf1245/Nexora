import Redis from "ioredis";

import { getEnv } from "@/config/env";
import { logger } from "@/lib/logger";

const globalForRedis = globalThis as unknown as {
  redis?: Redis;
  queueRedis?: Redis;
};

export function getRedis() {
  const url = getEnv().REDIS_URL;
  if (!url) return null;
  if (!globalForRedis.redis) {
    globalForRedis.redis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      connectTimeout: 2_000,
      retryStrategy: (times) => (times > 3 ? null : times * 200),
    });
  }
  return globalForRedis.redis;
}

export function getQueueConnection() {
  const url = getEnv().REDIS_URL;
  if (!url) return null;
  if (!globalForRedis.queueRedis) {
    globalForRedis.queueRedis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
    });
  }
  return globalForRedis.queueRedis;
}

export async function readyRedis() {
  const redis = getRedis();
  if (!redis) return null;
  try {
    if (redis.status === "wait" || redis.status === "end" || redis.status === "close") {
      await redis.connect();
    }
    if (redis.status !== "ready") {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          cleanup();
          reject(new Error("redis connection timed out"));
        }, 2_000);
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onEnd = () => {
          cleanup();
          reject(new Error("redis connection closed"));
        };
        const cleanup = () => {
          clearTimeout(timer);
          redis.off("ready", onReady);
          redis.off("end", onEnd);
        };
        redis.once("ready", onReady);
        redis.once("end", onEnd);
      });
    }
  } catch (error) {
    logger.warn({ err: error }, "redis unavailable");
    return null;
  }
  return redis.status === "ready" ? redis : null;
}

export async function closeRedis() {
  await Promise.all([
    globalForRedis.redis?.quit().catch(() => globalForRedis.redis?.disconnect()),
    globalForRedis.queueRedis?.quit().catch(() => globalForRedis.queueRedis?.disconnect()),
  ]);
  globalForRedis.redis = undefined;
  globalForRedis.queueRedis = undefined;
}
