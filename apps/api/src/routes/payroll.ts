import { Hono } from "hono";
import { z } from "zod";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db } from "../db";
import { payrollRuns, employees, saleItems, sales } from "../db/schema";
import { ownerAuth } from "../middleware/auth";

const app = new Hono();
app.use("/*", ownerAuth);

// Generate payroll for period
app.post("/generate", async (c) => {
  const ownerId = c.get("ownerId");
  const body = await c.req.json();
  const schema = z.object({
    periodStart: z.string(), // YYYY-MM-DD
    periodEnd: z.string(),
    deductions: z.record(z.string(), z.number()).optional(), // employeeId -> deduction
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { periodStart, periodEnd, deductions = {} } = parsed.data;
  const emps = await db.select().from(employees).where(and(eq(employees.ownerId, ownerId), eq(employees.isDeleted, false)));
  const results = [];
  for (const emp of emps) {
    // find sales for employee in period
    const empSales = await db.select().from(sales).where(and(eq(sales.employeeId, emp.employeeId), gte(sales.createdAt, new Date(periodStart)), lte(sales.createdAt, new Date(periodEnd))));
    let commissionEarned = 0;
    for (const s of empSales) {
      const items = await db.select().from(saleItems).where(eq(saleItems.saleId, s.saleId));
      commissionEarned += items.reduce((a, it) => a + parseFloat(it.commissionEarned || "0"), 0);
    }
    const basePay = parseFloat(emp.baseSalary || "0");
    const ded = deductions[emp.employeeId] || 0;
    const netPay = basePay + commissionEarned - ded;
    const [run] = await db.insert(payrollRuns).values({
      ownerId, employeeId: emp.employeeId,
      periodStart, periodEnd,
      basePay: String(basePay),
      commissionEarned: String(commissionEarned),
      deductions: String(ded),
      netPay: String(netPay),
      paymentStatus: "pending",
    }).returning();
    results.push(run);
  }
  return c.json(results, 201);
});

app.get("/", async (c) => {
  const ownerId = c.get("ownerId");
  const rows = await db.select().from(payrollRuns).where(eq(payrollRuns.ownerId, ownerId));
  rows.sort((a,b)=> new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return c.json(rows);
});

app.post("/:payrollId/pay", async (c) => {
  const ownerId = c.get("ownerId");
  const payrollId = c.req.param("payrollId");
  const body = await c.req.json().catch(()=>({}));
  const ref = body.paymentReference || `MPESA-${Date.now()}`;
  const [run] = await db.select().from(payrollRuns).where(and(eq(payrollRuns.payrollId, payrollId), eq(payrollRuns.ownerId, ownerId))).limit(1);
  if (!run) return c.json({ error: "Not found" }, 404);
  const [updated] = await db.update(payrollRuns).set({ paymentStatus: "paid", paidAt: new Date(), paymentReference: ref }).where(eq(payrollRuns.payrollId, payrollId)).returning();
  return c.json(updated);
});

export default app;
