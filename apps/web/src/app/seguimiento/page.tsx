import { SeguimientoClient } from "@/components/seguimiento-client";

export default async function SeguimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ cus?: string }>;
}) {
  const { cus } = await searchParams;
  return <SeguimientoClient initialCus={cus} />;
}
