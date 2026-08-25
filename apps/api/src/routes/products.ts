import { Hono } from "hono";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { products } from "../db/schema";
import { ownerAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", ownerAuth);

const schema = z.object({
  productName: z.string().min(2),
  skuBarcode: z.string().optional(),
  category: z.string().optional(),
  unitOfMeasure: z.string().optional(),
  costPrice: z.string().or(z.number()),
  sellingPrice: z.string().or(z.number()),
});

app.get("/", async (c) => {
  const ownerId = c.get("ownerId");
  const data = await db.select().from(products).where(and(eq(products.ownerId, ownerId), eq(products.isDeleted, false)));
  return c.json(data);
});

app.post("/", async (c) => {
  const ownerId = c.get("ownerId");
  const body = await c.req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const [p] = await db.insert(products).values({
    ownerId,
    productName: parsed.data.productName,
    skuBarcode: parsed.data.skuBarcode,
    category: parsed.data.category,
    unitOfMeasure: parsed.data.unitOfMeasure || "pcs",
    costPrice: String(parsed.data.costPrice),
    sellingPrice: String(parsed.data.sellingPrice),
  }).returning();
  return c.json(p, 201);
});

app.get("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const [p] = await db.select().from(products).where(and(eq(products.productId, id), eq(products.ownerId, ownerId))).limit(1);
  if (!p || p.isDeleted) return c.json({ error: "Not found" }, 404);
  return c.json(p);
});

app.put("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const body = await c.req.json();
  const updSchema = schema.partial();
  const parsed = updSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const update: any = { ...parsed.data, updatedAt: new Date() };
  if (parsed.data.costPrice) update.costPrice = String(parsed.data.costPrice);
  if (parsed.data.sellingPrice) update.sellingPrice = String(parsed.data.sellingPrice);
  const [updated] = await db.update(products).set(update).where(and(eq(products.productId, id), eq(products.ownerId, ownerId))).returning();
  if (!updated) return c.json({ error: "Not found" }, 404);
  return c.json(updated);
});

app.delete("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  await db.update(products).set({ isDeleted: true }).where(and(eq(products.productId, id), eq(products.ownerId, ownerId)));
  return c.json({ success: true });
});

export default app;
