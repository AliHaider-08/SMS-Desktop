import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

// GET ?examId= -> marks entry sheet for one exam (all students of the exam's class)
export async function GET(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "TEACHER"]);
  if (auth.error) return auth.error;
  const examId = req.nextUrl.searchParams.get("examId");
  if (!examId) return NextResponse.json({ error: "examId required" }, { status: 400 });

  const exam = await db.exam.findUnique({ where: { id: examId }, include: { class: true } });
  if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

  const students = await db.student.findMany({
    where: { classId: exam.classId, status: "ACTIVE" },
    orderBy: { rollNo: "asc" },
  });
  const results = await db.examResult.findMany({ where: { examId } });
  return NextResponse.json({ exam, students, results });
}

// POST { examId, entries: [{studentId, marksObtained}] }
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "TEACHER"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    const examId = b?.examId;
    const entries = b?.entries;
    if (!examId || !Array.isArray(entries)) {
      return NextResponse.json({ error: "examId and entries required" }, { status: 400 });
    }
    const exam = await db.exam.findUnique({ where: { id: examId } });
    if (!exam) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    let saved = 0;
    for (const e of entries) {
      if (!e.studentId || e.marksObtained === undefined || e.marksObtained === null || e.marksObtained === "") continue;
      const marks = Number(e.marksObtained);
      if (Number.isNaN(marks) || marks < 0) continue;
      // clamp to max marks (validation)
      const finalMarks = Math.min(marks, exam.maxMarks);
      const pct = (finalMarks / (exam.maxMarks || 100)) * 100;
      const grade =
        pct >= 80 ? "A+" : pct >= 70 ? "A" : pct >= 60 ? "B" : pct >= 50 ? "C" : pct >= 40 ? "D" : "F";

      await db.examResult.upsert({
        where: { examId_studentId: { examId, studentId: e.studentId } },
        update: { marksObtained: finalMarks, grade },
        create: { examId, studentId: e.studentId, marksObtained: finalMarks, grade },
      });
      saved++;
    }
    return NextResponse.json({ ok: true, saved });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Marks entry failed" }, { status: 500 });
  }
}
