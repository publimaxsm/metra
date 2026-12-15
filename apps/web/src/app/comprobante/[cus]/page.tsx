import { ComprobanteClient } from "@/components/comprobante-client";

export default async function ComprobantePage({
  params,
}: {
  params: Promise<{ cus: string }>;
}) {
  const { cus } = await params;
  return <ComprobanteClient cus={decodeURIComponent(cus)} />;
}
