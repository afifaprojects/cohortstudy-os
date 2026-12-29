import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signSession } from "@/lib/auth";
const schema = z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().optional(), role: z.enum(["STUDENT", "MENTOR"]).optional(), demo: z.boolean().optional() });
export async function POST(req: Request) {
  try {
    const data = schema.parse(await req.json());
    let user = data.demo ? await prisma.user.findUnique({ where: { email: data.role === "MENTOR" ? "mentor@cohortstudy.demo" : "student@cohortstudy.demo" } }) : await prisma.user.findUnique({ where: { email: data.email } });
    if (data.demo) {
      if (!user) return NextResponse.json({ error: "Demo accounts are not seeded yet. Run npm run db:seed." }, { status: 503 });
    } else if (!user) {
      user = await prisma.user.create({ data: { name: data.name?.trim() || data.email.split("@")[0], email: data.email.toLowerCase(), passwordHash: await bcrypt.hash(data.password, 12), role: "STUDENT" } });
    } else if (!(await bcrypt.compare(data.password, user.passwordHash))) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    (await cookies()).set("cohort_user", signSession(user.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14 });
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (e) { return NextResponse.json({ error: e instanceof z.ZodError ? e.issues[0]?.message : "Could not sign in." }, { status: 400 }); }
}
export async function DELETE() { (await cookies()).delete("cohort_user"); return NextResponse.json({ ok: true }); }
