"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Store, Users, Package, Boxes, ShoppingCart, Receipt, Wallet, LogOut } from "lucide-react";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/products", label: "Products", icon: Package },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/pos", label: "POS Terminal", icon: ShoppingCart },
  { href: "/sales", label: "Sales", icon: Receipt },
  { href: "/payroll", label: "Payroll", icon: Wallet },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <aside className="flex w-64 flex-col border-r bg-card">
      <div className="p-6 border-b">
        <h1 className="text-xl font-bold text-primary">BizYetu</h1>
        <p className="text-xs text-muted-foreground">Multi-Shop Manager</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {nav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link key={item.href} href={item.href} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors", active ? "bg-primary text-primary-foreground" : "hover:bg-accent hover:text-accent-foreground")}>
              <item.icon className="h-4 w-4" /> {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t">
        <Button variant="ghost" className="w-full justify-start" onClick={() => { localStorage.removeItem("bizyetu_token"); router.push("/login"); }}>
          <LogOut className="h-4 w-4" /> Logout
        </Button>
      </div>
    </aside>
  );
}
