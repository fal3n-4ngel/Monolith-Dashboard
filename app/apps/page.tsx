import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ManageAppsWorkspace } from "@/components/ManageAppsWorkspace";

export default function ManageAppsPage() {
  return (
    <ProtectedRoute>
      <ManageAppsWorkspace />
    </ProtectedRoute>
  );
}
