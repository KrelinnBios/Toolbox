import { toolsCopyZh } from "../../i18n/calculators";

export type ToolId = keyof typeof toolsCopyZh.tools;

export const TOOL_CATEGORIES: { id: keyof typeof toolsCopyZh.categories; slugs: ToolId[] }[] = [
  {
    id: "revenue",
    slugs: ["pricing-profit-calculator", "mrr-calculator", "pricing-adjustment-calculator", "tiered-pricing-calculator", "refund-chargeback-calculator", "sponsorship-cpm-calculator", "lifetime-vs-subscription-calculator"],
  },
  {
    id: "growth",
    slugs: ["ltv-cac-calculator", "churn-rate-calculator", "nrr-calculator", "referral-loop-calculator", "conversion-rate-calculator", "revenue-goal-calculator", "ad-roas-calculator", "email-list-growth-calculator", "affiliate-commission-calculator", "mrr-goal-calculator", "growth-rate-calculator"],
  },
  {
    id: "planning",
    slugs: ["freelance-income-calculator", "runway-calculator", "tax-reserve-calculator", "ai-api-cost-calculator", "subscription-cost-calculator", "outsource-vs-diy-calculator", "cashflow-projection-calculator"],
  },
  {
    id: "life",
    slugs: ["loan-payment-calculator", "compound-savings-calculator", "bmi-calculator", "daily-calorie-calculator"],
  },
  {
    id: "time",
    slugs: ["date-difference-calculator", "overtime-pay-calculator", "meeting-cost-calculator"],
  },
  {
    id: "creator",
    slugs: ["video-revenue-calculator", "fan-growth-calculator", "engagement-rate-calculator"],
  },
];

export const TOOL_SLUGS = TOOL_CATEGORIES.flatMap(group => group.slugs);
const registeredIds = new Set<string>(TOOL_SLUGS);

export function isToolSlug(value: unknown): value is ToolId {
  return typeof value === "string" && registeredIds.has(value);
}

function toolSlug(id: ToolId) {
  return id.replace(/-calculator$/, "");
}

export function toolPath(id: ToolId) {
  return `/tools/${toolSlug(id)}`;
}

export const toolsBySlug = new Map(TOOL_SLUGS.map(id => [toolSlug(id), id]));

const badges: Record<keyof typeof toolsCopyZh.categories, string> = {
  revenue: "定价", growth: "增长", planning: "规划", life: "生活", time: "时间", creator: "创作",
};

export const toolGroups = TOOL_CATEGORIES.map(({ id, slugs }) => ({
  id,
  label: toolsCopyZh.categories[id],
  badge: badges[id],
  tools: slugs.map(slug => ({ id: slug, ...toolsCopyZh.tools[slug] })),
}));

export const toolDirectoryEntries = toolGroups.map(group => ({
  id: group.id,
  label: group.label,
  count: group.tools.length,
}));

export function toolCategoryOf(id: ToolId) {
  const found = toolGroups.find(group => group.tools.some(tool => tool.id === id));
  if (!found) throw new Error(`Tool ${id} has no category`);
  return found;
}
