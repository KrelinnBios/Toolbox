import type { Metadata } from "next";
import { Workspace } from "../../components/layout/workspace";
import { LoginForm } from "../../features/accounts/components/login-form";

export const metadata: Metadata = { title: "登录 / 注册", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <Workspace active="/login" title="登录 / 注册"><section className="prototype-panel"><LoginForm next={next} /></section></Workspace>;
}
