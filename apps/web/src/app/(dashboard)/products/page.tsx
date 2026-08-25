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

export default function ProductsPage(){
  const qc=useQueryClient();
  const {data: products=[], isLoading}=useQuery({queryKey:["products"], queryFn:()=>apiFetch("/products")});
  const [form,setForm]=useState({productName:"", skuBarcode:"", category:"Groceries", costPrice:"", sellingPrice:"", unitOfMeasure:"pcs"});
  const mut=useMutation({mutationFn:(b:any)=>apiFetch("/products",{method:"POST", body:JSON.stringify(b)}), onSuccess:()=>{qc.invalidateQueries({queryKey:["products"]}); setForm({...form,productName:"", skuBarcode:"", costPrice:"", sellingPrice:""});}});
  const cols: ColumnDef<any>[]=[
    {accessorKey:"productName", header:"Name"},
    {accessorKey:"skuBarcode", header:"SKU"},
    {accessorKey:"category", header:"Category"},
    {accessorKey:"costPrice", header:"Cost", cell:({getValue})=>`KES ${getValue<string>()}`},
    {accessorKey:"sellingPrice", header:"Price", cell:({getValue})=>`KES ${getValue<string>()}`},
    {accessorKey:"unitOfMeasure", header:"Unit"},
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Product Catalog</h1>
      <Card><CardHeader><CardTitle>Add Product (Master Catalog)</CardTitle></CardHeader><CardContent>
        <form onSubmit={e=>{e.preventDefault(); mut.mutate(form);}} className="grid grid-cols-2 gap-4">
          <div><Label>Product Name</Label><Input value={form.productName} onChange={e=>setForm({...form,productName:e.target.value})} required /></div>
          <div><Label>SKU / Barcode</Label><Input value={form.skuBarcode} onChange={e=>setForm({...form,skuBarcode:e.target.value})} /></div>
          <div><Label>Category</Label><Input value={form.category} onChange={e=>setForm({...form,category:e.target.value})} /></div>
          <div><Label>Unit</Label><Input value={form.unitOfMeasure} onChange={e=>setForm({...form,unitOfMeasure:e.target.value})} /></div>
          <div><Label>Cost Price (hidden from cashiers)</Label><Input value={form.costPrice} onChange={e=>setForm({...form,costPrice:e.target.value})} required /></div>
          <div><Label>Selling Price</Label><Input value={form.sellingPrice} onChange={e=>setForm({...form,sellingPrice:e.target.value})} required /></div>
          <Button type="submit" disabled={mut.isPending} className="col-span-2">{mut.isPending?"Adding...":"Add Product"}</Button>
          {mut.isError && <p className="text-sm text-destructive col-span-2">{(mut.error as Error).message}</p>}
        </form>
      </CardContent></Card>
      {isLoading? <div>Loading...</div>: <DataTable columns={cols} data={products}/> }
    </div>
  );
}
