import { resourceCatalog } from "../../../data/resources";
import type { PublicSiteItem } from "../../../src/shared/types";
import type { Resource, ResourceCategory } from "../types";

const compareNames = new Intl.Collator("zh-Hans-CN", { numeric: true, sensitivity: "base" }).compare;

function groupAndSort(items: Resource[]): Resource[] {
  const byGroup = new Map<string | null, Resource[]>();
  for (const item of items) {
    const group = byGroup.get(item.group) ?? [];
    group.push(item);
    byGroup.set(item.group, group);
  }
  return [...byGroup.values()].flatMap(group => group.sort((a, b) => compareNames(a.name, b.name)));
}

export function makeCatalog(sites: PublicSiteItem[]): ResourceCategory[] {
  return resourceCatalog.map(category => {
    const submitted = sites.filter(site => site.category === category.id || site.category === category.label);
    const items = submitted.filter(site => site.placement === "free");
    const promotions = submitted.filter(site => site.placement === "home");
    const adapt = (site: PublicSiteItem) => ({ ...site, applicationId: site.id });
    return {
      ...category,
      items: groupAndSort([...category.items, ...items.map(adapt)]),
      promotions: promotions.map(adapt),
    };
  });
}

export function resourceGroups(categoryId: string): string[] {
  const category = resourceCatalog.find(({ id }) => id === categoryId);
  return [...new Set(category?.items.flatMap(item => item.group ? [item.group] : []))];
}
