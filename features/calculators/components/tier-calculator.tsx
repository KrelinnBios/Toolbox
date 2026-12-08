import { tieredPricing } from "../engine";
import { field, resultRow, type CalculatorContext } from "../fields";
import { formatters, toNumber } from "../views";

export function tierCalculator({ locale, text, currency, values }: CalculatorContext) {
  const customers = values.customers ?? "300";
  const tiers = [["9", "60"], ["29", "30"], ["79", "10"]].map(([price, share], index) => ({
    price: values[`tier-price-${index}`] ?? price,
    share: values[`tier-share-${index}`] ?? share,
  }));
  const format = formatters(locale, currency);
  const result = tieredPricing({ customers: toNumber(customers), tiers: tiers.map(tier => ({
    price: toNumber(tier.price), sharePercent: toNumber(tier.share),
  })) });
  return {
    inputs: <>
      <div className="tool-inputs">{field({ id: "customers", name: "customers", label: text.labels.customers, value: customers, step: "1" })}</div>
      {tiers.map((tier, index) => <fieldset key={index} className="subscription-item">
        <legend>{text.workflow.tier} {index + 1}</legend>
        <div className="tool-inputs">
          {field({ id: `tier-price-${index}`, name: `tier-price-${index}`, label: text.labels.tierPrice, value: tier.price })}
          {field({ id: `tier-share-${index}`, name: `tier-share-${index}`, label: text.labels.tierShare, value: tier.share, max: 100 })}
        </div>
      </fieldset>)}
    </>,
    output: <>
      <dl className="tool-results">
        {resultRow({ label: text.results.mrr, value: format.money(result.mrr), strong: true })}
        {resultRow({ label: text.results.arr, value: format.money(result.arr) })}
        {resultRow({ label: text.results.blendedArpu, value: format.money(result.arpu) })}
      </dl>
      <div className="tool-table-wrap"><table className="tool-table">
        <thead><tr>{[text.results.tierColumn, text.results.customersColumn, text.results.mrrColumn, text.results.revenueShareColumn]
          .map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{result.tiers.map((tier, index) => <tr key={index}>
          <td>{text.workflow.tier} {index + 1}</td><td>{format.number(tier.customers)}</td>
          <td>{format.money(tier.mrr)}</td><td>{format.percent(tier.revenueShare)}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="tool-note">{text.results.tierNote}</p>
    </>,
  };
}
