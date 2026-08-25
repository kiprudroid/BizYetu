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
import { Badge } from "@/components/ui/badge";

export default function InventoryPage(){
  const qc=useQueryClient();
  const {data: shops=[]}=useQuery({queryKey:["shops"], queryFn:()=>apiFetch("/shops")});
  const [shopId,setShopId]=useState("");
  const {data: inventory=[], isLoading}=useQuery({queryKey:["inventory", shopId], queryFn:()=>apiFetch(`/inventory?shopId=${shopId}`), enabled: !!shopId});
  const {data: products=[]}=useQuery({queryKey:["products"], queryFn:()=>apiFetch("/products")});
  const [form,setForm]=useState({productId:"", stockQuantity:"10", reorderLevel:"5"});
  const mut=useMutation({mutationFn:(b:any)=>apiFetch("/inventory",{method:"POST", body:JSON.stringify({...b, shopId})}), onSuccess:()=>qc.invalidateQueries({queryKey:["inventory"]})});
  const cols: ColumnDef<any>[]=[
    {accessorKey:"product.productName", header:"Product", cell:({row})=> row.original.product?.productName || row.original.productId.slice(0,6)},
    {accessorKey:"stockQuantity", header:"Stock", cell:({row})=> {
      const q=parseFloat(row.original.stockQuantity); const r=parseFloat(row.original.reorderLevel);
      return <span className={q<=r?"text-destructive font-bold":""}>{row.original.stockQuantity}</span>;
    }},
    {accessorKey:"reorderLevel", header:"Reorder"},
    {accessorKey:"lastRestockedAt", header:"Restocked", cell:({getValue})=> getValue()? new Date(getValue() as string).toLocaleDateString():"-"},
    {accessorKey:"status", header:"Status", cell:({row})=> parseFloat(row.original.stockQuantity)<=parseFloat(row.original.reorderLevel)? <Badge variant="destructive">Low</Badge>: <Badge variant="secondary">OK</Badge>},
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Shop Inventory</h1>
      <Card><CardHeader><CardTitle>Select Shop</CardTitle></CardHeader><CardContent>
        <select className="flex h-9 w-full rounded-md border bg-transparent px-3" value={shopId} onChange={e=>setShopId(e.target.value)}><option value="">Choose shop</option>{shops.map((s:any)=><option key={s.shopId} value={s.shopId}>{s.shopName}</option>)}</select>
      </CardContent></Card>
      {shopId && (
        <>
          <Card><CardHeader><CardTitle>Allocate / Restock</CardTitle></CardHeader><CardContent>
            <form onSubmit={e=>{e.preventDefault(); mut.mutate(form);}} className="grid grid-cols-3 gap-4">
              <div><Label>Product</Label><select className="flex h-9 w-full rounded-md border px-3" value={form.productId} onChange={e=>setForm({...form,productId:e.target.value})}><option value="">Select</option>{products.map((p:any)=><option key={p.productId} value={p.productId}>{p.productName}</option>)}</select></div>
              <div><Label>Stock Qty</Label><Input value={form.stockQuantity} onChange={e=>setForm({...form,stockQuantity:e.target.value})} /></div>
              <div><Label>Reorder Level</Label><Input value={form.reorderLevel} onChange={e=>setForm({...form,reorderLevel:e.target.value})} /></div>
              <Button type="submit" disabled={mut.isPending} className="col-span-3">{mut.isPending?"Saving...":"Save"}</Button>
            </form>
          </CardContent></Card>
          {isLoading? <div>Loading...</div>: <DataTable columns={cols} data={inventory} />}
        </>
      )}
    </div>
  );
}
