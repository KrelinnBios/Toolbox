import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteOrigin } from "../config/site";
import { publicCopy } from "../i18n/public";
import { ViewportScrollbar } from "../components/shared/viewport-scrollbar";
import { Analytics } from "../components/shared/analytics";
import "../styles/toolbox.css";
import "../styles/calculators.css";
import "../styles/app.css";
import "../styles/framework.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: "Toolbox", template: "%s - Toolbox" },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hans">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700;900&display=swap" />
      </head>
      <body>
        <a className="skip-link" href="#main">{publicCopy.skip}</a>
        {children}
        <Analytics />
        <ViewportScrollbar />
      </body>
    </html>
  );
}
