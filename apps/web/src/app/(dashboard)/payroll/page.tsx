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

export default function PayrollPage(){
  const qc=useQueryClient();
  const {data: runs=[]}=useQuery({queryKey:["payroll"], queryFn:()=>apiFetch("/payroll")});
  const {data: employees=[]}=useQuery({queryKey:["employees"], queryFn:()=>apiFetch("/employees")});
  const [periodStart,setStart]=useState(new Date(new Date().getFullYear(), new Date().getMonth(),1).toISOString().slice(0,10));
  const [periodEnd,setEnd]=useState(new Date().toISOString().slice(0,10));
  const genMut=useMutation({mutationFn:(b:any)=>apiFetch("/payroll/generate",{method:"POST", body: JSON.stringify(b)}), onSuccess:()=>qc.invalidateQueries({queryKey:["payroll"]})});
  const payMut=useMutation({mutationFn:(id:string)=>apiFetch(`/payroll/${id}/pay`,{method:"POST", body: JSON.stringify({})}), onSuccess:()=>qc.invalidateQueries({queryKey:["payroll"]})});
  const cols: ColumnDef<any>[]=[
    {accessorKey:"employeeId", header:"Employee", cell:({getValue})=>{
      const emp=employees.find((e:any)=>e.employeeId===getValue());
      return emp?.name || (getValue() as string).slice(0,6);
    }},
    {accessorKey:"periodStart", header:"Period", cell:({row})=> `${row.original.periodStart} → ${row.original.periodEnd}`},
    {accessorKey:"basePay", header:"Base"},
    {accessorKey:"commissionEarned", header:"Commission"},
    {accessorKey:"deductions", header:"Deductions"},
    {accessorKey:"netPay", header:"Net Pay", cell:({getValue})=> `KES ${getValue<string>()}`},
    {accessorKey:"paymentStatus", header:"Status", cell:({getValue})=> <Badge variant={getValue()==="paid"?"default":"secondary"}>{getValue() as string}</Badge>},
    {accessorKey:"actions", header:"Action", cell:({row})=> row.original.paymentStatus==="pending"? <Button size="sm" onClick={()=>payMut.mutate(row.original.payrollId)}>Mark Paid</Button>: <span className="text-xs">{row.original.paymentReference}</span>},
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Payroll</h1>
      <Card><CardHeader><CardTitle>Generate Payroll</CardTitle></CardHeader><CardContent>
        <div className="grid grid-cols-3 gap-4">
          <div><Label>Period Start</Label><Input type="date" value={periodStart} onChange={e=>setStart(e.target.value)} /></div>
          <div><Label>Period End</Label><Input type="date" value={periodEnd} onChange={e=>setEnd(e.target.value)} /></div>
          <Button className="self-end" onClick={()=> genMut.mutate({periodStart, periodEnd})} disabled={genMut.isPending}>{genMut.isPending?"Generating...":"Generate"}</Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Calculates base salary + commission from sale_items in period per employee.</p>
        {genMut.isError && <p className="text-sm text-destructive">{(genMut.error as Error).message}</p>}
      </CardContent></Card>
      <DataTable columns={cols} data={runs} />
    </div>
  );
}
