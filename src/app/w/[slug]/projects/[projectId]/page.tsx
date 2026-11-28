import Link from "next/link";
import { Suspense } from "react";

import { PROJECT_STATUS_LABELS } from "@/config/labels";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { faNumber } from "@/lib/utils";
import { getProject } from "@/services/projects";

export default function ProjectPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectOverview params={params} />
    </Suspense>
  );
}

async function ProjectOverview({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  const context = await requireWorkspace(slug);
  const project = await getProject(context.workspace.id, projectId);
  const links = [
    [`/w/${slug}/projects/${projectId}/board`, "تابلو"],
    [`/w/${slug}/projects/${projectId}/list`, "فهرست"],
    [`/w/${slug}/projects/${projectId}/calendar`, "تقویم"],
    [`/w/${slug}/projects/${projectId}/settings`, "تنظیمات"],
  ];
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="size-3 rounded-full" style={{ background: project.color }} />
        <h1 className="text-2xl font-semibold">{project.name}</h1>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{project.description || "بدون توضیح"}</p>
      <p className="mt-2 text-sm">
        {PROJECT_STATUS_LABELS[project.status]} · پیشرفت {faNumber(project.progress)}٪
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-lg border border-border px-3 py-2 text-sm">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
