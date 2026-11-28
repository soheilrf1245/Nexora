import { NextResponse } from "next/server";

import { prisma } from "@/lib/db/prisma";
import { getRedis } from "@/lib/redis";

export async function GET() {
  const checks: Record<string, "ok" | "down"> = { database: "down", redis: "down" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "down";
  }
  try {
    const redis = getRedis();
    if (redis) {
      await redis.ping();
      checks.redis = "ok";
    }
  } catch {
    checks.redis = "down";
  }
  const ok = checks.database === "ok";
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503 });
}
