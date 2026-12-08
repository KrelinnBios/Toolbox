import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { readSessionUser } from "../../src/worker/auth";
import { getWorkerBindings } from "../database/cloudflare";
import { routeWithQuery, type RouteQuery } from "./destination";

export async function getSession() {
  const incoming = await headers();
  return readSessionUser(await getWorkerBindings(), new Request("http://toolbox.internal", { headers: incoming }));
}

export async function requireSession(path: string, admin = false, query?: RouteQuery) {
  const session = await getSession();
  if (!session) redirect(routeWithQuery("/", { auth: "1", next: routeWithQuery(path, query) }));
  if (admin && session.user.role !== "admin") redirect("/account");
  if (!admin && session.user.role === "admin") redirect(path === "/account/traffic" ? "/admin/account" : "/admin");
  return session.user;
}
