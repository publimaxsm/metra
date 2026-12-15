import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { EntePilotoClient } from "@/components/ente-piloto-client";

export const dynamic = "force-dynamic";

export default async function EntePilotoPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/acceso");
  }
  return <EntePilotoClient user={user} />;
}
