import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ArchiveShell } from "@/components/archive/ArchiveShell";
import { checkUnlocked } from "@/lib/gate.functions";
import { redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/archive")({
  beforeLoad: async () => {
    const { unlocked } = await checkUnlocked();
    if (!unlocked) throw redirect({ to: "/unlock" });
  },
  head: () => ({
    meta: [
      { title: "Execution Archive — n8n Visualizer" },
      {
        name: "description",
        content: "Browse archived n8n executions, workflows, and recent errors.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ArchiveLayout,
});

function ArchiveLayout() {
  return (
    <ArchiveShell>
      <Outlet />
    </ArchiveShell>
  );
}
