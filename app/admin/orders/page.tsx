import { RecordsPage } from "../../../features/accounts/components/records-page";
import type { RouteQuery } from "../../../lib/auth/destination";

export const dynamic = "force-dynamic";
export const metadata = { title: "订单流水" };
export default function Page({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  return <RecordsPage path="/admin/orders" mode="orders" admin searchParams={searchParams} />;
}
