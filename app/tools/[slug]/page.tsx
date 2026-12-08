import { notFound } from "next/navigation";
import { PublicLayout } from "../../../components/layout/public-layout";
import { CategoryDirectory } from "../../../components/navigation/category-directory";
import { CalculatorDetail } from "../../../features/calculators/components/calculator-detail";
import { toolDirectoryEntries, toolPath, toolsBySlug } from "../../../features/calculators/registry";
import { toolsCopyZh } from "../../../i18n/calculators";
import { StructuredData } from "../../../lib/seo/structured-data";
import { publicMetadata } from "../../../lib/seo/metadata";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const id = toolsBySlug.get((await params).slug);
  if (!id) notFound();
  const text = toolsCopyZh.tools[id];
  return publicMetadata(text.name, text.description, toolPath(id));
}

export default async function ToolPage({ params }: Props) {
  const id = toolsBySlug.get((await params).slug);
  if (!id) notFound();
  return <PublicLayout selected="tools" directory={<CategoryDirectory entries={toolDirectoryEntries} hrefPrefix="/tools" />}>
    <StructuredData type="WebApplication" title={toolsCopyZh.tools[id].name} description={toolsCopyZh.tools[id].description} path={toolPath(id)} />
    <CalculatorDetail key={id} id={id} />
  </PublicLayout>;
}
