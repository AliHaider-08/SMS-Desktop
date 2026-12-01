import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const teachers = await db.teacher.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { empNo: { contains: q } }, { subject: { contains: q } }] } : {},
    orderBy: { name: "asc" },
    include: { _count: { select: { classes: true } } },
  });
  return NextResponse.json(teachers);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.name || !b?.empNo) return NextResponse.json({ error: "Name and employee no are required" }, { status: 400 });
    const created = await db.teacher.create({
      data: {
        name: String(b.name).trim(),
        empNo: String(b.empNo).trim(),
        subject: b.subject || null,
        phone: b.phone || null,
        email: b.email || null,
        salary: Number(b.salary) || 0,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Employee no already exists" }, { status: 400 });
  }
}
