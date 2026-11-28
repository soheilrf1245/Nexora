import { requireUser } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { getRedis } from "@/lib/redis";

export async function GET(request: Request) {
  const session = await requireUser().catch(() => null);
  if (!session) return new Response("وارد نشده‌اید.", { status: 401 });

  const encoder = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: string) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${data}\n\n`));
      };
      send("ready", JSON.stringify({ realtime: Boolean(getRedis()) }));
      const redis = getRedis()?.duplicate();
      const timer = setInterval(() => send("ping", "{}"), 20000);
      const close = async () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        if (redis) await redis.quit().catch(() => undefined);
        controller.close();
      };
      request.signal.addEventListener("abort", () => {
        void close();
      });
      if (!redis) return;
      try {
        await redis.subscribe(`user:${session.user.id}:notifications`);
        redis.on("message", (_channel, message) => send("notification", message));
      } catch (error) {
        logger.warn({ err: error }, "notification stream fallback");
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
