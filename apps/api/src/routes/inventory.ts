import { Hono } from "hono";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { shopInventory, shops, products } from "../db/schema";
import { ownerAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", ownerAuth);

// GET inventory for a shop: /inventory?shopId=...
app.get("/", async (c) => {
  const shopId = c.req.query("shopId");
  if (!shopId) return c.json({ error: "shopId required" }, 400);
  // verify shop belongs to owner
  const ownerId = c.get("ownerId");
  const [shop] = await db.select().from(shops).where(and(eq(shops.shopId, shopId), eq(shops.ownerId, ownerId))).limit(1);
  if (!shop) return c.json({ error: "Shop not found" }, 404);
  const data = await db.select().from(shopInventory).where(eq(shopInventory.shopId, shopId));
  // join product names
  const enriched = await Promise.all(data.map(async (inv) => {
    const [prod] = await db.select().from(products).where(eq(products.productId, inv.productId)).limit(1);
    return { ...inv, product: prod };
  }));
  return c.json(enriched);
});

app.post("/", async (c) => {
  const ownerId = c.get("ownerId");
  const body = await c.req.json();
  const schema = z.object({
    shopId: z.string().uuid(),
    productId: z.string().uuid(),
    stockQuantity: z.string().or(z.number()),
    reorderLevel: z.string().or(z.number()).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { shopId, productId, stockQuantity, reorderLevel } = parsed.data;
  const [shop] = await db.select().from(shops).where(and(eq(shops.shopId, shopId), eq(shops.ownerId, ownerId))).limit(1);
  if (!shop) return c.json({ error: "Shop not found" }, 404);
  const [product] = await db.select().from(products).where(and(eq(products.productId, productId), eq(products.ownerId, ownerId))).limit(1);
  if (!product) return c.json({ error: "Product not found" }, 404);
  // upsert: check existing
  const existing = await db.select().from(shopInventory).where(and(eq(shopInventory.shopId, shopId), eq(shopInventory.productId, productId))).limit(1);
  if (existing.length) {
    const [updated] = await db.update(shopInventory).set({
      stockQuantity: String(stockQuantity),
      reorderLevel: reorderLevel != null ? String(reorderLevel) : existing[0].reorderLevel,
      lastRestockedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(shopInventory.inventoryId, existing[0].inventoryId)).returning();
    return c.json(updated);
  }
  const [inv] = await db.insert(shopInventory).values({
    shopId, productId,
    stockQuantity: String(stockQuantity),
    reorderLevel: reorderLevel != null ? String(reorderLevel) : "5.00",
    lastRestockedAt: new Date(),
  }).returning();
  return c.json(inv, 201);
});

app.put("/:inventoryId", async (c) => {
  const id = c.req.param("inventoryId");
  const body = await c.req.json();
  const schema = z.object({
    stockQuantity: z.string().or(z.number()).optional(),
    reorderLevel: z.string().or(z.number()).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const update: any = { updatedAt: new Date() };
  if (parsed.data.stockQuantity != null) { update.stockQuantity = String(parsed.data.stockQuantity); update.lastRestockedAt = new Date(); }
  if (parsed.data.reorderLevel != null) update.reorderLevel = String(parsed.data.reorderLevel);
  const [updated] = await db.update(shopInventory).set(update).where(eq(shopInventory.inventoryId, id)).returning();
  if (!updated) return c.json({ error: "Not found" }, 404);
  return c.json(updated);
});

// low stock alerts
app.get("/alerts/low-stock", async (c) => {
  const ownerId = c.get("ownerId");
  const shopsData = await db.select().from(shops).where(and(eq(shops.ownerId, ownerId), eq(shops.isDeleted, false)));
  const alerts = [];
  for (const s of shopsData) {
    const invs = await db.select().from(shopInventory).where(eq(shopInventory.shopId, s.shopId));
    for (const inv of invs) {
      if (parseFloat(inv.stockQuantity) <= parseFloat(inv.reorderLevel)) {
        const [prod] = await db.select().from(products).where(eq(products.productId, inv.productId)).limit(1);
        alerts.push({ shop: s, inventory: inv, product: prod });
      }
    }
  }
  return c.json(alerts);
});

export default app;
