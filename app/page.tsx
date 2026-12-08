import { ResourceDirectory } from "../features/resources/components/resource-directory";
import { LoginEntry } from "../features/accounts/components/login-entry";
import { SessionActions } from "../features/accounts/components/session-actions";
import { makeCatalog } from "../features/resources/services/catalog";
import { publicCopy } from "../i18n/public";
import { getWorkerBindings } from "../lib/database/cloudflare";
import { getSession } from "../lib/auth/session";
import { loginPage, type RouteQuery } from "../lib/auth/destination";
import { StructuredData } from "../lib/seo/structured-data";
import { publicMetadata } from "../lib/seo/metadata";
import { getSettings, listPublicSites } from "../src/worker/db";

export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  const metadata = publicMetadata(publicCopy.resources.title, publicCopy.resources.description, "/");
  if ((await searchParams).auth === "1") metadata.robots = { index: false, follow: false };
  return metadata;
}

export default async function Home({ searchParams }: { searchParams: Promise<RouteQuery> }) {
  const [query, { DB }, session] = await Promise.all([searchParams, getWorkerBindings(), getSession()]);
  const openLogin = query.auth === "1";
  const next = openLogin && typeof query.next === "string" ? query.next : undefined;
  const [sites, settings] = await Promise.all([listPublicSites(DB), getSettings(DB)]);
  return <>
    <StructuredData type="WebSite" title="Toolbox" description={publicCopy.resources.description} path="/" />
    <ResourceDirectory catalog={makeCatalog(sites)}
      actions={session && !openLogin ? <SessionActions role={session.user.role} /> :
        <LoginEntry className="tools-sidebar-link prototype-user prototype-submit-entry" initialOpen={openLogin} next={next} />}
      loginFallback={openLogin && <noscript><p><a href={loginPage(next)}>{publicCopy.login}</a></p></noscript>}
      promotions={sites.filter(site => site.placement === "home").map(site => ({ ...site, applicationId: site.id }))}
      initialNow={Date.now()} homeSlots={settings.homeSlots} categorySlots={settings.categorySlots} />
  </>;
}
