import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import "dotenv/config";

import authRoutes from "./routes/auth";
import shopRoutes from "./routes/shops";
import employeeRoutes from "./routes/employees";
import productRoutes from "./routes/products";
import inventoryRoutes from "./routes/inventory";
import salesRoutes from "./routes/sales";
import workSessionRoutes from "./routes/work-sessions";
import payrollRoutes from "./routes/payroll";
import dashboardRoutes from "./routes/dashboard";

const app = new Hono();

app.use("*", logger());
app.use("*", cors({
  origin: "*",
  allowMethods: ["GET","POST","PUT","DELETE","PATCH","OPTIONS"],
  allowHeaders: ["Content-Type","Authorization"],
}));

app.get("/", (c) => c.json({ name: "BizYetu API", version: "1.0.0", status: "ok" }));
app.get("/health", (c) => c.json({ ok: true, timestamp: new Date().toISOString() }));

app.route("/auth", authRoutes);
app.route("/shops", shopRoutes);
app.route("/employees", employeeRoutes);
app.route("/products", productRoutes);
app.route("/inventory", inventoryRoutes);
app.route("/sales", salesRoutes);
app.route("/work-sessions", workSessionRoutes);
app.route("/payroll", payrollRoutes);
app.route("/dashboard", dashboardRoutes);

const port = Number(process.env.API_PORT || 3001);
console.log(`BizYetu API listening on :${port}`);

export default {
  port,
  fetch: app.fetch,
};
