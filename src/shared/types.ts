export type Role = "user" | "admin";

export const CREDENTIAL_PATTERN = "[a-z0-9]{8,16}";
export const CREDENTIAL_RULE = "仅支持 8–16 位小写英文字母或数字";
const credentialRegex = new RegExp(`^${CREDENTIAL_PATTERN}$`);

export function isValidCredential(value: string): boolean {
  return credentialRegex.test(value);
}

export type PlacementType = "home" | "free";

export type ApplicationStatus = "review" | "payment" | "live" | "rejected" | "expired" | "removed";

export const PROMOTION_MONTH_OPTIONS: readonly number[] = [1, 3, 6, 12];
export const DAYS_PER_PROMOTION_MONTH = 30;
export const MS_PER_DAY = 86_400_000;

export function promotionExpiresAt(paidAt: number, months: number): number {
  return paidAt + months * DAYS_PER_PROMOTION_MONTH * MS_PER_DAY;
}

export function normalizeSiteGroup(category: string, group: string | null): string | null {
  if (category === "culture-science" && group === "女性资料") return "社会与文化";
  if (category === "encyclopedia" && group === "心理与性别") return "心理与人际关系";
  return group;
}

export type PaymentMode = "mock" | "test" | "live" | "unconfigured";

export interface SiteSettings {
  homeSlots: number;
  categorySlots: number;
  homeMonthly: number;
  paymentHours: number;
  nameMaxLen: number;
  descMaxLen: number;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  homeSlots: 9,
  categorySlots: 6,
  homeMonthly: 4.99,
  paymentHours: 24,
  nameMaxLen: 20,
  descMaxLen: 45,
};

export interface AuthUser {
  id: string;
  account: string;
  receiptEmail: string | null;
  role: Role;
  baseRole: Role;
}

export interface SiteMetrics {
  views: number;
  clicks: number;
  daily: number[];
}

export interface ApplicationRecord {
  id: string;
  orderNo: string;
  userId: string;
  name: string;
  url: string;
  desc: string;
  category: string;
  group: string | null;
  placement: PlacementType;
  months: number;
  unitPriceCents: number;
  totalCents: number;
  currency: string;
  status: ApplicationStatus;
  note: string;
  payBy: number | null;
  checkoutId: string | null;
  checkoutUrl: string | null;
  paymentId: string | null;
  payMethod: string | null;
  receiptEmail: string | null;
  paidAt: number | null;
  expiresAt: number | null;
  createdAt: number;
  updatedAt: number;
  metrics: SiteMetrics;
}

export type TrendRangeDays = 7 | 30 | 60 | 90 | 180;

export const TREND_RANGES: TrendRangeDays[] = [7, 30, 60, 90, 180];

export function parseTrendDays(raw: unknown): TrendRangeDays {
  const n = Number(raw);
  return (TREND_RANGES as number[]).includes(n) ? (n as TrendRangeDays) : 7;
}

export interface TrendPoint {
  label: string;
  value: number;
  rangeLabel: string;
}

export interface AnalyticsPayload {
  days: TrendRangeDays;
  trend: TrendPoint[];
  trendTotal: number;
  applications: ApplicationRecord[];
  summary: {
    totalRevenueCents: number;
    pendingRevenueCents: number;
    homePaidCount: number;
    pendingCount: number;
    totalViews: number;
    totalClicks: number;
    approvedCount: number;
    liveCount: number;
  };
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  time: number;
}

export interface PublicSiteItem {
  id: string;
  name: string;
  url: string;
  desc: string;
  category: string;
  group: string | null;
  placement: PlacementType;
  expiresAt: number | null;
}

export interface PublicBootstrap {
  user: AuthUser | null;
  settings: SiteSettings;
  paymentMode: PaymentMode;
  devTools: boolean;
  sites: PublicSiteItem[];
}

export function clampNum(value: unknown, fallback: number, min: number, max: number, integer = true): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const bounded = Math.min(max, Math.max(min, n));
  return integer ? Math.round(bounded) : Number(bounded.toFixed(2));
}

export function sanitizeSettings(raw: Partial<Record<keyof SiteSettings, unknown>> | null | undefined): SiteSettings {
  return {
    homeSlots: clampNum(raw?.homeSlots, DEFAULT_SETTINGS.homeSlots, 1, 12, true),
    categorySlots: clampNum(raw?.categorySlots, DEFAULT_SETTINGS.categorySlots, 1, 12, true),
    homeMonthly: clampNum(raw?.homeMonthly, DEFAULT_SETTINGS.homeMonthly, 0.99, 9999, false),
    paymentHours: clampNum(raw?.paymentHours, DEFAULT_SETTINGS.paymentHours, 1, 168, true),
    nameMaxLen: clampNum(raw?.nameMaxLen, DEFAULT_SETTINGS.nameMaxLen, 8, 40, true),
    descMaxLen: clampNum(raw?.descMaxLen, DEFAULT_SETTINGS.descMaxLen, 20, DEFAULT_SETTINGS.descMaxLen, true),
  };
}

export function isValidHttpUrl(value: string): URL | null {
  try {
    const parsed = new URL(value);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function makeOrderNo(ts = Date.now(), suffix = ""): string {
  const stamp = dayKey(ts).replaceAll("-", "");
  const tail = suffix || Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TB-${stamp}-${tail}`;
}

export function dayKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export function recentDayKeys(days = 7, now = Date.now()): string[] {
  return Array.from({ length: days }, (_, idx) => dayKey(now - (days - 1 - idx) * MS_PER_DAY));
}
