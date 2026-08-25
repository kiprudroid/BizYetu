import { Hono } from "hono";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { owners, employees } from "../db/schema";
import { hashPassword, verifyPassword, verifyPin, signOwnerToken, signEmployeeToken, verifyToken } from "../lib/auth";

const app = new Hono();

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phoneNumber: z.string().min(7),
  businessName: z.string().min(2),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

app.post("/register", async (c) => {
  const body = await c.req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { fullName, email, phoneNumber, businessName, password } = parsed.data;
  const existing = await db.select().from(owners).where(eq(owners.email, email)).limit(1);
  if (existing.length) return c.json({ error: "Email already registered" }, 409);
  const passwordHash = await hashPassword(password);
  const [owner] = await db.insert(owners).values({
    fullName,
    email,
    phoneNumber,
    businessName,
    passwordHash,
    subscriptionStatus: "trial",
  }).returning();
  const token = signOwnerToken({ ownerId: owner.ownerId, email: owner.email });
  return c.json({ token, owner: { ownerId: owner.ownerId, fullName: owner.fullName, email: owner.email, businessName: owner.businessName } }, 201);
});

app.post("/login", async (c) => {
  const body = await c.req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { email, password } = parsed.data;
  const [owner] = await db.select().from(owners).where(eq(owners.email, email)).limit(1);
  if (!owner) return c.json({ error: "Invalid credentials" }, 401);
  const ok = await verifyPassword(password, owner.passwordHash);
  if (!ok) return c.json({ error: "Invalid credentials" }, 401);
  const token = signOwnerToken({ ownerId: owner.ownerId, email: owner.email });
  return c.json({ token, owner: { ownerId: owner.ownerId, fullName: owner.fullName, email: owner.email, businessName: owner.businessName, isPremium: owner.isPremium } });
});

app.post("/employee-login", async (c) => {
  const body = await c.req.json();
  const schema = z.object({ phoneNumber: z.string().optional(), nationalId: z.string().optional(), pin: z.string().min(4).max(6) });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  // allow login by phone or nationalId + pin
  const { pin, phoneNumber, nationalId } = parsed.data;
  let emp;
  if (phoneNumber) {
    [emp] = await db.select().from(employees).where(eq(employees.phoneNumber, phoneNumber)).limit(1);
  } else if (nationalId) {
    [emp] = await db.select().from(employees).where(eq(employees.nationalId, nationalId)).limit(1);
  } else return c.json({ error: "phoneNumber or nationalId required" }, 400);
  if (!emp || emp.isDeleted || !emp.isActive) return c.json({ error: "Employee not found or inactive" }, 404);
  const ok = await verifyPin(pin, emp.pinHash);
  if (!ok) return c.json({ error: "Invalid PIN" }, 401);
  const token = signEmployeeToken({ employeeId: emp.employeeId, ownerId: emp.ownerId, shopId: emp.shopId });
  return c.json({ token, employee: { employeeId: emp.employeeId, name: emp.name, shopId: emp.shopId, ownerId: emp.ownerId } });
});

app.get("/me", async (c) => {
  const header = c.req.header("authorization");
  if (!header?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = header.slice(7);
  try {
    const payload = verifyToken(token);
    if (payload.employeeId) {
      const [emp] = await db.select().from(employees).where(eq(employees.employeeId, payload.employeeId)).limit(1);
      return c.json({ role: "employee", employee: emp, payload });
    } else {
      const [owner] = await db.select().from(owners).where(eq(owners.ownerId, payload.ownerId)).limit(1);
      return c.json({ role: "owner", owner, payload });
    }
  } catch {
    return c.json({ error: "Invalid token" }, 401);
  }
});

export default app;
