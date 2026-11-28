import { NextResponse } from "next/server";

import { AppError } from "@/lib/errors";
import { requireWorkspace } from "@/lib/auth/session";
import { searchWorkspace } from "@/services/search";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const workspace = await requireWorkspace(slug);
    const query = new URL(request.url).searchParams.get("q") ?? "";
    const data = await searchWorkspace(workspace.workspace.id, query);
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    const message = error instanceof AppError ? error.message : "جستجو انجام نشد.";
    return NextResponse.json({ ok: false, message }, { status });
  }
}
