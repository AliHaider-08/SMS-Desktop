import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordAudit, requireAuth } from "@/lib/auth";

function monthStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// GET ?month=YYYY-MM  -> fee records for that month (auto default current)
export async function GET(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  const month = req.nextUrl.searchParams.get("month") || monthStr();
  const fees = await db.feePayment.findMany({
    where: { month },
    include: { student: { include: { class: true } } },
    orderBy: { student: { rollNo: "asc" } },
  });
  return NextResponse.json({ month, fees });
}

// POST { month } -> generate fee challans for all active students for the month
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json().catch(() => ({}));
    const month = b?.month || monthStr();
    const students = await db.student.findMany({ where: { status: "ACTIVE" } });
    if (students.length === 0) {
      return NextResponse.json({ error: "No active students found. Add students first." }, { status: 400 });
    }

    let created = 0;
    for (const s of students) {
      const exists = await db.feePayment.findUnique({ where: { studentId_month: { studentId: s.id, month } } });
      if (!exists && s.monthlyFee > 0) {
        await db.feePayment.create({
          data: { studentId: s.id, month, amount: s.monthlyFee, status: "UNPAID" },
        });
        created++;
      }
    }
    return NextResponse.json({ ok: true, created, month });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Fee generation failed" }, { status: 500 });
  }
}

// PATCH { id, paidAmount, method, note, status } -> record payment
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.id) return NextResponse.json({ error: "id required" }, { status: 400 });
    const fee = await db.feePayment.findUnique({ where: { id: b.id } });
    if (!fee) return NextResponse.json({ error: "Fee record not found" }, { status: 404 });

    const payable = fee.amount - fee.discount;
    const paidAmount = b.paidAmount !== undefined ? Number(b.paidAmount) : fee.paidAmount;
    const status = paidAmount >= payable ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

    const updated = await db.feePayment.update({
      where: { id: b.id },
      data: {
        paidAmount,
        status,
        paidAt: paidAmount > 0 ? new Date() : null,
        method: b.method || fee.method,
        note: b.note ?? fee.note,
      },
    });
    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "UPDATE_FEE",
      entity: "FeePayment",
      entityId: updated.id,
      details: `${updated.month} -> ${updated.status} (${updated.paidAmount})`,
    });
    return NextResponse.json(updated);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Payment failed to save" }, { status: 500 });
  }
}
