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

const schema = z.object({ fullName: z.string().min(2), email: z.string().email(), phoneNumber: z.string().min(7), businessName: z.string().min(2), password: z.string().min(6) });

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName:"", email:"", phoneNumber:"+254", businessName:"", password:"" });
  const [error, setError] = useState(""); const [loading,setLoading]=useState(false);
  async function onSubmit(e: React.FormEvent){
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if(!parsed.success){ setError(parsed.error.issues[0].message); return; }
    setLoading(true); setError("");
    try{
      const res = await fetch(`${API_URL}/auth/register`, { method:"POST", headers:{ "Content-Type":"application/json"}, body: JSON.stringify(form)});
      const data = await res.json();
      if(!res.ok) throw new Error(JSON.stringify(data.error)||"Failed");
      localStorage.setItem("bizyetu_token", data.token);
      router.push("/dashboard");
    }catch(err:any){ setError(err.message);} finally{setLoading(false);}
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/20 p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Create owner account</CardTitle><CardDescription>Start managing your shops today</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3">
            <div><Label>Full Name</Label><Input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} /></div>
            <div><Label>Business Name</Label><Input value={form.businessName} onChange={e=>setForm({...form,businessName:e.target.value})} /></div>
            <div><Label>Email</Label><Input value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></div>
            <div><Label>Phone (+254...)</Label><Input value={form.phoneNumber} onChange={e=>setForm({...form,phoneNumber:e.target.value})} /></div>
            <div><Label>Password</Label><Input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} /></div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" disabled={loading}>{loading?"Creating...":"Create Account"}</Button>
            <p className="text-center text-sm text-muted-foreground">Already have account? <Link href="/login" className="text-primary underline">Login</Link></p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
