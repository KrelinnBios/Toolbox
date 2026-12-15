"use client";

import { useState } from "react";
import { PublicLayout } from "../../../components/layout/public-layout";
import { CategoryDirectory } from "../../../components/navigation/category-directory";
import { CatalogHeading, CatalogSection } from "../../../components/navigation/catalog-section";
import { SearchBox } from "../../../components/ui/search-box";
import { CardText } from "../../../components/ui/card-text";
import { publicCopy } from "../../../i18n/public";
import { toolDirectoryEntries, toolGroups, toolPath } from "../registry";

const copy = publicCopy.tools;

export function ToolCatalog() {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const groups = toolGroups.map(group => ({
    ...group,
    tools: group.tools.filter(tool =>
      `${tool.name} ${tool.summary} ${group.label}`.toLowerCase().includes(query)),
  }));
  const count = groups.reduce((sum, group) => sum + group.tools.length, 0);
  return (
    <PublicLayout selected="tools" mobileDirectory directory={<CategoryDirectory entries={toolDirectoryEntries} beforeNavigate={() => setSearch("")} />}>
      <CatalogHeading title={copy.title} count={copy.count(count)} />
      <SearchBox value={search} onChange={setSearch} label={copy.searchLabel} placeholder={copy.placeholder} />
      <CategoryDirectory entries={toolDirectoryEntries} beforeNavigate={() => setSearch("")} inline />
      <p className="tools-empty" hidden={count > 0}>{copy.empty}</p>
      <div className="tools-sections">
        {groups.map(group => (
          <CatalogSection key={group.id} id={group.id} label={group.label}
            count={copy.count(group.tools.length)} hidden={!group.tools.length}>
            {group.tools.map(tool => (
              <a key={tool.id} className="tools-card calculator-card" href={toolPath(tool.id)}>
                <span className="calculator-card-mark" aria-hidden="true">{group.badge}</span>
                <CardText name={tool.name} description={tool.summary} />
              </a>
            ))}
          </CatalogSection>
        ))}
      </div>
    </PublicLayout>
  );
}
