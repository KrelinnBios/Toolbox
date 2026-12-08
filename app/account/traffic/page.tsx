import { TrafficPage } from "../../../features/administration/components/traffic-page";
import type { RouteQuery } from "../../../lib/auth/destination";

export const dynamic = "force-dynamic";
export const metadata = { title: "流量统计" };
export default function Page({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  return <TrafficPage admin={false} searchParams={searchParams} />;
}
