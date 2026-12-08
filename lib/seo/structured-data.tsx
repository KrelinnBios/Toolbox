import { siteOrigin } from "../../config/site";

export function StructuredData({ type, title, description, path }: {
  type: "WebSite" | "WebApplication"; title: string; description: string; path: string;
}) {
  const record = {
    "@context": "https://schema.org",
    "@type": type,
    name: title,
    description,
    url: new URL(path, siteOrigin).href,
    inLanguage: "zh-Hans",
    ...(type === "WebApplication" ? {
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    } : {}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(record).replace(/</g, "\\u003c") }} />;
}
