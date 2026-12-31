import { auth } from "@/lib/nextauth";
import { normalizeRole, resolveClientForEmail } from "@/lib/dashboard-clients";

export async function GET(): Promise<Response> {
  const session = await auth();
  const client = await resolveClientForEmail(session?.user?.email);
  if (!client) {
    return Response.json({ authenticated: false, isAdmin: false }, { status: 401 });
  }
  const role = normalizeRole(client.role, client.scope === "all" ? "admin" : "viewer");
  return Response.json({
    authenticated: true,
    email: session?.user?.email ?? null,
    scope: client.scope,
    role,
    isAdmin: role === "admin",
  });
}
