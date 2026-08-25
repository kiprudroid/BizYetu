import { Hono } from "hono";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { shops, posTerminals } from "../db/schema";
import { ownerAuth } from "../middleware/auth";

const app = new Hono();

app.use("/*", ownerAuth);

app.get("/", async (c) => {
  const ownerId = c.get("ownerId");
  const data = await db.select().from(shops).where(and(eq(shops.ownerId, ownerId), eq(shops.isDeleted, false)));
  return c.json(data);
});

app.post("/", async (c) => {
  const ownerId = c.get("ownerId");
  const body = await c.req.json();
  const schema = z.object({
    shopName: z.string().min(2),
    locationCounty: z.string().min(2),
    physicalAddress: z.string().optional(),
    phoneNumber: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const [shop] = await db.insert(shops).values({ ownerId, ...parsed.data }).returning();
  // auto-create default POS terminal
  await db.insert(posTerminals).values({
    shopId: shop.shopId,
    ownerId,
    terminalCode: `POS-${shop.shopName.slice(0,3).toUpperCase()}-01`,
  });
  return c.json(shop, 201);
});

app.get("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const [shop] = await db.select().from(shops).where(and(eq(shops.shopId, id), eq(shops.ownerId, ownerId))).limit(1);
  if (!shop || shop.isDeleted) return c.json({ error: "Not found" }, 404);
  const terminals = await db.select().from(posTerminals).where(eq(posTerminals.shopId, id));
  return c.json({ ...shop, terminals });
});

app.put("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const body = await c.req.json();
  const schema = z.object({
    shopName: z.string().min(2).optional(),
    locationCounty: z.string().min(2).optional(),
    physicalAddress: z.string().optional(),
    phoneNumber: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const [shop] = await db.select().from(shops).where(and(eq(shops.shopId, id), eq(shops.ownerId, ownerId))).limit(1);
  if (!shop) return c.json({ error: "Not found" }, 404);
  const [updated] = await db.update(shops).set({ ...parsed.data, updatedAt: new Date() }).where(eq(shops.shopId, id)).returning();
  return c.json(updated);
});

app.delete("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const [shop] = await db.select().from(shops).where(and(eq(shops.shopId, id), eq(shops.ownerId, ownerId))).limit(1);
  if (!shop) return c.json({ error: "Not found" }, 404);
  await db.update(shops).set({ isDeleted: true }).where(eq(shops.shopId, id));
  return c.json({ success: true });
});

// POS terminals
app.get("/:shopId/terminals", async (c) => {
  const shopId = c.req.param("shopId");
  const data = await db.select().from(posTerminals).where(and(eq(posTerminals.shopId, shopId), eq(posTerminals.isDeleted, false)));
  return c.json(data);
});
app.post("/:shopId/terminals", async (c) => {
  const ownerId = c.get("ownerId");
  const shopId = c.req.param("shopId");
  const body = await c.req.json();
  const schema = z.object({ terminalCode: z.string().min(2), hardwareIdentifier: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const [term] = await db.insert(posTerminals).values({ shopId, ownerId, ...parsed.data }).returning();
  return c.json(term, 201);
});

export default app;
