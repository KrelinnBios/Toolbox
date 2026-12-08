import type { Role } from "../../src/shared/types";

const allowedPaths = new Set([
  "/advertise", "/terms", "/privacy",
  "/account", "/account/applications", "/account/apply", "/account/orders", "/account/traffic",
  "/admin", "/admin/account", "/admin/sites", "/admin/orders", "/admin/settings", "/admin/promotions",
]);

export type RouteQuery = Record<string, string | string[] | undefined>;

export function routeWithQuery(path: string, query: RouteQuery = {}) {
  const params = new URLSearchParams();
  for (const [name, values] of Object.entries(query)) {
    for (const value of typeof values === "string" ? [values] : values ?? []) params.append(name, value);
  }
  return params.size ? `${path}?${params}` : path;
}

export function loginPage(next?: string) {
  return routeWithQuery("/login", { next: next || undefined });
}

export function afterLogin(role: Role, next?: string) {
  const defaultPath = role === "admin" ? "/admin/account" : "/account";
  if (!next?.startsWith("/") || next.startsWith("//")) return defaultPath;
  try {
    const origin = "https://toolbox.invalid";
    const url = new URL(next, origin);
    if (url.origin !== origin || !allowedPaths.has(url.pathname) || url.pathname.startsWith("/admin") !== (role === "admin")) return defaultPath;
    const hash = url.pathname === "/advertise" && url.hash === "#apply" ? url.hash : "";
    return url.pathname + url.search + hash;
  } catch {
    return defaultPath;
  }
}
