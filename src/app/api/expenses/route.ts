import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordAudit, requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  const expenses = await db.expense.findMany({ orderBy: { date: "desc" } });
  return NextResponse.json(expenses);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    if (!b?.title || !b?.amount) {
      return NextResponse.json({ error: "Title and amount are required" }, { status: 400 });
    }
    const created = await db.expense.create({
      data: {
        title: String(b.title).trim(),
        category: b.category || "Other",
        amount: Number(b.amount) || 0,
        date: b.date ? new Date(b.date) : new Date(),
        note: b.note || null,
      },
    });
    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "CREATE_EXPENSE",
      entity: "Expense",
      entityId: created.id,
      details: `${created.title} (${created.amount})`,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Expense creation failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "ACCOUNTANT"]);
  if (auth.error) return auth.error;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await db.expense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
