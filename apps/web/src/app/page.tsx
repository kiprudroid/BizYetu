"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const token = localStorage.getItem("bizyetu_token");
    if (token) router.replace("/dashboard");
    else router.replace("/login");
  }, [router]);
  return <div className="flex h-screen items-center justify-center">Loading BizYetu...</div>;
}
