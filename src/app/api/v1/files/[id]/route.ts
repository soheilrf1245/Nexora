import { NextResponse } from "next/server";

import { AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { signedDownloadUrl } from "@/services/files";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser();
    const { id } = await context.params;
    const file = await prisma.file.findFirst({ where: { id, status: "READY" } });
    if (!file) throw new NotFoundError("فایل پیدا نشد.");
    if (file.purpose !== "AVATAR") {
      if (!file.workspaceId) throw new ForbiddenError();
      const member = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: file.workspaceId, userId: session.user.id } },
      });
      if (!member) throw new ForbiddenError();
    }
    const signed = await signedDownloadUrl(file.id);
    return NextResponse.redirect(signed.url);
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    const message = error instanceof AppError ? error.message : "دریافت فایل ممکن نشد.";
    return NextResponse.json({ ok: false, message }, { status });
  }
}
