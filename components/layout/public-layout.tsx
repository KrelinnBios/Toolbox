import type { ReactNode } from "react";
import { repositoryUrl } from "../../config/site";
import { publicCopy } from "../../i18n/public";

export function PublicLayout({
  selected, directory, mobileDirectory, actions, children,
}: {
  selected?: "resources" | "tools";
  directory?: ReactNode;
  mobileDirectory?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`tools-layout${mobileDirectory ? " tools-layout--inline-directory" : ""}`}>
      <aside className="tools-sidebar" aria-labelledby="directory-label">
        <div className="tools-sidebar-head">
          <a className="tools-brand" href="/">
            <span className="tools-brand-copy">
              <span className="tools-brand-name">TOOLBOX</span>
              <span className="tools-brand-tagline">{publicCopy.brand}</span>
            </span>
          </a>
          <div className="tools-sidebar-actions toolbox-next-actions">
            <a className="tools-sidebar-link" href={repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.41-4.04-1.41-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.34-5.47-5.95 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.62-2.81 5.65-5.49 5.95.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58C20.56 22.29 24 17.79 24 12.5 24 5.87 18.63.5 12 .5Z" /></svg>
            </a>
            {actions}
          </div>
          <nav className="page-switch" aria-label={publicCopy.navigation}>
            <a href="/" aria-current={selected === "resources" ? "page" : undefined} aria-label={publicCopy.resources.title}>{publicCopy.resourcesNav}</a>
            <a href="/tools" aria-current={selected === "tools" ? "page" : undefined} aria-label={publicCopy.tools.title}>{publicCopy.toolsNav}</a>
          </nav>
        </div>
        <p className="tools-directory-label" id="directory-label" hidden>{publicCopy.directory}</p>
        <div className="tools-nav">{directory}</div>
      </aside>
      <main id="main" tabIndex={-1}>{children}</main>
    </div>
  );
}
