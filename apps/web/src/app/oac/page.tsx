import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { OacDashboardClient } from "@/components/oac-dashboard-client";

export const dynamic = "force-dynamic";

export default async function OacPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/acceso");
  }
  if (!["analista_oac", "director_oac", "admin_ti"].includes(user.rol)) {
    redirect("/ente-piloto");
  }
  return <OacDashboardClient user={user} />;
}
