import type { ReactNode } from "react";
import type { AuthUser } from "../../src/shared/types";
import { SessionActions } from "../../features/accounts/components/session-actions";
import { LoginEntry } from "../../features/accounts/components/login-entry";
import { PublicLayout } from "./public-layout";

const member = [
  ["/account/traffic", "流量统计"], ["/account/applications", "申请记录"], ["/account", "订单流水"], ["/advertise", "提交网站"],
] as const;
const admin = [
  ["/admin/account", "站点统计"], ["/admin", "审核管理"], ["/admin/sites", "站点收录"], ["/admin/orders", "订单流水"],
] as const;

export function Workspace({ user, devTools = false, active, title, description, actions, loginNext, children }: {
  user?: AuthUser | null;
  devTools?: boolean;
  active: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  loginNext?: string;
  children: ReactNode;
}) {
  const directory = user?.role === "admin" ? admin : user ? member : [["/advertise", "商业合作"]] as const;
  return <PublicLayout
    actions={user ? <SessionActions role={user.role} devTools={devTools} active={active} />
      : active !== "/login" && <LoginEntry className="tools-sidebar-link prototype-user prototype-submit-entry" next={loginNext} />}
    directory={<nav className="tools-tabs prototype-nav" aria-label="工作区导航">
      {directory.map(([href, label]) => <a key={href} href={href} aria-current={active === href ? "page" : undefined}
        className={`tools-tab${active === href ? " is-active" : ""}`}>{label}</a>)}
    </nav>}>
    <div className="prototype-shell">
      <header className="prototype-header">
        <div className="prototype-header-main">
          <div className="tools-heading"><h1>{title}</h1></div>
          {description && <p className="prototype-header-desc">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="prototype-content">{children}</div>
    </div>
  </PublicLayout>;
}
