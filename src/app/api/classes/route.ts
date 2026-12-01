import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const classes = await db.classSection.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { students: true } }, teacher: true },
  });
  return NextResponse.json(classes);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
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
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await db.classSection.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
