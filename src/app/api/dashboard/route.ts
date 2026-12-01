import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

function monthStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  try {
    const month = monthStr();

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [students, activeStudents, teachers, feePayments, salaries, expenses] = await Promise.all([
      db.student.count(),
      db.student.count({ where: { status: "ACTIVE" } }),
      db.teacher.count({ where: { status: "ACTIVE" } }),
      db.feePayment.findMany({ where: { month }, include: { student: { include: { class: true } } } }),
      db.salaryPayment.findMany({ where: { month }, include: { teacher: true } }),
      db.expense.findMany({ where: { date: { gte: monthStart, lt: monthEnd } } }),
    ]);

    const classes = await db.classSection.count();

    const feeCollected = feePayments.reduce((s, f) => s + f.paidAmount, 0);
    const feeBilled = feePayments.reduce((s, f) => s + (f.amount - f.discount), 0);
    const feePending = feeBilled - feeCollected;
    const feeDefaulters = feePayments.filter((f) => f.status !== "PAID").length;

    const salaryPaid = salaries.reduce((s, x) => s + x.netPaid, 0);
    const salaryPending = salaries.reduce((s, x) => s + (x.status !== "PAID" ? x.baseSalary + x.bonus - x.deduction : 0), 0);
    const expenseTotal = expenses.reduce((s, x) => s + x.amount, 0);

    // attendance today
    const today = new Date().toISOString().slice(0, 10);
    const attToday = await db.attendance.findMany({ where: { date: today } });
    const presentToday = attToday.filter((a) => a.status === "PRESENT").length;

    return NextResponse.json({
      month,
      students,
      activeStudents,
      teachers,
      classes,
      feeCollected,
      feeBilled,
      feePending,
      feeDefaulters,
      salaryPaid,
      salaryPending,
      expenseTotal,
      netPosition: feeCollected - salaryPaid - expenseTotal,
      attendanceToday: { total: attToday.length, present: presentToday },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
