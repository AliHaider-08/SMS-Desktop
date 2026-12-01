import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLicenseStatus, setSetting, activateWithKey, TRIAL_DAYS } from "@/lib/license";
import { recordAudit, requireAuth } from "@/lib/auth";

// GET current license status
export async function GET() {
  try {
    const status = await getLicenseStatus();
    return NextResponse.json({ ...status, trialDays: TRIAL_DAYS });
  } catch {
    return NextResponse.json({ error: "Failed to read license" }, { status: 500 });
  }
}

// POST actions: start-trial | activate | reset-license (for demo)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body?.action;

    if (action === "start-trial") {
      const status = await getLicenseStatus();
      if (status.state === "activated") {
        return NextResponse.json({ ok: true, message: "Already activated." });
      }
      await setSetting("license_state", "trial");
      await setSetting("trial_started_at", new Date().toISOString());
      return NextResponse.json({ ok: true, message: `${TRIAL_DAYS}-day trial started.` });
    }

    if (action === "activate") {
      const result = await activateWithKey(body?.key || "");
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (action === "reset-license") {
      const auth = await requireAuth(["ADMIN"]);
      if (auth.error) return auth.error;
      await db.appSetting.deleteMany({
        where: { key: { in: ["license_state", "trial_started_at", "activated_key", "activated_at", "activated_expires"] } },
      });
      await recordAudit({
        userId: auth.user.id,
        username: auth.user.username,
        action: "RESET_LICENSE",
        entity: "License",
      });
      return NextResponse.json({ ok: true, message: "License reset." });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
