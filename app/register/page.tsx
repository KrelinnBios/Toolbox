import { permanentRedirect } from "next/navigation";

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  permanentRedirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
}
