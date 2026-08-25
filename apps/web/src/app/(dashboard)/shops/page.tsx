"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable } from "@/components/data-table";
import { ColumnDef } from "@tanstack/react-table";

export default function ShopsPage() {
  const qc = useQueryClient();
  const { data: shops = [], isLoading } = useQuery({ queryKey: ["shops"], queryFn: () => apiFetch("/shops") });
  const [form, setForm] = useState({ shopName:"", locationCounty:"Nairobi", physicalAddress:"", phoneNumber:"" });
  const mut = useMutation({
    mutationFn: (body:any)=> apiFetch("/shops", { method:"POST", body: JSON.stringify(body)}),
    onSuccess: ()=> { qc.invalidateQueries({queryKey:["shops"]}); setForm({ shopName:"", locationCounty:"Nairobi", physicalAddress:"", phoneNumber:""}); }
  });
  const cols: ColumnDef<any>[] = [
    { accessorKey:"shopName", header:"Shop Name"},
    { accessorKey:"locationCounty", header:"County"},
    { accessorKey:"physicalAddress", header:"Address"},
    { accessorKey:"phoneNumber", header:"Phone"},
    { accessorKey:"createdAt", header:"Created", cell: ({getValue})=> new Date(getValue() as string).toLocaleDateString()},
  ];
  if (isLoading) return <div>Loading shops...</div>;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Shops</h1>
      <Card><CardHeader><CardTitle>Add Shop</CardTitle></CardHeader><CardContent>
        <form onSubmit={e=>{e.preventDefault(); mut.mutate(form);}} className="grid grid-cols-2 gap-4">
          <div><Label>Shop Name</Label><Input value={form.shopName} onChange={e=>setForm({...form,shopName:e.target.value})} required /></div>
          <div><Label>County</Label><Input value={form.locationCounty} onChange={e=>setForm({...form,locationCounty:e.target.value})} /></div>
          <div><Label>Address</Label><Input value={form.physicalAddress} onChange={e=>setForm({...form,physicalAddress:e.target.value})} /></div>
          <div><Label>Phone</Label><Input value={form.phoneNumber} onChange={e=>setForm({...form,phoneNumber:e.target.value})} /></div>
          <Button type="submit" disabled={mut.isPending} className="col-span-2">{mut.isPending?"Adding...":"Add Shop"}</Button>
          {mut.isError && <p className="text-sm text-destructive col-span-2">{(mut.error as Error).message}</p>}
        </form>
      </CardContent></Card>
      <DataTable columns={cols} data={shops} />
    </div>
  );
}
