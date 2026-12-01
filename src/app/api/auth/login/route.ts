import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  attachSessionCookie,
  createSessionToken,
  recordAudit,
  verifyPassword,
  type SessionUser,
  type UserRole,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    const found = await db.user.findUnique({ where: { username } });
    if (!found || !verifyPassword(password, found.passwordHash)) {
      return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
    }
    if (!found.isActive) {
      return NextResponse.json({ error: "Account is disabled. Contact administrator." }, { status: 403 });
    }

    const user: SessionUser = {
      id: found.id,
      username: found.username,
      name: found.name,
      role: found.role as UserRole,
    };
    const token = await createSessionToken(user);
    const res = NextResponse.json({ user });
    attachSessionCookie(res, token);

    await recordAudit({
      userId: user.id,
      username: user.username,
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
