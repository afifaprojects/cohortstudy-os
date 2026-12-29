import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
export function signSession(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return `${id}.${createHmac("sha256", secret).update(id).digest("hex")}`;
}
export async function currentUser() {
  const value = (await cookies()).get("cohort_user")?.value;
  if (!value) return null;
  const [id, signature] = value.split(".");
  if (!id || !signature) return null;
  const expected = createHmac("sha256", process.env.SESSION_SECRET ?? "").update(id).digest("hex");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true } });
}
