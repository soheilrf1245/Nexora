import Link from "next/link";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { searchWorkspace } from "@/services/search";

export default function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Search params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Search({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const context = await requireWorkspace(slug);
  const q = query.q ?? "";
  const result = q.length >= 2 ? await searchWorkspace(context.workspace.id, q) : { projects: [], tasks: [], members: [] };
  return (
    <div>
      <h1 className="text-2xl font-semibold">جستجو</h1>
      <form className="mt-4" action={`/w/${slug}/search`}>
        <input name="q" defaultValue={q} placeholder="حداقل دو نویسه" className="h-10 w-full max-w-md rounded-lg border border-border px-3 text-sm" />
      </form>
      <section className="mt-6 space-y-4">
        <Group title="پروژه‌ها" empty="پروژه‌ای پیدا نشد.">
          {result.projects.map((project) => (
            <Link key={project.id} href={`/w/${slug}/projects/${project.id}`} className="block text-sm">{project.name}</Link>
          ))}
        </Group>
        <Group title="کارها" empty="کاری پیدا نشد.">
          {result.tasks.map((task) => (
            <Link key={task.id} href={`/w/${slug}/tasks/${task.id}`} className="block text-sm">{task.title}</Link>
          ))}
        </Group>
        <Group title="اعضا" empty="عضوی پیدا نشد.">
          {result.members.map((member) => (
            <div key={member.id} className="text-sm">{member.user.name} · {member.role.name}</div>
          ))}
        </Group>
      </section>
    </div>
  );
}

function Group({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) {
  const list = Array.isArray(children) ? children : [children];
  const visible = list.filter(Boolean);
  return (
    <section>
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-2 space-y-1">{visible.length ? children : <p className="text-sm text-muted-foreground">{empty}</p>}</div>
    </section>
  );
}
