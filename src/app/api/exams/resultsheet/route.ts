import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

// GET ?classId=..&title=.. -> full class result sheet
// returns the class, all exams (subjects) of that exam title, all active students and their results
export async function GET(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "TEACHER"]);
  if (auth.error) return auth.error;
  const classId = req.nextUrl.searchParams.get("classId");
  const title = req.nextUrl.searchParams.get("title");
  if (!classId || !title) {
    return NextResponse.json({ error: "classId and title are required" }, { status: 400 });
  }

  const cls = await db.classSection.findUnique({ where: { id: classId } });
  if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

  const exams = await db.exam.findMany({
    where: { classId, title },
    orderBy: { subject: "asc" },
    select: { id: true, subject: true, maxMarks: true, examDate: true },
  });

  const students = await db.student.findMany({
    where: { classId, status: "ACTIVE" },
    orderBy: { rollNo: "asc" },
    select: { id: true, rollNo: true, name: true, fatherName: true, phone: true },
  });

  const results = exams.length
    ? await db.examResult.findMany({
        where: { examId: { in: exams.map((e) => e.id) } },
        select: { examId: true, studentId: true, marksObtained: true, grade: true },
      })
    : [];

  return NextResponse.json({ class: cls, title, exams, students, results });
}
