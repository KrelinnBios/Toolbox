"use client";

import { useEffect, useState } from "react";
import { toolsCopyZh } from "../../../i18n/calculators";
import { publicCopy } from "../../../i18n/public";
import { TOOL_CURRENCIES } from "../engine";
import type { CalculatorRenderer, ToolCurrency } from "../fields";
import { toolCategoryOf, type ToolId } from "../registry";
import * as views from "../views";
import { tierCalculator } from "./tier-calculator";
import { SubscriptionCalculator } from "./subscription-calculator";

type ScenarioId = "annual" | "discount" | "increase" | "rate" | "salary" | "project";
type Scenario = { id: ScenarioId; render: CalculatorRenderer };
const calculators: Record<ToolId, CalculatorRenderer | Scenario[] | "subscription"> = {
  "pricing-adjustment-calculator": [
    { id: "annual", render: views.AnnualPricingCalculator }, { id: "discount", render: views.DiscountImpactCalculator },
    { id: "increase", render: views.PriceIncreaseCalculator },
  ],
  "freelance-income-calculator": [
    { id: "rate", render: views.FreelanceRateCalculator }, { id: "salary", render: views.HourlyToSalaryCalculator },
    { id: "project", render: views.ProjectQuoteCalculator },
  ],
  "subscription-cost-calculator": "subscription",
  "pricing-profit-calculator": views.ProfitCalculator,
  "mrr-calculator": views.MrrCalculator,
  "ltv-cac-calculator": views.LtvCacCalculator,
  "churn-rate-calculator": views.ChurnCalculator,
  "runway-calculator": views.RunwayCalculator,
  "tax-reserve-calculator": views.TaxReserveCalculator,
  "referral-loop-calculator": views.ReferralLoopCalculator,
  "conversion-rate-calculator": views.ConversionRateCalculator,
  "nrr-calculator": views.NrrCalculator,
  "ai-api-cost-calculator": views.AiApiCostCalculator,
  "revenue-goal-calculator": views.RevenueGoalCalculator,
  "ad-roas-calculator": views.AdRoasCalculator,
  "refund-chargeback-calculator": views.RefundChargebackCalculator,
  "sponsorship-cpm-calculator": views.SponsorshipCpmCalculator,
  "email-list-growth-calculator": views.EmailListGrowthCalculator,
  "outsource-vs-diy-calculator": views.OutsourceCalculator,
  "lifetime-vs-subscription-calculator": views.LifetimeDealCalculator,
  "affiliate-commission-calculator": views.AffiliateCommissionCalculator,
  "mrr-goal-calculator": views.MrrGoalCalculator,
  "tiered-pricing-calculator": tierCalculator,
  "loan-payment-calculator": views.LoanPaymentCalculator,
  "compound-savings-calculator": views.CompoundSavingsCalculator,
  "bmi-calculator": views.BmiCalculator,
  "daily-calorie-calculator": views.DailyCalorieCalculator,
  "date-difference-calculator": views.DateDifferenceCalculator,
  "overtime-pay-calculator": views.OvertimePayCalculator,
  "meeting-cost-calculator": views.MeetingCostCalculator,
  "video-revenue-calculator": views.VideoRevenueCalculator,
  "fan-growth-calculator": views.FanGrowthCalculator,
  "engagement-rate-calculator": views.EngagementRateCalculator,
  "cashflow-projection-calculator": views.CashflowProjectionCalculator,
  "growth-rate-calculator": views.GrowthRateCalculator,
};

export function CalculatorDetail({ id }: { id: ToolId }) {
  const [currency, setCurrency] = useState<ToolCurrency>(toolsCopyZh.currency.defaultCurrency as ToolCurrency);
  const calculator = calculators[id];
  const scenarios = Array.isArray(calculator) ? calculator : undefined;
  const [scenario, setScenario] = useState<ScenarioId | undefined>(scenarios?.[0].id);
  const [forms, setForms] = useState<Record<string, Record<string, string>>>({});
  const tool = toolsCopyZh.tools[id];
  const text = views.withCurrencyLabels(toolsCopyZh, currency);
  const category = toolCategoryOf(id);
  const active = scenarios?.find(entry => entry.id === scenario);
  const render = active?.render ?? (typeof calculator === "function" ? calculator : undefined);
  const key = active?.id ?? id;
  const result = render?.({ text, currency, locale: "zh", values: forms[key] ?? {} });

  useEffect(() => {
    function sync() {
      const desired = scenarios?.find(entry => entry.id === location.hash.slice(1));
      setScenario((desired ?? scenarios?.[0])?.id);
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [scenarios]);

  return (
    <section id="calculator-detail" aria-labelledby="calculator-title">
      <a className="calculator-category" href={`/tools#${category.id}`}>{category.label}</a>
      <h1 id="calculator-title" tabIndex={-1}>{tool.name}</h1>
      <p className="calculator-intro">{tool.intro}</p>
      <div className="tool-card">
        <div className="tool-card-head">
          <h2>{text.inputsTitle}</h2>
          <label className="tool-currency">
            <span>{text.currency.label}</span>
            <select id="tool-currency" value={currency} onChange={event => setCurrency(event.currentTarget.value as ToolCurrency)}>
              {TOOL_CURRENCIES.map(code => <option key={code} value={code}>{text.currency.names[code as ToolCurrency]} ({code})</option>)}
            </select>
          </label>
        </div>
        {scenarios && <div className="tool-scenarios" role="group" aria-label={text.workflow.scenario}>
          {scenarios.map(choice => <button key={choice.id} type="button" aria-controls="calculator-form calculator-output"
            aria-pressed={choice.id === scenario} onClick={() => {
              history.replaceState(null, "", `#${choice.id}`);
              setScenario(choice.id);
            }}>{text.workflow[choice.id]}</button>)}
        </div>}
        {calculator === "subscription" ? <SubscriptionCalculator text={text} currency={currency} /> : result && <>
          <form key={key} id="calculator-form" autoComplete="off" onSubmit={event => event.preventDefault()} onChange={event => {
            const values = Object.fromEntries(Array.from(new FormData(event.currentTarget), ([name, value]) => [name, String(value)]));
            setForms(current => ({ ...current, [key]: values }));
          }}>{result.inputs}</form>
          <div className="calculator-output-head"><h2>估算结果</h2><span>随输入实时更新</span></div>
          <div id="calculator-output" aria-live="polite" aria-atomic="true">{result.output}</div>
        </>}
        <p className="tool-note">{text.workflow.currencyNote}</p>
        <p className="calculator-disclaimer">{publicCopy.tools.disclaimer}</p>
      </div>
    </section>
  );
}
