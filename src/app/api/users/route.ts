import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, recordAudit, requireAuth, type UserRole } from "@/lib/auth";

const VALID_ROLES: UserRole[] = ["ADMIN", "ACCOUNTANT", "TEACHER"];

export async function GET() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, username: true, name: true, role: true, isActive: true, createdAt: true },
  });
  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const password = String(body?.password || "");
    const role = String(body?.role || "TEACHER").toUpperCase() as UserRole;

    if (!username || !name || password.length < 6) {
      return NextResponse.json(
        { error: "Name, username, and password (min 6 chars) are required" },
        { status: 400 }
      );
    }
    if (!VALID_ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const created = await db.user.create({
      data: {
        username,
        name,
        passwordHash: hashPassword(password),
        role,
        isActive: true,
      },
      select: { id: true, username: true, name: true, role: true, isActive: true, createdAt: true },
    });

    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "CREATE_USER",
      entity: "User",
      entityId: created.id,
      details: `Created ${created.username} (${created.role})`,
    });

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Username already exists" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) return NextResponse.json({ error: "User id is required" }, { status: 400 });

    if (id === auth.user.id && body?.isActive === false) {
      return NextResponse.json({ error: "You cannot disable your own account" }, { status: 400 });
    }

    const data: { isActive?: boolean; role?: string; passwordHash?: string; name?: string } = {};
    if (typeof body?.isActive === "boolean") data.isActive = body.isActive;
    if (body?.name) data.name = String(body.name).trim();
    if (body?.role && VALID_ROLES.includes(String(body.role).toUpperCase() as UserRole)) {
      data.role = String(body.role).toUpperCase();
    }
    if (body?.password) {
      if (String(body.password).length < 6) {
        return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
      }
      data.passwordHash = hashPassword(String(body.password));
    }

    const updated = await db.user.update({
      where: { id },
      data,
      select: { id: true, username: true, name: true, role: true, isActive: true, createdAt: true },
    });

    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "UPDATE_USER",
      entity: "User",
      entityId: updated.id,
      details: `Updated ${updated.username}`,
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update user" }, { status: 400 });
  }
}
