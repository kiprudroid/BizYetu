"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { API_URL } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const schema = z.object({ email: z.string().email(), password: z.string().min(6) });

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "owner@bizyetu.co.ke", password: "password123" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API_URL}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      localStorage.setItem("bizyetu_token", data.token);
      router.push("/dashboard");
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/20 p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>BizYetu Login</CardTitle><CardDescription>Owner portal — manage your shops</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div><Label>Email</Label><Input value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="owner@bizyetu.co.ke" /></div>
            <div><Label>Password</Label><Input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} /></div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>{loading?"Signing in...":"Sign In"}</Button>
            <p className="text-center text-sm text-muted-foreground">No account? <Link href="/register" className="text-primary underline">Register</Link></p>
            <div className="rounded-md bg-muted p-3 text-xs">Demo: owner@bizyetu.co.ke / password123<br/>Employee PIN login via POS (pin 1234 + phone +254723000001)</div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
