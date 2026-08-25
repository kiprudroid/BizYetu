"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = localStorage.getItem("bizyetu_token");
    if (!t) router.replace("/login");
    else setReady(true);
  }, [router]);
  if (!ready) return <div className="flex h-screen items-center justify-center">Checking auth...</div>;
  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-muted/20 p-6">{children}</main>
    </div>
  );
}
