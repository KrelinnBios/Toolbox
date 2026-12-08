import type { ReactNode } from "react";

export function CatalogHeading({ title, count }: { title: string; count: string }) {
  return <section className="tools-profile" aria-labelledby="tools-title">
    <div className="tools-heading"><h1 id="tools-title">{title}</h1></div>
    <p className="tools-total" aria-live="polite">共 {count}</p>
  </section>;
}

export function CatalogSection({ id, label, count, hidden, children }: {
  id: string; label: string; count: string; hidden: boolean; children: ReactNode;
}) {
  const heading = `title-${id}`;
  return <section id={id} className={`tools-section category-${id}`} aria-labelledby={heading} hidden={hidden}>
    <div className="tools-section-head">
      <h2 className="tools-section-title" id={heading}>{label}</h2>
      <span className="tools-section-count">{count}</span>
    </div>
    <div className="tools-grid">{children}</div>
  </section>;
}
