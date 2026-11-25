import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET ?classId= -> timetable entries for one class (with teacher names)
// GET (no classId) -> per-class entry counts
export async function GET(req: NextRequest) {
  const classId = req.nextUrl.searchParams.get("classId");
  if (!classId) {
    const counts = await db.timetableEntry.groupBy({
      by: ["classId"],
      _count: { id: true },
    });
    return NextResponse.json(counts);
  }
  const entries = await db.timetableEntry.findMany({
    where: { classId },
    include: { teacher: { select: { name: true } } },
    orderBy: [{ day: "asc" }, { period: "asc" }],
  });
  const assignments = await db.subjectTeacher.findMany({
    where: { classId },
    include: { teacher: { select: { name: true } } },
  });
  return NextResponse.json({ entries, assignments });
}

// DELETE -> clear whole timetable (regenerate later)
export async function DELETE() {
  await db.timetableEntry.deleteMany();
  return NextResponse.json({ ok: true });
}
