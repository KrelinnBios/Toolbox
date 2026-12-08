import type { MetadataRoute } from "next";
import { siteOrigin } from "../config/site";
import { toolGroups, toolPath } from "../features/calculators/registry";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/tools", ...toolGroups.flatMap(group => group.tools.map(tool => toolPath(tool.id)))];
  return paths.map(path => ({ url: siteOrigin + path }));
}
