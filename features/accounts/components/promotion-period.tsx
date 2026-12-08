import type { ApplicationRecord } from "../../../src/shared/types";
import { promotionPeriod } from "../order-format";

export function PromotionPeriod({ record, now }: { record?: ApplicationRecord; now: number }) {
  if (record?.placement !== "home") return <span className="prototype-meta">—</span>;
  const { months, days } = promotionPeriod(record, now);
  return <div className="prototype-table-duration">{months} 个月
    <div className="prototype-table-sub-meta" title="剩余天数 / 总天数">{days}</div>
  </div>;
}
