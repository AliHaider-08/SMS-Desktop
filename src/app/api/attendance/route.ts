import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

// GET ?date=YYYY-MM-DD&type=STUDENT|TEACHER
export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const date = req.nextUrl.searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const type = (req.nextUrl.searchParams.get("type") || "STUDENT").toUpperCase();

  const records = await db.attendance.findMany({
    where: { date, personType: type },
  });
  return NextResponse.json({ date, type, records });
}

// POST { date, type, entries: [{personId, status, note}] } -> bulk mark
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "TEACHER"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    const date = b?.date;
    const type = (b?.type || "STUDENT").toUpperCase();
    const entries = b?.entries;
    if (!date || !Array.isArray(entries)) {
      return NextResponse.json({ error: "date and entries are required" }, { status: 400 });
    }

    let saved = 0;
    for (const e of entries) {
      if (!e.personId || !e.status) continue;
      await db.attendance.upsert({
        where: { date_personType_personId: { date, personType: type, personId: e.personId } },
        update: { status: e.status, note: e.note || null },
        create: { date, personType: type, personId: e.personId, status: e.status, note: e.note || null },
      });
      saved++;
    }
    return NextResponse.json({ ok: true, saved, date });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Attendance save failed" }, { status: 500 });
  }
}
