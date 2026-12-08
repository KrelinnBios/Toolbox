import { RecordsPage } from "../../../features/accounts/components/records-page";
import type { RouteQuery } from "../../../lib/auth/destination";

export const dynamic = "force-dynamic";
export const metadata = { title: "申请记录" };
export default function Page({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  return <RecordsPage path="/account/applications" mode="applications" searchParams={searchParams} />;
}
