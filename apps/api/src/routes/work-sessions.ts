import { Hono } from "hono";
import { z } from "zod";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "../db";
import { workSessions } from "../db/schema";
import { anyAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", anyAuth);

app.post("/clock-in", async (c) => {
  const body = await c.req.json();
  const schema = z.object({
    employeeId: z.string().uuid(),
    shopId: z.string().uuid(),
    posId: z.string().uuid(),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  // check no active session
  const active = await db.select().from(workSessions).where(and(eq(workSessions.employeeId, parsed.data.employeeId), isNull(workSessions.clockOutTime))).limit(1);
  if (active.length) return c.json({ error: "Already clocked in" }, 409);
  const [session] = await db.insert(workSessions).values({
    employeeId: parsed.data.employeeId,
    shopId: parsed.data.shopId,
    posId: parsed.data.posId,
    clockInTime: new Date(),
    notes: parsed.data.notes,
  }).returning();
  return c.json(session, 201);
});

app.post("/clock-out", async (c) => {
  const body = await c.req.json();
  const schema = z.object({ sessionId: z.string().uuid().optional(), employeeId: z.string().uuid().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  let session;
  if (parsed.data.sessionId) {
    [session] = await db.select().from(workSessions).where(eq(workSessions.sessionId, parsed.data.sessionId)).limit(1);
  } else if (parsed.data.employeeId) {
    [session] = await db.select().from(workSessions).where(and(eq(workSessions.employeeId, parsed.data.employeeId), isNull(workSessions.clockOutTime))).limit(1);
  } else return c.json({ error: "sessionId or employeeId required" }, 400);
  if (!session) return c.json({ error: "Active session not found" }, 404);
  if (session.clockOutTime) return c.json({ error: "Already clocked out" }, 400);
  const clockOut = new Date();
  const hours = (clockOut.getTime() - new Date(session.clockInTime).getTime()) / (1000*60*60);
  const [updated] = await db.update(workSessions).set({ clockOutTime: clockOut, totalHours: hours.toFixed(2) }).where(eq(workSessions.sessionId, session.sessionId)).returning();
  return c.json(updated);
});

app.get("/", async (c) => {
  const employeeId = c.req.query("employeeId");
  const shopId = c.req.query("shopId");
  let rows;
  if (employeeId) rows = await db.select().from(workSessions).where(eq(workSessions.employeeId, employeeId));
  else if (shopId) rows = await db.select().from(workSessions).where(eq(workSessions.shopId, shopId));
  else rows = await db.select().from(workSessions);
  rows.sort((a,b)=> new Date(b.clockInTime).getTime() - new Date(a.clockInTime).getTime());
  return c.json(rows);
});

export default app;
