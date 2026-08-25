import { Hono } from "hono";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { employees } from "../db/schema";
import { ownerAuth } from "../middleware/auth";
import { hashPin } from "../lib/auth";

const app = new Hono();
app.use("/*", ownerAuth);

const createSchema = z.object({
  shopId: z.string().uuid(),
  name: z.string().min(2),
  phoneNumber: z.string().min(7),
  nationalId: z.string().min(5),
  imageUrl: z.string().optional(),
  pin: z.string().min(4).max(6),
  employmentType: z.enum(["full_time", "part_time", "commission_only"]),
  baseSalary: z.string().or(z.number()).optional(),
  commissionRate: z.string().or(z.number()).optional(),
  dateHired: z.string().optional(),
});

app.get("/", async (c) => {
  const ownerId = c.get("ownerId");
  const shopId = c.req.query("shopId");
  let where = and(eq(employees.ownerId, ownerId), eq(employees.isDeleted, false));
  if (shopId) where = and(where, eq(employees.shopId, shopId)) as any;
  const data = await db.select().from(employees).where(where);
  // hide pinHash
  return c.json(data.map(({ pinHash, ...rest }) => rest));
});

app.post("/", async (c) => {
  const ownerId = c.get("ownerId");
  const body = await c.req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { pin, baseSalary, commissionRate, dateHired, ...rest } = parsed.data;
  const pinHash = await hashPin(pin);
  const [emp] = await db.insert(employees).values({
    ownerId,
    pinHash,
    baseSalary: baseSalary != null ? String(baseSalary) : "0.00",
    commissionRate: commissionRate != null ? String(commissionRate) : "0.00",
    dateHired: dateHired ? dateHired : new Date().toISOString().slice(0,10),
    ...rest,
  }).returning();
  const { pinHash: _, ...safe } = emp;
  return c.json(safe, 201);
});

app.get("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const [emp] = await db.select().from(employees).where(and(eq(employees.employeeId, id), eq(employees.ownerId, ownerId))).limit(1);
  if (!emp || emp.isDeleted) return c.json({ error: "Not found" }, 404);
  const { pinHash, ...safe } = emp;
  return c.json(safe);
});

app.put("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  const body = await c.req.json();
  const schema = z.object({
    shopId: z.string().uuid().optional(),
    name: z.string().optional(),
    phoneNumber: z.string().optional(),
    nationalId: z.string().optional(),
    imageUrl: z.string().optional(),
    employmentType: z.enum(["full_time", "part_time", "commission_only"]).optional(),
    baseSalary: z.string().or(z.number()).optional(),
    commissionRate: z.string().or(z.number()).optional(),
    isActive: z.boolean().optional(),
    pin: z.string().min(4).max(6).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { pin, ...rest } = parsed.data;
  const update: any = { ...rest, updatedAt: new Date() };
  if (baseSalary in parsed.data) update.baseSalary = String(parsed.data.baseSalary);
  if (commissionRate in parsed.data) update.commissionRate = String(parsed.data.commissionRate);
  if (pin) update.pinHash = await hashPin(pin);
  const [updated] = await db.update(employees).set(update).where(and(eq(employees.employeeId, id), eq(employees.ownerId, ownerId))).returning();
  if (!updated) return c.json({ error: "Not found" }, 404);
  const { pinHash, ...safe } = updated;
  return c.json(safe);
});

app.delete("/:id", async (c) => {
  const ownerId = c.get("ownerId");
  const id = c.req.param("id");
  await db.update(employees).set({ isDeleted: true, isActive: false }).where(and(eq(employees.employeeId, id), eq(employees.ownerId, ownerId)));
  return c.json({ success: true });
});

export default app;
