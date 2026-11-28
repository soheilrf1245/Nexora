import Link from "next/link";
import { Suspense } from "react";

import { PROJECT_STATUS_LABELS } from "@/config/labels";
import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { listProjects } from "@/services/projects";

export default function ProjectsPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Projects params={params} />
    </Suspense>
  );
}

async function Projects({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const projects = await listProjects(context.workspace.id);
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">پروژه‌ها</h1>
        <Link href={`/w/${slug}/projects/new`} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
          پروژه جدید
        </Link>
      </div>
      {projects.length === 0 ? (
        <EmptyState title="پروژه‌ای نیست" body="یک پروژه بسازید یا از قالب آماده استفاده کنید." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {projects.map((project) => (
            <Link key={project.id} href={`/w/${slug}/projects/${project.id}`} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: project.color }} />
                <h2 className="font-medium">{project.name}</h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{PROJECT_STATUS_LABELS[project.status]}</p>
              <p className="mt-1 text-xs text-muted-foreground">مهلت: {formatJalali(project.deadline, context.workspace.timezone)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
