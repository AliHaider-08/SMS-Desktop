import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    const b = await req.json();
    const updated = await db.student.update({
      where: { id },
      data: {
        name: b.name ?? undefined,
        fatherName: b.fatherName ?? undefined,
        phone: b.phone ?? undefined,
        classId: b.classId ?? undefined,
        monthlyFee: b.monthlyFee !== undefined ? Number(b.monthlyFee) : undefined,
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
    await db.attendance.deleteMany({ where: { personId: id, personType: "STUDENT" } });
    await db.student.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Delete failed" }, { status: 400 });
  }
}
