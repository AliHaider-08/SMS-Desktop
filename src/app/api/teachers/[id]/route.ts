import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    const b = await req.json();
    const updated = await db.teacher.update({
      where: { id },
      data: {
        name: b.name ?? undefined,
        subject: b.subject ?? undefined,
        phone: b.phone ?? undefined,
        email: b.email ?? undefined,
        salary: b.salary !== undefined ? Number(b.salary) : undefined,
        status: b.status ?? undefined,
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Update failed" }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    await db.attendance.deleteMany({ where: { personId: id, personType: "TEACHER" } });
    await db.classSection.updateMany({ where: { teacherId: id }, data: { teacherId: null } });
    await db.teacher.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Delete failed" }, { status: 400 });
  }
}
