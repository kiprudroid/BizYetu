import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  date,
  decimal,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const superAdminRoleEnum = pgEnum("super_admin_role", ["super_admin", "support"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["trial", "active", "suspended", "cancelled"]);
export const employmentTypeEnum = pgEnum("employment_type", ["full_time", "part_time", "commission_only"]);
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "mpesa_stk", "mpesa_till", "card"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "completed", "failed"]);
export const payrollStatusEnum = pgEnum("payroll_status", ["pending", "paid"]);

// super_admins
export const superAdmins = pgTable("super_admins", {
  adminId: uuid("admin_id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 150 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: superAdminRoleEnum("role").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// owners
export const owners = pgTable("owners", {
  ownerId: uuid("owner_id").primaryKey().defaultRandom(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  businessName: varchar("business_name", { length: 200 }).notNull(),
  isPremium: boolean("is_premium").notNull().default(false),
  subscriptionStatus: subscriptionStatusEnum("subscription_status").notNull().default("trial"),
  trialEndsAt: timestamp("trial_ends_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// shops
export const shops = pgTable("shops", {
  shopId: uuid("shop_id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => owners.ownerId, { onDelete: "cascade" }),
  shopName: varchar("shop_name", { length: 150 }).notNull(),
  locationCounty: varchar("location_county", { length: 100 }).notNull(),
  physicalAddress: text("physical_address"),
  phoneNumber: varchar("phone_number", { length: 20 }),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// pos_terminals
export const posTerminals = pgTable("pos_terminals", {
  posId: uuid("pos_id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.shopId, { onDelete: "cascade" }),
  ownerId: uuid("owner_id").notNull().references(() => owners.ownerId, { onDelete: "cascade" }),
  terminalCode: varchar("terminal_code", { length: 50 }).notNull(),
  hardwareIdentifier: varchar("hardware_identifier", { length: 255 }),
  isActive: boolean("is_active").notNull().default(true),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// employees
export const employees = pgTable("employees", {
  employeeId: uuid("employee_id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => owners.ownerId, { onDelete: "cascade" }),
  shopId: uuid("shop_id").notNull().references(() => shops.shopId, { onDelete: "cascade" }),
  name: varchar("name", { length: 150 }).notNull(),
  phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
  nationalId: varchar("national_id", { length: 50 }).notNull(),
  imageUrl: varchar("image_url", { length: 500 }),
  pinHash: varchar("pin_hash", { length: 255 }).notNull(),
  employmentType: employmentTypeEnum("employment_type").notNull(),
  baseSalary: decimal("base_salary", { precision: 12, scale: 2 }).notNull().default("0.00"),
  commissionRate: decimal("commission_rate", { precision: 5, scale: 2 }).notNull().default("0.00"),
  isActive: boolean("is_active").notNull().default(true),
  isDeleted: boolean("is_deleted").notNull().default(false),
  dateHired: date("date_hired").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// products (master catalog)
export const products = pgTable("products", {
  productId: uuid("product_id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => owners.ownerId, { onDelete: "cascade" }),
  productName: varchar("product_name", { length: 200 }).notNull(),
  skuBarcode: varchar("sku_barcode", { length: 100 }),
  category: varchar("category", { length: 100 }),
  unitOfMeasure: varchar("unit_of_measure", { length: 50 }).notNull().default("pcs"),
  costPrice: decimal("cost_price", { precision: 12, scale: 2 }).notNull(),
  sellingPrice: decimal("selling_price", { precision: 12, scale: 2 }).notNull(),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// shop_inventory
export const shopInventory = pgTable("shop_inventory", {
  inventoryId: uuid("inventory_id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.shopId, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.productId, { onDelete: "cascade" }),
  stockQuantity: decimal("stock_quantity", { precision: 10, scale: 2 }).notNull().default("0.00"),
  reorderLevel: decimal("reorder_level", { precision: 10, scale: 2 }).notNull().default("5.00"),
  lastRestockedAt: timestamp("last_restocked_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// work_sessions
export const workSessions = pgTable("work_sessions", {
  sessionId: uuid("session_id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").notNull().references(() => employees.employeeId, { onDelete: "cascade" }),
  shopId: uuid("shop_id").notNull().references(() => shops.shopId, { onDelete: "cascade" }),
  posId: uuid("pos_id").notNull().references(() => posTerminals.posId, { onDelete: "cascade" }),
  clockInTime: timestamp("clock_in_time").notNull(),
  clockOutTime: timestamp("clock_out_time"),
  totalHours: decimal("total_hours", { precision: 6, scale: 2 }),
  notes: text("notes"),
});

// payroll_runs
export const payrollRuns = pgTable("payroll_runs", {
  payrollId: uuid("payroll_id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => owners.ownerId, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").notNull().references(() => employees.employeeId, { onDelete: "cascade" }),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  basePay: decimal("base_pay", { precision: 12, scale: 2 }).notNull().default("0.00"),
  commissionEarned: decimal("commission_earned", { precision: 12, scale: 2 }).notNull().default("0.00"),
  deductions: decimal("deductions", { precision: 12, scale: 2 }).notNull().default("0.00"),
  netPay: decimal("net_pay", { precision: 12, scale: 2 }).notNull(),
  paymentStatus: payrollStatusEnum("payment_status").notNull().default("pending"),
  paidAt: timestamp("paid_at"),
  paymentReference: varchar("payment_reference", { length: 100 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// sales
export const sales = pgTable("sales", {
  saleId: uuid("sale_id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.shopId, { onDelete: "cascade" }),
  posId: uuid("pos_id").notNull().references(() => posTerminals.posId, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").notNull().references(() => employees.employeeId, { onDelete: "cascade" }),
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).notNull(),
  discountAmount: decimal("discount_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  netAmount: decimal("net_amount", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// sale_items
export const saleItems = pgTable("sale_items", {
  saleItemId: uuid("sale_item_id").primaryKey().defaultRandom(),
  saleId: uuid("sale_id").notNull().references(() => sales.saleId, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.productId, { onDelete: "cascade" }),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  unitCost: decimal("unit_cost", { precision: 12, scale: 2 }).notNull(),
  itemSubtotal: decimal("item_subtotal", { precision: 12, scale: 2 }).notNull(),
  commissionEarned: decimal("commission_earned", { precision: 12, scale: 2 }).notNull().default("0.00"),
});

// payments
export const payments = pgTable("payments", {
  paymentId: uuid("payment_id").primaryKey().defaultRandom(),
  saleId: uuid("sale_id").notNull().references(() => sales.saleId, { onDelete: "cascade" }),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  transactionReference: varchar("transaction_reference", { length: 100 }),
  amountPaid: decimal("amount_paid", { precision: 12, scale: 2 }).notNull(),
  changeGiven: decimal("change_given", { precision: 12, scale: 2 }).notNull().default("0.00"),
  paymentStatus: paymentStatusEnum("payment_status").notNull().default("completed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Relations
export const ownersRelations = relations(owners, ({ many }) => ({
  shops: many(shops),
  employees: many(employees),
  products: many(products),
}));

export const shopsRelations = relations(shops, ({ one, many }) => ({
  owner: one(owners, { fields: [shops.ownerId], references: [owners.ownerId] }),
  posTerminals: many(posTerminals),
  employees: many(employees),
  inventories: many(shopInventory),
  sales: many(sales),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  owner: one(owners, { fields: [employees.ownerId], references: [owners.ownerId] }),
  shop: one(shops, { fields: [employees.shopId], references: [shops.shopId] }),
  workSessions: many(workSessions),
  sales: many(sales),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  owner: one(owners, { fields: [products.ownerId], references: [owners.ownerId] }),
  inventories: many(shopInventory),
}));

export const salesRelations = relations(sales, ({ one, many }) => ({
  shop: one(shops, { fields: [sales.shopId], references: [shops.shopId] }),
  pos: one(posTerminals, { fields: [sales.posId], references: [posTerminals.posId] }),
  employee: one(employees, { fields: [sales.employeeId], references: [employees.employeeId] }),
  items: many(saleItems),
  payments: many(payments),
}));

export type Owner = typeof owners.$inferSelect;
export type Shop = typeof shops.$inferSelect;
export type Employee = typeof employees.$inferSelect;
export type Product = typeof products.$inferSelect;
