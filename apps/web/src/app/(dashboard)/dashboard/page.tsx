"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Store, Users, Package, TrendingUp, AlertTriangle, Receipt } from "lucide-react";

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiFetch("/dashboard/metrics"),
  });
  if (isLoading) return <div>Loading dashboard...</div>;
  if (error) return <div className="text-destructive">Error: {(error as Error).message}</div>;
  const metrics = data;
  const cards = [
    { label: "Shops", value: metrics.shops, icon: Store },
    { label: "Employees", value: metrics.employees, icon: Users },
    { label: "Products", value: metrics.products, icon: Package },
    { label: "Total Sales (KES)", value: Number(metrics.totalSales).toLocaleString(), icon: TrendingUp },
    { label: "Transactions", value: metrics.totalTransactions, icon: Receipt },
    { label: "Low Stock Alerts", value: metrics.lowStockCount, icon: AlertTriangle },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label}><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">{c.label}</CardTitle><c.icon className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{c.value}</div></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Recent Sales</CardTitle></CardHeader>
        <CardContent>
          {metrics.recentSales?.length ? <div className="space-y-2">{metrics.recentSales.map((s:any)=>(<div key={s.saleId} className="flex justify-between border-b py-2 text-sm"><span>{new Date(s.createdAt).toLocaleString()}</span><span>KES {Number(s.netAmount).toLocaleString()}</span><span className="text-muted-foreground">{s.shopId.slice(0,6)}...</span></div>))}</div> : <p className="text-muted-foreground text-sm">No sales yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
