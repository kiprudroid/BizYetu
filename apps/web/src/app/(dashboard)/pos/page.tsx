"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type CartItem = { productId:string; productName:string; sellingPrice:number; quantity:number };

export default function POSPage(){
  const {data: shops=[]}=useQuery({queryKey:["shops"], queryFn:()=>apiFetch("/shops")});
  const [shopId,setShopId]=useState("");
  const {data: inventory=[]}=useQuery({queryKey:["inventory",shopId], queryFn:()=>apiFetch(`/inventory?shopId=${shopId}`), enabled:!!shopId});
  const {data: employees=[]}=useQuery({queryKey:["employees"], queryFn:()=>apiFetch("/employees")});
  const filteredEmployees = employees.filter((e:any)=> !shopId || e.shopId===shopId);
  const [employeeId,setEmployeeId]=useState("");
  const [posId,setPosId]=useState("");
  const {data: terminals=[]}=useQuery({queryKey:["terminals",shopId], queryFn:()=>apiFetch(`/shops/${shopId}/terminals`), enabled:!!shopId});
  // auto select first terminal
  if (terminals.length && !posId) setPosId(terminals[0].posId);

  const [cart,setCart]=useState<CartItem[]>([]);
  const [paymentMethod,setPaymentMethod]=useState<"cash"|"mpesa_till"|"mpesa_stk"|"card">("cash");
  const [amountPaid,setAmountPaid]=useState("");
  const [mpesaRef,setMpesaRef]=useState("");

  const total = cart.reduce((a,c)=>a+c.sellingPrice*c.quantity,0);
  const addToCart = (prod:any, qty=1)=>{
    const existing = cart.find(c=>c.productId===prod.productId);
    if(existing) setCart(cart.map(c=> c.productId===prod.productId ? {...c, quantity: c.quantity+qty}:c));
    else setCart([...cart, {productId: prod.productId, productName: prod.productName, sellingPrice: parseFloat(prod.sellingPrice), quantity: qty}]);
  };

  const saleMut=useMutation({
    mutationFn: (body:any)=> apiFetch("/sales",{method:"POST", body: JSON.stringify(body)}),
    onSuccess:()=>{ alert("Sale completed! KES "+total); setCart([]); setAmountPaid(""); setMpesaRef(""); }
  });

  const onCheckout=()=>{
    if(!shopId||!posId||!employeeId) return alert("Select shop, terminal, employee");
    if(cart.length===0) return alert("Cart empty");
    const amt = paymentMethod==="cash" ? parseFloat(amountPaid||"0") : total;
    if(paymentMethod==="cash" && amt < total) return alert("Insufficient cash");
    saleMut.mutate({
      shopId, posId, employeeId,
      items: cart.map(c=>({productId:c.productId, quantity:c.quantity})),
      discountAmount:0,
      payments: [{paymentMethod, amountPaid: amt, transactionReference: mpesaRef || undefined, changeGiven: paymentMethod==="cash"? (amt - total):0}]
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">POS Terminal</h1>
      <div className="grid md:grid-cols-3 gap-4">
        <Card><CardHeader><CardTitle>Config</CardTitle></CardHeader><CardContent className="space-y-3">
          <div><Label>Shop</Label><select className="flex h-9 w-full rounded-md border px-3" value={shopId} onChange={e=>{setShopId(e.target.value); setPosId("");}}><option value="">Select shop</option>{shops.map((s:any)=><option key={s.shopId} value={s.shopId}>{s.shopName}</option>)}</select></div>
          <div><Label>Cashier / Employee</Label><select className="flex h-9 w-full rounded-md border px-3" value={employeeId} onChange={e=>setEmployeeId(e.target.value)}><option value="">Select employee</option>{filteredEmployees.map((e:any)=><option key={e.employeeId} value={e.employeeId}>{e.name}</option>)}</select></div>
          <div><Label>POS Terminal</Label><select className="flex h-9 w-full rounded-md border px-3" value={posId} onChange={e=>setPosId(e.target.value)}><option value="">Select terminal</option>{terminals.map((t:any)=><option key={t.posId} value={t.posId}>{t.terminalCode}</option>)}</select></div>
        </CardContent></Card>
        <Card className="md:col-span-2"><CardHeader><CardTitle>Products (Inventory)</CardTitle></CardHeader><CardContent>
          {!shopId? <p className="text-sm text-muted-foreground">Select shop to load products</p>:
            <div className="grid grid-cols-2 gap-2 max-h-80 overflow-auto">
              {inventory.map((inv:any)=><div key={inv.inventoryId} className="flex justify-between items-center border rounded p-2">
                <div><div className="font-medium text-sm">{inv.product?.productName}</div><div className="text-xs text-muted-foreground">KES {inv.product?.sellingPrice} • Stock {inv.stockQuantity}</div></div>
                <Button size="sm" onClick={()=> addToCart(inv.product,1)}>Add</Button>
              </div>)}
            </div>}
        </CardContent></Card>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card><CardHeader><CardTitle>Cart</CardTitle></CardHeader><CardContent>
          {cart.length===0? <p className="text-sm text-muted-foreground">Cart empty</p>:
            <div className="space-y-2">{cart.map(item=><div key={item.productId} className="flex justify-between text-sm border-b py-1">
              <span>{item.productName} x{item.quantity}</span>
              <span>KES {item.sellingPrice*item.quantity}</span>
              <Button variant="ghost" size="sm" onClick={()=> setCart(cart.filter(c=>c.productId!==item.productId))}>×</Button>
            </div>)}
            <div className="flex justify-between font-bold pt-2"><span>Total</span><span>KES {total}</span></div>
            </div>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Payment</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="flex gap-2">{["cash","mpesa_till","mpesa_stk","card"].map(m=><Button key={m} variant={paymentMethod===m?"default":"outline"} size="sm" onClick={()=>setPaymentMethod(m as any)}>{m}</Button>)}</div>
          {paymentMethod==="cash" && <div><Label>Amount Tendered</Label><Input value={amountPaid} onChange={e=>setAmountPaid(e.target.value)} placeholder={String(total)} /><p className="text-xs">Change: {amountPaid ? (parseFloat(amountPaid||"0")-total).toFixed(2): "0"}</p></div>}
          {(paymentMethod==="mpesa_till"||paymentMethod==="mpesa_stk") && <div><Label>M-Pesa Ref (e.g., QKH8921X90)</Label><Input value={mpesaRef} onChange={e=>setMpesaRef(e.target.value)} placeholder="M-Pesa code" /></div>}
          <Button className="w-full" onClick={onCheckout} disabled={saleMut.isPending}>{saleMut.isPending?"Processing...":"Complete Sale"}</Button>
          {saleMut.isError && <p className="text-sm text-destructive">{(saleMut.error as Error).message}</p>}
          {saleMut.isSuccess && <p className="text-sm text-green-600">Sale successful - inventory decremented & commission logged</p>}
        </CardContent></Card>
      </div>
    </div>
  );
}
