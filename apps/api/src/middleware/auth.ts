import type { Context, Next } from "hono";
import { verifyToken } from "../lib/auth";

export type OwnerPayload = { ownerId: string; email: string; role?: string };
export type EmployeePayload = { employeeId: string; ownerId: string; shopId: string; role: string };

export async function ownerAuth(c: Context, next: Next) {
  const header = c.req.header("authorization");
  if (!header?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = header.slice(7);
  try {
    const payload = verifyToken(token) as OwnerPayload;
    if (!payload.ownerId) return c.json({ error: "Invalid token" }, 401);
    if (payload.role === "employee") return c.json({ error: "Employee token not allowed" }, 403);
    c.set("ownerId", payload.ownerId);
    c.set("user", payload);
    await next();
  } catch {
    return c.json({ error: "Invalid token" }, 401);
  }
}

export async function employeeOrOwnerAuth(c: Context, next: Next) {
  const header = c.req.header("authorization");
  if (!header?.startsWith("Bearer ")) return c.json({ error: "Unauthorized" }, 401);
  const token = header.slice(7);
  try {
    const payload = verifyToken(token) as any;
    if (payload.employeeId) {
      c.set("employeeId", payload.employeeId);
      c.set("ownerId", payload.ownerId);
      c.set("shopId", payload.shopId);
      c.set("isEmployee", true);
    } else if (payload.ownerId) {
      c.set("ownerId", payload.ownerId);
      c.set("isEmployee", false);
    } else return c.json({ error: "Invalid token" }, 401);
    c.set("user", payload);
    await next();
  } catch {
    return c.json({ error: "Invalid token" }, 401);
  }
}

export async function anyAuth(c: Context, next: Next) {
  // allows either owner or employee
  return employeeOrOwnerAuth(c, next);
}
