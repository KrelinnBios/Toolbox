import type { ReactNode, HTMLInputTypeAttribute } from "react";
import type { toolsCopyZh } from "../../i18n/calculators";

export type CalculatorText = typeof toolsCopyZh;
export type ToolCurrency = keyof CalculatorText["currency"]["names"];
export type CalculatorContext = { locale: string; text: CalculatorText; currency: ToolCurrency; values: Record<string, string | undefined> };
export type CalculatorRenderer = (context: CalculatorContext) => { inputs: ReactNode; output: ReactNode };

type Field = { id: string; name: string; label: string; value: string | number };

export function field({ id, name, label, value, step = "any", max, type = "number" }: Field & {
  step?: string; max?: number | string; type?: HTMLInputTypeAttribute;
}) {
  return (
    <label className="tool-field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} name={name} type={type} defaultValue={value} inputMode={type === "number" ? "decimal" : undefined}
        min={type === "number" ? 0 : undefined} step={type === "number" ? step : undefined} max={max} />
    </label>
  );
}

export function selectField({ id, name, label, value, options }: Field & {
  options: { value: string; label: string }[];
}) {
  return (
    <label className="tool-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} name={name} defaultValue={value}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function resultRow({ id, label, value, strong = false }: {
  id?: string; label: string; value: ReactNode; strong?: boolean;
}) {
  return <div id={id} className={`tool-result${strong ? " strong" : ""}`}><dt>{label}</dt><dd>{value}</dd></div>;
}
