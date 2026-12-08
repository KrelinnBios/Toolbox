import { PublicLayout } from "../components/layout/public-layout";

export default function NotFound() {
  return (
    <PublicLayout selected="resources">
      <section className="tools-profile">
        <div className="tools-heading"><h1>找不到页面</h1></div>
        <p>请检查网址，或返回<a href="/">资源导航</a>。</p>
      </section>
    </PublicLayout>
  );
}
