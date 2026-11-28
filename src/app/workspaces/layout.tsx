import { ThemeToggle } from "@/components/theme-toggle";

export default function WorkspacesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="flex justify-end px-5 pt-4">
        <ThemeToggle />
      </div>
      {children}
    </div>
  );
}
