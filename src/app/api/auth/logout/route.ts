import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser, recordAudit } from "@/lib/auth";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await recordAudit({
      userId: user.id,
      username: user.username,
      action: "LOGOUT",
      entity: "User",
      entityId: user.id,
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
