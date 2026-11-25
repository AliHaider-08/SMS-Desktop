import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const classes = await db.classSection.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { students: true } }, teacher: true },
  });
  return NextResponse.json(classes);
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (!b?.name) return NextResponse.json({ error: "Class name is required" }, { status: 400 });
    const created = await db.classSection.create({
      data: { name: b.name.trim(), roomNo: b.roomNo || null, teacherId: b.teacherId || null },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Class with this name may already exist" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await db.classSection.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
