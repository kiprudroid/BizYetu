import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { shops, employees, products, shopInventory, sales, saleItems } from "../db/schema";
import { ownerAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", ownerAuth);

app.get("/metrics", async (c) => {
  const ownerId = c.get("ownerId");
  const ownerShops = await db.select().from(shops).where(eq(shops.ownerId, ownerId));
  const shopIds = ownerShops.map(s=>s.shopId);
  const allEmployees = await db.select().from(employees).where(eq(employees.ownerId, ownerId));
  const allProducts = await db.select().from(products).where(eq(products.ownerId, ownerId));
  // sales aggregated
  let totalSales = 0, totalTransactions = 0, totalCommission = 0;
  const salesRows: any[] = [];
  for (const sid of shopIds) {
    const rows = await db.select().from(sales).where(eq(sales.shopId, sid));
    salesRows.push(...rows);
  }
  totalTransactions = salesRows.length;
  totalSales = salesRows.reduce((a,s)=> a + parseFloat(s.netAmount||"0"), 0);
  // commission from sale_items
  for (const s of salesRows) {
    const items = await db.select().from(saleItems).where(eq(saleItems.saleId, s.saleId));
    totalCommission += items.reduce((a,it)=> a + parseFloat(it.commissionEarned||"0"),0);
  }
  // low stock
  let lowStockCount = 0;
  for (const sid of shopIds) {
    const invs = await db.select().from(shopInventory).where(eq(shopInventory.shopId, sid));
    lowStockCount += invs.filter(inv => parseFloat(inv.stockQuantity) <= parseFloat(inv.reorderLevel)).length;
  }
  // recent 5 sales
  salesRows.sort((a,b)=> new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const recent = salesRows.slice(0,5);
  return c.json({
    shops: ownerShops.length,
    employees: allEmployees.filter(e=> !e.isDeleted).length,
    products: allProducts.filter(p=> !p.isDeleted).length,
    totalSales, totalTransactions, totalCommission, lowStockCount,
    recentSales: recent,
  });
});

export default app;
