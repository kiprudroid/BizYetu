import { Hono } from "hono";
import { z } from "zod";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../db";
import { sales, saleItems, payments, shopInventory, products, employees, posTerminals, shops } from "../db/schema";
import { anyAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", anyAuth);

// Create sale (POS checkout) - atomic
const saleSchema = z.object({
  shopId: z.string().uuid(),
  posId: z.string().uuid(),
  employeeId: z.string().uuid(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().positive(),
  })).min(1),
  discountAmount: z.number().nonnegative().optional().default(0),
  payments: z.array(z.object({
    paymentMethod: z.enum(["cash", "mpesa_stk", "mpesa_till", "card"]),
    amountPaid: z.number().positive(),
    transactionReference: z.string().optional(),
    changeGiven: z.number().nonnegative().optional().default(0),
  })).min(1),
});

app.post("/", async (c) => {
  const body = await c.req.json();
  const parsed = saleSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { shopId, posId, employeeId, items, discountAmount = 0, payments: payLines } = parsed.data;

  // Validate employee shop/pos ownership? simple check
  const ownerId = c.get("ownerId");
  const isEmployee = c.get("isEmployee");
  // If employee token, enforce shopId matches token shopId? allow but check ownership
  // For now verify inventory & compute totals
  let totalAmount = 0;
  const lineDetails: any[] = [];
  // Fetch employee commission
  const [emp] = await db.select().from(employees).where(eq(employees.employeeId, employeeId)).limit(1);
  if (!emp) return c.json({ error: "Employee not found" }, 404);
  const commissionRate = parseFloat(emp.commissionRate || "0");

  for (const it of items) {
    const [prod] = await db.select().from(products).where(eq(products.productId, it.productId)).limit(1);
    if (!prod || prod.isDeleted) return c.json({ error: `Product ${it.productId} not found` }, 404);
    const unitPrice = parseFloat(prod.sellingPrice);
    const unitCost = parseFloat(prod.costPrice);
    const subtotal = unitPrice * it.quantity;
    totalAmount += subtotal;
    // check inventory
    const [inv] = await db.select().from(shopInventory).where(and(eq(shopInventory.shopId, shopId), eq(shopInventory.productId, it.productId))).limit(1);
    if (!inv) return c.json({ error: `No inventory for ${prod.productName} in shop` }, 400);
    if (parseFloat(inv.stockQuantity) < it.quantity) return c.json({ error: `Insufficient stock for ${prod.productName}: have ${inv.stockQuantity}` }, 400);
    const commissionEarned = subtotal * (commissionRate / 100);
    lineDetails.push({ productId: it.productId, quantity: it.quantity, unitPrice, unitCost, itemSubtotal: subtotal, commissionEarned });
  }

  const netAmount = totalAmount - (discountAmount || 0);
  const totalPaid = payLines.reduce((a, p) => a + p.amountPaid, 0);
  // allow slightly overpayment due to change, but at least netAmount
  if (totalPaid < netAmount - 0.01) return c.json({ error: `Insufficient payment: paid ${totalPaid}, required ${netAmount}` }, 400);

  // Transaction
  const result = await db.transaction(async (tx) => {
    const [sale] = await tx.insert(sales).values({
      shopId, posId, employeeId,
      totalAmount: String(totalAmount),
      discountAmount: String(discountAmount || 0),
      netAmount: String(netAmount),
    }).returning();

    for (const ld of lineDetails) {
      await tx.insert(saleItems).values({
        saleId: sale.saleId,
        productId: ld.productId,
        quantity: String(ld.quantity),
        unitPrice: String(ld.unitPrice),
        unitCost: String(ld.unitCost),
        itemSubtotal: String(ld.itemSubtotal),
        commissionEarned: String(ld.commissionEarned),
      });
      // decrement inventory atomic
      await tx.update(shopInventory).set({
        stockQuantity: sql`${shopInventory.stockQuantity} - ${ld.quantity}`,
        updatedAt: new Date(),
      }).where(and(eq(shopInventory.shopId, shopId), eq(shopInventory.productId, ld.productId)));
    }

    for (const p of payLines) {
      await tx.insert(payments).values({
        saleId: sale.saleId,
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        amountPaid: String(p.amountPaid),
        changeGiven: String(p.changeGiven || 0),
        paymentStatus: "completed",
      });
    }
    return sale;
  });

  return c.json(result, 201);
});

app.get("/", async (c) => {
  const ownerId = c.get("ownerId");
  const shopId = c.req.query("shopId");
  const from = c.req.query("from");
  const to = c.req.query("to");
  // owner isolation: fetch shops of owner, filter sales
  let shopIds: string[] = [];
  if (shopId) shopIds = [shopId];
  else {
    const ownerShops = await db.select().from(shops).where(eq(shops.ownerId, ownerId));
    shopIds = ownerShops.map(s => s.shopId);
  }
  if (shopIds.length === 0) return c.json([]);
  // fetch sales
  let allSales: any[] = [];
  for (const sid of shopIds) {
    const rows = await db.select().from(sales).where(eq(sales.shopId, sid));
    allSales.push(...rows);
  }
  // filter by date if provided
  if (from || to) {
    allSales = allSales.filter(s => {
      const t = new Date(s.createdAt).getTime();
      if (from && t < new Date(from).getTime()) return false;
      if (to && t > new Date(to).getTime()) return false;
      return true;
    });
  }
  // sort newest first
  allSales.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return c.json(allSales);
});

app.get("/:saleId", async (c) => {
  const saleId = c.req.param("saleId");
  const [sale] = await db.select().from(sales).where(eq(sales.saleId, saleId)).limit(1);
  if (!sale) return c.json({ error: "Not found" }, 404);
  const items = await db.select().from(saleItems).where(eq(saleItems.saleId, saleId));
  const pays = await db.select().from(payments).where(eq(payments.saleId, saleId));
  // enrich items with product
  const enriched = await Promise.all(items.map(async (it) => {
    const [prod] = await db.select().from(products).where(eq(products.productId, it.productId)).limit(1);
    return { ...it, product: prod };
  }));
  return c.json({ ...sale, items: enriched, payments: pays });
});

export default app;
