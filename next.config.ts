import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

export default function configure(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    void initOpenNextCloudflareForDev({ persist: { path: ".migration/preview-state/v3" } });
  }

  return {
    reactStrictMode: true,
    agentRules: false,
    turbopack: { root: process.cwd() },
    allowedDevOrigins: ["127.0.0.1"],
    async headers() {
      return ["/account/:path*", "/admin/:path*", "/advertise", "/terms", "/privacy", "/login", "/register"]
        .map(source => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }));
    },
    async redirects() {
      return [
        { source: "/index.html", destination: "/", permanent: true },
        { source: "/tools.html", destination: "/tools", permanent: true },
        { source: "/account/orders", destination: "/account", permanent: true },
        { source: "/admin/settings", destination: "/admin/account", permanent: true },
        { source: "/admin/promotions", destination: "/admin/sites?view=promotions", permanent: true },
      ];
    },
  };
}
