import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordAudit, requireAuth } from "@/lib/auth";

const KEYS = [
  "SCHOOL_NAME",
  "SCHOOL_ADDRESS",
  "SCHOOL_PHONE",
  "SCHOOL_TAGLINE",
  "SCHOOL_CURRENCY",
] as const;

const DEFAULTS = {
  schoolName: "School Manager",
  schoolAddress: "",
  schoolPhone: "",
  schoolTagline: "School Management System",
  currencySymbol: "Rs.",
};

export async function GET() {
  const rows = await db.appSetting.findMany({ where: { key: { in: [...KEYS] } } });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return NextResponse.json({
    schoolName: map.SCHOOL_NAME || DEFAULTS.schoolName,
    schoolAddress: map.SCHOOL_ADDRESS || DEFAULTS.schoolAddress,
    schoolPhone: map.SCHOOL_PHONE || DEFAULTS.schoolPhone,
    schoolTagline: map.SCHOOL_TAGLINE || DEFAULTS.schoolTagline,
    currencySymbol: map.SCHOOL_CURRENCY || DEFAULTS.currencySymbol,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const b = await req.json();
    const pairs: [string, string][] = [
      ["SCHOOL_NAME", String(b?.schoolName || DEFAULTS.schoolName).trim()],
      ["SCHOOL_ADDRESS", String(b?.schoolAddress || "").trim()],
      ["SCHOOL_PHONE", String(b?.schoolPhone || "").trim()],
      ["SCHOOL_TAGLINE", String(b?.schoolTagline || DEFAULTS.schoolTagline).trim()],
      ["SCHOOL_CURRENCY", String(b?.currencySymbol || DEFAULTS.currencySymbol).trim()],
    ];

    for (const [key, value] of pairs) {
      await db.appSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }

    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "UPDATE_SETTINGS",
      entity: "AppSetting",
      details: `Updated school profile (${pairs[0][1]})`,
    });

    return NextResponse.json({
      schoolName: pairs[0][1],
      schoolAddress: pairs[1][1],
      schoolPhone: pairs[2][1],
      schoolTagline: pairs[3][1],
      currencySymbol: pairs[4][1],
    });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
