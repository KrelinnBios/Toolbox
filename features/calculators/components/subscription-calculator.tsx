"use client";

import { useRef, useState } from "react";
import { subscriptionCosts } from "../engine";
import { resultRow, type CalculatorText, type ToolCurrency } from "../fields";
import { formatters, toNumber } from "../views";

type Entry = { id: number; name: string; amount: string; period: "monthly" | "annual" };

export function SubscriptionCalculator({ text, currency }: { text: CalculatorText; currency: ToolCurrency }) {
  const [items, setItems] = useState<Entry[]>([{ id: 0, name: "", amount: "0", period: "monthly" }]);
  const nextId = useRef(1);
  const addButton = useRef<HTMLButtonElement>(null);
  function update(id: number, patch: Partial<Entry>) {
    setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
  }
  const format = formatters("zh", currency);
  const costs = subscriptionCosts(items.map(item => ({ amount: toNumber(item.amount), period: item.period })));
  return <>
    <form id="calculator-form" onSubmit={event => event.preventDefault()} autoComplete="off">
      {items.map((item, index) => <fieldset key={item.id} className="subscription-item">
        <legend>{text.labels.serviceName} {index + 1}</legend>
        <div className="tool-inputs">
          <label className="tool-field"><span>{text.labels.serviceName}</span>
            <input id={`service-${item.id}`} value={item.name}
              onChange={event => update(item.id, { name: event.currentTarget.value })} />
          </label>
          <label className="tool-field"><span>{text.labels.subscriptionAmount}</span>
            <input type="number" min="0" step="any" value={item.amount}
              onChange={event => update(item.id, { amount: event.currentTarget.value })} />
          </label>
          <label className="tool-field"><span>{text.labels.billingPeriod}</span>
            <select value={item.period} onChange={event => update(item.id, { period: event.currentTarget.value === "annual" ? "annual" : "monthly" })}>
              <option value="monthly">{text.workflow.monthly}</option><option value="annual">{text.workflow.yearly}</option>
            </select>
          </label>
        </div>
        <div className="subscription-actions">
          <span>{text.results.spendingShare}：{format.percent(costs.shares[index])}</span>
          <button type="button" className="tool-action" aria-label={`${text.workflow.removeService} ${index + 1}`}
            onClick={() => { setItems(current => current.filter(entry => entry.id !== item.id)); addButton.current?.focus(); }}>
            {text.workflow.removeService}
          </button>
        </div>
      </fieldset>)}
      {!items.length && <p className="tool-note" role="status">{text.workflow.emptySubscriptions}</p>}
      <button ref={addButton} id="add-subscription" type="button" className="tool-action" onClick={() => {
        const id = nextId.current++;
        setItems(current => [...current, { id, name: "", amount: "0", period: "monthly" }]);
        requestAnimationFrame(() => document.getElementById(`service-${id}`)?.focus());
      }}>{text.workflow.addService}</button>
    </form>
    <div className="calculator-output-head"><h2>估算结果</h2><span>随输入实时更新</span></div>
    <div id="calculator-output" aria-live="polite" aria-atomic="true">
      <dl className="tool-results">
        {resultRow({ label: text.results.monthlyCost, value: format.money(costs.monthly), strong: true })}
        {resultRow({ label: text.results.annualCost, value: format.money(costs.annual) })}
      </dl>
    </div>
  </>;
}
