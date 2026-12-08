import { permanentRedirect } from "next/navigation";
import { ToolCatalog } from "../../features/calculators/components/tool-catalog";
import { isToolSlug, toolPath } from "../../features/calculators/registry";
import { publicCopy } from "../../i18n/public";
import { publicMetadata } from "../../lib/seo/metadata";

export const metadata = publicMetadata(publicCopy.tools.title, publicCopy.tools.description, "/tools");

export default async function Tools({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tool, ...rest } = await searchParams;
  if (isToolSlug(tool)) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(rest)) {
      for (const entry of typeof value === "string" ? [value] : value ?? []) query.append(name, entry);
    }
    permanentRedirect(toolPath(tool) + (query.size ? `?${query}` : ""));
  }
  return <ToolCatalog />;
}
