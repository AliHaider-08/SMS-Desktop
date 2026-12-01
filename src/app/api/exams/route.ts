import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const exams = await db.exam.findMany({
    orderBy: [{ title: "asc" }, { subject: "asc" }],
    include: {
      class: true,
      _count: { select: { results: true } },
    },
  });
  return NextResponse.json(exams);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "TEACHER"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.title || !b?.subject || !b?.classId) {
      return NextResponse.json({ error: "Title, class and subject are required" }, { status: 400 });
    }
    const cls = await db.classSection.findUnique({ where: { id: b.classId } });
    if (!cls) return NextResponse.json({ error: "Selected class does not exist" }, { status: 400 });
    const created = await db.exam.create({
      data: {
        title: String(b.title).trim(),
        term: b.term || null,
        classId: cls.id,
        subject: String(b.subject).trim(),
        maxMarks: Number(b.maxMarks) || 100,
        examDate: b.examDate ? new Date(b.examDate) : null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Exam creation failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await db.exam.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
