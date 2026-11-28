import { NextResponse } from "next/server";

import { logger } from "@/lib/logger";
import { handleStripeWebhook } from "@/services/payments";

export async function POST(request: Request) {
  try {
    const payload = await request.text();
    const signature = request.headers.get("stripe-signature");
    const result = await handleStripeWebhook(payload, signature);
    return NextResponse.json({ received: true, duplicate: result.duplicate });
  } catch (error) {
    logger.error({ err: error }, "stripe webhook rejected");
    return NextResponse.json({ ok: false, message: "وب‌هوک پذیرفته نشد." }, { status: 400 });
  }
}
