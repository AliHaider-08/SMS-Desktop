import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordAudit, requireAuth } from "@/lib/auth";

function monthStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// GET ?month= -> payroll for month
export async function GET(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  const month = req.nextUrl.searchParams.get("month") || monthStr();
  const salaries = await db.salaryPayment.findMany({
    where: { month },
    include: { teacher: true },
    orderBy: { teacher: { name: "asc" } },
  });
  return NextResponse.json({ month, salaries });
}

// POST { month } -> generate payroll for all active teachers
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json().catch(() => ({}));
    const month = b?.month || monthStr();
    const teachers = await db.teacher.findMany({ where: { status: "ACTIVE" } });
    if (teachers.length === 0) {
      return NextResponse.json({ error: "No active teachers found. Add teachers first." }, { status: 400 });
    }
    let created = 0;
    for (const t of teachers) {
      const exists = await db.salaryPayment.findUnique({ where: { teacherId_month: { teacherId: t.id, month } } });
      if (!exists && t.salary > 0) {
        await db.salaryPayment.create({ data: { teacherId: t.id, month, baseSalary: t.salary, status: "UNPAID" } });
        created++;
      }
    }
    return NextResponse.json({ ok: true, created, month });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Payroll generation failed" }, { status: 500 });
  }
}

// PATCH { id, bonus, deduction, method, note } -> pay salary
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.id) return NextResponse.json({ error: "id required" }, { status: 400 });
    const sal = await db.salaryPayment.findUnique({ where: { id: b.id }, include: { teacher: true } });
    if (!sal) return NextResponse.json({ error: "Payroll record not found" }, { status: 404 });

    const bonus = b.bonus !== undefined ? Number(b.bonus) : sal.bonus;
    const deduction = b.deduction !== undefined ? Number(b.deduction) : sal.deduction;
    const net = sal.baseSalary + bonus - deduction;

    const updated = await db.salaryPayment.update({
      where: { id: b.id },
      data: {
        bonus,
        deduction,
        netPaid: net,
        status: "PAID",
        paidAt: new Date(),
        method: b.method || sal.method,
        note: b.note ?? sal.note,
      },
    });
    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "PAY_SALARY",
      entity: "SalaryPayment",
      entityId: updated.id,
      details: `${sal.teacher.name} (${updated.month}) -> ${updated.netPaid}`,
    });
    return NextResponse.json(updated);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Salary payment failed to save" }, { status: 500 });
  }
}
