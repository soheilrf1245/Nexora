import { WorkspaceFrame } from "@/components/layout/workspace-frame";

export default function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  return <WorkspaceFrame params={params}>{children}</WorkspaceFrame>;
}
