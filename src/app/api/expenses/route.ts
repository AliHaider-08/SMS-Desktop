import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const expenses = await db.expense.findMany({ orderBy: { date: "desc" } });
  return NextResponse.json(expenses);
}

export async function POST(req: NextRequest) {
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
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Expense creation failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await db.expense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
