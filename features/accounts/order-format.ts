import { DAYS_PER_PROMOTION_MONTH, MS_PER_DAY, type ApplicationRecord, type ApplicationStatus } from "../../src/shared/types";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const utc = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "UTC", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export const statusLabel: Record<ApplicationStatus, string> = {
  review: "待审核", payment: "待付款", live: "已上线", rejected: "已驳回", expired: "付款超时", removed: "已下架",
};

export function paidAmount(cents: number) { return usd.format(cents / 100); }
export function utcTime(time: number | null) { return time === null ? "—" : utc.format(time); }

export function promotionPeriod(record: ApplicationRecord, now: number) {
  const { paidAt, expiresAt, months, status } = record;
  const total = paidAt !== null && expiresAt !== null ? Math.round((expiresAt - paidAt) / MS_PER_DAY) : months * DAYS_PER_PROMOTION_MONTH;
  let remaining: number | string = "—";
  if (status === "removed" && paidAt !== null) remaining = 0;
  if (status === "live" && expiresAt !== null) remaining = Math.max(0, Math.ceil((expiresAt - now) / MS_PER_DAY));
  return { months, days: `${remaining} / ${total} 天` };
}
