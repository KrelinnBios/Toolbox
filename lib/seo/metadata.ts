import type { Metadata } from "next";

export function publicMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path, languages: { "zh-Hans": path } },
    openGraph: { title, description, url: path, type: "website", siteName: "Toolbox" },
    twitter: { card: "summary", title, description },
  };
}
