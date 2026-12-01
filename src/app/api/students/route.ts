import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordAudit, requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const classId = req.nextUrl.searchParams.get("classId");

  const students = await db.student.findMany({
    where: {
      AND: [
        q ? { OR: [{ name: { contains: q } }, { rollNo: { contains: q } }, { fatherName: { contains: q } }] } : {},
        classId ? { classId } : {},
      ],
    },
    orderBy: [{ classId: "asc" }, { rollNo: "asc" }],
    include: { class: true },
  });
  return NextResponse.json(students);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.name || !b?.fatherName || !b?.rollNo) {
      return NextResponse.json({ error: "Name, roll no and father name are required" }, { status: 400 });
    }
    const created = await db.student.create({
      data: {
        name: String(b.name).trim(),
        fatherName: String(b.fatherName).trim(),
        rollNo: String(b.rollNo).trim(),
        phone: b.phone || null,
        classId: b.classId || null,
        monthlyFee: Number(b.monthlyFee) || 0,
      },
    });
    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "CREATE_STUDENT",
      entity: "Student",
      entityId: created.id,
      details: `${created.rollNo} - ${created.name}`,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e: unknown) {
    const code = typeof e === "object" && e !== null && "code" in e ? (e as { code?: string }).code : undefined;
    if (code === "P2002") {
      return NextResponse.json({ error: "Roll no already exists" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create student" }, { status: 400 });
  }
}
