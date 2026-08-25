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

export default function EmployeesPage() {
  const qc = useQueryClient();
  const { data: employees = [], isLoading } = useQuery({ queryKey:["employees"], queryFn:()=>apiFetch("/employees")});
  const { data: shops = [] } = useQuery({ queryKey:["shops"], queryFn:()=>apiFetch("/shops")});
  const [form,setForm]=useState({ shopId:"", name:"", phoneNumber:"+254", nationalId:"", pin:"1234", employmentType:"full_time", baseSalary:"20000", commissionRate:"5" });
  const mut = useMutation({
    mutationFn:(b:any)=>apiFetch("/employees",{method:"POST", body: JSON.stringify(b)}),
    onSuccess:()=>{qc.invalidateQueries({queryKey:["employees"]}); setForm({...form,name:"", phoneNumber:"+254", nationalId:""})}
  });
  const cols: ColumnDef<any>[]=[
    {accessorKey:"name", header:"Name"},
    {accessorKey:"phoneNumber", header:"Phone"},
    {accessorKey:"nationalId", header:"National ID"},
    {accessorKey:"employmentType", header:"Type"},
    {accessorKey:"baseSalary", header:"Salary", cell:({getValue})=>`KES ${getValue<string>()}`},
    {accessorKey:"commissionRate", header:"Commission", cell:({getValue})=>`${getValue<string>()}%`},
    {accessorKey:"isActive", header:"Active", cell:({getValue})=> getValue()? "Yes":"No"},
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Employees</h1>
      <Card><CardHeader><CardTitle>Add Employee</CardTitle></CardHeader><CardContent>
        <form onSubmit={e=>{e.preventDefault(); if(!form.shopId) return alert("Select shop"); mut.mutate({...form, baseSalary: form.baseSalary, commissionRate: form.commissionRate});}} className="grid grid-cols-2 gap-4">
          <div><Label>Shop</Label><select className="flex h-9 w-full rounded-md border bg-transparent px-3" value={form.shopId} onChange={e=>setForm({...form,shopId:e.target.value})}><option value="">Select shop</option>{shops.map((s:any)=><option key={s.shopId} value={s.shopId}>{s.shopName}</option>)}</select></div>
          <div><Label>Name</Label><Input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
          <div><Label>Phone</Label><Input value={form.phoneNumber} onChange={e=>setForm({...form,phoneNumber:e.target.value})} /></div>
          <div><Label>National ID</Label><Input value={form.nationalId} onChange={e=>setForm({...form,nationalId:e.target.value})} /></div>
          <div><Label>PIN (4-digit)</Label><Input value={form.pin} onChange={e=>setForm({...form,pin:e.target.value})} maxLength={6} /></div>
          <div><Label>Type</Label><select className="flex h-9 w-full rounded-md border bg-transparent px-3" value={form.employmentType} onChange={e=>setForm({...form,employmentType:e.target.value})}><option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="commission_only">Commission Only</option></select></div>
          <div><Label>Base Salary</Label><Input value={form.baseSalary} onChange={e=>setForm({...form,baseSalary:e.target.value})} /></div>
          <div><Label>Commission %</Label><Input value={form.commissionRate} onChange={e=>setForm({...form,commissionRate:e.target.value})} /></div>
          <Button type="submit" disabled={mut.isPending} className="col-span-2">{mut.isPending?"Adding...":"Add Employee"}</Button>
          {mut.isError && <p className="text-sm text-destructive col-span-2">{(mut.error as Error).message}</p>}
        </form>
      </CardContent></Card>
      {isLoading? <div>Loading...</div>: <DataTable columns={cols} data={employees} />}
    </div>
  );
}
