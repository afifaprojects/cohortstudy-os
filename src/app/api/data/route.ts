import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
const fail = (message = "Please sign in to continue.", status = 401) => NextResponse.json({ error: message }, { status });
export async function GET() {
  const user = await currentUser(); if (!user) return fail();
  const [subjects, chapters, mistakes, doubts, sessions, tests, settings] = await Promise.all([
    prisma.subject.findMany({ include: { _count: { select: { chapters: true } } }, orderBy: { name: "asc" } }),
    prisma.chapter.findMany({ include: { subject: true }, orderBy: [{ targetDate: "asc" }, { title: "asc" }] }),
    prisma.mistake.findMany({ where: { userId: user.id }, include: { subject: true }, orderBy: { nextReview: "asc" } }),
    prisma.doubt.findMany({ where: user.role === "MENTOR" ? {} : { studentId: user.id }, include: { subject: true, student: { select: { name: true } } }, orderBy: { updatedAt: "desc" } }),
    prisma.studySession.findMany({ where: { userId: user.id }, orderBy: { studiedAt: "desc" }, take: 80 }),
    prisma.mockTest.findMany({ where: { userId: user.id }, include: { subject: true }, orderBy: { takenAt: "asc" } }),
    prisma.workspaceSettings.findUnique({ where: { id: "default" } })
  ]);
  return NextResponse.json({ user, subjects, chapters, mistakes, doubts, sessions, tests, settings });
}
const entity = z.enum(["chapter", "mistake", "doubt", "session", "test", "settings"]);
const bodySchema = z.record(z.string(), z.unknown());
const requiredText = (value: unknown) => z.string().trim().min(1, "Please fill in all required fields.").parse(value);
const positiveNumber = (value: unknown) => z.coerce.number().finite().positive("Enter a number greater than zero.").parse(value);
export async function POST(req: Request) {
  const user = await currentUser(); if (!user) return fail();
  try {
    const body = bodySchema.parse(await req.json()); const type = entity.parse(body.type); const data = body.data as Record<string, unknown>;
    let result: unknown;
    if (type === "chapter") result = await prisma.chapter.create({ data: { title: requiredText(data.title), subjectId: requiredText(data.subjectId), targetDate: data.targetDate ? new Date(String(data.targetDate)) : null, status: String(data.status ?? "NOT_STARTED") as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" } });
    if (type === "mistake") result = await prisma.mistake.create({ data: { userId: user.id, subjectId: requiredText(data.subjectId), topic: requiredText(data.topic), question: requiredText(data.question), reason: requiredText(data.reason), notes: String(data.notes ?? "") } });
    if (type === "doubt") result = await prisma.doubt.create({ data: { studentId: user.id, subjectId: requiredText(data.subjectId), title: requiredText(data.title), body: requiredText(data.body), priority: z.enum(["LOW", "MEDIUM", "HIGH"]).parse(data.priority ?? "MEDIUM") } });
    if (type === "session") result = await prisma.studySession.create({ data: { userId: user.id, subject: requiredText(data.subject), minutes: positiveNumber(data.minutes), note: String(data.note ?? "") } });
    if (type === "test") {
      const score = z.coerce.number().finite().min(0).parse(data.score), total = positiveNumber(data.total), accuracy = z.coerce.number().finite().min(0).max(100).parse(data.accuracy);
      if (score > total) return fail("Score cannot exceed total marks.", 400);
      result = await prisma.mockTest.create({ data: { userId: user.id, subjectId: requiredText(data.subjectId), title: requiredText(data.title), score, total, accuracy, minutes: positiveNumber(data.minutes) } });
    }
    if (type === "settings") { if (user.role !== "MENTOR") return fail("Only mentors can change workspace branding.", 403); const accent = z.string().regex(/^#[0-9a-fA-F]{6}$/).parse(data.accent); result = await prisma.workspaceSettings.upsert({ where: { id: "default" }, create: { id: "default", brandName: requiredText(data.brandName), accent }, update: { brandName: requiredText(data.brandName), accent } }); }
    return NextResponse.json({ item: result }, { status: 201 });
  } catch (e) { return NextResponse.json({ error: e instanceof z.ZodError ? e.issues[0]?.message : "Could not save this change." }, { status: 400 }); }
}
export async function PATCH(req: Request) {
  const user = await currentUser(); if (!user) return fail();
  try {
    const b = bodySchema.parse(await req.json()), type = entity.parse(b.type), data = b.data as Record<string, unknown>, id = String(data.id ?? "");
    let item: unknown;
    if (type === "chapter") item = await prisma.chapter.update({ where: { id }, data: { status: String(data.status) as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED", ...(data.title ? { title: String(data.title) } : {}) } });
    if (type === "mistake") {
      const existing = await prisma.mistake.findFirst({ where: { id, userId: user.id } }); if (!existing) return fail("Mistake not found.", 404);
      if (data.rating) { const rating = String(data.rating), interval = rating === "Again" ? 1 : rating === "Hard" ? Math.max(1, Math.round(existing.interval * 1.2)) : rating === "Good" ? Math.max(1, Math.round(existing.interval * existing.ease)) : Math.max(2, Math.round(existing.interval * (existing.ease + 0.5))); item = await prisma.mistake.update({ where: { id }, data: { interval, ease: Math.max(1.3, existing.ease + (rating === "Easy" ? 0.15 : rating === "Again" ? -0.2 : rating === "Hard" ? -0.05 : 0)), nextReview: new Date(Date.now() + interval * 86400000), lastRating: rating } }); }
      else item = await prisma.mistake.update({ where: { id }, data: { subjectId: String(data.subjectId), topic: String(data.topic), question: String(data.question), reason: String(data.reason), notes: String(data.notes ?? "") } });
    }
    if (type === "doubt") {
      const doubt = await prisma.doubt.findUnique({ where: { id } });
      if (!doubt || (user.role !== "MENTOR" && doubt.studentId !== user.id)) return fail("Doubt not found.", 404);
      if (user.role !== "MENTOR" && data.reply !== undefined) return fail("Only mentors can reply to doubts.", 403);
      item = await prisma.doubt.update({ where: { id }, data: { status: String(data.status) as "OPEN" | "IN_PROGRESS" | "RESOLVED", ...(data.reply !== undefined ? { reply: String(data.reply), mentorId: user.id } : {}) } });
    }
    return NextResponse.json({ item });
  } catch { return NextResponse.json({ error: "Could not update this item." }, { status: 400 }); }
}
export async function DELETE(req: Request) {
  const user = await currentUser(); if (!user) return fail();
  try { const url = new URL(req.url), type = entity.parse(url.searchParams.get("type")), id = url.searchParams.get("id") ?? "";
    if (type === "mistake") await prisma.mistake.deleteMany({ where: { id, userId: user.id } });
    if (type === "chapter") await prisma.chapter.delete({ where: { id } });
    if (type === "doubt") await prisma.doubt.deleteMany({ where: { id, ...(user.role === "MENTOR" ? {} : { studentId: user.id }) } });
    if (type === "session") await prisma.studySession.deleteMany({ where: { id, userId: user.id } });
    if (type === "test") await prisma.mockTest.deleteMany({ where: { id, userId: user.id } });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Could not delete this item." }, { status: 400 }); }
}
