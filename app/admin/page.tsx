import { RecordsPage } from "../../features/accounts/components/records-page";
import type { RouteQuery } from "../../lib/auth/destination";

export const dynamic = "force-dynamic";
export const metadata = { title: "审核管理" };
export default function Page({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  return <RecordsPage path="/admin" mode="review" admin searchParams={searchParams} />;
}
