import { permanentRedirect } from "next/navigation";
import { routeWithQuery, type RouteQuery } from "../../../lib/auth/destination";

export default async function AccountApply({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  permanentRedirect(routeWithQuery("/advertise", await searchParams) + "#apply");
}
