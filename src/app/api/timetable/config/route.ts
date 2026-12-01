import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

// GET /api/timetable/config -> principal's school timings config
// PUT { start, periodMinutes, periodsPerDay, breakAfter, breakMinutes, days }
const KEY = "timetable_config";
const DEFAULTS = { start: "08:00", periodMinutes: 40, periodsPerDay: 8, breakAfter: 4, breakMinutes: 20, days: 6 };

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const row = await db.appSetting.findUnique({ where: { key: KEY } });
  const config = row ? { ...DEFAULTS, ...JSON.parse(row.value) } : DEFAULTS;
  return NextResponse.json(config);
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  try {
    const b = await req.json();
    const start = String(b?.start || DEFAULTS.start).trim();
    if (!/^\d{2}:\d{2}$/.test(start)) return NextResponse.json({ error: "Start time must be HH:MM" }, { status: 400 });
    const periodMinutes = Number(b?.periodMinutes);
    const periodsPerDay = Number(b?.periodsPerDay);
    const breakAfter = Number(b?.breakAfter);
    const breakMinutes = Number(b?.breakMinutes);
    const days = Number(b?.days);
    const bad = [periodMinutes, periodsPerDay, breakAfter, breakMinutes, days].find((n) => !n || n <= 0 || !Number.isInteger(n));
    if (bad !== undefined) return NextResponse.json({ error: "All timing fields must be positive whole numbers" }, { status: 400 });
    if (periodsPerDay > 10) return NextResponse.json({ error: "Max 10 periods per day" }, { status: 400 });
    if (breakAfter > periodsPerDay) return NextResponse.json({ error: "Break period cannot be after the last period" }, { status: 400 });
    if (days < 1 || days > 6) return NextResponse.json({ error: "Days must be between 1 and 6 (Mon-Sat)" }, { status: 400 });

    const config = { start, periodMinutes, periodsPerDay, breakAfter, breakMinutes, days };
    await db.appSetting.upsert({
      where: { key: KEY },
      update: { value: JSON.stringify(config) },
      create: { key: KEY, value: JSON.stringify(config) },
    });
    return NextResponse.json({ ok: true, config });
  } catch {
    return NextResponse.json({ error: "Could not save timetable settings" }, { status: 500 });
  }
}
