import { db, pool } from "./index";
import { owners, shops, posTerminals, employees, products, shopInventory, sales, saleItems, payments } from "./schema";
import { hashPassword, hashPin } from "../lib/auth";

async function seed() {
  console.log("Seeding BizYetu DB...");
  // Owner
  const pw = await hashPassword("password123");
  const [owner] = await db.insert(owners).values({
    fullName: "Shadrack Kip",
    email: "owner@bizyetu.co.ke",
    phoneNumber: "+254712345678",
    businessName: "BizYetu Demo Enterprises",
    passwordHash: pw,
    isPremium: true,
    subscriptionStatus: "active",
  }).onConflictDoNothing().returning();
  // If owner existed, fetch it
  let ownerId = owner?.ownerId;
  if (!ownerId) {
    const existing = await db.select().from(owners).then(r=>r[0]);
    ownerId = existing.ownerId;
    console.log("Owner exists, using", ownerId);
  } else console.log("Created owner", ownerId);

  // Shops
  const shopData = [
    { shopName: "Moi Avenue Branch", locationCounty: "Nairobi", physicalAddress: "Moi Avenue, Nairobi CBD", phoneNumber: "+254712111111" },
    { shopName: "Kiambu Road Branch", locationCounty: "Kiambu", physicalAddress: "Kiambu Road, Near Ridgeways", phoneNumber: "+254712222222" },
  ];
  const createdShops = [];
  for (const s of shopData) {
    const [shop] = await db.insert(shops).values({ ownerId, ...s }).returning();
    createdShops.push(shop);
    await db.insert(posTerminals).values({ shopId: shop.shopId, ownerId, terminalCode: `POS-${shop.shopName.slice(0,3).toUpperCase()}-01` });
    await db.insert(posTerminals).values({ shopId: shop.shopId, ownerId, terminalCode: `POS-${shop.shopName.slice(0,3).toUpperCase()}-02` });
    console.log("Created shop", shop.shopName);
  }

  // Employees
  const pinHash = await hashPin("1234");
  const empData = [
    { shopId: createdShops[0].shopId, name: "Jane Wafula", phoneNumber: "+254723000001", nationalId: "12345678", employmentType: "full_time" as const, baseSalary: "25000.00", commissionRate: "5.00" },
    { shopId: createdShops[0].shopId, name: "Peter Otieno", phoneNumber: "+254723000002", nationalId: "87654321", employmentType: "commission_only" as const, baseSalary: "0.00", commissionRate: "10.00" },
    { shopId: createdShops[1].shopId, name: "Aisha Mohamed", phoneNumber: "+254723000003", nationalId: "11223344", employmentType: "part_time" as const, baseSalary: "15000.00", commissionRate: "3.00" },
  ];
  const emps = [];
  for (const e of empData) {
    const [emp] = await db.insert(employees).values({ ownerId, pinHash, dateHired: "2024-01-15", ...e }).returning();
    emps.push(emp);
    console.log("Created employee", emp.name);
  }

  // Products
  const prodData = [
    { productName: "Coca Cola 500ml", skuBarcode: "COKE500", category: "Beverages", costPrice: "35.00", sellingPrice: "60.00" },
    { productName: "Bread - Supa Loaf 400g", skuBarcode: "BREAD400", category: "Bakery", costPrice: "55.00", sellingPrice: "75.00" },
    { productName: "Milk - Brookside 500ml", skuBarcode: "MILK500", category: "Dairy", costPrice: "60.00", sellingPrice: "80.00" },
    { productName: "Cooking Oil 2L", skuBarcode: "OIL2L", category: "Groceries", costPrice: "400.00", sellingPrice: "520.00" },
    { productName: "Rice 5kg", skuBarcode: "RICE5", category: "Groceries", costPrice: "600.00", sellingPrice: "750.00" },
  ];
  const prods = [];
  for (const p of prodData) {
    const [prod] = await db.insert(products).values({ ownerId, ...p }).returning();
    prods.push(prod);
  }
  console.log("Created products", prods.length);

  // Inventory per shop
  for (const shop of createdShops) {
    for (const prod of prods) {
      await db.insert(shopInventory).values({
        shopId: shop.shopId,
        productId: prod.productId,
        stockQuantity: (Math.floor(Math.random()*50)+20).toString(),
        reorderLevel: "10.00",
        lastRestockedAt: new Date(),
      });
    }
  }
  console.log("Inventories seeded");

  // Sample sales
  const allPos = await db.select().from(posTerminals);
  if (allPos.length && emps.length) {
    const shop = createdShops[0];
    const pos = allPos.find(p=> p.shopId===shop.shopId)!;
    const emp = emps[0];
    const [sale] = await db.insert(sales).values({
      shopId: shop.shopId,
      posId: pos.posId,
      employeeId: emp.employeeId,
      totalAmount: "140.00",
      discountAmount: "0.00",
      netAmount: "140.00",
    }).returning();
    await db.insert(saleItems).values({
      saleId: sale.saleId,
      productId: prods[0].productId,
      quantity: "1.00",
      unitPrice: prods[0].sellingPrice,
      unitCost: prods[0].costPrice,
      itemSubtotal: "60.00",
      commissionEarned: "3.00",
    });
    await db.insert(saleItems).values({
      saleId: sale.saleId,
      productId: prods[1].productId,
      quantity: "1.00",
      unitPrice: prods[1].sellingPrice,
      unitCost: prods[1].costPrice,
      itemSubtotal: "80.00",
      commissionEarned: "4.00",
    });
    await db.insert(payments).values({
      saleId: sale.saleId,
      paymentMethod: "mpesa_till",
      transactionReference: "QKH8921X90",
      amountPaid: "140.00",
      changeGiven: "0.00",
    });
    console.log("Sample sale created");
  }

  console.log("Seed done!");
  await pool.end();
}

seed().catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
