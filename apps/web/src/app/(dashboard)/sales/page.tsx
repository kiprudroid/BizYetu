"use client";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { DataTable } from "@/components/data-table";
import { ColumnDef } from "@tanstack/react-table";

export default function SalesPage(){
  const {data: sales=[], isLoading}=useQuery({queryKey:["sales"], queryFn:()=>apiFetch("/sales")});
  const cols: ColumnDef<any>[]=[
    {accessorKey:"saleId", header:"Sale ID", cell:({getValue})=> (getValue() as string).slice(0,8)},
    {accessorKey:"shopId", header:"Shop", cell:({getValue})=> (getValue() as string).slice(0,6)},
    {accessorKey:"employeeId", header:"Employee", cell:({getValue})=> (getValue() as string).slice(0,6)},
    {accessorKey:"totalAmount", header:"Total", cell:({getValue})=> `KES ${getValue<string>()}`},
    {accessorKey:"discountAmount", header:"Discount"},
    {accessorKey:"netAmount", header:"Net", cell:({getValue})=> `KES ${getValue<string>()}`},
    {accessorKey:"createdAt", header:"Date", cell:({getValue})=> new Date(getValue() as string).toLocaleString()},
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Sales Report</h1>
      <p className="text-sm text-muted-foreground">All POS transactions across your shops (owner view). Filter by shop via API query ?shopId=</p>
      {isLoading? <div>Loading...</div>: <DataTable columns={cols} data={sales} />}
    </div>
  );
}
