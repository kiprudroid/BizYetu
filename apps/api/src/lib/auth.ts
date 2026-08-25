import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const SALT_ROUNDS = 12;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, SALT_ROUNDS);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}
export async function hashPin(pin: string) {
  return bcrypt.hash(pin, SALT_ROUNDS);
}
export async function verifyPin(pin: string, hash: string) {
  return bcrypt.compare(pin, hash);
}

export function signOwnerToken(payload: { ownerId: string; email: string }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}
export function signEmployeeToken(payload: { employeeId: string; ownerId: string; shopId: string }) {
  return jwt.sign({ ...payload, role: "employee" }, JWT_SECRET, { expiresIn: "7d" });
}
export function verifyToken(token: string): any {
  return jwt.verify(token, JWT_SECRET);
}
