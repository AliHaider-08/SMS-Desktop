import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const exams = await db.exam.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      class: true,
      _count: { select: { results: true } },
    },
  });
  return NextResponse.json(exams);
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (!b?.title || !b?.subject) {
      return NextResponse.json({ error: "Title and subject are required" }, { status: 400 });
    }
    const created = await db.exam.create({
      data: {
        title: String(b.title).trim(),
        term: b.term || null,
        classId: b.classId || null,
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
