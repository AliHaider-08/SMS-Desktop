import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  attachSessionCookie,
  createSessionToken,
  hashPassword,
  recordAudit,
  type SessionUser,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const existingCount = await db.user.count();
    if (existingCount > 0) {
      return NextResponse.json({ error: "Initial setup already completed" }, { status: 403 });
    }

    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const password = String(body?.password || "");

    if (!username || !name || password.length < 6) {
      return NextResponse.json(
        { error: "Name, username, and a password of at least 6 characters are required" },
        { status: 400 }
      );
    }

    const created = await db.user.create({
      data: {
        username,
        name,
        passwordHash: hashPassword(password),
        role: "ADMIN",
        isActive: true,
      },
      select: { id: true, username: true, name: true, role: true },
    });

    const user: SessionUser = {
      id: created.id,
      username: created.username,
      name: created.name,
      role: "ADMIN",
    };
    const token = await createSessionToken(user);
    const res = NextResponse.json({ user }, { status: 201 });
    attachSessionCookie(res, token);

    await recordAudit({
      userId: user.id,
      username: user.username,
      action: "SETUP_ADMIN",
      entity: "User",
      entityId: user.id,
      details: `Created initial admin account ${user.username}`,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Failed to complete setup" }, { status: 500 });
  }
}
